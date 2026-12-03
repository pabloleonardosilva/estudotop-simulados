import { resolveContextualSettings } from "@/lib/server/contextualSimuladoSettings";
import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/server/supabaseAdmin";
import { getStudentFromRequest } from "@/lib/server/supabaseStudentAuth";
import { logSystemError } from "@/app/lib/server/auditLogger";
import { effectiveEventStatus } from "@/lib/server/simuladoEvents";
import {
  finalScheduledReleaseAt,
  lockedReleaseCondition,
  resolveReleaseMode,
  type JornadaReleaseMode,
  type LockedReleaseCondition,
} from "@/app/admin/jornadas/utils";

type AttemptRow = {
  id: string;
  simulado_id: string;
  status: string;
  attempt_number: number;
  answered_count: number;
  total_questions: number;
  progress_percent: number;
  started_at: string;
  submitted_at: string | null;
  expires_at: string | null;
  counts_toward_limit: boolean;
  attempt_context: string;
  event_id: string | null;
  event_participant_id: string | null;
  student_jornada_simulado_id: string | null;
};

export async function GET(request: Request) {
  const student = await getStudentFromRequest(request);
  if (!student) {
    return NextResponse.json({ ok: false, message: "Não autenticado" }, { status: 401 });
  }

  const supabase = createSupabaseAdminClient();

  const { data: simulados, error: simuladosError } = await supabase
    .from("simulados")
    .select(
      `
        id,
        title,
        description,
        question_count,
        time_limit_minutes,
        scoring_model,
        instant_feedback_enabled,
        feedback_mode,
        show_answer_key_on_finish,
        published_at,
        status,
        simulado_questions ( id )
      `,
    )
    .eq("status", "published")
    .order("published_at", { ascending: false, nullsFirst: false });

  if (simuladosError) {
    void logSystemError({ source: "api.student.simulados_list", error: simuladosError, request });
    return NextResponse.json(
      { ok: false, message: "Não foi possível carregar os simulados." },
      { status: 500 },
    );
  }

  const allIds = (simulados || []).map((row) => row.id);

  const { data: studentJornadas, error: studentJornadasError } = await supabase
    .from("student_jornadas")
    .select("id, jornada_id, jornadas:jornada_id(id, title, max_attempts, release_mode)")
    .eq("student_id", student.id)
    .eq("status", "active")
    .gt("expires_at", new Date().toISOString().slice(0, 10));

  if (studentJornadasError) {
    void logSystemError({ source: "api.student.simulados_list", error: studentJornadasError, request });
    return NextResponse.json(
      { ok: false, message: "Não foi possível carregar os simulados." },
      { status: 500 },
    );
  }

  const studentJornadaIds = (studentJornadas || []).map((row) => row.id);
  const studentJornadaMeta = new Map<string, { title: string | null; maxAttempts: number; releaseMode: JornadaReleaseMode }>();
  for (const row of studentJornadas || []) {
    const jornada = Array.isArray((row as any).jornadas) ? (row as any).jornadas[0] : (row as any).jornadas;
    studentJornadaMeta.set(row.id, {
      title: jornada?.title || null,
      maxAttempts: jornada.max_attempts,
      releaseMode: resolveReleaseMode(jornada?.release_mode),
    });
  }

  const { data: releaseRows, error: releaseRowsError } = await supabase
    .from("student_jornada_simulados")
    .select("id, student_jornada_id, simulado_id, status, scheduled_release_at")
    .in("student_jornada_id", studentJornadaIds.length ? studentJornadaIds : ["00000000-0000-0000-0000-000000000000"])
    .in("simulado_id", allIds.length ? allIds : ["00000000-0000-0000-0000-000000000000"]);

  if (releaseRowsError) {
    void logSystemError({ source: "api.student.simulados_list", error: releaseRowsError, request });
    return NextResponse.json(
      { ok: false, message: "Não foi possível carregar os simulados." },
      { status: 500 },
    );
  }

  // Comunicação dos Simulados de Jornada ainda bloqueados: condição real (data, anterior,
  // liberação integral ou rotina). Leitura apenas; a liberação continua com o release-job.
  const today = new Date().toISOString().slice(0, 10);
  const lockedInfo = new Map<string, { condition: LockedReleaseCondition; fullReleaseAt: string | null }>();
  const lockedRows = (releaseRows || []).filter((row) => !["available", "in_progress", "completed"].includes(row.status));
  if (lockedRows.length) {
    const enrollmentIds = [...new Set(lockedRows.map((row) => row.student_jornada_id))];
    const { data: scheduleRows, error: scheduleError } = await supabase
      .from("student_jornada_simulados")
      .select("id, student_jornada_id, order_number, status, scheduled_release_at")
      .in("student_jornada_id", enrollmentIds);
    const previousIds = (scheduleRows || []).map((row) => row.id);
    const { data: countedAttempts, error: countedError } = previousIds.length
      ? await supabase
          .from("simulado_attempts")
          .select("student_jornada_simulado_id")
          .eq("student_id", student.id)
          .eq("status", "completed")
          .eq("counts_toward_limit", true)
          .in("student_jornada_simulado_id", previousIds)
      : { data: [], error: null };
    if (scheduleError || countedError) {
      void logSystemError({ source: "api.student.simulados_list.release_condition", error: scheduleError || countedError, request });
    } else {
      const completedIds = new Set((countedAttempts || []).map((row) => row.student_jornada_simulado_id));
      for (const row of lockedRows) {
        const enrollmentRows = (scheduleRows || []).filter((item) => item.student_jornada_id === row.student_jornada_id);
        const current = enrollmentRows.find((item) => item.id === row.id);
        const previous = current ? enrollmentRows.find((item) => item.order_number === current.order_number - 1) : null;
        const mode = studentJornadaMeta.get(row.student_jornada_id)!.releaseMode;
        const finalReleaseAt = finalScheduledReleaseAt(enrollmentRows);
        lockedInfo.set(row.id, {
          condition: lockedReleaseCondition({
            mode,
            scheduledReleaseAt: String(row.scheduled_release_at),
            finalReleaseAt,
            previousCompleted: !previous || previous.status === "completed" || completedIds.has(previous.id),
            today,
          }),
          fullReleaseAt: mode === "schedule_and_previous_full_release" ? finalReleaseAt : null,
        });
      }
    }
  }

  const releaseContexts = (releaseRows || []).map((row) => ({
    type: "jornada" as const,
    id: row.id,
    simuladoId: row.simulado_id,
    released: ["available", "in_progress", "completed"].includes(row.status),
    releaseDate: row.scheduled_release_at,
    studentJornadaId: row.student_jornada_id,
    maxAttempts: studentJornadaMeta.get(row.student_jornada_id)!.maxAttempts,
    jornadaTitle: studentJornadaMeta.get(row.student_jornada_id)?.title || null,
    eventId: null,
    eventName: null,
    eventResultReleased: null,
  }));

  const { data: eventParticipants, error: eventParticipantsError } = await supabase
    .from("simulado_event_participants")
    .select("id,event_id,result_released_at,access_status,simulado_events:event_id(id,name,status,starts_at,ends_at,simulado_id,max_attempts)")
    .eq("student_id", student.id)
    .eq("access_status", "active");

  if (eventParticipantsError) {
    void logSystemError({ source: "api.student.simulados_list.events", error: eventParticipantsError, request });
    return NextResponse.json({ ok: false, message: "Não foi possível carregar os simulados dos seus Eventos." }, { status: 500 });
  }

  const eventContexts = (eventParticipants || []).flatMap((participant) => {
    const event = Array.isArray(participant.simulado_events) ? participant.simulado_events[0] : participant.simulado_events;
    if (!event?.simulado_id || effectiveEventStatus(event) !== "active") return [];
    return [{
      type: "event" as const,
      id: participant.id,
      simuladoId: event.simulado_id,
      released: true,
      releaseDate: event.starts_at,
      studentJornadaId: null,
      jornadaTitle: null,
      maxAttempts: event.max_attempts,
      eventId: event.id,
      eventName: event.name,
      eventResultReleased: Boolean(participant.result_released_at),
    }];
  });

  type SimuladoRow = NonNullable<typeof simulados>[number];
  type SimuladoContext = (typeof releaseContexts)[number] | (typeof eventContexts)[number];
  const visibleSimulados: Array<{ simulado: SimuladoRow; context: SimuladoContext | null }> = [];
  for (const simulado of simulados || []) {
    const matchingEventContexts = eventContexts.filter((context) => context.simuladoId === simulado.id);

    for (const release of releaseContexts) {
      if (release.simuladoId === simulado.id) visibleSimulados.push({ simulado, context: release });
    }
    for (const eventContext of matchingEventContexts) {
      visibleSimulados.push({ simulado, context: eventContext });
    }
  }

  const ids = [...new Set(visibleSimulados.map((row) => row.simulado.id))];

  const { data: attempts, error: attemptsError } = await supabase
    .from("simulado_attempts")
    .select(
      "id, simulado_id, status, attempt_number, answered_count, total_questions, progress_percent, started_at, submitted_at, expires_at, counts_toward_limit, attempt_context, event_id, event_participant_id, student_jornada_simulado_id",
    )
    .eq("student_id", student.id)
    .in("simulado_id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);

  if (attemptsError) {
    void logSystemError({ source: "api.student.simulados_list", error: attemptsError, request });
    return NextResponse.json(
      { ok: false, message: "Não foi possível carregar os simulados." },
      { status: 500 },
    );
  }

  const attemptsBySimulado = new Map<string, AttemptRow[]>();
  for (const row of (attempts || []) as AttemptRow[]) {
    const list = attemptsBySimulado.get(row.simulado_id) || [];
    list.push(row);
    attemptsBySimulado.set(row.simulado_id, list);
  }

  try {
  const items = await Promise.all(visibleSimulados.map(async ({ simulado, context }) => {
    const settings = context ? await resolveContextualSettings(supabase, student.id, simulado.id, context.type === "event" ? { type: "event", eventId: context.eventId!, eventParticipantId: context.id } : { type: "jornada", studentJornadaSimuladoId: context.id }, (simulado as unknown as { navigation_type?: string }).navigation_type) : {};
    const allAttempts = (attemptsBySimulado.get(simulado.id) || []).filter((attempt) => context?.type === "event"
      ? attempt.attempt_context === "event" && attempt.event_id === context.eventId && attempt.event_participant_id === context.id
      : context?.type === "jornada"
        ? attempt.attempt_context === "jornada" && attempt.student_jornada_simulado_id === context.id
        : attempt.attempt_context === "standalone" && !attempt.event_id && !attempt.event_participant_id && !attempt.student_jornada_simulado_id);
    const inProgress = allAttempts.find((row) => row.status === "in_progress") || null;
    const limitAttempts = allAttempts.filter((row) => row.counts_toward_limit);
    const completed = limitAttempts.filter((row) => row.status === "completed");
    const incomplete = limitAttempts.filter((row) => row.status !== "completed");
    const disqualified = allAttempts.filter((row) => row.status === "disqualified");
    const used = limitAttempts.length;
    const total = context!.maxAttempts;
    const remaining = total === null ? null : Math.max(total - used, 0);
    const questionsCount = simulado.question_count ?? (simulado.simulado_questions || []).length;

    let studentStatus: "not_started" | "in_progress" | "completed" | "no_attempts" = "not_started";
    if (inProgress) studentStatus = "in_progress";
    else if (completed.length > 0) studentStatus = "completed";
    if (total !== null && remaining === 0 && !inProgress && completed.length === 0)
      studentStatus = "no_attempts";

    const locked = Boolean(context?.type === "jornada" && !context.released);

    return {
      id: simulado.id,
      title: simulado.title,
      description: simulado.description,
      question_count: questionsCount,
      time_limit_minutes: simulado.time_limit_minutes,
      attempt_limit: total,
      scoring_model: simulado.scoring_model,
      instant_feedback_enabled: (simulado as any).feedback_mode === "instant" || simulado.instant_feedback_enabled,
      feedback_mode: (simulado as any).feedback_mode || (simulado.instant_feedback_enabled ? "instant" : "final_only"),
      published_at: simulado.published_at,
      student_status: studentStatus,
      attempts_used: used,
      attempts_completed: completed.length,
      attempts_incomplete: incomplete.length,
      attempts_remaining: remaining,
      in_progress_attempt: inProgress,
      last_completed_attempt: completed[0] || null,
      disqualified_count: disqualified.length,
      locked,
      release_date: locked ? context?.releaseDate ?? null : null,
      release_condition: locked ? lockedInfo.get(context!.id)?.condition ?? null : null,
      full_release_at: locked ? lockedInfo.get(context!.id)?.fullReleaseAt ?? null : null,
      jornada_id: context?.studentJornadaId ?? null,
      jornada_title: context?.jornadaTitle ?? null,
      event_id: context?.eventId ?? null,
      event_name: context?.eventName ?? null,
      event_result_released: context?.eventResultReleased ?? null,
      ...settings,
    };
  }));

  return NextResponse.json({ ok: true, simulados: items });
  } catch (error) { void logSystemError({ source: "api.student.simulados_list.settings", error, request }); return NextResponse.json({ ok: false, message: "Configuracao contextual indisponivel." }, { status: 500 }); }
}
