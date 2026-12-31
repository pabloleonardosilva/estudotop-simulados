import "server-only";

import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getRequestContext } from "@/app/lib/server/auditLogger";
import { lastReminders, type ReminderHistory, type ReminderRecord, type WhatsAppReminderAction } from "@/lib/eventReminderHistory";
import { isReminderEligible } from "@/lib/eventWhatsAppReminder";
import { CONTACT_LOG_EVENTS } from "@/lib/server/eventParticipantContacts";
import { fetchAllPages } from "@/lib/server/supabasePagination";

// Sem tabela nova: o e-mail já tem simulado_event_reminder_recipients e o
// WhatsApp usa security_event_logs. O histórico depende desses registros:
// apagá-los faz o participante voltar a constar como não lembrado.
export const REMINDER_LOG_EVENTS: Record<WhatsAppReminderAction, string> = {
  opened: CONTACT_LOG_EVENTS.whatsapp,
  confirmed: "event_reminder_whatsapp_confirmed",
  skipped: "event_reminder_whatsapp_skipped",
  open_failed: "event_reminder_whatsapp_open_failed",
};
// Separa o lembrete do contato individual, que registra a mesma abertura.
const REMINDER_SOURCE = "event_reminder";
const UNIQUE_VIOLATION = "23505";

type EmailRow = { id: string; reminder_id: string; student_id: string; status: "sent" | "failed"; sent_at: string | null; created_at: string };
type LogRow = { id: string; event: string; actor_id: string | null; created_at: string; metadata: { student_id?: string; operation_id?: string } | null };

function loadEmailRows(supabase: SupabaseClient, eventId: string) {
  return fetchAllPages<EmailRow>((from, to) => supabase
    .from("simulado_event_reminder_recipients")
    .select("id,reminder_id,student_id,status,sent_at,created_at", { count: "exact" })
    .eq("event_id", eventId).order("id", { ascending: true }).range(from, to));
}

/** Último lembrete aceito pelo provedor, por aluno. */
export async function loadLastEmailReminders(supabase: SupabaseClient, eventId: string): Promise<Map<string, string>> {
  const last = new Map<string, string>();
  for (const row of await loadEmailRows(supabase, eventId)) {
    const at = row.sent_at || row.created_at;
    if (row.status === "sent" && Date.parse(at) > Date.parse(last.get(row.student_id) || "1970-01-01")) last.set(row.student_id, at);
  }
  return last;
}

// A ligação é pelo aluno: quem sai do Evento e volta mantém o histórico.
export async function loadReminderRecords(supabase: SupabaseClient, eventId: string, participants: Array<{ id: string; student_id: string }>): Promise<ReminderRecord[]> {
  const [emails, logs, batches] = await Promise.all([
    loadEmailRows(supabase, eventId),
    fetchAllPages<LogRow>((from, to) => supabase
      .from("security_event_logs")
      .select("id,event,actor_id,created_at,metadata", { count: "exact" })
      .in("event", Object.values(REMINDER_LOG_EVENTS))
      .eq("metadata->>source", REMINDER_SOURCE).eq("metadata->>event_id", eventId)
      .order("id", { ascending: true }).range(from, to)),
    fetchAllPages<{ id: string; triggered_by: string | null }>((from, to) => supabase
      .from("simulado_event_reminders")
      .select("id,triggered_by", { count: "exact" })
      .eq("event_id", eventId).order("id", { ascending: true }).range(from, to)),
  ]);

  const batchOperator = new Map(batches.map((batch) => [batch.id, batch.triggered_by]));
  const operatorIds = [...new Set([...batches.map((batch) => batch.triggered_by), ...logs.map((log) => log.actor_id)])].filter((id): id is string => Boolean(id));
  const { data: profiles, error } = operatorIds.length ? await supabase.from("profiles").select("id,full_name").in("id", operatorIds) : { data: [], error: null };
  if (error) throw new Error(error.message);
  const names = new Map((profiles || []).map((profile) => [profile.id as string, profile.full_name as string | null]));
  const participantOf = new Map(participants.map((participant) => [participant.student_id, participant.id]));
  const actions = new Map(Object.entries(REMINDER_LOG_EVENTS).map(([action, event]) => [event, action as WhatsAppReminderAction]));

  const records: ReminderRecord[] = [];
  for (const row of emails) {
    const participant_id = participantOf.get(row.student_id);
    if (participant_id) records.push({ id: row.id, participant_id, channel: "email", status: row.status, at: row.sent_at || row.created_at, operator: names.get(batchOperator.get(row.reminder_id) || "") || null, operation_id: null });
  }
  for (const row of logs) {
    const participant_id = participantOf.get(row.metadata?.student_id || "");
    const status = actions.get(row.event);
    if (participant_id && status) records.push({ id: row.id, participant_id, channel: "whatsapp", status, at: row.created_at, operator: names.get(row.actor_id || "") || null, operation_id: row.metadata?.operation_id || null });
  }
  return records.sort((a, b) => Date.parse(b.at) - Date.parse(a.at) || a.id.localeCompare(b.id));
}

export async function loadReminderHistory(supabase: SupabaseClient, eventId: string): Promise<ReminderHistory> {
  type Row = { id: string; student_id: string; students: { email: string | null; status: string | null } | Array<{ email: string | null; status: string | null }> | null };
  const rows = await fetchAllPages<Row>((from, to) => supabase
    .from("simulado_event_participants")
    .select("id,student_id,students:student_id(email,status)", { count: "exact" })
    .eq("event_id", eventId).order("id", { ascending: true }).range(from, to) as unknown as PromiseLike<{ data: Row[] | null; error: { message: string } | null; count: number | null }>);
  return {
    registered_count: rows.length,
    email_eligible_ids: rows.filter((row) => isReminderEligible(Array.isArray(row.students) ? row.students[0] : row.students)).map((row) => row.id),
    records: await loadReminderRecords(supabase, eventId, rows),
    generated_at: new Date().toISOString(),
  };
}

export function lastReminderAt(records: ReminderRecord[], channel: ReminderRecord["channel"]) {
  const last = lastReminders(records, channel);
  return (participantId: string) => last.get(participantId)?.at ?? null;
}

// Um registro por operação, participante e ação: o id é derivado deles, então
// clique duplo, nova tentativa e requisições simultâneas colidem na chave
// primária em vez de duplicar.
function recordId(parts: string[]) {
  const hex = createHash("sha256").update(JSON.stringify(parts)).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-8${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

export async function recordWhatsAppReminder(supabase: SupabaseClient, input: { eventId: string; participantId: string; operationId: string; action: WhatsAppReminderAction; operatorId: string; request: Request }): Promise<"recorded" | "duplicate" | "not_found"> {
  const { eventId, participantId, operationId, action, operatorId, request } = input;
  const { data: participant, error: participantError } = await supabase
    .from("simulado_event_participants").select("id,student_id").eq("id", participantId).eq("event_id", eventId).maybeSingle();
  if (participantError) throw new Error(participantError.message);
  if (!participant) return "not_found";

  // Gravação direta, e não logSecurityEvent: aqui a falha precisa chegar ao operador.
  const { error } = await supabase.from("security_event_logs").insert({
    id: recordId([eventId, participantId, operationId, action]),
    event: REMINDER_LOG_EVENTS[action],
    severity: action === "open_failed" ? "warning" : "info",
    actor_type: "admin",
    actor_id: operatorId,
    resource_type: "simulado_event_participants",
    resource_id: participantId,
    metadata: { event_id: eventId, student_id: participant.student_id, operation_id: operationId, channel: "whatsapp", source: REMINDER_SOURCE, outcome: action === "opened" ? "conversation_opened" : action === "confirmed" ? "confirmed_by_operator" : action },
    ...getRequestContext(request),
  });
  if (error?.code === UNIQUE_VIOLATION) return "duplicate";
  if (error) throw new Error(error.message);
  return "recorded";
}
