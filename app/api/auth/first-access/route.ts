import { after, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createSupabaseAdminClient } from "@/lib/server/supabaseAdmin";
import { emailActionTokenHashCandidates } from "@/lib/security/registrationTokens";
import { getRequestContext, logSecurityEvent, logSystemError } from "@/app/lib/server/auditLogger";
import { passwordPolicyError } from "@/lib/auth/passwordPolicy";
import { getPasswordPolicyContext } from "@/lib/server/passwordPolicyContext";
import { releaseStudentAfterPassword } from "@/lib/server/passwordActivation";
import { logPasswordActivity } from "@/app/lib/server/studentActivityLog";
import { EVENT_FIRST_ACCESS_SOURCE, JORNADA_FIRST_ACCESS_SOURCE, sendDeferredEnrollmentConfirmation } from "@/lib/server/eventEnrollment";

type FirstAccessPayload = {
  token?: string;
  password?: string;
  confirmPassword?: string;
};

export const FIRST_ACCESS_COOKIE = "estudotop_first_access";
export const FIRST_ACCESS_COOKIE_PATH = "/api/auth/first-access";

const REFUSAL_EVENT = "first_access_rejected";
const REFUSAL_WINDOW_MS = 10 * 60_000;
const MAX_REFUSALS_PER_IP = 10;
const MAX_REFUSALS_TOTAL = 100;

type Refusal = { reason?: string; token?: string; userId?: string; confirmationId?: string };

// Executa depois da resposta: o motivo nunca chega ao cliente (nem pelo tempo de
// resposta) e uma falha aqui não afeta o fluxo. O token nunca é registrado.
async function auditRefusal(request: Request, refusal: Refusal) {
  try {
    const supabase = createSupabaseAdminClient();
    const { data: recent, error: recentError } = await supabase
      .from("security_event_logs")
      .select("ip_address")
      .eq("event", REFUSAL_EVENT)
      .gt("created_at", new Date(Date.now() - REFUSAL_WINDOW_MS).toISOString())
      .limit(MAX_REFUSALS_TOTAL);
    const ip = getRequestContext(request).ip_address;
    if (recentError || !recent || recent.length >= MAX_REFUSALS_TOTAL || recent.filter((row) => row.ip_address === ip).length >= MAX_REFUSALS_PER_IP) return;

    let { reason, userId, confirmationId } = refusal;
    let operation = "first_access";
    if (!reason) {
      const { data: found, error } = await supabase
        .from("student_registration_confirmations")
        .select("id,user_id,purpose,used_at,expires_at,metadata")
        .in("token_hash", emailActionTokenHashCandidates(refusal.token || ""))
        .limit(1)
        .maybeSingle();
      userId = found?.user_id ?? undefined;
      confirmationId = found?.id;
      if (found?.metadata?.preserve_account_status === true) operation = "admin_password_reset";
      if (error) reason = "lookup_failed";
      else if (!found) reason = /^[0-9a-f]{64}$/i.test(refusal.token || "") ? "not_found" : "malformed";
      else if (found.purpose !== "first_access") reason = "wrong_purpose";
      else if (found.used_at) reason = "consumed";
      else if (new Date(found.expires_at).getTime() <= Date.now()) reason = "expired";
      else reason = found.user_id ? "lookup_failed" : "account_missing";
    }

    await logSecurityEvent({
      event: REFUSAL_EVENT,
      actorType: userId ? "student" : "system",
      actorId: userId,
      resourceType: confirmationId ? "student_registration_confirmations" : null,
      resourceId: confirmationId,
      severity: reason === "password_policy" ? "info" : "warning",
      metadata: { operation, reason },
      request,
    });
  } catch {
    // Auditoria é auxiliar: nunca interfere na criação da senha.
  }
}

export async function GET() {
  const cookieStore = await cookies();
  const token = cookieStore.get(FIRST_ACCESS_COOKIE)?.value || "";
  if (!token) return NextResponse.json({ ok: false, message: "Contexto de primeiro acesso ausente ou expirado." }, { status: 404 });

  const supabase = createSupabaseAdminClient();
  const { data: confirmation } = await supabase
    .from("student_registration_confirmations")
    .select("email,metadata")
    .eq("purpose", "first_access")
    .in("token_hash", emailActionTokenHashCandidates(token))
    .is("used_at", null)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();

  const eventId = typeof confirmation?.metadata?.event_id === "string" ? confirmation.metadata.event_id : null;
  if (!confirmation || !eventId) return NextResponse.json({ ok: false, message: "Contexto de primeiro acesso ausente ou expirado." }, { status: 404 });
  const { data: event } = await supabase.from("simulado_events").select("public_slug").eq("id", eventId).maybeSingle();
  if (!event?.public_slug) return NextResponse.json({ ok: false, message: "Contexto de primeiro acesso ausente ou expirado." }, { status: 404 });
  return NextResponse.json({ ok: true, message: "Contexto de primeiro acesso recuperado.", email: confirmation.email, event_id: eventId, event_slug: event.public_slug });
}

export async function POST(request: Request) {
  try {
    const { token: bodyToken, password, confirmPassword } = (await request.json()) as FirstAccessPayload;
    const cookieStore = await cookies();
    const token = bodyToken || cookieStore.get(FIRST_ACCESS_COOKIE)?.value || "";

    if (!token) {
      after(() => auditRefusal(request, { reason: "missing" }));
      return NextResponse.json({ ok: false, code: "PASSWORD_TOKEN_INVALID", message: "O link de criação ou redefinição de senha é inválido ou expirou." }, { status: 400 });
    }

    const supabase = createSupabaseAdminClient();
    const tokenHashes = emailActionTokenHashCandidates(token);

    const { data: confirmation, error } = await supabase
      .from("student_registration_confirmations")
      .select("*")
      .eq("purpose", "first_access")
      .in("token_hash", tokenHashes)
      .is("used_at", null)
      .gt("expires_at", new Date().toISOString())
      .maybeSingle();

    if (error || !confirmation?.user_id) {
      after(() => auditRefusal(request, { token }));
      return NextResponse.json(
        { ok: false, code: "PASSWORD_TOKEN_INVALID", message: "O link de criação ou redefinição de senha é inválido ou expirou." },
        { status: 400 }
      );
    }

    // A situação é conferida no uso, não só na emissão: o link pode ser anterior a um
    // bloqueio. A redefinição pedida pelo Admin não altera a situação cadastral e, por
    // isso, continua valendo para qualquer conta.
    const preserveAccountStatus = confirmation.metadata?.preserve_account_status === true;
    let pendingAuthorized = false;
    const refuseAccount = (reason: string) => {
      after(() => auditRefusal(request, { reason, userId: confirmation.user_id, confirmationId: confirmation.id }));
      return NextResponse.json({ ok: false, code: "PASSWORD_TOKEN_INVALID", message: "O link de criação ou redefinição de senha é inválido ou expirou." }, { status: 400 });
    };
    if (!preserveAccountStatus) {
      const { data: student, error: studentError } = await supabase.from("students").select("status").eq("id", confirmation.user_id).maybeSingle();
      if (studentError) return refuseAccount("lookup_failed");
      if (!student) return refuseAccount("account_missing");
      // Quem autoriza a conta pendente é a compra concedida: só o processador da
      // Hotmart emite link com esta origem.
      pendingAuthorized = student.status === "pending" && confirmation.metadata?.source === "hotmart";
      if (student.status !== "active" && !pendingAuthorized) return refuseAccount("account_restricted");
    }
    // O link da inscrição ou da matrícula serve só para a primeira senha: se ela já foi definida por outro
    // caminho, ele não pode trocá-la.
    if ([EVENT_FIRST_ACCESS_SOURCE, JORNADA_FIRST_ACCESS_SOURCE].includes(confirmation.metadata?.source)) {
      const { data: profile, error: profileError } = await supabase.from("profiles").select("must_change_password").eq("id", confirmation.user_id).maybeSingle();
      if (profileError || !profile) return refuseAccount("lookup_failed");
      if (!profile.must_change_password) return refuseAccount("password_already_set");
    }

    const context = await getPasswordPolicyContext(supabase, confirmation.user_id, confirmation.email);
    const policyError = passwordPolicyError(password || "", confirmPassword, context);
    if (policyError) {
      after(() => auditRefusal(request, { reason: "password_policy", userId: confirmation.user_id, confirmationId: confirmation.id }));
      return NextResponse.json({ ok: false, ...policyError, field: "password" }, { status: 400 });
    }

    const { error: updateUserError } = await supabase.auth.admin.updateUserById(confirmation.user_id, {
      password,
      email_confirm: true,
    });

    if (updateUserError) {
      void logSystemError({ source: "api.auth.first_access", error: updateUserError, request });
      return NextResponse.json({ ok: false, code: "PASSWORD_UPDATE_FAILED", message: "Não foi possível atualizar sua senha. Tente novamente." }, { status: 400 });
    }

    if (preserveAccountStatus) {
      const { error: profileError } = await supabase.from("profiles").update({ must_change_password: false }).eq("id", confirmation.user_id);
      if (profileError) {
        void logSystemError({ source: "api.auth.first_access", error: profileError, request });
        return NextResponse.json({ ok: false, code: "PASSWORD_UPDATED_POST_STEP_FAILED", password_updated: true, message: "Sua senha foi atualizada, mas não foi possível concluir a liberação do acesso. Tente concluir novamente." }, { status: 500 });
      }
    } else {
      const activation = await releaseStudentAfterPassword(supabase, confirmation.user_id, pendingAuthorized);
      if (activation.outcome === "restricted") return refuseAccount("account_restricted");
      if (activation.outcome === "failed") {
        void logSystemError({ source: "api.auth.first_access", error: activation.error, request });
        return NextResponse.json({ ok: false, code: "PASSWORD_UPDATED_POST_STEP_FAILED", password_updated: true, message: "Sua senha foi atualizada, mas não foi possível concluir a ativação do acesso. Tente concluir novamente." }, { status: 500 });
      }
    }

    // Encerra este link e qualquer outro de primeira senha ainda válido da mesma conta.
    const { error: tokenUpdateError } = await supabase
      .from("student_registration_confirmations")
      .update({ used_at: new Date().toISOString() })
      .eq("user_id", confirmation.user_id)
      .eq("purpose", "first_access")
      .is("used_at", null);
    if (tokenUpdateError) {
      void logSystemError({ source: "api.auth.first_access.token", error: tokenUpdateError, request });
      return NextResponse.json({ ok: false, code: "PASSWORD_UPDATED_POST_STEP_FAILED", password_updated: true, message: "Sua senha foi atualizada, mas o acesso não pôde ser finalizado. Tente concluir novamente." }, { status: 500 });
    }

    await logPasswordActivity({ supabase, studentId: confirmation.user_id, eventType: "password_changed", description: "Senha definitiva criada pelo aluno", performedByName: "Aluno", details: { source: "first_access_token", changed_by: "student" } });

    const eventId = confirmation.metadata?.event_id;
    if (typeof eventId === "string") after(() => sendDeferredEnrollmentConfirmation(supabase, { eventId, studentId: confirmation.user_id }, request));

    const response = NextResponse.json({
      ok: true,
      message: preserveAccountStatus
        ? "Senha definida com sucesso. O acesso continua sujeito ao status atual da sua conta."
        : "Senha definida com sucesso. Você já pode acessar a plataforma.",
    });
    response.cookies.set(FIRST_ACCESS_COOKIE, "", { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: FIRST_ACCESS_COOKIE_PATH, maxAge: 0 });
    return response;
  } catch (error) {
    void logSystemError({ source: "api.auth.first_access", error, request });
    return NextResponse.json({ ok: false, message: "Erro inesperado ao definir senha." }, { status: 500 });
  }
}
