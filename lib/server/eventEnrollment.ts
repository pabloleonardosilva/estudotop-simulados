import "server-only";

import { createHash, randomUUID } from "node:crypto";
import { Resend } from "resend";
import type { SupabaseClient } from "@supabase/supabase-js";
import { eventEnrollmentPlainText, eventEnrollmentTemplate } from "@/lib/email/studentRegistrationTemplates";
import { addHours, deriveEventFirstAccessToken, hashEmailActionToken } from "@/lib/security/registrationTokens";
import { getPublicAppUrl } from "@/lib/server/publicAppUrl";
import { FROM_EMAIL, REPLY_TO_EMAIL, sendFirstAccessEmail } from "@/app/lib/server/sendFirstAccessEmail";
import { logSecurityEvent, logSystemError } from "@/app/lib/server/auditLogger";

const FIRST_ACCESS_EXPIRATION_HOURS = 72;
const MIN_LINK_VALIDITY_MS = 3_600_000;
const RESEND_COOLDOWN_MS = 60_000;
const MAX_SENDS_PER_HOUR = 5;
const SEND_ATTEMPTS = 2;
export const EVENT_FIRST_ACCESS_SOURCE = "event_enrollment";
export const JORNADA_FIRST_ACCESS_SOURCE = "jornada_enrollment";
const RESOURCE = "simulado_event_participants";
const SENT = "event_enrollment_email_sent";
const FAILED = "event_enrollment_email_failed";
const PENDING = "event_enrollment_email_pending";
const LINK_SENT = "event_first_access_link_sent";
const LINK_FAILED = "event_first_access_link_failed";

/**
 * Cria o vínculo uma única vez. `participantId` só vem preenchido para quem de fato
 * inseriu a linha (índice único event_id + student_id): em chamadas simultâneas, apenas
 * uma delas envia a confirmação.
 */
export async function enrollStudentInEvent(supabase: SupabaseClient, input: { eventId: string; studentId: string; source: "public_link" | "registration" }) {
  const { data, error } = await supabase
    .from("simulado_event_participants")
    .upsert({ event_id: input.eventId, student_id: input.studentId, source: input.source }, { onConflict: "event_id,student_id", ignoreDuplicates: true })
    .select("id")
    .maybeSingle();
  return { participantId: (data?.id as string | undefined) ?? null, error };
}

/** Inscrição criada no cadastro: a confirmação só é enviada depois que a senha for definida. */
export function deferEnrollmentConfirmation(participantId: string, studentId: string, request?: Request) {
  return logSecurityEvent({ event: PENDING, actorType: "system", actorId: studentId, resourceType: RESOURCE, resourceId: participantId, severity: "info", request });
}

/**
 * Confirmação adiada ou que falhou e nunca foi aceita pelo provedor. Inscrições sem
 * nenhum registro são anteriores a este controle e nunca recebem e-mail retroativo.
 */
export async function isEnrollmentConfirmationPending(supabase: SupabaseClient, participantId: string) {
  const { data } = await supabase
    .from("security_event_logs")
    .select("event")
    .eq("resource_type", RESOURCE)
    .eq("resource_id", participantId)
    .in("event", [SENT, FAILED, PENDING])
    .order("created_at", { ascending: false })
    .limit(50);
  return Boolean(data?.length) && !data!.some((row) => row.event === SENT);
}

/** Espera e limite por aluno, somando todos os Eventos, tentativas com falha inclusive. */
async function canSendAgain(supabase: SupabaseClient, studentId: string) {
  const { data, error } = await supabase
    .from("security_event_logs")
    .select("created_at")
    .eq("actor_id", studentId)
    .in("event", [SENT, FAILED, PENDING, LINK_SENT, LINK_FAILED])
    .gt("created_at", new Date(Date.now() - 3_600_000).toISOString())
    .order("created_at", { ascending: false })
    .limit(MAX_SENDS_PER_HOUR);
  if (error || !data || data.length >= MAX_SENDS_PER_HOUR) return false;
  return !data.some((row) => Date.now() - new Date(row.created_at).getTime() < RESEND_COOLDOWN_MS);
}

export type FirstAccessLink = { token: string; expiresAt: string };

/**
 * Devolve o link de primeira senha de Eventos e matrículas em Jornadas: o mesmo, com a validade original,
 * enquanto estiver válido; senão, um novo. Nunca invalida links existentes, pois o pedido
 * pode partir de terceiros. Ao definir a senha, todos são encerrados juntos.
 */
export async function getFirstAccessLink(supabase: SupabaseClient, student: { id: string; name: string | null; email: string }, metadata: { source: string } & Record<string, string>): Promise<FirstAccessLink> {
  const { data: current, error } = await supabase
    .from("student_registration_confirmations")
    .select("id,token_hash,expires_at")
    .eq("user_id", student.id)
    .eq("purpose", "first_access")
    .is("used_at", null)
    .gt("expires_at", new Date(Date.now() + MIN_LINK_VALIDITY_MS).toISOString())
    .order("expires_at", { ascending: false });
  if (error) throw new Error("EVENT_ENROLLMENT_LINK_LOOKUP_FAILED");
  for (const row of current || []) {
    const token = deriveEventFirstAccessToken(row.id);
    if (hashEmailActionToken(token) === row.token_hash) return { token, expiresAt: row.expires_at };
  }

  const id = randomUUID();
  const token = deriveEventFirstAccessToken(id);
  const expiresAt = addHours(FIRST_ACCESS_EXPIRATION_HOURS);
  const { error: insertError } = await supabase.from("student_registration_confirmations").insert({
    id,
    purpose: "first_access",
    user_id: student.id,
    full_name: student.name,
    email: student.email,
    token_hash: hashEmailActionToken(token),
    expires_at: expiresAt,
    metadata,
  });
  if (insertError) throw new Error("EVENT_ENROLLMENT_LINK_CREATION_FAILED");
  return { token, expiresAt };
}

const dateLabel = (value: string) =>
  new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeStyle: "short", timeZone: "America/Sao_Paulo" }).format(new Date(value));

export const validityLabel = (expiresAt: string) => `até ${dateLabel(expiresAt)} (horário de Brasília)`;

/** Modelo padrão da confirmação. Dados do Simulado que não existem não são exibidos. */
export async function buildEnrollmentEmail(supabase: SupabaseClient, input: { eventId: string; studentName: string | null; firstAccessToken: string | null; linkExpiresAt?: string; purchasedProduct?: string }) {
  const { data: event, error } = await supabase.from("simulado_events").select("name,public_slug,starts_at,ends_at,simulado_id").eq("id", input.eventId).maybeSingle();
  if (error || !event) throw new Error("EVENT_ENROLLMENT_EVENT_UNAVAILABLE");

  const [{ data: simulado }, { data: questions }] = event.simulado_id
    ? await Promise.all([
        supabase.from("simulados").select("question_count,time_limit_minutes").eq("id", event.simulado_id).maybeSingle(),
        supabase.from("simulado_questions").select("id").eq("simulado_id", event.simulado_id),
      ])
    : [{ data: null }, { data: null }];

  const appUrl = getPublicAppUrl();
  const slug = encodeURIComponent(event.public_slug);
  const props = {
    studentName: input.studentName?.trim() || "aluno",
    eventName: event.name as string,
    startsAtLabel: dateLabel(event.starts_at),
    endsAtLabel: dateLabel(event.ends_at),
    questionCount: questions?.length || simulado?.question_count || null,
    // Ausência de limite é uma configuração real do Simulado; sem Simulado, não há duração.
    timeLimitMinutes: simulado ? (simulado.time_limit_minutes as number | null) : undefined,
    needsPassword: Boolean(input.firstAccessToken),
    ctaUrl: input.firstAccessToken
      ? `${appUrl}/primeiro-acesso?token=${encodeURIComponent(input.firstAccessToken)}`
      : `${appUrl}/login?event=${slug}&participante=1`,
    eventUrl: `${appUrl}/evento/${slug}`,
    linkValidity: input.linkExpiresAt ? validityLabel(input.linkExpiresAt) : `por ${FIRST_ACCESS_EXPIRATION_HOURS} horas`,
    purchasedProduct: input.purchasedProduct,
  };
  return {
    subject: `Inscrição confirmada — ${props.eventName.replace(/\s+/g, " ").trim()}`,
    html: eventEnrollmentTemplate(props),
    text: eventEnrollmentPlainText(props),
  };
}

/**
 * Envia a confirmação de uma inscrição já criada. Nunca lança e nunca desfaz o vínculo:
 * `true` significa aceitação pelo provedor, não entrega na caixa de entrada.
 */
export async function sendEnrollmentConfirmation(supabase: SupabaseClient, participantId: string, request?: Request): Promise<boolean> {
  let studentId: string | null = null;
  try {
    const { data: participant } = await supabase.from("simulado_event_participants").select("event_id,student_id").eq("id", participantId).maybeSingle();
    if (!participant) throw new Error("EVENT_ENROLLMENT_NOT_FOUND");
    studentId = participant.student_id;
    const [{ data: student }, { data: profile }] = await Promise.all([
      supabase.from("students").select("id,name,email").eq("id", participant.student_id).maybeSingle(),
      supabase.from("profiles").select("must_change_password").eq("id", participant.student_id).maybeSingle(),
    ]);
    if (!student?.email || !profile) throw new Error("EVENT_ENROLLMENT_ACCOUNT_UNAVAILABLE");
    const resendApiKey = process.env.RESEND_API_KEY;
    if (!resendApiKey) throw new Error("RESEND_API_KEY_NOT_CONFIGURED");

    const link = profile.must_change_password ? await getFirstAccessLink(supabase, student, { source: EVENT_FIRST_ACCESS_SOURCE, event_id: participant.event_id }) : null;

    const email = await buildEnrollmentEmail(supabase, { eventId: participant.event_id, studentName: student.name, firstAccessToken: link?.token ?? null, linkExpiresAt: link?.expiresAt });
    // Mesma inscrição e mesmo conteúdo = mesma chave: a repetição após resposta perdida
    // não gera uma segunda mensagem no provedor.
    const idempotencyKey = `event-enrollment-${participantId}-${createHash("sha256").update(email.html).digest("hex").slice(0, 16)}`;
    const resend = new Resend(resendApiKey);
    let providerError: unknown = null;
    for (let attempt = 0; attempt < SEND_ATTEMPTS; attempt += 1) {
      try {
        providerError = (await resend.emails.send({ from: FROM_EMAIL, replyTo: REPLY_TO_EMAIL, to: student.email, ...email }, { idempotencyKey })).error;
      } catch (error) {
        providerError = error;
      }
      if (!providerError) break;
    }
    if (providerError) throw new Error("EVENT_ENROLLMENT_EMAIL_REJECTED");

    await logSecurityEvent({ event: SENT, actorType: "system", actorId: student.id, resourceType: RESOURCE, resourceId: participantId, severity: "info", metadata: { event_id: participant.event_id, variant: link ? "first_access" : "login" }, request });
    return true;
  } catch (error) {
    await logSecurityEvent({ event: FAILED, actorType: "system", actorId: studentId, resourceType: RESOURCE, resourceId: participantId, severity: "error", request });
    await logSystemError({ source: "event_enrollment.confirmation_email", error, request, metadata: { participant_id: participantId } });
    return false;
  }
}

/** Conclui a confirmação adiada do cadastro, se ainda não foi enviada. */
export async function sendDeferredEnrollmentConfirmation(supabase: SupabaseClient, input: { eventId: string; studentId: string }, request?: Request) {
  const { data: participant } = await supabase.from("simulado_event_participants").select("id").eq("event_id", input.eventId).eq("student_id", input.studentId).maybeSingle();
  if (participant && await isEnrollmentConfirmationPending(supabase, participant.id)) await sendEnrollmentConfirmation(supabase, participant.id, request);
}

/**
 * Novo pedido público de quem já está inscrito: recupera a confirmação que falhou ou, para
 * quem ainda não tem senha, reenvia o link. Sujeito à espera e ao limite por hora.
 */
export async function resendEnrollmentInstructions(supabase: SupabaseClient, input: { eventId: string; studentId: string; needsPassword: boolean }, request?: Request) {
  const { data: participant } = await supabase.from("simulado_event_participants").select("id,access_status,joined_at").eq("event_id", input.eventId).eq("student_id", input.studentId).maybeSingle();
  if (participant?.access_status !== "active") return;
  const pending = await isEnrollmentConfirmationPending(supabase, participant.id);
  // Recém-inscrito sem falha registrada: a primeira mensagem ainda está a caminho.
  if (!pending && (!input.needsPassword || Date.now() - new Date(participant.joined_at).getTime() < RESEND_COOLDOWN_MS)) return;
  if (!await canSendAgain(supabase, input.studentId)) return;
  if (pending) {
    await sendEnrollmentConfirmation(supabase, participant.id, request);
    return;
  }

  const log = { actorType: "system", actorId: input.studentId, resourceType: RESOURCE, resourceId: participant.id as string, request };
  try {
    const { data: student } = await supabase.from("students").select("id,name,email").eq("id", input.studentId).maybeSingle();
    if (!student?.email) throw new Error("EVENT_ENROLLMENT_ACCOUNT_UNAVAILABLE");
    const link = await getFirstAccessLink(supabase, student, { source: EVENT_FIRST_ACCESS_SOURCE, event_id: input.eventId });
    // A chave muda a cada minuto: pedidos simultâneos geram uma mensagem e um novo pedido legítimo, outra.
    const idempotencyKey = `event-first-access-${input.studentId}-${Math.floor(Date.now() / RESEND_COOLDOWN_MS)}`;
    await sendFirstAccessEmail(input.studentId, undefined, { issuedLink: { token: link.token, validity: validityLabel(link.expiresAt), idempotencyKey } });
    await logSecurityEvent({ ...log, event: LINK_SENT, severity: "info" });
  } catch (error) {
    await logSecurityEvent({ ...log, event: LINK_FAILED, severity: "error" });
    await logSystemError({ source: "event_enrollment.first_access_link", error, request, metadata: { participant_id: participant.id } });
  }
}
