import "server-only";

import { createHash } from "node:crypto";
import { Resend } from "resend";
import type { SupabaseClient } from "@supabase/supabase-js";
import { shell } from "@/app/lib/email/jornadaEmailTemplates";
import { logSecurityEvent } from "@/app/lib/server/auditLogger";
import { buildEventContacts, contactBlockReason, countEventContacts, type ContactAttempt, type ContactParticipantSource, type ContactResult } from "@/lib/eventParticipantContacts";
import { fetchAllPages } from "@/lib/server/supabasePagination";

const FROM_EMAIL = "EstudoTOP <estudotop@estudotop.com.br>";
const REPLY_TO_EMAIL = "estudotop@estudotop.com.br";
const RESULT_CHUNK = 100;
const PARTICIPANT_RESOURCE = "simulado_event_participants";
const HOUR_MS = 60 * 60 * 1000;

export const MAX_EMAILS_PER_OPERATOR_HOUR = 60;
export const MAX_EMAILS_PER_PARTICIPANT_DAY = 5;

// Auditoria em security_event_logs: system_activity_logs só aceita os atores
// admin/student/system e descartaria em silêncio os contatos do professor.
export const CONTACT_LOG_EVENTS = {
  accepted: "event_contact_email_accepted",
  failed: "event_contact_email_failed",
  whatsapp: "event_contact_whatsapp_opened",
} as const;

type StudentRow = { name: string | null; email: string | null; phone: string | null; status: string | null };
type ParticipantRow = Omit<ContactParticipantSource, "student"> & { students: StudentRow | StudentRow[] | null };
const one = <T,>(value: T | T[] | null | undefined): T | null => (Array.isArray(value) ? value[0] : value) ?? null;

export async function loadEventContacts(supabase: SupabaseClient, eventId: string) {
  const [participantRows, attempts] = await Promise.all([
    fetchAllPages<ParticipantRow>((from, to) => supabase
      .from("simulado_event_participants")
      .select("id,student_id,joined_at,source,representative_attempt_id,students:student_id(name,email,phone,status)", { count: "exact" })
      .eq("event_id", eventId).order("id", { ascending: true }).range(from, to) as unknown as PromiseLike<{ data: ParticipantRow[] | null; error: { message: string } | null; count: number | null }>),
    fetchAllPages<ContactAttempt>((from, to) => supabase
      .from("simulado_attempts")
      .select("id,student_id,event_participant_id,status,attempt_number,started_at,submitted_at,disqualification_reason,is_preview", { count: "exact" })
      .eq("event_id", eventId).order("id", { ascending: true }).range(from, to)),
  ]);

  // Em blocos: uma lista única de milhares de ids estouraria o tamanho da URL.
  const completedIds = attempts.filter((attempt) => attempt.status === "completed" && !attempt.is_preview).map((attempt) => attempt.id);
  const chunks = Array.from({ length: Math.ceil(completedIds.length / RESULT_CHUNK) }, (_, index) => completedIds.slice(index * RESULT_CHUNK, (index + 1) * RESULT_CHUNK));
  const results = (await Promise.all(chunks.map((ids) => fetchAllPages<ContactResult>((from, to) => supabase
    .from("simulado_results")
    .select("attempt_id,display_score,display_percentage,percentage", { count: "exact" })
    .in("attempt_id", ids).order("id", { ascending: true }).range(from, to))))).flat();

  const contacts = buildEventContacts(participantRows.map(({ students, ...row }) => ({ ...row, student: one(students) })), attempts, results);
  return { contacts, counts: countEventContacts(contacts) };
}

export type ContactTarget = { participantId: string; eventId: string; eventName: string; student: StudentRow | null };

// O destinatário vem sempre daqui: participante + Evento conferidos no banco.
export async function loadContactTarget(supabase: SupabaseClient, eventId: string, participantId: string): Promise<ContactTarget | null> {
  const { data, error } = await supabase
    .from("simulado_event_participants")
    .select("id,students:student_id(name,email,phone,status),simulado_events:event_id(name)")
    .eq("id", participantId)
    .eq("event_id", eventId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const event = one(data.simulado_events as unknown as { name: string } | { name: string }[] | null);
  return { participantId, eventId, eventName: event?.name || "Evento", student: one(data.students as unknown as StudentRow | StudentRow[] | null) };
}

type Operator = { id: string; role: "admin" | "professor" };

export function logContact(event: string, target: ContactTarget, operator: Operator, request: Request, metadata: Record<string, unknown>) {
  return logSecurityEvent({
    request,
    event,
    actorType: operator.role,
    actorId: operator.id,
    severity: event === CONTACT_LOG_EVENTS.failed ? "warning" : "info",
    resourceType: PARTICIPANT_RESOURCE,
    resourceId: target.participantId,
    metadata: { event_id: target.eventId, ...metadata },
  });
}

function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#039;");
}

// O shell institucional é compartilhado com e-mails automáticos e não muda. Só
// o rodapé desta mensagem é trocado; o "</p>" impede casar com texto digitado,
// que chega sempre escapado.
const AUTOMATIC_FOOTER = "Mensagem automática da plataforma EstudoTOP Simulados.</p>";

export function contactEmailTemplate(input: { subject: string; message: string; eventName: string }) {
  const footer = `Mensagem enviada pela equipe EstudoTOP sobre o Evento ${input.eventName}.`;
  return {
    html: shell(input.subject, input.subject, `<div style="font-size:15px;line-height:1.7;color:#334155;">${escapeHtml(input.message).replaceAll("\n", "<br />")}</div>`)
      .replace(AUTOMATIC_FOOTER, () => `${escapeHtml(footer)}</p>`),
    text: `${input.message}\n\n—\n${footer}`,
  };
}

export type SendContactResult = { ok: true } | { ok: false; status: number; message: string };

const DUPLICATE_MESSAGE = "Esta mesma mensagem já foi enviada a este aluno nas últimas 24 horas.";

export async function sendContactEmail(supabase: SupabaseClient, params: { target: ContactTarget; operator: Operator; subject: string; message: string; request: Request }): Promise<SendContactResult> {
  const { target, operator, subject, message, request } = params;
  const blocked = contactBlockReason("email", target.student);
  if (blocked) return { ok: false, status: 422, message: blocked };
  const to = (target.student?.email as string).trim();

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return { ok: false, status: 503, message: "O serviço de e-mail não está configurado." };

  const now = Date.now();
  const [{ data: recent, error: recentError }, { count: operatorCount, error: operatorError }] = await Promise.all([
    supabase.from("security_event_logs").select("metadata")
      .eq("resource_type", PARTICIPANT_RESOURCE).eq("resource_id", target.participantId)
      .eq("event", CONTACT_LOG_EVENTS.accepted).gte("created_at", new Date(now - 24 * HOUR_MS).toISOString()),
    supabase.from("security_event_logs").select("id", { count: "exact", head: true })
      .eq("actor_id", operator.id).in("event", [CONTACT_LOG_EVENTS.accepted, CONTACT_LOG_EVENTS.failed])
      .gte("created_at", new Date(now - HOUR_MS).toISOString()),
  ]);
  // Sem conseguir conferir os limites, não envia.
  if (recentError || operatorError) return { ok: false, status: 503, message: "Não foi possível validar o envio agora. Tente novamente." };

  const fingerprint = createHash("sha256").update(JSON.stringify([target.eventId, target.participantId, to, subject, message])).digest("hex");
  const previous = (recent || []) as Array<{ metadata: { fingerprint?: string } | null }>;
  if (previous.some((row) => row.metadata?.fingerprint === fingerprint)) return { ok: false, status: 409, message: DUPLICATE_MESSAGE };
  if (previous.length >= MAX_EMAILS_PER_PARTICIPANT_DAY) return { ok: false, status: 429, message: "Limite diário de e-mails para este aluno atingido. Tente novamente amanhã." };
  if ((operatorCount || 0) >= MAX_EMAILS_PER_OPERATOR_HOUR) return { ok: false, status: 429, message: "Limite de envios por hora atingido. Aguarde antes de enviar novos e-mails." };

  let failure: { name: string; status: number; message: string } | null = null;
  try {
    // A chave de idempotência do Resend (24 h) cobre o que o log não alcança:
    // duas requisições simultâneas e nova tentativa após resposta perdida.
    const { error } = await new Resend(apiKey).emails.send(
      { from: FROM_EMAIL, replyTo: REPLY_TO_EMAIL, to, subject, ...contactEmailTemplate({ subject, message, eventName: target.eventName }) },
      { idempotencyKey: `event-contact/${fingerprint}` },
    );
    if (error) failure = describeProviderError(error.name);
  } catch {
    failure = describeProviderError("application_error");
  }

  await logContact(failure ? CONTACT_LOG_EVENTS.failed : CONTACT_LOG_EVENTS.accepted, target, operator, request, {
    channel: "email",
    outcome: failure ? "failed" : "accepted_by_provider",
    fingerprint,
    ...(failure ? { provider_error: failure.name } : {}),
  });
  return failure ? { ok: false, status: failure.status, message: failure.message } : { ok: true };
}

function describeProviderError(name: string) {
  if (name === "concurrent_idempotent_requests") return { name, status: 409, message: "Este e-mail já está sendo enviado. Aguarde alguns instantes." };
  if (name === "invalid_idempotent_request") return { name, status: 409, message: DUPLICATE_MESSAGE };
  if (["rate_limit_exceeded", "daily_quota_exceeded", "monthly_quota_exceeded"].includes(name)) return { name, status: 503, message: "O provedor de e-mail atingiu o limite de envios. Tente novamente mais tarde." };
  if (name === "application_error" || name === "internal_server_error") return { name, status: 502, message: "Não foi possível confirmar o envio com o provedor. Tente novamente sem alterar o texto: a mesma mensagem não será enviada duas vezes." };
  return { name, status: 502, message: "O provedor de e-mail recusou o envio. Nenhuma mensagem foi enviada." };
}
