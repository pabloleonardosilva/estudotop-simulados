import { after, NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/server/supabaseAdmin";
import { eventAcceptsEntries, getEventBySlug, effectiveEventStatus } from "@/lib/server/simuladoEvents";
import { generateSecureToken, hashEmailActionToken } from "@/lib/security/registrationTokens";
import { verifyRecaptchaToken } from "@/lib/server/recaptcha";
import { getPublicAppUrl } from "@/lib/server/publicAppUrl";
import { Resend } from "resend";
import { getStudentFromRequest } from "@/lib/server/supabaseStudentAuth";
import { logSecurityEvent } from "@/lib/logging/security-log";
import { eventContinueRegistrationPlainText, eventContinueRegistrationTemplate } from "@/lib/email/studentRegistrationTemplates";
import { startOrTouchEventRegistrationAttempt } from "@/lib/server/studentRegistrationAttemptService";
import { enrollStudentInEvent, resendEnrollmentInstructions, sendEnrollmentConfirmation } from "@/lib/server/eventEnrollment";

const RECAPTCHA_ACTION = "event_join_request";
const RESEND_COOLDOWN_MS = 60_000;
// Resposta pública única: não revela se o e-mail tem conta, senha ou inscrição.
// O envio ocorre depois da resposta; por isso ela não afirma que o e-mail foi enviado e o
// resultado do provedor só aparece nos registros internos.
const CONFIRMATION_MESSAGE = "Se a mensagem não chegar em alguns minutos, solicite novamente e use o link da mensagem mais recente.";
const UNAVAILABLE_MESSAGE = "Não foi possível concluir seu pedido agora. Tente novamente em instantes.";
// Iguala o tempo de resposta entre as situações cadastrais.
const MIN_RESPONSE_MS = 1_200;

const confirmationAccepted = () => NextResponse.json({ ok: true, state: "confirmation_pending", message: CONFIRMATION_MESSAGE });
const unavailable = () => NextResponse.json({ ok: false, message: UNAVAILABLE_MESSAGE }, { status: 500 });

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { data: event } = await getEventBySlug(slug);
  if (!event) return NextResponse.json({ ok: false, message: "Evento não encontrado." }, { status: 404 });
  const supabase = createSupabaseAdminClient();
  const { data: teachers } = await supabase.from("simulado_event_professors").select("professors:professor_id(name)").eq("event_id", event.id);
  return NextResponse.json({ ok: true, message: "Evento carregado.", event: { id: event.id, name: event.name, status: effectiveEventStatus(event), starts_at: event.starts_at, ends_at: event.ends_at, teachers: (teachers || []).map((row) => row.professors).filter(Boolean) } });
}

// Conta ativa: o vínculo nasce aqui, sem token e sem login. Informar um e-mail nunca
// altera senha: o link de primeira senha só chega à caixa de entrada do titular.
async function enrollActiveStudent(request: Request, supabase: ReturnType<typeof createSupabaseAdminClient>, eventId: string, studentId: string, needsPassword: boolean) {
  const enrollment = await enrollStudentInEvent(supabase, { eventId, studentId, source: "public_link" });
  if (enrollment.error) return unavailable();
  const participantId = enrollment.participantId;
  after(async () => {
    if (participantId) await sendEnrollmentConfirmation(supabase, participantId, request);
    else await resendEnrollmentInstructions(supabase, { eventId, studentId, needsPassword }, request);
  });
  return confirmationAccepted();
}

export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  const startedAt = Date.now();
  const response = await requestEnrollment(request, context);
  if (response.ok) await new Promise((resolve) => setTimeout(resolve, Math.max(0, MIN_RESPONSE_MS - (Date.now() - startedAt))));
  return response;
}

async function requestEnrollment(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const body = await request.json().catch(() => null) as { email?: unknown; captcha_token?: unknown } | null;
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ ok: false, message: "Informe um e-mail válido." }, { status: 400 });
  const captchaToken = typeof body?.captcha_token === "string" ? body.captcha_token : "";
  const captcha = await verifyRecaptchaToken(captchaToken, RECAPTCHA_ACTION, { minScore: 0.3 });
  if (!captcha.ok) {
    void logSecurityEvent({
      request,
      eventType: "event_join_recaptcha_rejected",
      actorType: "system",
      riskLevel: "medium",
      blocked: true,
      reason: captcha.reason,
      metadata: captcha.reason === "recaptcha_rejected" ? captcha.diagnostics : {},
    });
    return NextResponse.json({ ok: false, message: "Não foi possível validar o envio. Tente novamente." }, { status: 400 });
  }
  void logSecurityEvent({
    request,
    eventType: "event_join_recaptcha_accepted",
    actorType: "system",
    riskLevel: "low",
    blocked: false,
    metadata: captcha.diagnostics,
  });
  const { data: event } = await getEventBySlug(slug);
  if (!event) return NextResponse.json({ ok: false, message: "Evento não encontrado." }, { status: 404 });
  if (!eventAcceptsEntries(event) && effectiveEventStatus(event) !== "scheduled") return NextResponse.json({ ok: false, code: "EVENT_REGISTRATION_CLOSED", message: "O período de inscrições deste Evento foi encerrado." }, { status: 409 });
  const resendApiKey = process.env.RESEND_API_KEY;
  if (!resendApiKey) return NextResponse.json({ ok: false, message: "Não foi possível enviar a confirmação agora." }, { status: 503 });
  let publicAppUrl = "";
  try { publicAppUrl = getPublicAppUrl(); } catch { return NextResponse.json({ ok: false, message: "Não foi possível enviar a confirmação agora." }, { status: 503 }); }
  const supabase = createSupabaseAdminClient();
  const { data: account, error: accountError } = await supabase.from("students").select("id,status").eq("email", email).maybeSingle();
  if (accountError) return unavailable();
  if (account?.status === "active") {
    const { data: profile, error: profileError } = await supabase.from("profiles").select("is_active,must_change_password").eq("id", account.id).maybeSingle();
    if (profileError) return unavailable();
    if (profile && (profile.is_active || profile.must_change_password)) return enrollActiveStudent(request, supabase, event.id, account.id, profile.must_change_password === true);
  }

  // Sem conta, ou conta que não pode ser vinculada diretamente (pendente, inativa,
  // bloqueada): segue a confirmação por link, onde as restrições são informadas em
  // particular ao titular do e-mail.
  const now = new Date().toISOString();
  const { data: pendingIntent, error: pendingIntentError } = await supabase.from("simulado_event_join_intents").select("id,token_hash,expires_at,created_at").eq("event_id", event.id).eq("email", email).is("consumed_at", null).maybeSingle();
  if (pendingIntentError) return unavailable();
  const recentIntent = pendingIntent && pendingIntent.expires_at > now ? pendingIntent : null;
  if (recentIntent) {
    const elapsedMs = Date.now() - new Date(recentIntent.created_at).getTime();
    if (elapsedMs < RESEND_COOLDOWN_MS) return confirmationAccepted();
  }
  const token = generateSecureToken();
  const tokenHash = hashEmailActionToken(token);
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const issuedAt = new Date().toISOString();
  const confirmationUrl = `${publicAppUrl}/evento/${encodeURIComponent(slug)}?token=${encodeURIComponent(token)}`;
  // A intent é gravada ANTES do envio — nunca depois. Se o token só existisse
  // no banco após a resposta do Resend, um e-mail entregue muito rápido
  // (ou verificado automaticamente por um scanner de segurança do provedor de
  // e-mail do destinatário) poderia levar o destinatário a clicar no link
  // antes do INSERT terminar, fazendo /confirm rejeitar um token válido como
  // "inválido ou expirado". Gravar antes elimina essa corrida.
  let intentId = "";
  if (pendingIntent) {
    const { data: replacedIntent, error: replaceError } = await supabase.from("simulado_event_join_intents").update({ token_hash: tokenHash, expires_at: expiresAt, created_at: issuedAt }).eq("id", pendingIntent.id).eq("token_hash", pendingIntent.token_hash).is("consumed_at", null).select("id").maybeSingle();
    if (replaceError) {
      void logSecurityEvent({ request, eventType: "event_join_intent_replace_failed", actorType: "system", riskLevel: "medium", blocked: true, reason: "update_failed", metadata: { event_id: event.id, intent_id: pendingIntent.id } });
      return unavailable();
    }
    if (!replacedIntent) {
      void logSecurityEvent({ request, eventType: "event_join_intent_replace_conflict", actorType: "system", riskLevel: "low", blocked: true, reason: "state_changed", metadata: { event_id: event.id, intent_id: pendingIntent.id } });
      return confirmationAccepted();
    }
    intentId = replacedIntent.id;
    void logSecurityEvent({ request, eventType: "event_join_intent_replaced", actorType: "system", riskLevel: "low", blocked: false, metadata: { event_id: event.id, intent_id: pendingIntent.id } });
  } else {
    const { data: insertedIntent, error: insertError } = await supabase.from("simulado_event_join_intents").insert({ event_id: event.id, email, token_hash: tokenHash, expires_at: expiresAt }).select("id").single();
    if (insertError) {
      if (insertError.code === "23505") return confirmationAccepted();
      return unavailable();
    }
    intentId = insertedIntent.id;
  }
  after(async () => {
    let emailError: unknown = null;
    try {
      const sendResult = await new Resend(resendApiKey).emails.send({
        from: "EstudoTOP <estudotop@estudotop.com.br>", replyTo: "estudotop@estudotop.com.br", to: email,
        subject: `Continue sua inscrição — ${event.name}`,
        html: eventContinueRegistrationTemplate({ eventName: event.name, continueUrl: confirmationUrl }),
        text: eventContinueRegistrationPlainText({ eventName: event.name, continueUrl: confirmationUrl }),
      });
      emailError = sendResult.error;
    } catch {
      await logSecurityEvent({ request, eventType: "event_join_intent_send_failed", actorType: "system", riskLevel: "high", blocked: false, reason: "ambiguous_provider_failure", metadata: { event_id: event.id, intent_id: intentId } });
      return;
    }
    if (emailError) {
      await logSecurityEvent({ request, eventType: "event_join_intent_send_failed", actorType: "system", riskLevel: "medium", blocked: false, reason: "provider_rejected", metadata: { event_id: event.id, intent_id: intentId } });
      if (pendingIntent) {
        const { data: rolledBackIntent, error: rollbackError } = await supabase.from("simulado_event_join_intents").update({ token_hash: pendingIntent.token_hash, expires_at: pendingIntent.expires_at, created_at: pendingIntent.created_at }).eq("id", pendingIntent.id).eq("token_hash", tokenHash).is("consumed_at", null).select("id").maybeSingle();
        if (rollbackError || !rolledBackIntent) {
          await logSecurityEvent({ request, eventType: "event_join_intent_rollback_failed", actorType: "system", riskLevel: "critical", blocked: true, reason: rollbackError ? "update_failed" : "state_changed", metadata: { event_id: event.id, intent_id: pendingIntent.id } });
        } else {
          await logSecurityEvent({ request, eventType: "event_join_intent_rollback_success", actorType: "system", riskLevel: "low", blocked: false, metadata: { event_id: event.id, intent_id: pendingIntent.id } });
        }
      } else {
        const { error: invalidationError } = await supabase.from("simulado_event_join_intents").update({ expires_at: new Date(Date.now() - 1000).toISOString() }).eq("id", intentId).eq("token_hash", tokenHash).is("consumed_at", null);
        if (invalidationError) await logSecurityEvent({ request, eventType: "event_join_intent_invalidation_failed", actorType: "system", riskLevel: "high", blocked: true, reason: "email_delivery_failed", metadata: { event_id: event.id, intent_id: intentId } });
      }
      return;
    }

    // Tentativa de cadastro incompleto (Configurações → "Tentativas de
    // cadastro"): esta é a primeira etapa real do fluxo de Evento — o
    // servidor acabou de aceitar um e-mail válido e enviar a confirmação.
    // Só rastreamos quem ainda não é aluno (nunca cria lead para quem já
    // tem conta íntegra). Nunca bloqueia o ingresso no Evento: falha aqui é
    // absorvida e logada dentro da própria função.
    const { data: existingStudent } = await supabase.from("students").select("id").eq("email", email).maybeSingle();
    if (!existingStudent) {
      await startOrTouchEventRegistrationAttempt(supabase, { email, eventId: event.id });
    }
  });

  return confirmationAccepted();
}

export async function PUT(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const student = await getStudentFromRequest(request);
  if (!student) return NextResponse.json({ ok: false, message: "Não autenticado." }, { status: 401 });
  const { slug } = await params;
  const { data: event } = await getEventBySlug(slug);
  if (!event) return NextResponse.json({ ok: false, message: "Evento não encontrado." }, { status: 404 });
  const status = effectiveEventStatus(event);
  const supabase = createSupabaseAdminClient();
  // "Já sou participante" e Evento encerrado: só confere o vínculo da própria
  // conta autenticada, sem nunca criar inscrição.
  const closed = status === "closed" || status === "archived";
  const existingOnly = new URL(request.url).searchParams.get("participante") === "1";
  if (closed || existingOnly) {
    const { data: participant, error: participantError } = await supabase.from("simulado_event_participants").select("access_status").eq("event_id", event.id).eq("student_id", student.id).maybeSingle();
    if (participantError) return NextResponse.json({ ok: false, message: "Não foi possível verificar sua participação agora." }, { status: 500 });
    if (participant?.access_status === "active") return NextResponse.json({ ok: true, message: "Participação confirmada.", event_id: event.id });
    if (existingOnly) return NextResponse.json({ ok: false, code: "EVENT_PARTICIPATION_NOT_FOUND", message: "Não há inscrição ativa neste Evento para a conta conectada. Nenhuma inscrição foi realizada." }, { status: 403 });
    return NextResponse.json({ ok: false, code: "EVENT_REGISTRATION_CLOSED", message: "O período de inscrições deste Evento foi encerrado." }, { status: 409 });
  }
  const { participantId, error } = await enrollStudentInEvent(supabase, { eventId: event.id, studentId: student.id, source: "public_link" });
  if (error) return NextResponse.json({ ok: false, message: "Não foi possível confirmar sua participação." }, { status: 500 });
  if (participantId) after(() => sendEnrollmentConfirmation(supabase, participantId, request));
  return NextResponse.json({ ok: true, message: "Participação confirmada.", event_id: event.id });
}
