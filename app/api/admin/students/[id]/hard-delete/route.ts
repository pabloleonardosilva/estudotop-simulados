import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/server/authGuard";
import { createSupabaseAdminClient } from "@/lib/server/supabaseAdmin";
import { verifyAdminPassword } from "@/lib/server/verifyAdminPassword";
import { logActivity } from "@/lib/logging/activity-log";
import { logSecurityEvent } from "@/app/lib/server/auditLogger";
import { logSystemError } from "@/lib/logging/error-log";
import { removeRegistrationAttemptByEmail } from "@/lib/server/studentRegistrationAttemptService";
import {
  STUDENT_ACADEMIC_CLEANUP_STEPS,
  STUDENT_COMMERCIAL_RECORDS_MESSAGE,
  STUDENT_HARD_DELETE_INVENTORY,
  countStudentCommercialRecords,
  countStudentRows,
  resolveStudentDeletionTarget,
} from "@/lib/server/studentDeletion";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(request);
  if (admin instanceof NextResponse) return admin;

  const { id } = await params;

  try {
    if (!UUID_PATTERN.test(id)) {
      return NextResponse.json({ ok: false, message: "Identificador de aluno inválido." }, { status: 400 });
    }

    const body = await request.json().catch(() => null) as { password?: unknown; confirmation?: unknown } | null;
    const password = typeof body?.password === "string" ? body.password : "";
    const confirmation = typeof body?.confirmation === "string" ? body.confirmation.trim() : "";

    if (confirmation !== "EXCLUIR") {
      return NextResponse.json({ ok: false, message: "Digite EXCLUIR para confirmar a exclusão definitiva." }, { status: 400 });
    }
    if (!password) {
      return NextResponse.json({ ok: false, message: "Informe sua senha de administrador." }, { status: 400 });
    }
    if (!admin.email) {
      return NextResponse.json({ ok: false, message: "Não foi possível validar sua identidade de administrador." }, { status: 500 });
    }

    const supabase = createSupabaseAdminClient();

    const resolved = await resolveStudentDeletionTarget(supabase, id);
    if (!resolved.ok) {
      return NextResponse.json({ ok: false, message: resolved.message }, { status: resolved.status });
    }
    const { mode, student, profile, authUser, email: studentEmail } = resolved.target;

    const passwordValid = await verifyAdminPassword(admin.email, password);
    if (!passwordValid) {
      void logSecurityEvent({
        event: "admin.hard_delete_wrong_password",
        actorType: "admin",
        actorId: admin.id,
        actorEmail: admin.email,
        request,
        metadata: { target_student_id: id },
      });
      return NextResponse.json({ ok: false, message: "Senha de administrador incorreta. Nenhum dado foi excluído." }, { status: 403 });
    }

    const commercialRecords = await countStudentCommercialRecords(supabase, id);
    if (commercialRecords === null) {
      return NextResponse.json({ ok: false, message: "Não foi possível verificar os vínculos comerciais do aluno. Nenhum dado foi excluído." }, { status: 500 });
    }
    if (commercialRecords > 0) {
      return NextResponse.json(
        { ok: false, code: "STUDENT_HAS_COMMERCIAL_RECORDS", message: STUDENT_COMMERCIAL_RECORDS_MESSAGE },
        { status: 409 },
      );
    }

    // Inventário apenas para auditoria — não bloqueia esta rota.
    const { dependencies } = await countStudentRows(supabase, id, STUDENT_HARD_DELETE_INVENTORY);

    for (const table of STUDENT_ACADEMIC_CLEANUP_STEPS) {
      const { error } = await supabase.from(table).delete().eq("student_id", id);
      if (error) {
        await logSystemError({
          request,
          source: "student_hard_delete_api",
          actorType: "admin",
          errorMessage: `Falha ao limpar ${table}: ${error.message}`,
          safeDetails: { studentId: id, step: table, mode },
          severity: "error",
        });
        return NextResponse.json({
          ok: false,
          message: "Exclusão interrompida ao limpar o histórico. Nenhuma camada de identidade (Auth/aluno/perfil) foi removida — repita a operação para concluir.",
        }, { status: 500 });
      }
    }

    if (mode === "student_condition_only") {
      // Identidade profissional compartilhada: remove só a condição de aluno.
      // Auth, profiles e professors permanecem intactos.
      const { error: studentDeleteError } = await supabase.from("students").delete().eq("id", id);
      const { data: studentCheck } = await supabase.from("students").select("id").eq("id", id).maybeSingle();
      if (studentDeleteError || studentCheck) {
        await logSystemError({
          request,
          source: "student_hard_delete_api",
          actorType: "admin",
          errorMessage: `Falha ao remover a condição de aluno: ${studentDeleteError?.message || "registro remanescente"}`,
          safeDetails: { studentId: id, mode },
          severity: "error",
        });
        return NextResponse.json({ ok: false, message: "O histórico foi limpo, mas o registro de aluno permanece. Repita a operação para concluir." }, { status: 500 });
      }
    } else {
      await supabase.from("student_registration_confirmations").delete().eq("user_id", id);
      if (studentEmail) {
        await supabase.from("student_registration_confirmations").delete().eq("email", studentEmail);
        // Só intenções de ingresso em Evento NÃO consumidas deste e-mail;
        // consumidas permanecem como histórico de auditoria.
        await supabase.from("simulado_event_join_intents").delete().eq("email", studentEmail).is("consumed_at", null);
        await removeRegistrationAttemptByEmail(supabase, studentEmail);
      }

      // Auth primeiro: cascateia students/profiles. Se falhar, students/profiles
      // permanecem visíveis no Admin — nunca produz conta invisível.
      if (authUser) {
        const { error: authDeleteError } = await supabase.auth.admin.deleteUser(id);
        if (authDeleteError && !/not[\s_-]*found/i.test(authDeleteError.message || "")) {
          await logSystemError({
            request,
            source: "student_hard_delete_api",
            actorType: "admin",
            errorMessage: `Falha ao excluir usuário no Supabase Auth: ${authDeleteError.message}`,
            safeDetails: { studentId: id, mode },
            severity: "error",
          });
          return NextResponse.json({ ok: false, message: "Falha ao remover a conta de autenticação. O histórico já foi limpo; repita a operação para concluir." }, { status: 500 });
        }
      }

      if (student) {
        const { error: studentDeleteError } = await supabase.from("students").delete().eq("id", id);
        if (studentDeleteError) {
          await logSystemError({
            request,
            source: "student_hard_delete_api",
            actorType: "admin",
            errorMessage: `Auth removido, mas falha ao excluir students: ${studentDeleteError.message}`,
            safeDetails: { studentId: id, mode },
            severity: "error",
          });
          return NextResponse.json({ ok: false, message: "Exclusão incompleta: o registro do aluno permanece. Repita a exclusão para concluir a limpeza." }, { status: 500 });
        }
      }

      if (profile) {
        const { error: profileDeleteError } = await supabase.from("profiles").delete().eq("id", id);
        if (profileDeleteError) {
          await logSystemError({
            request,
            source: "student_hard_delete_api",
            actorType: "admin",
            errorMessage: `Auth e students removidos, mas falha ao excluir profiles: ${profileDeleteError.message}`,
            safeDetails: { studentId: id, mode },
            severity: "error",
          });
          return NextResponse.json({ ok: false, message: "Exclusão incompleta: o perfil do aluno permanece. Repita a exclusão para concluir a limpeza." }, { status: 500 });
        }
      }

      const { data: studentCheck } = await supabase.from("students").select("id").eq("id", id).maybeSingle();
      const { data: profileCheck } = await supabase.from("profiles").select("id").eq("id", id).maybeSingle();
      const { data: authCheck } = await supabase.auth.admin.getUserById(id);

      if (studentCheck || profileCheck || authCheck?.user) {
        await logSystemError({
          request,
          source: "student_hard_delete_api",
          actorType: "admin",
          errorMessage: "Reverificação pós-exclusão definitiva encontrou camadas remanescentes.",
          safeDetails: {
            studentId: id,
            remaining: { students: Boolean(studentCheck), profiles: Boolean(profileCheck), auth: Boolean(authCheck?.user) },
          },
          severity: "error",
        });
        return NextResponse.json({ ok: false, message: "Exclusão incompleta. Repita a exclusão para concluir a limpeza." }, { status: 500 });
      }
    }

    await logActivity({
      request,
      actorType: "admin",
      actorId: admin.id,
      actorName: admin.full_name || "Admin",
      action: "student_hard_deleted",
      entityType: "student",
      entityId: id,
      metadata: { email: studentEmail, name: student?.name ?? null, mode, had_history: dependencies },
    });

    return NextResponse.json({
      ok: true,
      mode,
      message: mode === "student_condition_only"
        ? "Condição de aluno e histórico removidos. A conta profissional foi preservada."
        : "Aluno e histórico excluídos definitivamente.",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro inesperado.";
    await logSystemError({
      request,
      source: "student_hard_delete_api",
      actorType: "admin",
      errorMessage: message,
      safeDetails: { studentId: id },
      severity: "error",
    });
    return NextResponse.json({ ok: false, message: "Erro inesperado ao excluir aluno definitivamente." }, { status: 500 });
  }
}
