import { NextResponse, after } from "next/server";
import { requireAdmin } from "@/lib/server/authGuard";
import { createSupabaseAdminClient } from "@/lib/server/supabaseAdmin";
import { logAdminAction, logSystemError } from "@/app/lib/server/auditLogger";
import { recordHotmartHistory } from "@/app/lib/server/hotmart/history";
import { applyEventRights, applyJornadaRights, CONCURRENT_CHANGE_MESSAGE, loadEnrollment, loadParticipant, MAX_WRITE_ATTEMPTS, pauseBeforeRetry, updateRightTerms, writeEnrollment, writeParticipant } from "@/app/lib/server/hotmart/accessRights";
import { checked, HOTMART_ACCOUNT_RESTRICTED, isUnidentifiedInstallment, reprocessHotmartTransaction } from "@/app/lib/server/hotmart/processor";
import { sendHotmartTransactionEmail } from "@/app/lib/server/hotmart/email";

type Action = "reprocess" | "extend_jornada" | "keep_separate" | "admin_cancel" | "admin_reactivate" | "grant_manual" | "add_days";

function extensionErrorMessage(error: { code?: string; message?: string }) {
  if (error.code === "PGRST202" || error.message?.includes("Could not find the function")) return "A extensão idempotente requer a migration complementar desta etapa.";
  if (error.message?.includes("HOTMART_ADMIN_INVALID")) return "Administrador inválido ou inativo.";
  if (error.message?.includes("HOTMART_TRANSACTION_NOT_FOUND")) return "Transação não encontrada.";
  if (error.message?.includes("HOTMART_TRANSACTION_NOT_EXTENDABLE")) return "A transação não está elegível para extensão.";
  if (error.message?.includes("HOTMART_MAPPING_DESTINATION_MISMATCH")) return "O mapping não corresponde à Jornada da transação.";
  if (error.message?.includes("HOTMART_ENROLLMENT_NOT_FOUND")) return "Matrícula correspondente não encontrada.";
  if (error.message?.includes("HOTMART_ENROLLMENT_NOT_ELIGIBLE")) return "A matrícula precisa estar ativa, vigente, regular e com origem Hotmart.";
  return "Não foi possível estender a matrícula.";
}

type Supabase = ReturnType<typeof createSupabaseAdminClient>;
type AccessTarget = { student_jornada_id: string | null; event_participant_id: string | null };

const conflict = () => NextResponse.json({ ok: false, message: CONCURRENT_CHANGE_MESSAGE }, { status: 409 });

/** O cancelamento do Admin vale sobre qualquer situação: se ela mudar durante a gravação, é relida e a decisão reaplicada. */
async function cancelAccess(supabase: Supabase, target: AccessTarget) {
  for (let attempt = 0; attempt < MAX_WRITE_ATTEMPTS; attempt += 1) {
    if (attempt) await pauseBeforeRetry(attempt);
    const restriction = { commercial_block_reason: "admin_cancelled", commercial_blocked_at: new Date().toISOString() };
    if (target.student_jornada_id) {
      const enrollment = await loadEnrollment(supabase, target.student_jornada_id);
      if (!enrollment) throw new Error("Matrícula não encontrada.");
      if (await writeEnrollment(supabase, enrollment, { status: "cancelled", ...restriction })) return true;
    } else if (target.event_participant_id) {
      const participant = await loadParticipant(supabase, target.event_participant_id);
      if (!participant) throw new Error("Participação não encontrada.");
      if (await writeParticipant(supabase, participant, { access_status: "cancelled", ...restriction })) return true;
    } else return true;
  }
  return false;
}

/** Situação efetiva antes da decisão: só a restrição vista aqui pode ser retirada. */
const loadAccess = async (supabase: Supabase, target: AccessTarget) => {
  if (target.student_jornada_id) return loadEnrollment(supabase, target.student_jornada_id);
  const participant = target.event_participant_id ? await loadParticipant(supabase, target.event_participant_id) : null;
  return participant && { ...participant, status: participant.access_status, expires_at: null };
};

/** Recalcula o acesso retirando somente `lifted`. `false` quando uma restrição posterior prevalece. */
async function restoreAccess(supabase: Supabase, target: AccessTarget, lifted: { commercial_block_reason: string | null; commercial_blocked_at: string | null }) {
  if (target.student_jornada_id) return (await applyJornadaRights(supabase, target.student_jornada_id, { liftRestriction: lifted })).outcome === "applied";
  if (target.event_participant_id) return (await applyEventRights(supabase, target.event_participant_id, { liftRestriction: lifted })).outcome === "applied";
  return true;
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    return await applyTransactionAction(request, context);
  } catch (error) {
    void logSystemError({ source: "api.admin.hotmart.transaction_actions", error, request });
    return NextResponse.json({ ok: false, message: "Não foi possível concluir a ação. Nada foi confirmado; atualize a página e tente novamente." }, { status: 500 });
  }
}

async function applyTransactionAction(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(request);
  if (admin instanceof NextResponse) return admin;
  const { id } = await params;
  const body = await request.json().catch(() => null) as { action?: unknown; days?: unknown; reason?: unknown } | null;
  const action = typeof body?.action === "string" ? body.action as Action : null;
  if (!action || !["reprocess", "extend_jornada", "keep_separate", "admin_cancel", "admin_reactivate", "grant_manual", "add_days"].includes(action)) {
    return NextResponse.json({ ok: false, message: "Ação inválida." }, { status: 400 });
  }
  const supabase = createSupabaseAdminClient();
  if (action === "reprocess") {
    try {
      const loadState = () => checked(supabase.from("hotmart_transactions").select("processing_status,processing_error_code,processing_error_message").eq("id", id).maybeSingle());
      const previous = await loadState();
      const status = await reprocessHotmartTransaction(supabase, id);
      await recordHotmartHistory(supabase, { action: "transaction_reprocessed", actorType: "admin", actorId: admin.id, transactionId: id, metadata: { processing_status: status } });
      // Só a concessão feita agora, ou a que esperava a conta ser regularizada, envia a confirmação.
      const granted = status === "processed" && (previous?.processing_status !== "processed" || previous.processing_error_code === HOTMART_ACCOUNT_RESTRICTED.errorCode);
      if (granted) after(async () => { await sendHotmartTransactionEmail(supabase, id, false); });
      const detail = (await loadState())?.processing_error_message;
      const message = detail && !(status === "processed" && previous?.processing_status === "processed")
        ? `Reprocessamento concluído. ${detail}`
        : status === "processed" ? "Transação reprocessada com sucesso." : `Reprocessamento concluído com estado ${status}.`;
      return NextResponse.json({ ok: true, message, processing_status: status });
    } catch {
      return NextResponse.json({ ok: false, message: "Não foi possível registrar ou concluir o reprocessamento." }, { status: 500 });
    }
  }
  if (action === "extend_jornada") {
    const purchase = await checked(supabase.from("hotmart_transactions").select("payment_type,processing_status").eq("id", id).maybeSingle());
    if (purchase && isUnidentifiedInstallment(purchase)) return NextResponse.json({ ok: false, message: "Esta cobrança pode ser uma parcela de uma compra anterior. Nenhum prazo foi alterado: confira a compra na Hotmart." }, { status: 409 });
    const { data, error } = await supabase.rpc("extend_hotmart_duplicate_jornada", { p_transaction_id: id, p_admin_id: admin.id });
    if (error) return NextResponse.json({ ok: false, message: extensionErrorMessage(error) }, { status: error.code === "PGRST202" ? 409 : 400 });
    const result = data?.[0] as { applied?: boolean; new_expires_at?: string } | undefined;
    return NextResponse.json({ ok: true, message: result?.applied ? `Matrícula estendida até ${result.new_expires_at}.` : "Esta transação já havia sido aplicada; nenhuma nova extensão ocorreu.", applied: Boolean(result?.applied) });
  }

  const { data: transaction } = await supabase.from("hotmart_transactions").select("id,student_id,processing_status").eq("id", id).maybeSingle();
  if (!transaction) return NextResponse.json({ ok: false, message: "Transação não encontrada." }, { status: 404 });
  if (action === "keep_separate") {
    const { data: applied, error: duplicateError } = await supabase.rpc("resolve_hotmart_duplicate_student_separate", { p_transaction_id: id, p_admin_id: admin.id });
    if (duplicateError) return NextResponse.json({ ok: false, message: duplicateError.code === "PGRST202" ? "A resolução requer a migration complementar desta etapa." : "Não foi possível resolver esta possível duplicidade." }, { status: 409 });
    return NextResponse.json({ ok: true, message: applied ? "Cadastros mantidos separados." : "Esta decisão já havia sido registrada; nenhuma alteração foi feita.", applied: Boolean(applied) });
  }

  const { data: link } = await supabase.from("hotmart_access_links").select("id,student_id,current_origin,access_state,block_reason,access_expires_at,student_jornada_id,event_participant_id").eq("hotmart_transaction_id", id).maybeSingle();
  if (!link) return NextResponse.json({ ok: false, message: "Acesso vinculado não encontrado." }, { status: 404 });
  const reason = typeof body?.reason === "string" ? body.reason.trim().slice(0, 500) : "";

  if (action === "add_days") {
    const days = Number(body?.days);
    if (!link.student_jornada_id || !Number.isInteger(days) || days <= 0 || days > 3650) return NextResponse.json({ ok: false, message: "Informe de 1 a 3650 dias para uma Jornada." }, { status: 400 });
    const { previous, enrollment } = await updateRightTerms(supabase, link.student_jornada_id, { addDays: days }, admin.id);
    await recordHotmartHistory(supabase, { action: "admin_days_added", actorType: "admin", actorId: admin.id, studentId: link.student_id, transactionId: id, accessLinkId: link.id, previousData: { expires_at: previous.expires_at }, newData: { expires_at: enrollment.expires_at }, metadata: { days, reason } });
    if (previous.status === "active" && enrollment.status !== "active") return conflict();
    return NextResponse.json({ ok: true, message: `${days} dia(s) adicionados à matrícula.` });
  }

  const now = new Date().toISOString();
  if (action === "admin_cancel") {
    if (!await cancelAccess(supabase, link)) return conflict();
    // Um direito já encerrado ou suspenso pela Hotmart mantém a situação financeira real.
    await checked(supabase.from("hotmart_access_links").update({ access_state: "cancelled", block_reason: "admin_cancelled", blocked_at: now }).eq("id", link.id).eq("access_state", "active"));
  } else if (action === "admin_reactivate") {
    const target = await loadAccess(supabase, link);
    if (!target || (link.block_reason !== "admin_cancelled" && target.commercial_block_reason !== "admin_cancelled")) return NextResponse.json({ ok: false, message: "Somente cancelamento administrativo pode ser reativado como Hotmart." }, { status: 409 });
    // Retira só a restrição administrativa: o acesso volta conforme os direitos válidos e a situação financeira.
    await checked(supabase.from("hotmart_access_links").update({ access_state: "active", block_reason: null, blocked_at: null }).eq("id", link.id).eq("block_reason", "admin_cancelled"));
    if (!await restoreAccess(supabase, link, target)) return conflict();
  } else if (action === "grant_manual") {
    // Conversão interrompida antes do recálculo do acesso: repetir a ação conclui.
    const converted = link.current_origin === "manual" && link.access_state === "active";
    if (!converted && !link.block_reason?.startsWith("hotmart_")) return NextResponse.json({ ok: false, message: "A conversão manual exige bloqueio financeiro Hotmart." }, { status: 409 });
    const target = await loadAccess(supabase, link);
    if (!target) return NextResponse.json({ ok: false, message: "Acesso vinculado não encontrado." }, { status: 404 });
    if (!converted) {
      // O direito passa a ser do Admin com o prazo que o aluno já tinha na matrícula.
      const keepsEnrollmentTerm = target.expires_at && link.access_expires_at && target.expires_at > link.access_expires_at.slice(0, 10);
      const granted = await checked(supabase.from("hotmart_access_links").update({
        access_state: "active", current_origin: "manual", block_reason: null, blocked_at: null, ...(keepsEnrollmentTerm ? { access_expires_at: `${target.expires_at}T00:00:00.000Z` } : {}),
      }).eq("id", link.id).eq("current_origin", "hotmart").eq("access_state", link.access_state).eq("block_reason", link.block_reason).select("id").maybeSingle());
      // A situação financeira mudou depois da leitura: o Admin decide de novo com a informação atual.
      if (!granted) return conflict();
    }
    if (!await restoreAccess(supabase, link, target)) return conflict();
  }
  await recordHotmartHistory(supabase, { action, actorType: "admin", actorId: admin.id, studentId: link.student_id, transactionId: id, accessLinkId: link.id, metadata: { reason } });
  void logAdminAction({ adminUserId: admin.id, action: `admin.hotmart.${action}`, entityType: "hotmart_transaction", entityId: id, request, metadata: { reason } });
  return NextResponse.json({ ok: true, message: "Ação aplicada com sucesso." });
}
