import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/server/authGuard";
import { createSupabaseAdminClient } from "@/lib/server/supabaseAdmin";
import { getHotmartReadiness } from "@/app/lib/server/hotmart/config";
import { INSTALLMENT_REVIEW, isUnidentifiedInstallment } from "@/app/lib/server/hotmart/processor";
import { HOTMART_UCODE_PATTERN, HotmartProductLookupError, lookupHotmartProductByUcode } from "@/app/lib/server/hotmart/products";
import { HotmartProductionCatalogError, lookupHotmartProductionProductByUcode } from "@/app/lib/server/hotmart/productionCatalog";

export async function GET(request: Request) {
  const admin = await requireAdmin(request);
  if (admin instanceof NextResponse) return admin;
  const supabase = createSupabaseAdminClient();
  const [{ data: mappings, error: mappingsError }, enhancedTransactions, { data: history, error: historyError }] = await Promise.all([
    supabase.from("hotmart_product_mappings").select("id,hotmart_product_ucode,hotmart_product_id,hotmart_product_name,destination_type,jornada_id,event_id,status,created_at,jornadas:jornada_id(title),simulado_events:event_id(name)").order("created_at", { ascending: false }),
    supabase.from("hotmart_transactions").select("id,transaction_code,hotmart_product_ucode,product_name_snapshot,buyer_email,buyer_document,buyer_phone,purchase_status,payment_type,processing_status,processing_error_code,processing_error_message,refund_request_state,amount,currency,created_at,purchase_approved_at,purchase_created_at,student_id,destination_type,jornada_id,event_id,possible_duplicate_student_id,duplicate_match_reason,resolved_at,students:student_id(name,email,cpf,phone),possible_duplicate:possible_duplicate_student_id(name,email,cpf,phone),jornadas:jornada_id(title,duration_days,duration_months),simulado_events:event_id(name),hotmart_access_links(id,current_origin,access_state,block_reason,student_jornada_id,event_participant_id,access_started_at,access_expires_at,student_jornadas:student_jornada_id(started_at,expires_at,status,access_origin,commercial_block_reason),simulado_event_participants:event_participant_id(access_status,access_origin,source,commercial_block_reason))").order("created_at", { ascending: false }).limit(100),
    supabase.from("hotmart_history").select("id,action,actor_type,transaction_id,student_id,created_at,metadata").order("created_at", { ascending: false }).limit(100),
  ]);
  let transactions: unknown = enhancedTransactions.data;
  let transactionsError = enhancedTransactions.error;
  let adminWorkflowsReady = true;
  if (transactionsError) {
    const fallback = await supabase.from("hotmart_transactions").select("id,transaction_code,hotmart_product_ucode,product_name_snapshot,buyer_email,buyer_document,buyer_phone,purchase_status,payment_type,processing_status,processing_error_code,processing_error_message,amount,currency,created_at,purchase_approved_at,purchase_created_at,student_id,destination_type,jornada_id,event_id,students:student_id(name,email,cpf,phone),jornadas:jornada_id(title,duration_days,duration_months),simulado_events:event_id(name),hotmart_access_links(id,current_origin,access_state,block_reason,student_jornada_id,event_participant_id,access_started_at,access_expires_at,student_jornadas:student_jornada_id(started_at,expires_at,status,access_origin,commercial_block_reason),simulado_event_participants:event_participant_id(access_status,access_origin,source,commercial_block_reason))").order("created_at", { ascending: false }).limit(100);
    transactions = fallback.data;
    transactionsError = fallback.error;
    adminWorkflowsReady = false;
  }
  if (mappingsError || transactionsError || historyError) return NextResponse.json({ ok: false, message: "Não foi possível carregar a integração Hotmart." }, { status: 500 });
  const readiness = getHotmartReadiness();
  // Notificação recebida cujo processamento foi interrompido: o Admin pode concluí-la sem esperar o reenvio da Hotmart.
  const { data: unfinished } = await supabase.from("hotmart_webhook_events").select("transaction_code").or("processed_at.is.null,processing_status.eq.failed,processing_status.eq.processing");
  const interrupted = new Set((unfinished || []).map((item) => item.transaction_code));
  transactions = ((transactions || []) as Array<{ transaction_code: string; payment_type: string | null; processing_status: string; purchase_status: string; processing_error_code: string | null }>)
    .map((item) => (!item.processing_error_code && isUnidentifiedInstallment(item) ? { ...item, processing_error_code: INSTALLMENT_REVIEW.errorCode, processing_error_message: INSTALLMENT_REVIEW.errorMessage } : item))
    .map((item) => (interrupted.has(item.transaction_code) ? { ...item, interrupted: true } : item));
  return NextResponse.json({ ok: true, message: "Integração Hotmart carregada.", configured: readiness.hottok, readiness, admin_workflows_ready: adminWorkflowsReady, mappings: mappings || [], transactions: transactions || [], history: history || [] });
}

export async function POST(request: Request) {
  const admin = await requireAdmin(request);
  if (admin instanceof NextResponse) return admin;
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const ucode = typeof body?.hotmart_product_ucode === "string" ? body.hotmart_product_ucode.trim().toLowerCase() : "";
  const submittedName = typeof body?.hotmart_product_name === "string" ? body.hotmart_product_name.trim() : "";
  const verifyWithHotmart = body?.verify_product_with_hotmart === true;
  const productSource = body?.product_source === "production" ? "production" : "sandbox";
  const type = body?.destination_type === "jornada" || body?.destination_type === "event" ? body.destination_type : null;
  const destinationId = typeof body?.destination_id === "string" ? body.destination_id.trim() : "";
  if (!ucode || (!submittedName && !verifyWithHotmart) || !type || !destinationId) return NextResponse.json({ ok: false, message: "Informe ucode, produto, tipo e destino." }, { status: 400 });
  if (!HOTMART_UCODE_PATTERN.test(ucode)) return NextResponse.json({ ok: false, message: "Informe um Product UCODE válido." }, { status: 400 });
  const supabase = createSupabaseAdminClient();
  const { data: existingMapping, error: existingMappingError } = await supabase.from("hotmart_product_mappings").select("id").eq("hotmart_product_ucode", ucode).maybeSingle();
  if (existingMappingError) return NextResponse.json({ ok: false, message: "Não foi possível verificar os vínculos existentes." }, { status: 500 });
  if (existingMapping) return NextResponse.json({ ok: false, message: "Este produto já possui um vínculo." }, { status: 409 });
  let name = submittedName;
  // A revalidação usa a mesma origem em que o Admin localizou o produto: um produto do catálogo
  // Produção (HOTMART_PRODUCTION_*, read-only) não existe para as credenciais HOTMART_CLIENT_*.
  if (verifyWithHotmart && productSource === "production") {
    try {
      name = (await lookupHotmartProductionProductByUcode(ucode)).name;
    } catch (error) {
      if (error instanceof HotmartProductionCatalogError && error.code === "not_found") return NextResponse.json({ ok: false, message: "Produto não encontrado no catálogo de produção da Hotmart." }, { status: 404 });
      if (error instanceof HotmartProductionCatalogError && ["not_configured", "unauthorized"].includes(error.code)) return NextResponse.json({ ok: false, message: "A credencial de produção da Hotmart não está configurada corretamente." }, { status: 503 });
      return NextResponse.json({ ok: false, message: "Não foi possível validar o produto no catálogo real da Hotmart agora." }, { status: error instanceof HotmartProductionCatalogError && error.code === "timeout" ? 504 : 502 });
    }
  } else if (verifyWithHotmart) {
    try {
      name = (await lookupHotmartProductByUcode(ucode)).name;
    } catch (error) {
      if (error instanceof HotmartProductLookupError && error.code === "not_found") return NextResponse.json({ ok: false, message: "Produto não encontrado na sua conta Hotmart." }, { status: 404 });
      if (error instanceof HotmartProductLookupError && ["not_configured", "unauthorized"].includes(error.code)) return NextResponse.json({ ok: false, message: "A integração Hotmart não está configurada corretamente." }, { status: 503 });
      return NextResponse.json({ ok: false, message: "Não foi possível validar o produto na Hotmart agora." }, { status: error instanceof HotmartProductLookupError && error.code === "timeout" ? 504 : 502 });
    }
  }
  const destinationTable = type === "jornada" ? "jornadas" : "simulado_events";
  const { data: destination } = await supabase.from(destinationTable).select("id").eq("id", destinationId).maybeSingle();
  if (!destination) return NextResponse.json({ ok: false, message: "Destino não encontrado." }, { status: 404 });
  const { data, error } = await supabase.from("hotmart_product_mappings").insert({
    hotmart_product_ucode: ucode,
    hotmart_product_id: typeof body?.hotmart_product_id === "string" ? body.hotmart_product_id.trim() || null : null,
    hotmart_product_name: name,
    destination_type: type,
    jornada_id: type === "jornada" ? destinationId : null,
    event_id: type === "event" ? destinationId : null,
    status: "active",
    created_by: admin.id,
  }).select("id").single();
  if (error) return NextResponse.json({ ok: false, message: error.code === "23505" ? "Este product.ucode já está vinculado." : "Não foi possível criar o vínculo." }, { status: error.code === "23505" ? 409 : 500 });
  return NextResponse.json({ ok: true, message: "Produto Hotmart vinculado.", mapping: data }, { status: 201 });
}
