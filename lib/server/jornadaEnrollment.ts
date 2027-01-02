import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { resolveReleaseMode } from "@/app/admin/jornadas/utils";
import {
  approvedStudentJornadaConsolidatedPlainText,
  approvedStudentJornadaConsolidatedTemplate,
  pendingStudentJornadaConsolidatedPlainText,
  pendingStudentJornadaConsolidatedTemplate,
} from "@/app/lib/email/jornadaEmailTemplates";
import { getPublicAppUrl } from "@/lib/server/publicAppUrl";
import { validityLabel, type FirstAccessLink } from "@/lib/server/eventEnrollment";

/** Conta que não consegue entrar na plataforma: nenhum e-mail pode anunciar acesso disponível. */
export function isAccountRestricted(student: { status: string } | null, profile: { is_active: boolean | null; must_change_password: boolean | null } | null) {
  if (!student || !profile) return true;
  if (student.status === "active") return profile.is_active === false;
  // Cadastro em análise só entra ao definir a primeira senha por um link autorizado.
  return student.status !== "pending" || !profile.must_change_password;
}

type EnrollmentEmailInput = { enrollmentId: string; studentName: string | null; link: FirstAccessLink | null; accountApproved?: boolean; purchasedProduct?: string; renewed?: boolean };

/** Dados reais da matrícula gravada. Falha se a Jornada tem Simulados e a matrícula está sem cronograma. */
export async function loadJornadaEnrollmentEmail(supabase: SupabaseClient, input: EnrollmentEmailInput) {
  const { data: enrollment, error } = await supabase.from("student_jornadas").select("jornada_id,started_at,expires_at").eq("id", input.enrollmentId).maybeSingle();
  if (error || !enrollment) throw new Error("JORNADA_ENROLLMENT_UNAVAILABLE");
  const [jornadaResult, linkedResult, scheduleResult] = await Promise.all([
    supabase.from("jornadas").select("title,planned_simulados_count,exam_date,release_mode").eq("id", enrollment.jornada_id).maybeSingle(),
    supabase.from("jornada_simulados").select("id").eq("jornada_id", enrollment.jornada_id),
    supabase.from("student_jornada_simulados").select("id,simulado_id,order_number,scheduled_release_at,status").eq("student_jornada_id", input.enrollmentId).order("order_number"),
  ]);
  const jornada = jornadaResult.data;
  if (jornadaResult.error || linkedResult.error || scheduleResult.error || !jornada) throw new Error("JORNADA_ENROLLMENT_UNAVAILABLE");
  const rows = scheduleResult.data || [];
  if (linkedResult.data?.length && !rows.length) throw new Error("JORNADA_ENROLLMENT_WITHOUT_SCHEDULE");

  const { data: simulados, error: simuladosError } = rows.length
    ? await supabase.from("simulados").select("id,title").in("id", rows.map((row) => row.simulado_id))
    : { data: [], error: null };
  if (simuladosError) throw new Error("JORNADA_ENROLLMENT_UNAVAILABLE");
  const titles = new Map((simulados || []).map((item) => [item.id, item.title as string]));
  const schedule = rows.map((row) => ({
    order: row.order_number as number,
    title: titles.get(row.simulado_id) || `Simulado ${row.order_number}`,
    scheduledReleaseAt: row.scheduled_release_at as string,
    status: row.status as string,
  }));
  const appUrl = getPublicAppUrl();
  const title = jornada.title as string;
  return {
    subject: `Matrícula ${input.renewed ? "renovada" : "confirmada"} — ${title.replace(/\s+/g, " ").trim()}`,
    props: {
      studentName: input.studentName?.trim() || "aluno",
      jornadaTitle: title,
      startedAt: enrollment.started_at as string,
      expiresAt: enrollment.expires_at as string,
      totalSimulados: Number(jornada.planned_simulados_count || rows.length),
      examDate: jornada.exam_date as string | null,
      releaseMode: resolveReleaseMode(jornada.release_mode),
      schedule,
      purchasedProduct: input.purchasedProduct,
      accountApproved: input.accountApproved,
      renewed: input.renewed,
      loginUrl: `${appUrl}/login`,
      ctaUrl: input.link ? `${appUrl}/primeiro-acesso?token=${encodeURIComponent(input.link.token)}` : `${appUrl}/login`,
      linkValidity: input.link ? validityLabel(input.link.expiresAt) : "",
    },
  };
}

/** Confirmação de matrícula pronta para envio, igual para Admin, Hotmart, reprocessamento e reenvio. */
export async function buildJornadaEnrollmentEmail(supabase: SupabaseClient, input: EnrollmentEmailInput) {
  const { subject, props } = await loadJornadaEnrollmentEmail(supabase, input);
  return {
    subject,
    html: input.link ? pendingStudentJornadaConsolidatedTemplate(props) : approvedStudentJornadaConsolidatedTemplate(props),
    text: input.link ? pendingStudentJornadaConsolidatedPlainText(props) : approvedStudentJornadaConsolidatedPlainText(props),
  };
}
