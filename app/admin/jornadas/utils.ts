import type { JornadaCategory, JornadaScopeType, JornadaStatus, StudentJornadaStatus } from "./types";

export const JORNADA_CATEGORIES: Array<{ value: JornadaCategory; label: string; description: string; image: string }> = [
  { value: "saude", label: "Área da Saúde", description: "Jornadas para concursos e carreiras da saúde.", image: "/jornadas/categories/saude.webp" },
  { value: "policial", label: "Policial", description: "Jornadas para carreiras policiais e de segurança pública.", image: "/jornadas/categories/policial.webp" },
  { value: "tribunais", label: "Tribunais", description: "Jornadas voltadas a tribunais e carreiras jurídicas.", image: "/jornadas/categories/tribunais.webp" },
  { value: "administrativo", label: "Administrativo", description: "Jornadas para prefeituras e carreiras administrativas.", image: "/jornadas/categories/administrativo.webp" },
];

export function jornadaCategoryLabel(category: JornadaCategory | string | null | undefined): string {
  return JORNADA_CATEGORIES.find((item) => item.value === category)?.label || "Categoria não definida";
}

export function jornadaCategoryImage(category: JornadaCategory | string | null | undefined): string {
  return JORNADA_CATEGORIES.find((item) => item.value === category)?.image || "/jornadas/categories/administrativo.webp";
}

function parseDateValue(value: string | null | undefined, dateOnly = false): Date | null {
  if (!value) return null;

  const raw = String(value).trim();
  if (!raw) return null;

  const normalized = dateOnly && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? `${raw}T00:00:00` : raw;
  const date = new Date(normalized);

  if (Number.isNaN(date.getTime())) return null;
  return date;
}

export function formatDate(value: string | null | undefined): string {
  const date = parseDateValue(value, true);
  if (!date) return "—";
  return new Intl.DateTimeFormat("pt-BR").format(date);
}

export function formatDateTime(value: string | null | undefined): string {
  const date = parseDateValue(value);
  if (!date) return "—";
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function statusLabel(status: JornadaStatus | string | null | undefined): string {
  if (status === "published") return "Publicada";
  if (status === "archived") return "Arquivada";
  return "Rascunho";
}

export function statusBadgeClass(status: JornadaStatus | string | null | undefined): string {
  if (status === "published") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (status === "archived") return "border-red-200 bg-red-50 text-red-700";
  return "border-amber-200 bg-amber-50 text-amber-700";
}

export function scopeLabel(scopeType: JornadaScopeType | string | null | undefined, contestName?: string | null): string {
  if (scopeType === "contest") return contestName?.trim() || "Concurso específico";
  return "Geral";
}

export function scopeBadgeClass(scopeType: JornadaScopeType | string | null | undefined): string {
  if (scopeType === "contest") return "border-orange-200 bg-orange-50 text-orange-700";
  return "border-slate-200 bg-slate-50 text-slate-700";
}

export function enrollmentStatusLabel(status: StudentJornadaStatus | string): string {
  if (status === "expired") return "Expirada";
  if (status === "cancelled") return "Cancelada";
  if (status === "paused") return "Pausada";
  return "Ativa";
}

export function enrollmentStatusClass(status: StudentJornadaStatus | string): string {
  if (status === "expired") return "border-amber-200 bg-amber-50 text-amber-700";
  if (status === "cancelled") return "border-red-200 bg-red-50 text-red-700";
  if (status === "paused") return "border-sky-200 bg-sky-50 text-sky-700";
  return "border-emerald-200 bg-emerald-50 text-emerald-700";
}


export function jornadaDurationDays(jornada: { duration_days?: number | null; duration_months?: number | null }): number {
  const explicitDays = Number(jornada.duration_days || 0);
  if (Number.isFinite(explicitDays) && explicitDays > 0) return explicitDays;
  return Math.max(0, Number(jornada.duration_months || 0) * 30);
}

export function daysRemaining(expiresAt: string): string {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exp = parseDateValue(expiresAt, true);
  if (!exp) return "—";
  exp.setHours(0, 0, 0, 0);
  const diff = Math.round((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diff < 0) return "Expirada";
  if (diff === 0) return "Expira hoje";
  if (diff === 1) return "1 dia restante";
  return `${diff} dias restantes`;
}

export function toDateString(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addMonths(date: Date, months: number): Date {
  const result = new Date(date);
  result.setMonth(result.getMonth() + months);
  return result;
}

// Antecedência (D-X) entre o último simulado e o primeiro limite do aluno.
export const RELEASE_LEAD_DAYS = 7;

const DAY_MS = 24 * 60 * 60 * 1000;

// Data-limite do último simulado: X dias antes do primeiro limite aplicável ao
// aluno — a expiração da matrícula (expires_at) ou a data da prova, se houver.
export function calcReleaseDeadline(expiresAt: Date, examDate: Date | null): Date {
  const base = examDate && examDate.getTime() < expiresAt.getTime() ? examDate : expiresAt;
  const deadline = new Date(base);
  deadline.setDate(deadline.getDate() - RELEASE_LEAD_DAYS);
  return deadline;
}

function releaseWindowDays(referenceDate: Date, expiresAt: Date, examDate: Date | null): number {
  const start = new Date(referenceDate);
  start.setHours(0, 0, 0, 0);
  const deadline = calcReleaseDeadline(expiresAt, examDate);
  deadline.setHours(0, 0, 0, 0);
  return Math.round((deadline.getTime() - start.getTime()) / DAY_MS);
}

// Sem janela útil (data-limite já passou ou é o próprio dia de referência):
// todos os simulados ainda bloqueados devem ser liberados imediatamente.
export function isReleaseWindowClosed(referenceDate: Date, expiresAt: Date, examDate: Date | null): boolean {
  return releaseWindowDays(referenceDate, expiresAt, examDate) <= 0;
}

// Cronograma individual de liberação (fonte única — matrícula manual, Hotmart,
// vínculo de novo simulado, recálculo e prévia admin). O 1º simulado cai na
// entrada e o último planejado na data-limite (calcReleaseDeadline); os demais
// são distribuídos uniformemente, podendo repetir o mesmo dia, sem jamais
// ultrapassar a data-limite. Sem janela útil ou com 1 simulado planejado, tudo
// cai na entrada.
export function calcReleaseSchedule(
  startedAt: Date,
  linkedSimuladoCount: number,
  expiresAt: Date,
  examDate: Date | null,
  plannedSimuladosCount = linkedSimuladoCount,
): Date[] {
  if (linkedSimuladoCount === 0) return [];

  const calculationBase = Math.max(1, plannedSimuladosCount || linkedSimuladoCount);
  const windowDays = releaseWindowDays(startedAt, expiresAt, examDate);

  if (calculationBase <= 1 || windowDays <= 0) {
    return Array.from({ length: linkedSimuladoCount }, () => new Date(startedAt));
  }

  return Array.from({ length: linkedSimuladoCount }, (_, i) => {
    const slot = Math.min(i, calculationBase - 1);
    const offsetDays = Math.floor((slot * windowDays) / (calculationBase - 1));
    return new Date(startedAt.getTime() + offsetDays * DAY_MS);
  });
}

// Modalidade de liberação dos Simulados (jornadas.release_mode). Não altera o
// cronograma: decide apenas se um Simulado bloqueado, com data já atingida,
// ainda depende da conclusão do anterior.
export const RELEASE_MODES = ["schedule_only", "schedule_and_previous", "schedule_and_previous_full_release"] as const;
export type JornadaReleaseMode = (typeof RELEASE_MODES)[number];

// Default do banco: Jornadas anteriores à configuração mantêm a regra progressiva.
export const LEGACY_RELEASE_MODE: JornadaReleaseMode = "schedule_and_previous";
// Opção inicial de novas Jornadas (aplicada pela API e pela interface, não pelo banco).
export const NEW_JORNADA_RELEASE_MODE: JornadaReleaseMode = "schedule_and_previous_full_release";

export const RELEASE_MODE_LABELS: Record<JornadaReleaseMode, string> = {
  schedule_only: "Liberação por cronograma",
  schedule_and_previous: "Liberação progressiva",
  schedule_and_previous_full_release: "Liberação progressiva com acesso integral",
};

export function isReleaseMode(value: unknown): value is JornadaReleaseMode {
  return typeof value === "string" && (RELEASE_MODES as readonly string[]).includes(value);
}

export function resolveReleaseMode(value: unknown): JornadaReleaseMode {
  return isReleaseMode(value) ? value : LEGACY_RELEASE_MODE;
}

// Data programada (YYYY-MM-DD) do último Simulado da sequência da matrícula.
export function finalScheduledReleaseAt(items: Array<{ order_number: number; scheduled_release_at: string | null }>): string | null {
  let last: { order_number: number; scheduled_release_at: string | null } | null = null;
  for (const item of items) if (!last || item.order_number > last.order_number) last = item;
  return last?.scheduled_release_at ? String(last.scheduled_release_at).slice(0, 10) : null;
}

// Para um Simulado bloqueado cuja data programada já chegou: a liberação ainda
// exige a conclusão do anterior? Datas comparadas como YYYY-MM-DD (UTC do cron).
export function releaseRequiresPrevious(mode: JornadaReleaseMode, finalReleaseAt: string | null, today: string): boolean {
  if (mode === "schedule_only") return false;
  if (mode === "schedule_and_previous_full_release" && finalReleaseAt && finalReleaseAt <= today) return false;
  return true;
}

// Só para comunicar ao aluno o que ainda mantém um Simulado bloqueado (não decide a liberação).
export type LockedReleaseCondition =
  | "scheduled"
  | "scheduled_after_previous"
  | "scheduled_full_release"
  | "awaiting_previous"
  | "awaiting_previous_or_full_release"
  | "awaiting_routine";

export function lockedReleaseCondition(params: {
  mode: JornadaReleaseMode;
  scheduledReleaseAt: string;
  finalReleaseAt: string | null;
  previousCompleted: boolean;
  today: string;
}): LockedReleaseCondition {
  const scheduled = params.scheduledReleaseAt.slice(0, 10);
  const integral = params.mode === "schedule_and_previous_full_release" && Boolean(params.finalReleaseAt);
  // Na data da liberação integral, o anterior deixa de ser exigido.
  const atIntegralDate = integral && scheduled >= (params.finalReleaseAt as string);
  const needsPrevious = releaseRequiresPrevious(params.mode, params.finalReleaseAt, params.today) && !params.previousCompleted && !atIntegralDate;
  if (scheduled > params.today) return needsPrevious ? "scheduled_after_previous" : atIntegralDate ? "scheduled_full_release" : "scheduled";
  if (!needsPrevious) return "awaiting_routine";
  return integral ? "awaiting_previous_or_full_release" : "awaiting_previous";
}
