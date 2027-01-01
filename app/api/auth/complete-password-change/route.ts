import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/server/supabaseAdmin";
import { logPasswordActivity } from "@/app/lib/server/studentActivityLog";
import { logSystemError } from "@/app/lib/server/auditLogger";
import { passwordPolicyError } from "@/lib/auth/passwordPolicy";
import { getPasswordPolicyContext } from "@/lib/server/passwordPolicyContext";
import { releaseStudentAfterPassword } from "@/lib/server/passwordActivation";

export async function POST(request: Request) {
  try {
    const { password, confirmPassword } = (await request.json()) as { password?: string; confirmPassword?: string };
    const authHeader = request.headers.get("authorization") || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";

    if (!token) {
      return NextResponse.json({ ok: false, message: "Sessão não localizada." }, { status: 401 });
    }

    const supabase = createSupabaseAdminClient();
    const { data: userData, error: userError } = await supabase.auth.getUser(token);

    if (userError || !userData.user?.id) {
      return NextResponse.json({ ok: false, message: "Sessão inválida ou expirada." }, { status: 401 });
    }

    const userId = userData.user.id;

    const { data: profile } = await supabase
      .from("profiles")
      .select("id, role, must_change_password")
      .eq("id", userId)
      .maybeSingle();

    const { data: student } = await supabase
      .from("students")
      .select("id, status, email_confirmed_at")
      .eq("id", userId)
      .maybeSingle();

    const isStudent = profile?.role === "student";
    const isProfessor = profile?.role === "professor";
    // Cadastro manual nasce pendente com senha temporária enviada pelo próprio Admin:
    // é essa autorização que ativa a conta. Cadastro público tem email_confirmed_at e
    // continua pendente até a aprovação.
    const pendingAuthorized = isStudent && student?.status === "pending" && !student.email_confirmed_at;
    const notAllowed = () => NextResponse.json({ ok: false, message: "Troca de senha não autorizada para esta conta. Entre em contato com o suporte." }, { status: 403 });
    if (!profile || (!isStudent && !isProfessor) || !profile.must_change_password || (isStudent && student?.status !== "active" && !pendingAuthorized)) {
      return notAllowed();
    }

    const context = await getPasswordPolicyContext(supabase, userId, userData.user.email);
    const policyError = passwordPolicyError(password || "", confirmPassword, context);
    if (policyError) {
      return NextResponse.json({ ok: false, ...policyError, field: "password" }, { status: 400 });
    }

    const { error: passwordError } = await supabase.auth.admin.updateUserById(userId, { password });
    if (passwordError) {
      void logSystemError({ source: "api.auth.complete_password_change.auth", error: passwordError, request });
      return NextResponse.json({ ok: false, code: "PASSWORD_UPDATE_FAILED", message: "Não foi possível atualizar sua senha. Tente novamente." }, { status: 400 });
    }

    const activation = isStudent ? await releaseStudentAfterPassword(supabase, userId, pendingAuthorized) : null;
    if (activation?.outcome === "restricted") return notAllowed();
    const { error: profileError } = activation
      ? { error: activation.outcome === "failed" ? activation.error : null }
      : await supabase.from("profiles").update({ must_change_password: false, is_active: true }).eq("id", userId);

    if (profileError) {
      void logSystemError({ source: "api.auth.complete_password_change", error: profileError, request });
      return NextResponse.json({ ok: false, code: "PASSWORD_UPDATE_PARTIAL", message: "A senha foi atualizada, mas não foi possível concluir a liberação do perfil. Entre em contato com o suporte." }, { status: 500 });
    }

    // Registra no histórico do aluno que a senha provisória foi substituída
    // pela senha definitiva. Não registramos a senha em si por segurança.
    if (isStudent) await logPasswordActivity({
      supabase,
      studentId: userId,
      eventType: "password_changed",
      description: "Senha definitiva criada pelo aluno",
      performedByName: "Aluno",
      details: { source: "student_first_access", changed_by: "student" },
    });

    return NextResponse.json({ ok: true, message: "Senha definitiva ativada com sucesso." });
  } catch (error) {
    void logSystemError({ source: "api.auth.complete_password_change", error, request });
    return NextResponse.json(
      { ok: false, message: "Erro inesperado ao finalizar troca de senha." },
      { status: 500 }
    );
  }
}
