import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/server/authGuard";
import { createSupabaseAdminClient } from "@/lib/server/supabaseAdmin";
import { logActivity } from "@/lib/logging/activity-log";
import { logSystemError } from "@/lib/logging/error-log";
import { StudentAccountError, studentAccountErrorResponse, updateStudentAccountEmail } from "@/lib/server/studentAccountService";
import { removeRegistrationAttemptByEmail } from "@/lib/server/studentRegistrationAttemptService";
import {
  STUDENT_COMMERCIAL_RECORDS_MESSAGE,
  STUDENT_HISTORY_CHECKS,
  countStudentCommercialRecords,
  countStudentRows,
  resolveStudentDeletionTarget,
} from "@/lib/server/studentDeletion";

const STATUS_LABELS: Record<string, string> = {
  pending: "Em análise",
  active: "Ativo",
  blocked: "Bloqueado",
  inactive: "Inativo",
};

const FIELD_LABELS: Record<string, string> = {
  name: "Nome",
  email: "E-mail",
  phone: "Telefone",
  cpf: "CPF",
  notes: "Observações",
  desired_contests: "Concursos de interesse",
};

function isActiveProfile(status: string): boolean {
  return status === "active";
}

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin(request);
  if (admin instanceof NextResponse) return admin;

  try {
    const body = await request.json();
    const { id } = await params;
    const supabase = createSupabaseAdminClient();

    // ── Status change ──────────────────────────────────────────────────────────
    if (body.status !== undefined) {
      const status = body.status as string;
      const validStatuses = ["pending", "active", "blocked", "inactive"];
      if (!validStatuses.includes(status)) {
        return NextResponse.json(
          { ok: false, message: "Status inválido. Use: pending, active, blocked ou inactive." },
          { status: 400 }
        );
      }

      const { data: current } = await supabase
        .from("students")
        .select("status, approved_at")
        .eq("id", id)
        .single();

      // A aprovação inicial (pending → active) é um evento explícito com envio
      // de boas-vindas — nunca acontece por PATCH genérico de status.
      if (status === "active" && current?.status === "pending" && !current?.approved_at) {
        return NextResponse.json(
          {
            ok: false,
            code: "USE_APPROVAL_ACTION",
            message: "Este cadastro aguarda aprovação. Use a ação \"Aprovar cadastro\" para ativar este aluno.",
          },
          { status: 409 }
        );
      }

      const { error: studentError } = await supabase
        .from("students")
        .update({ status })
        .eq("id", id);

      if (studentError) {
        return NextResponse.json({ ok: false, message: studentError.message }, { status: 400 });
      }

      const { error: profileError } = await supabase
        .from("profiles")
        .update({ is_active: isActiveProfile(status) })
        .eq("id", id);

      if (profileError) {
        return NextResponse.json({ ok: false, message: profileError.message }, { status: 400 });
      }

      const isReactivation = status === "active" && current?.status === "inactive";

      await supabase.from("student_activity_log").insert({
        student_id: id,
        event_type: isReactivation ? "student_reactivated" : "status_change",
        description: status === "inactive"
          ? `Conta desativada pelo administrador (status: "${STATUS_LABELS[current?.status || ""] || current?.status}" → "Inativo"). Histórico preservado.`
          : isReactivation
            ? "Aluno reativado pelo administrador. Aprovação original preservada; nenhum e-mail de boas-vindas enviado."
            : `Status alterado: "${STATUS_LABELS[current?.status || ""] || current?.status}" → "${STATUS_LABELS[status] || status}"`,
        details: { from: current?.status ?? null, to: status },
        performed_by_name: "Admin",
      });

      await logActivity({
        request,
        actorType: "admin",
        actorName: "Admin",
        action: isReactivation ? "student_reactivated" : "student_status_changed",
        entityType: "student",
        entityId: id,
        metadata: { from: current?.status ?? null, to: status },
      });

      // Mudança genérica de status NUNCA envia e-mail de boas-vindas: o envio
      // pertence exclusivamente à aprovação inicial (rota /approve) e ao
      // reenvio manual. Reativação restabelece o acesso sem contato com o Resend.
      return NextResponse.json({
        ok: true,
        message: isReactivation ? "Aluno reativado com sucesso." : "Status atualizado com sucesso.",
      });
    }

    // ── Field updates ──────────────────────────────────────────────────────────
    const updatableFields = ["name", "phone", "cpf", "notes", "desired_contests"] as const;

    const { data: current, error: fetchError } = await supabase
      .from("students")
      .select([...updatableFields, "email"].join(", "))
      .eq("id", id)
      .single();

    if (fetchError || !current) {
      return NextResponse.json({ ok: false, message: "Aluno não encontrado." }, { status: 404 });
    }

    const updates: Record<string, string | null> = {};
    const changes: Array<{ field: string; from: string | null; to: string | null }> = [];

    for (const field of updatableFields) {
      if (!(field in body)) continue;
      const newVal = body[field] ? String(body[field]).trim() || null : null;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const oldVal = (current as any)[field] ?? null;
      if (newVal !== oldVal) {
        updates[field] = newVal;
        changes.push({ field, from: oldVal, to: newVal });
      }
    }

    if ("email" in body) {
      const newEmail = body.email ? String(body.email).trim().toLowerCase() : null;
      if (!newEmail) {
        return NextResponse.json({ ok: false, message: "E-mail não pode ser vazio." }, { status: 400 });
      }
      if (!isValidEmail(newEmail)) {
        return NextResponse.json({ ok: false, message: "Informe um e-mail válido." }, { status: 400 });
      }
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const oldEmail = (current as any).email ?? null;
      if (newEmail !== oldEmail) {
        const { data: emailConflict } = await supabase
          .from("students")
          .select("id")
          .eq("email", newEmail)
          .neq("id", id)
          .maybeSingle();

        if (emailConflict) {
          return NextResponse.json(
            { ok: false, message: "Este e-mail já está em uso por outro aluno." },
            { status: 409 }
          );
        }

        updates.email = newEmail;
        changes.push({ field: "email", from: oldEmail, to: newEmail });
      }
    }

    if (changes.length === 0) {
      return NextResponse.json({ ok: true, message: "Nenhuma alteração detectada." });
    }

    if ("name" in updates && !updates.name) {
      return NextResponse.json({ ok: false, message: "Nome não pode ser vazio." }, { status: 400 });
    }

    const currentStudent = current as unknown as { email?: unknown };
    const oldEmail = typeof currentStudent.email === "string"
      ? currentStudent.email
      : null;

    if (updates.email) {
      try {
        await updateStudentAccountEmail(supabase, id, oldEmail || "", updates.email);
        delete updates.email;
      } catch (error) {
        return NextResponse.json(studentAccountErrorResponse(error), { status: error instanceof StudentAccountError ? 409 : 500 });
      }
    }

    if (Object.keys(updates).length > 0) {
      const { error: updateError } = await supabase
        .from("students")
        .update(updates)
        .eq("id", id);
      if (updateError) return NextResponse.json({ ok: false, code: "STUDENT_REGISTRATION_FAILED", message: "Não foi possível concluir a atualização cadastral." }, { status: 400 });
    }

    if (updates.name) {
      await supabase.from("profiles").update({ full_name: updates.name }).eq("id", id);
    }

    const logRows = changes.map((c) => ({
      student_id: id,
      event_type: "field_update",
      description: `Campo "${FIELD_LABELS[c.field] || c.field}" atualizado`,
      details: { field: c.field },
      performed_by_name: "Admin",
    }));

    await supabase.from("student_activity_log").insert(logRows);

    await logActivity({
      request,
      actorType: "admin",
      actorName: "Admin",
      action: "student_fields_updated",
      entityType: "student",
      entityId: id,
      metadata: { fields: changes.map((change) => change.field) },
    });

    return NextResponse.json({ ok: true, message: "Dados atualizados com sucesso." });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro inesperado.";
    await logSystemError({
      request,
      source: "student_update_api",
      actorType: "admin",
      errorMessage: message,
      safeDetails: { studentId: (await params).id },
      severity: "error",
    });
    return NextResponse.json({ ok: false, message }, { status: 500 });
  }
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin(request);
  if (admin instanceof NextResponse) return admin;

  const { id } = await params;

  try {
    if (!UUID_PATTERN.test(id)) {
      return NextResponse.json({ ok: false, message: "Identificador de aluno inválido." }, { status: 400 });
    }

    const supabase = createSupabaseAdminClient();

    const resolved = await resolveStudentDeletionTarget(supabase, id);
    if (!resolved.ok) {
      return NextResponse.json({ ok: false, message: resolved.message }, { status: resolved.status });
    }
    const { mode, student, profile, authUser, email: studentEmail } = resolved.target;

    const { dependencies, failedTable } = await countStudentRows(supabase, id, STUDENT_HISTORY_CHECKS);
    if (failedTable) {
      await logSystemError({
        request,
        source: "student_delete_api",
        actorType: "admin",
        errorMessage: `Falha ao verificar vínculos em ${failedTable}`,
        safeDetails: { studentId: id },
        severity: "error",
      });
      return NextResponse.json(
        { ok: false, message: "Não foi possível verificar os vínculos do aluno. Nada foi excluído." },
        { status: 500 }
      );
    }

    // Primeiro nível: histórico detectado → a UI oferece a confirmação
    // reforçada (POST .../hard-delete). Esta rota nunca apaga histórico.
    if (dependencies.length > 0) {
      return NextResponse.json(
        {
          ok: false,
          code: "STUDENT_HAS_HISTORY",
          message: "Este aluno possui histórico. A exclusão simples foi bloqueada; desative a conta ou use a exclusão total com confirmação reforçada.",
          dependencies,
        },
        { status: 409 }
      );
    }

    const commercialRecords = await countStudentCommercialRecords(supabase, id);
    if (commercialRecords === null) {
      return NextResponse.json(
        { ok: false, message: "Não foi possível verificar os vínculos comerciais do aluno. Nada foi excluído." },
        { status: 500 }
      );
    }
    if (commercialRecords > 0) {
      return NextResponse.json(
        { ok: false, code: "STUDENT_HAS_COMMERCIAL_RECORDS", message: STUDENT_COMMERCIAL_RECORDS_MESSAGE },
        { status: 409 }
      );
    }

    if (mode === "student_condition_only") {
      // Identidade profissional compartilhada (ex.: professor também aluno):
      // remove só a condição de aluno; Auth, profiles e professors permanecem.
      const { error: participantsError } = await supabase
        .from("simulado_event_participants")
        .delete()
        .eq("student_id", id)
        .is("representative_attempt_id", null);
      const { error: studentDeleteError } = participantsError
        ? { error: participantsError }
        : await supabase.from("students").delete().eq("id", id);
      const { data: studentCheck } = await supabase.from("students").select("id").eq("id", id).maybeSingle();
      if (studentDeleteError || studentCheck) {
        await logSystemError({
          request,
          source: "student_delete_api",
          actorType: "admin",
          errorMessage: `Falha ao remover a condição de aluno: ${studentDeleteError?.message || "registro remanescente"}`,
          safeDetails: { studentId: id, mode },
          severity: "error",
        });
        return NextResponse.json(
          { ok: false, message: "Não foi possível remover a condição de aluno. A conta profissional não foi alterada." },
          { status: 500 }
        );
      }

      await logActivity({
        request,
        actorType: "admin",
        actorName: "Admin",
        action: "student_deleted",
        entityType: "student",
        entityId: id,
        metadata: { email: studentEmail, name: student?.name ?? null, mode },
      });

      return NextResponse.json({ ok: true, mode, message: "Condição de aluno removida. A conta profissional foi preservada." });
    }

    // 1. Registros temporários de confirmação (por user_id e por e-mail).
    const { error: confirmByUserError } = await supabase
      .from("student_registration_confirmations")
      .delete()
      .eq("user_id", id);
    if (confirmByUserError) {
      return NextResponse.json(
        { ok: false, message: "Falha ao limpar confirmações de cadastro. Nada essencial foi excluído." },
        { status: 500 }
      );
    }
    if (studentEmail) {
      await supabase.from("student_registration_confirmations").delete().eq("email", studentEmail);
      // Intenções de ingresso em Evento ainda pendentes (não consumidas) para este
      // e-mail. Consumidas são histórico de auditoria e não são tocadas; pendentes
      // não têm valor de auditoria e, se deixadas, ocupariam o índice único parcial
      // (event_id, lower(email)) até expirar (24h), atrasando um recadastro legítimo.
      await supabase.from("simulado_event_join_intents").delete().eq("email", studentEmail).is("consumed_at", null);
      await removeRegistrationAttemptByEmail(supabase, studentEmail);
    }

    // 1b. Participações em Evento sem tentativa real. simulado_event_participants.student_id
    //     usa "on delete restrict" no banco; a verificação de tentativas acima já garante
    //     que não existe tentativa real associada a este aluno, então é seguro remover.
    const { error: eventParticipantsError } = await supabase
      .from("simulado_event_participants")
      .delete()
      .eq("student_id", id)
      .is("representative_attempt_id", null);
    if (eventParticipantsError) {
      return NextResponse.json(
        { ok: false, message: "Falha ao limpar participações em Evento sem tentativa real. Nada essencial foi excluído." },
        { status: 500 }
      );
    }

    // 2. Supabase Auth primeiro: se falhar, students/profiles permanecem intactos
    //    e visíveis no Admin (nunca produz conta invisível). Repetir a operação
    //    é seguro: cada camada trata "já não existe" como etapa concluída.
    if (authUser) {
      const { error: authDeleteError } = await supabase.auth.admin.deleteUser(id);
      if (authDeleteError && !/not[\s_-]*found/i.test(authDeleteError.message || "")) {
        await logSystemError({
          request,
          source: "student_delete_api",
          actorType: "admin",
          errorMessage: `Falha ao excluir usuário no Supabase Auth: ${authDeleteError.message}`,
          safeDetails: { studentId: id },
          severity: "error",
        });
        return NextResponse.json(
          { ok: false, message: "Falha ao remover a conta de autenticação. Nenhum dado do aluno foi excluído." },
          { status: 500 }
        );
      }
    }

    // 3. students (student_activity_log, notas e ajustes seguem por CASCADE — aqui já validados como vazios/administrativos).
    if (student) {
      const { error: studentDeleteError } = await supabase.from("students").delete().eq("id", id);
      if (studentDeleteError) {
        await logSystemError({
          request,
          source: "student_delete_api",
          actorType: "admin",
          errorMessage: `Auth removido, mas falha ao excluir students: ${studentDeleteError.message}`,
          safeDetails: { studentId: id },
          severity: "error",
        });
        return NextResponse.json(
          { ok: false, message: "Exclusão incompleta: o registro do aluno permanece. Repita a exclusão para concluir a limpeza." },
          { status: 500 }
        );
      }
    }

    // 4. profiles.
    if (profile) {
      const { error: profileDeleteError } = await supabase.from("profiles").delete().eq("id", id);
      if (profileDeleteError) {
        await logSystemError({
          request,
          source: "student_delete_api",
          actorType: "admin",
          errorMessage: `Auth e students removidos, mas falha ao excluir profiles: ${profileDeleteError.message}`,
          safeDetails: { studentId: id },
          severity: "error",
        });
        return NextResponse.json(
          { ok: false, message: "Exclusão incompleta: o perfil do aluno permanece. Repita a exclusão para concluir a limpeza." },
          { status: 500 }
        );
      }
    }

    // 5. Reverificação final: sucesso somente com as três camadas ausentes.
    const { data: studentCheck } = await supabase.from("students").select("id").eq("id", id).maybeSingle();
    const { data: profileCheck } = await supabase.from("profiles").select("id").eq("id", id).maybeSingle();
    const { data: authCheck } = await supabase.auth.admin.getUserById(id);

    if (studentCheck || profileCheck || authCheck?.user) {
      await logSystemError({
        request,
        source: "student_delete_api",
        actorType: "admin",
        errorMessage: "Reverificação pós-exclusão encontrou camadas remanescentes.",
        safeDetails: {
          studentId: id,
          remaining: {
            students: Boolean(studentCheck),
            profiles: Boolean(profileCheck),
            auth: Boolean(authCheck?.user),
          },
        },
        severity: "error",
      });
      return NextResponse.json(
        { ok: false, message: "Exclusão incompleta. Repita a exclusão para concluir a limpeza." },
        { status: 500 }
      );
    }

    await logActivity({
      request,
      actorType: "admin",
      actorName: "Admin",
      action: "student_deleted",
      entityType: "student",
      entityId: id,
      metadata: { email: studentEmail, name: student?.name ?? null },
    });

    return NextResponse.json({ ok: true, mode, message: "Aluno excluído definitivamente." });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro inesperado.";
    await logSystemError({
      request,
      source: "student_delete_api",
      actorType: "admin",
      errorMessage: message,
      safeDetails: { studentId: id },
      severity: "error",
    });
    return NextResponse.json({ ok: false, message: "Erro inesperado ao excluir aluno." }, { status: 500 });
  }
}
