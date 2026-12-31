import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/server/authGuard";
import { createSupabaseAdminClient } from "@/lib/server/supabaseAdmin";
import type { WhatsAppReminderAction } from "@/lib/eventReminderHistory";
import { recordWhatsAppReminder, REMINDER_LOG_EVENTS } from "@/lib/server/eventReminderHistory";
import { eventAcceptsReminder, loadWhatsAppReminder } from "@/lib/server/eventReminders";
import { logSystemError } from "@/app/lib/server/auditLogger";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Somente leitura: prepara a mensagem e os destinatários do envio assistido.
// Nada é enviado aqui; cada conversa é aberta e enviada pelo próprio Admin.
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(request);
  if (admin instanceof NextResponse) return admin;
  const { id } = await params;
  const supabase = createSupabaseAdminClient();
  try {
    const { data: event, error } = await supabase.from("simulado_events").select("id,name,starts_at,ends_at,started_at,simulado_id,status").eq("id", id).maybeSingle();
    if (error || !event) return NextResponse.json({ ok: false, message: "Evento não encontrado." }, { status: 404 });
    if (!eventAcceptsReminder(event)) return NextResponse.json({ ok: false, message: "O lembrete só pode ser enviado enquanto o Evento está agendado." }, { status: 409 });
    const reminder = await loadWhatsAppReminder(supabase, event);
    return NextResponse.json({ ok: true, message: "Lembrete preparado.", ...reminder }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    void logSystemError({ source: "api.admin.events.whatsapp_reminder", error, request, metadata: { event_id: id } });
    return NextResponse.json({ ok: false, message: "Não foi possível preparar os lembretes. Tente novamente." }, { status: 500 });
  }
}

// Registra uma etapa do envio assistido. Só ids e a ação são aceitos; telefone
// e mensagem nunca chegam aqui. "confirmed" é a declaração do operador.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(request);
  if (admin instanceof NextResponse) return admin;
  const { id } = await params;
  const body = await request.json().catch(() => null) as { participant_id?: unknown; operation_id?: unknown; action?: unknown } | null;
  const isId = (value: unknown): value is string => typeof value === "string" && UUID.test(value);
  if (!isId(body?.participant_id) || !isId(body.operation_id) || typeof body.action !== "string" || !Object.hasOwn(REMINDER_LOG_EVENTS, body.action)) {
    return NextResponse.json({ ok: false, message: "Registro de lembrete inválido." }, { status: 400 });
  }
  try {
    const result = await recordWhatsAppReminder(createSupabaseAdminClient(), { eventId: id, participantId: body.participant_id.toLowerCase(), operationId: body.operation_id.toLowerCase(), action: body.action as WhatsAppReminderAction, operatorId: admin.id, request });
    if (result === "not_found") return NextResponse.json({ ok: false, message: "Participante não encontrado neste Evento." }, { status: 404 });
    return NextResponse.json({ ok: true, message: result === "duplicate" ? "Registro já existente." : "Registro gravado." });
  } catch (error) {
    void logSystemError({ source: "api.admin.events.whatsapp_reminder.record", error, request, metadata: { event_id: id, participant_id: body.participant_id, action: body.action } });
    return NextResponse.json({ ok: false, message: "Não foi possível registrar. Tente novamente." }, { status: 500 });
  }
}
