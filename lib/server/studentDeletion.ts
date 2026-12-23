import "server-only";
import type { User } from "@supabase/supabase-js";
import type { createSupabaseAdminClient } from "./supabaseAdmin";

type AdminClient = ReturnType<typeof createSupabaseAdminClient>;

/**
 * Regra única de exclusão de aluno, compartilhada por
 * DELETE /api/admin/students/[id] (sem histórico) e
 * POST /api/admin/students/[id]/hard-delete (com histórico, confirmação reforçada).
 *
 * - full_identity: aluno puro (profiles.role = "student" ou sem profile, sem
 *   registro em professors). Remove histórico, Auth (cascateia students/profiles)
 *   e resíduos cadastrais do e-mail.
 * - student_condition_only: a mesma identidade possui papel profissional
 *   (profiles.role diferente de "student" e de "admin", ou registro em
 *   professors). Remove somente histórico + students; Auth, profiles e
 *   professors sobrevivem.
 * - admin: nunca excluído por este fluxo.
 */
export type StudentDeletionMode = "full_identity" | "student_condition_only";

export type StudentDeletionTarget = {
  mode: StudentDeletionMode;
  student: { id: string; name: string | null; email: string | null } | null;
  profile: { id: string; role: string | null } | null;
  authUser: User | null;
  email: string | null;
};

export type StudentDeletionTargetResult =
  | { ok: true; target: StudentDeletionTarget }
  | { ok: false; status: 403 | 404 | 500; message: string };

export async function resolveStudentDeletionTarget(supabase: AdminClient, id: string): Promise<StudentDeletionTargetResult> {
  const [studentRes, profileRes, professorRes, authRes] = await Promise.all([
    supabase.from("students").select("id, name, email").eq("id", id).maybeSingle(),
    supabase.from("profiles").select("id, role").eq("id", id).maybeSingle(),
    supabase.from("professors").select("id").eq("id", id).maybeSingle(),
    supabase.auth.admin.getUserById(id),
  ]);

  const authNotFound = Boolean(authRes.error && /not[\s_-]*found/i.test(authRes.error.message || ""));
  if (studentRes.error || profileRes.error || professorRes.error || (authRes.error && !authNotFound)) {
    return { ok: false, status: 500, message: "Não foi possível identificar a conta do aluno. Nenhum dado foi excluído." };
  }

  const student = (studentRes.data as StudentDeletionTarget["student"]) ?? null;
  const profile = (profileRes.data as StudentDeletionTarget["profile"]) ?? null;
  const authUser = authRes.data?.user ?? null;

  if (!student && !profile && !authUser) {
    return { ok: false, status: 404, message: "Aluno não encontrado." };
  }
  if (profile?.role === "admin") {
    return { ok: false, status: 403, message: "Contas administrativas nunca podem ser excluídas por este fluxo." };
  }

  const hasProfessionalRole = Boolean(professorRes.data) || Boolean(profile && profile.role !== "student");
  if (hasProfessionalRole && !student) {
    return { ok: false, status: 404, message: "Esta conta não possui condição de aluno para remover." };
  }

  return {
    ok: true,
    target: {
      mode: hasProfessionalRole ? "student_condition_only" : "full_identity",
      student,
      profile,
      authUser,
      email: (student?.email || authUser?.email || "").trim().toLowerCase() || null,
    },
  };
}

/**
 * Registros comerciais Hotmart referenciam students/student_jornadas/
 * simulado_event_participants com ON DELETE RESTRICT e são preservados
 * (mesma regra da exclusão de Jornada). Enquanto existirem, nenhuma exclusão
 * de aluno começa — evita limpar histórico e depois falhar na FK.
 */
export async function countStudentCommercialRecords(supabase: AdminClient, id: string): Promise<number | null> {
  const results = await Promise.all([
    supabase.from("hotmart_transactions").select("id", { count: "exact", head: true }).or(`student_id.eq.${id},possible_duplicate_student_id.eq.${id}`),
    supabase.from("hotmart_access_links").select("id", { count: "exact", head: true }).eq("student_id", id),
    supabase.from("hotmart_history").select("id", { count: "exact", head: true }).eq("student_id", id),
  ]);
  if (results.some((result) => result.error)) return null;
  return results.reduce((total, result) => total + (result.count ?? 0), 0);
}

export const STUDENT_COMMERCIAL_RECORDS_MESSAGE =
  "Este aluno possui registros comerciais da Hotmart, que são preservados e impedem a exclusão. Nenhum dado foi excluído. Desative a conta para suspender o acesso.";

/**
 * Inventário do histórico acadêmico (auditoria e bloqueio da exclusão comum).
 * Tabelas filhas que caem por CASCADE (simulado_answers via tentativa,
 * student_jornada_simulados via matrícula, student_activity_log,
 * simulado_result_change_logs e tickets de ajuda via students) não são listadas.
 */
export const STUDENT_HISTORY_CHECKS: Array<{ type: string; table: string }> = [
  { type: "jornadas", table: "student_jornadas" },
  { type: "tentativas", table: "simulado_attempts" },
  { type: "resultados", table: "simulado_results" },
  { type: "avaliacoes", table: "simulado_feedbacks" },
  { type: "anotacoes", table: "student_simulado_notes" },
  { type: "topcoins", table: "topcoin_earnings" },
  { type: "tentativas_legado", table: "attempts" },
  { type: "simulados_legado", table: "student_simulados" },
];

export const STUDENT_HARD_DELETE_INVENTORY: Array<{ type: string; table: string }> = [
  ...STUDENT_HISTORY_CHECKS,
  { type: "eventos", table: "simulado_event_participants" },
  { type: "video_correcao", table: "student_correction_video_progress" },
  { type: "notificacoes", table: "student_notifications" },
  { type: "lembretes_evento", table: "simulado_event_reminder_recipients" },
  { type: "ajuda", table: "student_help_messages" },
  { type: "atividade", table: "student_activity_log" },
];

export async function countStudentRows(
  supabase: AdminClient,
  id: string,
  checks: Array<{ type: string; table: string }>,
): Promise<{ dependencies: Array<{ type: string; count: number }>; failedTable: string | null }> {
  const results = await Promise.all(
    checks.map((check) => supabase.from(check.table).select("id", { count: "exact", head: true }).eq("student_id", id)),
  );
  const dependencies: Array<{ type: string; count: number }> = [];
  let failedTable: string | null = null;
  results.forEach((result, index) => {
    if (result.error) failedTable ??= checks[index].table;
    else if ((result.count ?? 0) > 0) dependencies.push({ type: checks[index].type, count: result.count ?? 0 });
  });
  return { dependencies, failedTable };
}

/**
 * Ordem determinada pelas FKs reais (pg_constraint), idempotente (DELETE de 0
 * linhas é sucesso):
 * - simulado_attempts antes de student_jornadas (student_jornada_simulado_id
 *   RESTRICT) e antes de simulado_event_participants (event_participant_id
 *   RESTRICT). Apagar a tentativa cascateia simulado_answers, simulado_results
 *   e topcoin_earnings da tentativa.
 * - simulado_results, topcoin_earnings, simulado_feedbacks e
 *   simulado_event_reminder_recipients cascateiam de auth.users, mas são
 *   apagados explicitamente porque no modo student_condition_only o Auth
 *   sobrevive.
 * - student_jornadas cascateia student_jornada_simulados.
 * - attempts/student_simulados (legado) não têm FK e ficariam órfãs.
 * Nunca toca jornadas, jornada_simulados, simulados, questions,
 * simulado_questions, simulado_events nem logs de auditoria/segurança.
 */
export const STUDENT_ACADEMIC_CLEANUP_STEPS: string[] = [
  "simulado_feedbacks",
  "simulado_attempts",
  "simulado_results",
  "topcoin_earnings",
  "attempts",
  "simulado_event_reminder_recipients",
  "simulado_event_participants",
  "student_jornadas",
  "student_simulados",
  "student_correction_video_progress",
  "student_simulado_notes",
  "student_notifications",
];
