import { resolveContextualSettings } from "@/lib/server/contextualSimuladoSettings";
import { resolveAttemptLimit } from "@/lib/server/attemptLimit";
import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/server/supabaseAdmin";
import { getStudentFromRequest } from "@/lib/server/supabaseStudentAuth";
import {
  assertStudentCanAccessSimulado,
  getContextualSimuladoAttempts,
  type AttemptExecutionContext,
} from "@/lib/server/studentAssertions";
import { logStudentActivity, logSystemError } from "@/app/lib/server/auditLogger";
import { releaseRequiresPrevious, resolveReleaseMode } from "@/app/admin/jornadas/utils";

type LockedReleaseRow = { student_jornada_id: string; order_number: number; scheduled_release_at: string | null };

function formatBrDate(value: string) {
  const [year, month, day] = value.slice(0, 10).split("-");
  return `${day}/${month}/${year}`;
}

// Somente o texto da recusa (403): com a data já atingida, informa a condição que ainda
// mantém o Simulado bloqueado. Não participa da decisão de acesso.
async function lockedSimuladoMessage(
  supabase: ReturnType<typeof createSupabaseAdminClient>,
  studentId: string,
  rows: LockedReleaseRow[],
) {
  const base = "Este simulado ainda não foi liberado na sua Jornada.";
  const row = rows
    .filter((item) => item.scheduled_release_at)
    .sort((a, b) => String(a.scheduled_release_at).localeCompare(String(b.scheduled_release_at)))[0];
  if (!row?.scheduled_release_at) return base;

  const scheduled = String(row.scheduled_release_at).slice(0, 10);
  const today = new Date().toISOString().slice(0, 10);
  if (scheduled > today) return `${base} Liberação prevista para ${formatBrDate(scheduled)}.`;

  const reached = `${base} A data programada (${formatBrDate(scheduled)}) já chegou.`;
  const [enrollment, last, previous] = await Promise.all([
    supabase.from("student_jornadas").select("jornadas:jornada_id(release_mode)").eq("id", row.student_jornada_id).maybeSingle(),
    supabase
      .from("student_jornada_simulados")
      .select("scheduled_release_at")
      .eq("student_jornada_id", row.student_jornada_id)
      .order("order_number", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("student_jornada_simulados")
      .select("id, status")
      .eq("student_jornada_id", row.student_jornada_id)
      .eq("order_number", row.order_number - 1)
      .maybeSingle(),
  ]);
  if (enrollment.error || last.error || previous.error) return reached;

  const jornada = enrollment.data?.jornadas as unknown as { release_mode?: string } | { release_mode?: string }[] | null;
  const mode = resolveReleaseMode(Array.isArray(jornada) ? jornada[0]?.release_mode : jornada?.release_mode);
  const finalReleaseAt = last.data?.scheduled_release_at ? String(last.data.scheduled_release_at).slice(0, 10) : null;

  let previousCompleted = row.order_number <= 1 || previous.data?.status === "completed";
  if (!previousCompleted && previous.data?.id) {
    const { data: attempt, error } = await supabase
      .from("simulado_attempts")
      .select("id")
      .eq("student_id", studentId)
      .eq("student_jornada_simulado_id", previous.data.id)
      .eq("status", "completed")
      .eq("counts_toward_limit", true)
      .limit(1)
      .maybeSingle();
    if (error) return reached;
    previousCompleted = Boolean(attempt);
  }

  if (releaseRequiresPrevious(mode, finalReleaseAt, today) && !previousCompleted) {
    const integral = mode === "schedule_and_previous_full_release" && finalReleaseAt
      ? ` ou aguarde a liberação integral em ${formatBrDate(finalReleaseAt)}`
      : "";
    return `${reached} Para liberá-lo, conclua o simulado anterior${integral}.`;
  }
  return `${reached} A liberação automática está prevista para a próxima rotina de processamento.`;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const student = await getStudentFromRequest(request);
  if (!student) {
    return NextResponse.json({ ok: false, message: "Não autenticado" }, { status: 401 });
  }

  const { id } = await params;
  const supabase = createSupabaseAdminClient();
  const url = new URL(request.url);
  const eventId = url.searchParams.get("event");
  const jornadaId = url.searchParams.get("jornada");
  if (eventId && jornadaId) {
    return NextResponse.json({ ok: false, message: "Informe apenas um contexto de execução." }, { status: 400 });
  }
  let eventParticipantId: string | null = null;
  let studentJornadaSimuladoId: string | null = null;

  if (eventId) {
    const { data: participant } = await supabase.from("simulado_event_participants").select("id,access_status,simulado_events:event_id(simulado_id)").eq("event_id", eventId).eq("student_id", student.id).maybeSingle();
    const event = participant?.simulado_events as unknown as { simulado_id: string } | null;
    if (!participant || participant.access_status !== "active" || event?.simulado_id !== id) return NextResponse.json({ ok: false, message: "Acesso negado a este Evento." }, { status: 403 });
    eventParticipantId = participant.id;
  } else {
    const accessError = await assertStudentCanAccessSimulado(student.id, id, supabase, request);
    if (accessError) return accessError;
  }

  const { data: simulado, error } = await supabase
    .from("simulados")
    .select(
      `
        id,
        title,
        description,
        status,
        question_count,
        time_limit_minutes,
        show_result_on_finish,
        show_answer_key_on_finish,
        instant_feedback_enabled,
        feedback_mode,
        show_teacher_comment,
        correction_video_url,
        shuffle_questions,
        shuffle_alternatives,
        allow_blank_answers,
        scoring_model,
        navigation_type,
        owl_help_enabled,
        owl_help_limit,
        anti_tab_switch_enabled,
        anti_window_blur_enabled,
        simulado_questions ( id )
      `,
    )
    .eq("id", id)
    .single();

  if (error || !simulado) {
    return NextResponse.json(
      { ok: false, message: "Simulado não encontrado" },
      { status: 404 },
    );
  }

  if (simulado.status !== "published") {
    return NextResponse.json(
      { ok: false, message: "Simulado indisponível no momento" },
      { status: 403 },
    );
  }

  if (!jornadaId && !eventId) {
    const { data: jornadaLink } = await supabase
      .from("jornada_simulados")
      .select("id")
      .eq("simulado_id", id)
      .limit(1)
      .maybeSingle();

    if (jornadaLink) {
      const { data: studentJornadas } = await supabase
        .from("student_jornadas")
        .select("id")
        .eq("student_id", student.id);
      const studentJornadaIds = (studentJornadas || []).map((row) => row.id);

      const { data: releaseRows } = await supabase
        .from("student_jornada_simulados")
        .select("status, scheduled_release_at, student_jornada_id, order_number")
        .eq("simulado_id", id)
        .in("student_jornada_id", studentJornadaIds.length ? studentJornadaIds : ["00000000-0000-0000-0000-000000000000"]);

      const released = (releaseRows || []).some((row) =>
        ["available", "in_progress", "completed"].includes(row.status),
      );

      if (!released) {
        return NextResponse.json(
          {
            ok: false,
            message: await lockedSimuladoMessage(supabase, student.id, (releaseRows || []) as LockedReleaseRow[])
              .catch(() => "Este simulado ainda não foi liberado na sua Jornada."),
          },
          { status: 403 },
        );
      }
    }
  }

  if (jornadaId) {
    const today = new Date().toISOString().slice(0, 10);
    const { data: studentJornada } = await supabase
      .from("student_jornadas")
      .select("id, status, expires_at")
      .eq("id", jornadaId)
      .eq("student_id", student.id)
      .maybeSingle();

    if (!studentJornada || studentJornada.status !== "active" || studentJornada.expires_at <= today) {
      return NextResponse.json(
        { ok: false, message: "Esta Jornada não permite acesso ao simulado no momento." },
        { status: 403 },
      );
    }

    const { data: jornadaSimulado } = await supabase
      .from("student_jornada_simulados")
      .select("id, status")
      .eq("student_jornada_id", jornadaId)
      .eq("simulado_id", id)
      .maybeSingle();

    if (!jornadaSimulado || !["available", "in_progress", "completed"].includes(jornadaSimulado.status)) {
      return NextResponse.json(
        { ok: false, message: "Este simulado ainda não está liberado nesta Jornada." },
        { status: 403 },
      );
    }
    studentJornadaSimuladoId = jornadaSimulado.id;
  }

  const attemptContext: AttemptExecutionContext = eventId && eventParticipantId
    ? { type: "event", eventId, eventParticipantId }
    : studentJornadaSimuladoId
      ? { type: "jornada", studentJornadaSimuladoId }
      : { type: "standalone" };
  const attemptLimit = attemptContext.type === "standalone" ? null : await resolveAttemptLimit(supabase, student.id, id, attemptContext);
  if (attemptContext.type !== "standalone" && (!Number.isInteger(attemptLimit) || Number(attemptLimit) < 1)) {
    return NextResponse.json({ ok: false, message: "Limite de tentativas do contexto indisponivel." }, { status: 500 });
  }
  const { attempts: contextualAttempts, error: attemptsError } = await getContextualSimuladoAttempts(
    supabase,
    student.id,
    id,
    attemptContext,
  );

  if (attemptsError) {
    void logSystemError({ source: "api.student.simulado_detail", error: attemptsError, request, metadata: { simulado_id: id } });
    return NextResponse.json(
      { ok: false, message: "Não foi possível carregar as tentativas." },
      { status: 500 },
    );
  }

  const attempts = [...contextualAttempts].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const inProgress = attempts.find((row) => row.status === "in_progress") || null;
  const completed = attempts.filter((row) => row.status === "completed" && row.counts_toward_limit);
  const used = attempts.filter((row) => row.counts_toward_limit).length;
  const total = attemptLimit ?? 0;
  const remaining = total === null ? null : Math.max(total - used, 0);
  const contextualSettings = attemptContext.type === "standalone" ? {} : await resolveContextualSettings(supabase, student.id, id, attemptContext, simulado.navigation_type);
  const questionsCount = simulado.question_count ?? (simulado.simulado_questions || []).length;

  void logStudentActivity({ studentId: student.id, action: "student.simulado.opened", entityType: "simulado", entityId: id, request });

  return NextResponse.json({
    ok: true,
    simulado: {
      id: simulado.id,
      title: simulado.title,
      description: simulado.description,
      question_count: questionsCount,
      time_limit_minutes: simulado.time_limit_minutes,
      attempt_limit: attemptLimit,
      show_result_on_finish: simulado.show_result_on_finish,
      show_answer_key_on_finish: simulado.show_answer_key_on_finish,
      instant_feedback_enabled: simulado.feedback_mode === "instant" || simulado.instant_feedback_enabled,
      feedback_mode: simulado.feedback_mode || (simulado.instant_feedback_enabled ? "instant" : "final_only"),
      show_teacher_comment: simulado.show_teacher_comment,
      correction_video_url: null,
      shuffle_questions: simulado.shuffle_questions,
      shuffle_alternatives: simulado.shuffle_alternatives,
      allow_blank_answers: simulado.allow_blank_answers,
      scoring_model: simulado.scoring_model,
      navigation_type: simulado.navigation_type || "open",
      owl_help_enabled: Boolean(simulado.owl_help_enabled),
      owl_help_limit: simulado.owl_help_limit ?? null,
      anti_tab_switch_enabled: simulado.anti_tab_switch_enabled ?? true,
      anti_window_blur_enabled: simulado.anti_window_blur_enabled ?? true,
      ...contextualSettings,
    },
    attempts: {
      in_progress: inProgress,
      last_completed: completed[0] || null,
      used,
      remaining,
      total,
    },
  });
}
