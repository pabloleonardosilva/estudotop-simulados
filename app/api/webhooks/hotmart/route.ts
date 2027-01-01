import { NextResponse, after } from "next/server";
import { createSupabaseAdminClient } from "@/lib/server/supabaseAdmin";
import { logSecurityEvent, logSystemError } from "@/app/lib/server/auditLogger";
import { validateHotmartHottok } from "@/app/lib/server/hotmart/auth";
import { normalizeHotmartPayload, sanitizeHotmartPayload } from "@/app/lib/server/hotmart/normalize";
import { processHotmartEvent } from "@/app/lib/server/hotmart/processor";
import { HotmartPayloadError } from "@/app/lib/server/hotmart/types";
import { sendHotmartTransactionEmail } from "@/app/lib/server/hotmart/email";

/** Maior que a execução máxima: depois disso, o processamento anterior foi interrompido. */
const EVENT_LEASE_MS = 10 * 60_000;

/**
 * Reserva a notificação para esta entrega. Concluída nunca volta a ser processada; a que falhou
 * ou foi interrompida é retomada na próxima entrega da Hotmart, por uma única execução.
 */
async function claimWebhookEvent(supabase: ReturnType<typeof createSupabaseAdminClient>, eventId: string) {
  const { data: current, error } = await supabase.from("hotmart_webhook_events").select("processing_status,processed_at").eq("id", eventId).maybeSingle();
  if (error || !current) throw error || new Error("Notificação Hotmart não encontrada.");
  const { processing_status: status, processed_at: processedAt } = current;
  const interrupted = !processedAt || Date.now() - new Date(processedAt).getTime() > EVENT_LEASE_MS;
  const claimable = status === "failed" || (status === "received" && !processedAt) || (status === "processing" && interrupted);
  if (!claimable) return status === "processing" ? "busy" as const : "done" as const;
  // Durante o processamento, processed_at guarda o início desta execução.
  const claim = supabase.from("hotmart_webhook_events").update({ processing_status: "processing", processed_at: new Date().toISOString() })
    .eq("id", eventId).eq("processing_status", status);
  const { data: claimed, error: claimError } = await (processedAt ? claim.eq("processed_at", processedAt) : claim.is("processed_at", null)).select("id").maybeSingle();
  if (claimError) throw claimError;
  return claimed ? "claimed" as const : "busy" as const;
}

async function finishWebhookEvent(supabase: ReturnType<typeof createSupabaseAdminClient>, eventId: string, status: string) {
  const { error } = await supabase.from("hotmart_webhook_events").update({ processing_status: status, processed_at: new Date().toISOString() }).eq("id", eventId);
  if (error) throw error;
}

export async function POST(request: Request) {
  const auth = validateHotmartHottok(request.headers.get("x-hotmart-hottok"));
  if (!auth.ok) {
    if (auth.code !== "missing_server_secret") {
      void logSecurityEvent({ event: "hotmart.invalid_hottok", actorType: "external", request, metadata: { reason: auth.code } });
    }
    return NextResponse.json(
      { ok: false, message: auth.code === "missing_server_secret" ? "Integração Hotmart não configurada." : "Webhook não autorizado." },
      { status: auth.code === "missing_server_secret" ? 500 : 401 },
    );
  }

  try {
    const event = normalizeHotmartPayload(await request.json());
    const supabase = createSupabaseAdminClient();
    const { data: ledger, error: ledgerError } = await supabase.rpc("register_hotmart_webhook_event", {
      p_external_event_id: event.externalEventId,
      p_transaction_code: event.transactionCode,
      p_hotmart_event: event.event,
      p_hotmart_version: event.version,
      p_hotmart_creation_date: event.creationDate,
      p_payload_sanitized: sanitizeHotmartPayload(event),
    });
    if (ledgerError || !ledger?.[0]) throw ledgerError || new Error("Falha ao registrar webhook Hotmart.");
    const entry = ledger[0] as { event_id: string; delivery_count: number; is_first_delivery: boolean };
    const claim = await claimWebhookEvent(supabase, entry.event_id);
    if (claim === "done") {
      return NextResponse.json({ ok: true, message: "Evento já recebido anteriormente.", duplicate: true, delivery_count: entry.delivery_count });
    }
    // Resposta de erro para que a Hotmart reenvie: a execução em andamento ainda pode falhar.
    if (claim === "busy") return NextResponse.json({ ok: false, message: "Evento em processamento. Tente novamente em instantes." }, { status: 503 });

    let processingStatus: string;
    try {
      processingStatus = await processHotmartEvent(supabase, event);
      if (processingStatus === "processing") throw new Error("Transação Hotmart ainda em processamento por outra execução.");
      await finishWebhookEvent(supabase, entry.event_id, processingStatus);
    } catch (error) {
      await finishWebhookEvent(supabase, entry.event_id, "failed").catch((finishError) => logSystemError({ source: "api.webhooks.hotmart.finish", error: finishError, request }));
      throw error;
    }
    if (["PURCHASE_APPROVED", "PURCHASE_COMPLETE"].includes(event.event) && (processingStatus === "processed" || processingStatus.startsWith("pending"))) {
      after(async () => {
        const { data: transaction } = await supabase.from("hotmart_transactions").select("id").eq("transaction_code", event.transactionCode).maybeSingle();
        if (transaction) await sendHotmartTransactionEmail(supabase, transaction.id, processingStatus !== "processed");
      });
    }
    return NextResponse.json({ ok: true, message: "Evento Hotmart recebido.", processing_status: processingStatus });
  } catch (error) {
    if (error instanceof HotmartPayloadError) {
      return NextResponse.json({ ok: false, message: error.message, code: error.code }, { status: 400 });
    }
    void logSystemError({ source: "api.webhooks.hotmart", error, request });
    return NextResponse.json({ ok: false, message: "Não foi possível processar o webhook." }, { status: 500 });
  }
}
