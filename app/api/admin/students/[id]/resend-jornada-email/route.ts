import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { createSupabaseAdminClient } from "@/lib/server/supabaseAdmin";
import { requireAdmin } from "@/lib/server/authGuard";
import { logAdminAction, logSystemError } from "@/app/lib/server/auditLogger";
import { getFirstAccessLink, JORNADA_FIRST_ACCESS_SOURCE } from "@/lib/server/eventEnrollment";
import { buildJornadaEnrollmentEmail, isAccountRestricted } from "@/lib/server/jornadaEnrollment";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const admin = await requireAdmin(request);
  if (admin instanceof NextResponse) return admin;

  const { id } = await params;

  try {
    const body = await request.json();
    const jornadaId = String(body.jornada_id || "").trim();

    if (!jornadaId) {
      return NextResponse.json({ ok: false, message: "Selecione uma Jornada." }, { status: 400 });
    }

    const resendApiKey = process.env.RESEND_API_KEY;
    if (!resendApiKey) {
      return NextResponse.json({ ok: false, message: "RESEND_API_KEY não foi configurada no .env.local." }, { status: 500 });
    }

    const supabase = createSupabaseAdminClient();

    const { data: student, error: studentError } = await supabase
      .from("students")
      .select("id, name, email, status")
      .eq("id", id)
      .single();

    if (studentError || !student) {
      return NextResponse.json({ ok: false, message: "Aluno não encontrado." }, { status: 404 });
    }

    const { data: enrollment, error: enrollmentError } = await supabase
      .from("student_jornadas")
      .select("id, status, expires_at, jornadas:jornada_id(id, title)")
      .eq("student_id", id)
      .eq("jornada_id", jornadaId)
      .maybeSingle();

    if (enrollmentError || !enrollment) {
      return NextResponse.json({ ok: false, message: "Este aluno não está matriculado nesta Jornada." }, { status: 404 });
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const jornadaTitle = (enrollment.jornadas as any)?.title || "Jornada";
    if (enrollment.status !== "active" || enrollment.expires_at < new Date().toISOString().slice(0, 10)) {
      return NextResponse.json({ ok: false, message: "A matrícula nesta Jornada não está ativa. O e-mail não foi enviado." }, { status: 409 });
    }
    const { data: profile, error: profileError } = await supabase.from("profiles").select("is_active, must_change_password").eq("id", id).maybeSingle();
    if (profileError) throw profileError;
    if (student.status !== "active" || isAccountRestricted(student, profile)) {
      return NextResponse.json({ ok: false, message: "A conta do aluno está bloqueada, inativa ou aguardando aprovação. Regularize a conta antes de reenviar o e-mail." }, { status: 409 });
    }

    const link = profile?.must_change_password ? await getFirstAccessLink(supabase, student, { source: JORNADA_FIRST_ACCESS_SOURCE, student_jornada_id: enrollment.id }) : null;
    const email = await buildJornadaEnrollmentEmail(supabase, { enrollmentId: enrollment.id, studentName: student.name, link });
    const resend = new Resend(resendApiKey);
    const { error: emailError } = await resend.emails.send({
      from: "EstudoTOP <estudotop@estudotop.com.br>",
      replyTo: "estudotop@estudotop.com.br",
      to: student.email,
      ...email,
    });
    if (emailError) {
      await supabase
        .from("student_jornadas")
        .update({ welcome_email_error: emailError.message })
        .eq("id", enrollment.id);
      throw emailError;
    }

    await supabase
      .from("student_jornadas")
      .update({ welcome_email_sent_at: new Date().toISOString(), welcome_email_error: null })
      .eq("id", enrollment.id);

    await logAdminAction({ adminUserId: admin.id, action: "admin.student.jornada_email_resent", entityType: "student", entityId: id, request, metadata: { jornada_id: jornadaId } });

    return NextResponse.json({
      ok: true,
      message: `E-mail da Jornada "${jornadaTitle}" reenviado com sucesso.`,
    });
  } catch (error) {
    void logSystemError({ source: "api.admin.students.resend_jornada_email", error, request, metadata: { student_id: id } });
    return NextResponse.json(
      { ok: false, message: "Não foi possível reenviar o e-mail da Jornada. Tente novamente." },
      { status: 500 },
    );
  }
}
