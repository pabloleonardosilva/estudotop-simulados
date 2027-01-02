import { NextResponse, after } from "next/server";
import { Resend } from "resend";
import { requireAdmin } from "@/lib/server/authGuard";
import { createSupabaseAdminClient } from "@/lib/server/supabaseAdmin";
import {
  approvedStudentJornadaConsolidatedPlainText,
  approvedStudentJornadaConsolidatedTemplate,
  pendingStudentJornadaConsolidatedPlainText,
  pendingStudentJornadaConsolidatedTemplate,
} from "@/app/lib/email/jornadaEmailTemplates";
import { logActivity } from "@/lib/logging/activity-log";
import { logSystemError } from "@/lib/logging/error-log";
import { calcReleaseSchedule, isReleaseWindowClosed } from "@/app/admin/jornadas/utils";
import { getFirstAccessLink, JORNADA_FIRST_ACCESS_SOURCE } from "@/lib/server/eventEnrollment";
import { isAccountRestricted, loadJornadaEnrollmentEmail } from "@/lib/server/jornadaEnrollment";
import { validateStudentAccountIntegrity } from "@/lib/server/studentAccountService";
import { applyJornadaRights, CONCURRENT_CHANGE_MESSAGE, loadAdminRight, loadEnrollment, recordAdminRight, restoreAdminRight, writeEnrollment, type AdminRight, type Enrollment } from "@/app/lib/server/hotmart/accessRights";

const RESTRICTED_ACCOUNT_MESSAGE = "A conta do aluno não está ativa: ele ainda não consegue entrar e nenhum e-mail foi enviado. Regularize a conta e reenvie o e-mail da Jornada.";

function toDateString(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

/** Registra o detalhe técnico e devolve ao Admin uma mensagem sem dados internos do banco. */
async function failedResponse(request: Request, error: unknown, message: string, safeDetails: Record<string, unknown>, status = 500) {
  await logSystemError({
    request,
    source: "jornada_assign_student_api",
    actorType: "admin",
    errorMessage: (error as { message?: string } | null)?.message || message,
    safeDetails,
    severity: "error",
  });
  return NextResponse.json({ ok: false, message }, { status });
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const admin = await requireAdmin(request);
  if (admin instanceof NextResponse) return admin;

  const { id } = await params;
  try {
    const supabase = createSupabaseAdminClient();

    const { data, error } = await supabase
      .from("student_jornadas")
      .select(`
        id,
        student_id,
        started_at,
        expires_at,
        status,
        created_at,
        students:student_id(id, name, email),
        student_jornada_simulados(id, status, order_number, simulado_id, scheduled_release_at)
      `)
      .eq("jornada_id", id)
      .order("created_at", { ascending: false });

    if (error) throw error;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const enriched = (data || []).map((sj: any) => ({
      ...sj,
      progress: {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        completed: (sj.student_jornada_simulados || []).filter((s: any) => s.status === "completed").length,
        total: (sj.student_jornada_simulados || []).length,
      },
    }));

    return NextResponse.json({ ok: true, students: enriched, message: "" });
  } catch {
    return NextResponse.json(
      { ok: false, message: "Não foi possível listar os alunos da Jornada." },
      { status: 500 },
    );
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const admin = await requireAdmin(request);
  if (admin instanceof NextResponse) return admin;

  const { id: jornadaId } = await params;
  try {
    const body = await request.json();
    const studentId = String(body.student_id || "").trim();
    const startedAtRaw = String(body.started_at || "").trim() || toDateString(new Date());

    if (!studentId) {
      return NextResponse.json({ ok: false, message: "Informe o aluno." }, { status: 400 });
    }

    const supabase = createSupabaseAdminClient();

    const { data: jornada, error: jErr } = await supabase
      .from("jornadas")
      .select("id, title, status, planned_simulados_count, duration_days, duration_months, exam_date, effective_end_date")
      .eq("id", jornadaId)
      .single();

    if (jErr || !jornada) {
      return NextResponse.json({ ok: false, message: "Jornada não encontrada." }, { status: 404 });
    }

    if (jornada.status !== "published") {
      return NextResponse.json(
        { ok: false, message: "Só é possível atribuir alunos a jornadas publicadas." },
        { status: 400 },
      );
    }

    const { data: existingEnroll, error: existingError } = await supabase
      .from("student_jornadas")
      .select("id, status")
      .eq("student_id", studentId)
      .eq("jornada_id", jornadaId)
      .maybeSingle();

    if (existingError) return failedResponse(request, existingError, "Não foi possível conferir a matrícula do aluno. Tente novamente.", { studentId, jornadaId });

    if (existingEnroll && existingEnroll.status !== "cancelled") {
      return NextResponse.json(
        { ok: false, message: "Este aluno já está matriculado nesta jornada." },
        { status: 409 },
      );
    }

    const { data: student } = await supabase
      .from("students")
      .select("id, name, email, status, approved_at, welcome_email_sent_at")
      .eq("id", studentId)
      .single();

    if (!student) {
      return NextResponse.json({ ok: false, message: "Aluno não encontrado." }, { status: 404 });
    }

    const requiresApproval = student.status === "pending" && !student.approved_at;
    if (requiresApproval && !(await validateStudentAccountIntegrity(supabase, studentId))) {
      return NextResponse.json(
        {
          ok: false,
          code: "STUDENT_ACCOUNT_INCOMPLETE",
          message: "A conta do aluno está incompleta ou divergente e precisa ser regularizada antes da matrícula.",
        },
        { status: 409 },
      );
    }

    const { data: jornadaSimulados, error: jsErr } = await supabase
      .from("jornada_simulados")
      .select("id, simulado_id, order_number")
      .eq("jornada_id", jornadaId)
      .order("order_number", { ascending: true });

    if (jsErr) {
      return failedResponse(request, jsErr, "Não foi possível carregar os Simulados da Jornada. Tente novamente.", { studentId, jornadaId });
    }

    const orderedSimulados = jornadaSimulados || [];
    const startedAt = new Date(startedAtRaw + "T00:00:00");
    // duration_days = validade da matrícula (expiração), que também limita o cronograma.
    const durationDays = Number(jornada.duration_days || jornada.duration_months * 30);
    const expiresAt = addDays(startedAt, durationDays);
    const examDate = jornada.exam_date ? new Date(jornada.exam_date + "T00:00:00") : null;

    let releaseDates: Date[] = [];
    try {
      releaseDates = calcReleaseSchedule(
        startedAt,
        orderedSimulados.length,
        expiresAt,
        examDate,
        jornada.planned_simulados_count || orderedSimulados.length,
      );
    } catch (err) {
      return NextResponse.json(
        { ok: false, message: err instanceof Error ? err.message : "Erro ao calcular datas de liberação." },
        { status: 400 },
      );
    }

    /**
     * Sem cronograma ou aprovação, a concessão do Admin não permanece. O direito registrado é desfeito antes da
     * matrícula, que volta ao estado anterior só se ninguém a alterou; compra simultânea mantém o próprio direito.
     */
    const undoEnrollment = async (enrollmentId: string) => {
      try {
        if (!previous) {
          const { error } = await supabase.from("student_jornadas").delete().eq("id", enrollmentId);
          if (!error) return " Nenhuma matrícula foi mantida. Tente novamente.";
          // Uma compra já se apoia nesta matrícula: fica somente o direito dela.
          await restoreAdminRight(supabase, { id: enrollmentId, student_id: studentId }, { status: "none" }, admin.id);
          const { enrollment } = await applyJornadaRights(supabase, enrollmentId);
          if (enrollment.access_origin === "manual") throw error;
          return " Foi mantido somente o acesso da compra na Hotmart. Confira o cadastro do aluno.";
        }
        await restoreAdminRight(supabase, previous.enrollment, previous.adminRight, admin.id);
        const current = await loadEnrollment(supabase, enrollmentId);
        if (current?.status === "active" && current.access_origin === "manual") {
          const { started_at, expires_at, status, access_origin, commercial_block_reason, commercial_blocked_at } = previous.enrollment;
          await writeEnrollment(supabase, current, { started_at, expires_at, status, access_origin, commercial_block_reason, commercial_blocked_at });
        }
        const { enrollment } = await applyJornadaRights(supabase, enrollmentId);
        if (enrollment.status === "active" && enrollment.access_origin === "manual") throw new Error("A matrícula não voltou ao estado anterior.");
        return " Nenhuma matrícula foi mantida. Tente novamente.";
      } catch (error) {
        await logSystemError({ request, source: "jornada_assign_student_undo", actorType: "admin", errorMessage: (error as { message?: string } | null)?.message || "Falha ao desfazer a matrícula.", safeDetails: { studentId, jornadaId, studentJornadaId: enrollmentId }, severity: "critical" });
        return " A matrícula ficou incompleta e precisa ser cancelada no cadastro do aluno antes de uma nova tentativa.";
      }
    };

    let sj: { id: string } | null = null;
    // Itens do cronograma anterior com tentativas: permanecem como estão, com seus resultados.
    let preservedItems = new Set<string>();
    // Matrícula cancelada e direito do Admin anteriores a esta concessão, para desfazê-la se não for concluída.
    let previous: { enrollment: Enrollment; adminRight: AdminRight } | null = null;

    if (existingEnroll?.status === "cancelled") {
      const reinsertFailure = "Não foi possível preparar o cronograma da matrícula cancelada. Nenhum histórico foi alterado. Tente novamente.";
      const { data: previousItems, error: previousError } = await supabase
        .from("student_jornada_simulados")
        .select("id, jornada_simulado_id")
        .eq("student_jornada_id", existingEnroll.id);
      if (previousError) return failedResponse(request, previousError, reinsertFailure, { studentId, jornadaId });

      const previousIds = (previousItems || []).map((item) => item.id);
      const { data: attempts, error: attemptsError } = previousIds.length
        ? await supabase.from("simulado_attempts").select("student_jornada_simulado_id").in("student_jornada_simulado_id", previousIds)
        : { data: [], error: null };
      if (attemptsError) return failedResponse(request, attemptsError, reinsertFailure, { studentId, jornadaId });

      const attempted = new Set((attempts || []).map((attempt) => attempt.student_jornada_simulado_id));
      preservedItems = new Set((previousItems || []).filter((item) => attempted.has(item.id)).map((item) => item.jornada_simulado_id));
      const replaceableIds = previousIds.filter((itemId) => !attempted.has(itemId));

      // A matrícula é assumida antes de qualquer mudança: se outra operação a alterou, nada é tocado.
      let reactivated: Enrollment | null = null;
      try {
        const current = await loadEnrollment(supabase, existingEnroll.id);
        if (current?.status === "cancelled") {
          previous = { enrollment: current, adminRight: await loadAdminRight(supabase, current) };
          reactivated = await writeEnrollment(supabase, current, {
            started_at: startedAtRaw,
            expires_at: toDateString(expiresAt),
            status: "active",
            // Nova concessão do Admin: direito próprio, independente das compras anteriores.
            access_origin: "manual",
            commercial_block_reason: null,
            commercial_blocked_at: null,
            welcome_email_sent_at: null,
            welcome_email_error: null,
          });
        }
      } catch (error) {
        return failedResponse(request, error, "Não foi possível reativar a matrícula cancelada. Tente novamente.", { studentId, jornadaId });
      }
      if (!reactivated) return NextResponse.json({ ok: false, message: CONCURRENT_CHANGE_MESSAGE }, { status: 409 });

      try {
        await recordAdminRight(supabase, reactivated, { startedAt: startedAtRaw, expiresAt: toDateString(expiresAt) }, { actorId: admin.id });
        if (replaceableIds.length) {
          const { error: deleteScheduleErr } = await supabase.from("student_jornada_simulados").delete().in("id", replaceableIds);
          if (deleteScheduleErr) throw deleteScheduleErr;
        }
      } catch (error) {
        const outcome = await undoEnrollment(reactivated.id);
        return failedResponse(request, error, `Não foi possível preparar o cronograma da matrícula cancelada. Nenhum histórico foi alterado.${outcome}`, { studentId, jornadaId });
      }

      sj = reactivated;
    } else {
      const { data: created, error: sjErr } = await supabase
        .from("student_jornadas")
        .insert({
          student_id: studentId,
          jornada_id: jornadaId,
          started_at: startedAtRaw,
          expires_at: toDateString(expiresAt),
          status: "active",
        })
        .select("id")
        .single();

      if (sjErr?.code === "23505") return NextResponse.json({ ok: false, message: "Este aluno já está matriculado nesta jornada." }, { status: 409 });
      if (sjErr || !created) {
        return failedResponse(request, sjErr, "Não foi possível criar a matrícula. Tente novamente.", { studentId, jornadaId });
      }

      sj = created;
    }

    if (!sj) {
      return NextResponse.json({ ok: false, message: "Erro ao preparar matrícula." }, { status: 400 });
    }

    const releaseAll = isReleaseWindowClosed(startedAt, expiresAt, examDate);
    const releaseTimestamp = new Date().toISOString();

    const sjsRecords = orderedSimulados.flatMap((js, i) => {
      if (preservedItems.has(js.id)) return [];
      const shouldReleaseNow = releaseAll || i === 0;
      return [{
        student_jornada_id: sj.id,
        jornada_simulado_id: js.id,
        simulado_id: js.simulado_id,
        order_number: js.order_number,
        scheduled_release_at: toDateString(releaseDates[i]),
        status: shouldReleaseNow ? "available" : "locked",
        released_at: shouldReleaseNow ? releaseTimestamp : null,
      }];
    });

    let insertedScheduleRows: Array<{ id: string; status: string }> = [];

    if (sjsRecords.length > 0) {
      const { data: insertedRows, error: sjsErr } = await supabase
        .from("student_jornada_simulados")
        .insert(sjsRecords)
        .select("id, status");

      if (sjsErr) {
        const outcome = await undoEnrollment(sj.id);
        return failedResponse(request, sjsErr, `Não foi possível criar o cronograma da Jornada.${outcome}`, { studentId, jornadaId });
      }

      insertedScheduleRows = insertedRows || [];
    }

    // Reembolso ou compra recebidos durante a rematrícula são considerados junto com o novo direito do Admin.
    if (previous && startedAtRaw <= toDateString(new Date())) {
      try {
        const { outcome } = await applyJornadaRights(supabase, sj.id);
        if (outcome === "admin_restricted") return NextResponse.json({ ok: false, message: CONCURRENT_CHANGE_MESSAGE }, { status: 409 });
      } catch (error) {
        return failedResponse(request, error, "A matrícula foi refeita, mas a conferência final não foi concluída. Confira o cadastro do aluno.", { studentId, jornadaId });
      }
    }

    if (requiresApproval) {
      const { data: approvedRows, error: approveError } = await supabase
        .from("students")
        .update({ status: "active", approved_at: new Date().toISOString(), approved_by: admin.id })
        .eq("id", studentId)
        .eq("status", "pending")
        .is("approved_at", null)
        .select("id");

      if (approveError || !approvedRows?.length) {
        const outcome = await undoEnrollment(sj.id);
        return NextResponse.json(
          { ok: false, message: `Não foi possível concluir a aprovação formal do aluno.${outcome}` },
          { status: 409 },
        );
      }

      const { error: profileUpdateError } = await supabase
        .from("profiles")
        .update({ is_active: true, must_change_password: true })
        .eq("id", studentId);

      if (profileUpdateError) {
        await logSystemError({
          request,
          source: "jornada_assign_student_approval",
          actorType: "admin",
          errorMessage: `Aluno aprovado, mas falha ao ativar profile: ${profileUpdateError.message}`,
          safeDetails: { studentId, jornadaId },
          severity: "error",
        });
      }

      await supabase.from("student_activity_log").insert({
        student_id: studentId,
        event_type: "registration_approved",
        description: "Cadastro aprovado automaticamente durante a matrícula em Jornada. Acesso ativado.",
        details: {
          approved_by: admin.id,
          approved_by_name: admin.full_name || "Admin",
          source: "jornada_assignment",
          jornada_id: jornadaId,
        },
        performed_by_name: admin.full_name || "Admin",
      });

      await logActivity({
        request,
        actorType: "admin",
        actorName: admin.full_name || "Admin",
        action: "student_registration_approved",
        entityType: "student",
        entityId: studentId,
        metadata: { approved: true, source: "jornada_assignment", jornada_id: jornadaId },
      });
    } else if (student.status === "inactive") {
      const results = await Promise.all([
        supabase.from("students").update({ status: "active" }).eq("id", studentId),
        supabase.from("profiles").update({ is_active: true }).eq("id", studentId),
      ]);
      const reactivationError = results.find((result) => result.error)?.error;
      if (reactivationError) {
        await logSystemError({
          request,
          source: "jornada_assign_student_reactivation",
          actorType: "admin",
          errorMessage: reactivationError.message,
          safeDetails: { studentId, jornadaId },
          severity: "error",
        });
      }
    }

    // A matrícula não desbloqueia a conta: sem acesso à plataforma, nenhum e-mail o anuncia.
    const [accountResult, profileResult] = await Promise.all([
      supabase.from("students").select("status").eq("id", studentId).maybeSingle(),
      supabase.from("profiles").select("is_active, must_change_password").eq("id", studentId).maybeSingle(),
    ]);
    const accountError = accountResult.error || profileResult.error;
    const accountRestricted = !accountError && (accountResult.data?.status !== "active" || isAccountRestricted(accountResult.data, profileResult.data));
    if (accountRestricted) {
      await supabase.from("student_jornadas").update({ welcome_email_error: RESTRICTED_ACCOUNT_MESSAGE }).eq("id", sj.id);
    }

    // Auditoria da atribuição registrada antes de responder (writes rápidos).
    await supabase.from("student_activity_log").insert({
      student_id: studentId,
      event_type: "jornada_assigned",
      description: `Atribuído à jornada "${jornada.title}"`,
      details: {
        jornada_id: jornadaId,
        jornada_title: jornada.title,
        started_at: startedAtRaw,
        expires_at: toDateString(expiresAt),
        simulados_count: orderedSimulados.length,
        preserved_simulados_count: preservedItems.size,
        planned_simulados_count: jornada.planned_simulados_count || orderedSimulados.length,
      },
      performed_by_name: "Admin",
    });

    await logActivity({
      request,
      actorType: "admin",
      actorName: "Admin",
      action: "jornada_assigned",
      entityType: "student_jornada",
      entityId: sj.id,
      metadata: {
        student_id: studentId,
        student_email: student.email,
        jornada_id: jornadaId,
        jornada_title: jornada.title,
        started_at: startedAtRaw,
        expires_at: toDateString(expiresAt),
        simulados_count: orderedSimulados.length,
      },
    });

    // E-mails enviados em segundo plano (after): a resposta HTTP não espera o
    // Resend nem o intervalo de espaçamento de 10s — a atribuição já está
    // persistida. O status de cada envio fica em student_jornadas /
    // student_jornada_simulados e é visível no cadastro do aluno (Reenvio de E-mails).
    const resendApiKey = process.env.RESEND_API_KEY;
    if (resendApiKey && !accountRestricted) {
      after(async () => {
        try {
          if (accountError) throw new Error("Não foi possível conferir a situação da conta do aluno.");
          const releasedRows = insertedScheduleRows.filter((row) => row.status === "available");
          // Sem senha própria: reaproveita o link ainda válido ou emite outro, sem invalidar nenhum.
          const link = profileResult.data?.must_change_password
            ? await getFirstAccessLink(supabase, student, { source: JORNADA_FIRST_ACCESS_SOURCE, student_jornada_id: sj.id })
            : null;
          const { subject, props } = await loadJornadaEnrollmentEmail(supabase, { enrollmentId: sj.id, studentName: student.name, link, accountApproved: requiresApproval });
          const html = link ? pendingStudentJornadaConsolidatedTemplate(props) : approvedStudentJornadaConsolidatedTemplate(props);
          const text = link ? pendingStudentJornadaConsolidatedPlainText(props) : approvedStudentJornadaConsolidatedPlainText(props);

          if (requiresApproval) {
            await supabase
              .from("students")
              .update({
                welcome_email_status: "sending",
                welcome_email_attempted_at: new Date().toISOString(),
                welcome_email_error: null,
              })
              .eq("id", studentId);
          }

          const resend = new Resend(resendApiKey);
          try {
            const { error: consolidatedEmailError } = await resend.emails.send({
              from: "EstudoTOP <estudotop@estudotop.com.br>",
              replyTo: "estudotop@estudotop.com.br",
              to: student.email,
              subject,
              html,
              text,
            });
            if (consolidatedEmailError) throw consolidatedEmailError;
            const sentAt = new Date().toISOString();
            await supabase.from("student_jornadas").update({ welcome_email_sent_at: sentAt, welcome_email_error: null }).eq("id", sj.id);
            if (releasedRows.length > 0) {
              await supabase
                .from("student_jornada_simulados")
                .update({ release_email_sent_at: sentAt, release_email_error: null })
                .in("id", releasedRows.map((row) => row.id));
            }
            if (requiresApproval) {
              await supabase
                .from("students")
                .update({
                  welcome_email_status: "sent",
                  welcome_email_sent_at: student.welcome_email_sent_at || sentAt,
                  welcome_email_error: null,
                })
                .eq("id", studentId);
            }
            await supabase.from("student_activity_log").insert({
              student_id: studentId,
              event_type: requiresApproval ? "approval_jornada_email_sent" : "jornada_welcome_email_sent",
              description: requiresApproval
                ? `E-mail consolidado de aprovação e entrada na jornada "${jornada.title}" enviado`
                : `E-mail consolidado de entrada na jornada "${jornada.title}" enviado`,
              details: {
                jornada_id: jornadaId,
                student_jornada_id: sj.id,
                source: requiresApproval ? "approval_and_jornada" : "jornada_assignment",
                covered_release_ids: releasedRows.map((row) => row.id),
              },
              performed_by_name: "Sistema",
            });
          } catch (err) {
            const message = (err instanceof Error ? err.message : "Erro desconhecido").slice(0, 500);
            await supabase.from("student_jornadas").update({ welcome_email_error: message }).eq("id", sj.id);
            if (releasedRows.length > 0) {
              await supabase
                .from("student_jornada_simulados")
                .update({ release_email_error: message })
                .in("id", releasedRows.map((row) => row.id));
            }
            if (requiresApproval) {
              await supabase
                .from("students")
                .update({
                  welcome_email_status: "failed",
                  welcome_email_attempted_at: new Date().toISOString(),
                  welcome_email_error: message,
                })
                .eq("id", studentId);
            }
            await logSystemError({
              request,
              source: "jornada_consolidated_email",
              actorType: "admin",
              errorMessage: message,
              safeDetails: { studentId, jornadaId, studentJornadaId: sj.id },
              severity: "warning",
            });
          }

        } catch (err) {
          const message = (err instanceof Error ? err.message : "Falha no envio de e-mails em segundo plano.").slice(0, 500);
          await supabase.from("student_jornadas").update({ welcome_email_error: message }).eq("id", sj.id);
          if (requiresApproval) {
            await supabase
              .from("students")
              .update({
                welcome_email_status: "failed",
                welcome_email_attempted_at: new Date().toISOString(),
                welcome_email_error: message,
              })
              .eq("id", studentId);
          }
          void logSystemError({
            request,
            source: "jornada_assign_emails_after",
            actorType: "admin",
            errorMessage: message,
            safeDetails: { studentId, jornadaId, studentJornadaId: sj.id },
            severity: "warning",
          });
        }
      });
    }

    return NextResponse.json(
      {
        ok: true,
        student_jornada_id: sj.id,
        message: `Aluno ${existingEnroll?.status === "cancelled" ? "reinserido" : "inserido"} com sucesso.${accountRestricted ? ` ${RESTRICTED_ACCOUNT_MESSAGE}` : resendApiKey ? " O e-mail de confirmação será enviado em instantes." : ""}`,
      },
      { status: 201 },
    );
  } catch (error) {
    return failedResponse(request, error, "Não foi possível concluir a matrícula. Confira o cadastro do aluno antes de tentar novamente.", { jornadaId });
  }
}
