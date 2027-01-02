import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { recordHotmartHistory } from "./history";

// Uma matrícula (ou participação) guarda o acesso EFETIVO. Os direitos que o sustentam são
// independentes: cada contratação Hotmart é um hotmart_access_links; o direito administrativo ou
// gratuito é a própria origem do registro. Toda mudança financeira altera apenas o direito da
// contratação e recalcula o acesso a partir dos que continuam válidos.
//
// Operações simultâneas: quem muda um direito recalcula o acesso DEPOIS. O recálculo lê a matrícula, lê os
// direitos e grava somente se a matrícula ainda for a que leu; grava sempre, mesmo sem mudança, para que um
// cálculo simultâneo feito com direitos antigos falhe e seja refeito. Assim, a última gravação da matrícula
// necessariamente considerou todas as mudanças de direito. O banco renova updated_at a cada gravação e
// serializa as gravações da mesma linha; a condição inclui também os campos usados na decisão.

const ADMIN_RIGHT_RECORDED = "admin_right_recorded";
const LEGACY_CONVERSION = "manual_access_converted_to_hotmart";
/** Vínculo de uma contratação simultânea que perdeu a vez: deixa de valer antes de ser retirado. */
export const DUPLICATE_RIGHT = "duplicate_purchase";
export const MAX_WRITE_ATTEMPTS = 10;
export const CONCURRENT_CHANGE_MESSAGE = "Este acesso está sendo alterado por outra operação. Atualize a página, confira a situação e tente novamente.";

/** Espera curta e variável antes de refazer o cálculo com os dados atuais. */
export const pauseBeforeRetry = (attempt: number) => new Promise<void>((resolve) => { setTimeout(resolve, Math.random() * 15 * (attempt + 1)); });

type RightTerm = { startedAt: string; expiresAt: string };
export type AdminRight = { status: "known"; term: RightTerm; source: "recorded" | "enrollment" | "legacy" } | { status: "none" } | { status: "unproven" };
type RestrictionSnapshot = { commercial_block_reason: string | null; commercial_blocked_at: string | null };

export type Enrollment = {
  id: string; student_id: string; jornada_id: string; status: string; access_origin: string;
  started_at: string; expires_at: string; commercial_block_reason: string | null; commercial_blocked_at: string | null; updated_at: string;
};
type Link = {
  id: string; current_origin: string; access_state: string; block_reason: string | null;
  access_started_at: string | null; access_expires_at: string | null; created_at: string;
};
type ActivityRow = { event_type: string; created_at: string; details: { jornada_id?: string; started_at?: string; expires_at?: string; new_expires_at?: string } | null };

const ENROLLMENT_FIELDS = "id,student_id,jornada_id,status,access_origin,started_at,expires_at,commercial_block_reason,commercial_blocked_at,updated_at";
const LINK_FIELDS = "id,current_origin,access_state,block_reason,access_started_at,access_expires_at,created_at";

async function read<T>(query: PromiseLike<{ data: T; error: unknown }>): Promise<T> {
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

const day = (value: string) => value.slice(0, 10);
const today = () => new Date().toISOString().slice(0, 10);
const isCurrent = (expiresAt: string) => day(expiresAt) > today();

/**
 * Prazo efetivo: parte dos direitos já iniciados e vigentes e só avança por um direito futuro que comece
 * antes do fim do período coberto. Direito futuro não antecipa acesso e intervalo sem direito não é preenchido.
 */
function coveredTerm<T extends RightTerm>(rights: T[]) {
  const applied = rights.filter((right) => isCurrent(right.expiresAt) && day(right.startedAt) <= today());
  if (!applied.length) return null;
  const longest = applied.reduce((best, right) => (right.expiresAt > best.expiresAt ? right : best));
  let end = longest.expiresAt;
  const upcoming = rights.filter((right) => day(right.startedAt) > today()).sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  for (const right of upcoming) if (right.startedAt <= end && right.expiresAt > end) { applied.push(right); end = right.expiresAt; }
  return { applied, startedAt: longest.startedAt, expiresAt: end };
}

/** Cancelamento ou pausa decidido pelo Admin: nenhuma operação financeira ou compra o desfaz. */
export function isAdministrativeRestriction(status: string, blockReason: string | null | undefined) {
  return ["paused", "cancelled"].includes(status) && !blockReason?.startsWith("hotmart_");
}

const lastEnd = (rights: RightTerm[]) => rights.map((right) => day(right.expiresAt)).sort().at(-1);

const linksOf = async (supabase: SupabaseClient, column: "student_jornada_id" | "event_participant_id", id: string) =>
  (await read(supabase.from("hotmart_access_links").select(LINK_FIELDS).eq(column, id)) || []) as Link[];

export const loadEnrollment = async (supabase: SupabaseClient, id: string) =>
  await read(supabase.from("student_jornadas").select(ENROLLMENT_FIELDS).eq("id", id).maybeSingle()) as Enrollment | null;

/** Grava somente se a matrícula ainda for a que foi lida; `null` indica que outra operação a alterou. */
export async function writeEnrollment(supabase: SupabaseClient, current: Enrollment, values: Record<string, unknown>) {
  const query = supabase.from("student_jornadas").update(values).eq("id", current.id).eq("updated_at", current.updated_at)
    .eq("status", current.status).eq("access_origin", current.access_origin).eq("started_at", current.started_at).eq("expires_at", current.expires_at);
  return await read((current.commercial_block_reason === null ? query.is("commercial_block_reason", null) : query.eq("commercial_block_reason", current.commercial_block_reason))
    .select(ENROLLMENT_FIELDS).maybeSingle()) as Enrollment | null;
}

/** A restrição atual é a mesma que o Admin decidiu retirar, e não uma decisão posterior. */
const isSameRestriction = (current: RestrictionSnapshot, lifted: RestrictionSnapshot | undefined) =>
  Boolean(lifted && lifted.commercial_block_reason === current.commercial_block_reason && lifted.commercial_blocked_at === current.commercial_blocked_at);

async function jornadaActivity(supabase: SupabaseClient, studentId: string, jornadaId: string, types: string[]) {
  const rows = (await read(supabase.from("student_activity_log").select("event_type,created_at,details")
    .eq("student_id", studentId).in("event_type", types).order("created_at", { ascending: true })) || []) as ActivityRow[];
  return rows.filter((row) => row.details?.jornada_id === jornadaId);
}

type AdminRightChange = { startedAt: string; expiresAt: string; base?: true } | { addedDays: number } | { durationDays: number } | { withdrawn: true };

/**
 * Registra o direito administrativo, separado do prazo efetivo que uma compra pode ampliar. `base` guarda o
 * prazo anterior a uma mudança e só vale se ainda não houver registro; dias e duração são registrados como
 * mudança, e não como novo prazo, para que duas alterações simultâneas se somem em vez de se sobreporem.
 */
export async function recordAdminRight(supabase: SupabaseClient, enrollment: { id: string; student_id: string }, change: AdminRightChange, context: { actorId?: string | null; transactionId?: string | null } = {}) {
  const error = await recordHotmartHistory(supabase, {
    action: ADMIN_RIGHT_RECORDED, actorType: context.actorId ? "admin" : "system", actorId: context.actorId,
    studentId: enrollment.student_id, transactionId: context.transactionId,
    newData: {
      student_jornada_id: enrollment.id,
      ...("startedAt" in change ? { started_at: day(change.startedAt), expires_at: day(change.expiresAt), ...(change.base ? { base: true } : {}) }
        : "addedDays" in change ? { added_days: change.addedDays } : "durationDays" in change ? { duration_days: change.durationDays } : { withdrawn: true }),
    },
  });
  if (error) throw error;
}

type AdminRightRow = {
  action: string; access_link_id: string | null; created_at: string;
  new_data: { student_jornada_id?: string; started_at?: string; expires_at?: string; base?: boolean; added_days?: number; duration_days?: number; withdrawn?: boolean } | null;
};

/** Situação do direito administrativo depois de todos os registros da matrícula, em ordem. */
function recordedAdminRight(history: AdminRightRow[], enrollmentId: string): AdminRight | null {
  let term = null as RightTerm | null;
  let found = false;
  for (const row of history) {
    const data = row.new_data;
    if (row.action !== ADMIN_RIGHT_RECORDED || data?.student_jornada_id !== enrollmentId) continue;
    found = true;
    const current: RightTerm | null = term;
    if (data.withdrawn) term = null;
    else if (data.added_days) term = current && { startedAt: current.startedAt, expiresAt: addDays(current.expiresAt, data.added_days) };
    else if (data.duration_days) term = current && { startedAt: current.startedAt, expiresAt: addDays(current.startedAt, data.duration_days) };
    else if (data.started_at && data.expires_at && !(data.base && current)) term = { startedAt: data.started_at, expiresAt: data.expires_at };
  }
  if (!found) return null;
  return term ? { status: "known", source: "recorded", term } : { status: "none" };
}

/**
 * Direito administrativo da matrícula. Matrículas convertidas em Hotmart antes do registro próprio
 * são comprovadas pela atribuição gravada na atividade do aluno; sem essa prova, nada é presumido.
 */
async function findAdminRight(supabase: SupabaseClient, enrollment: Enrollment, links: Link[]): Promise<AdminRight> {
  const history = (await read(supabase.from("hotmart_history").select("action,new_data,access_link_id,created_at")
    .eq("student_id", enrollment.student_id).in("action", [ADMIN_RIGHT_RECORDED, LEGACY_CONVERSION]).order("created_at", { ascending: true })) || []) as AdminRightRow[];
  const recorded = recordedAdminRight(history, enrollment.id);
  if (recorded) return recorded;
  // Compra convertida pelo Admin também deixa a matrícula com origem manual: nesse caso, o direito é o do próprio vínculo.
  const convertedByAdmin = links.some((link) => link.current_origin === "manual" && link.access_state === "active");
  if (enrollment.access_origin === "manual" && !convertedByAdmin) return { status: "known", source: "enrollment", term: { startedAt: enrollment.started_at, expiresAt: enrollment.expires_at } };

  const conversion = history.find((row) => row.action === LEGACY_CONVERSION && links.some((link) => link.id === row.access_link_id));
  if (!conversion) return { status: "none" };
  const activity = (await jornadaActivity(supabase, enrollment.student_id, enrollment.jornada_id, ["jornada_assigned", "jornada_cancelled", "access_extended"]))
    .filter((row) => row.created_at < conversion.created_at);
  const assignedAt = activity.map((row) => row.event_type).lastIndexOf("jornada_assigned");
  const assigned = activity[assignedAt]?.details;
  if (!assigned?.started_at || !assigned.expires_at) return { status: "unproven" };
  const later = activity.slice(assignedAt + 1);
  if (later.some((row) => row.event_type === "jornada_cancelled")) return { status: "none" };
  const extendedTo = later.filter((row) => row.event_type === "access_extended").at(-1)?.details?.new_expires_at;
  return { status: "known", source: "legacy", term: { startedAt: assigned.started_at, expiresAt: extendedTo || assigned.expires_at } };
}

/** `adminRightPending`: há direito administrativo sem prazo comprovado ou ainda não iniciado, que o Admin precisa conferir. */
export type JornadaRightsResult = { outcome: "applied" | "admin_restricted"; enrollment: Enrollment; adminRightPending: boolean };

type JornadaRightsOptions = {
  /** Vínculo que acabou de perder a validade: define o motivo quando não resta outro direito. */
  causeLinkId?: string;
  /** Restrição que o Admin decidiu retirar. Uma decisão posterior prevalece. */
  liftRestriction?: RestrictionSnapshot;
  /** Mudança de prazo decidida pelo Admin: a matrícula acompanha exatamente os direitos, inclusive pausada ou encerrada. */
  termsChanged?: boolean;
};

/** Recalcula a matrícula a partir dos direitos válidos gravados. Chamar sempre depois de alterar um direito. */
export async function applyJornadaRights(supabase: SupabaseClient, enrollmentId: string, options: JornadaRightsOptions = {}): Promise<JornadaRightsResult> {
  const { causeLinkId, liftRestriction, termsChanged } = options;
  for (let attempt = 0; attempt < MAX_WRITE_ATTEMPTS; attempt += 1) {
    if (attempt) await pauseBeforeRetry(attempt);
    const enrollment = await loadEnrollment(supabase, enrollmentId);
    if (!enrollment) throw new Error("Matrícula vinculada à compra não encontrada.");
    const restricted = isAdministrativeRestriction(enrollment.status, enrollment.commercial_block_reason);
    const lifted = restricted && isSameRestriction(enrollment, liftRestriction);
    if (restricted && !lifted && !termsChanged) {
      // Mesmo mantida a restrição, a linha é marcada: uma retirada simultânea precisa considerar o direito que mudou.
      const marked = await writeEnrollment(supabase, enrollment, { status: enrollment.status });
      if (marked) return { outcome: "admin_restricted", enrollment: marked, adminRightPending: false };
      continue;
    }
    const status = lifted ? "active" : enrollment.status;
    const blockReason = lifted ? null : enrollment.commercial_block_reason;

    const links = await linksOf(supabase, "student_jornada_id", enrollmentId);
    const adminRight = await findAdminRight(supabase, enrollment, links);
    const termOf = (link: Link): RightTerm => ({ startedAt: day(link.access_started_at || enrollment.started_at), expiresAt: day(link.access_expires_at || enrollment.expires_at) });
    const validRights = [
      ...links.filter((link) => link.access_state === "active").map((link) => ({ ...termOf(link), commercial: link.current_origin === "hotmart" })),
      ...(adminRight.status === "known" ? [{ startedAt: day(adminRight.term.startedAt), expiresAt: day(adminRight.term.expiresAt), commercial: false }] : []),
    ];
    const covered = coveredTerm(validRights);

    let next: Pick<Enrollment, "status" | "access_origin" | "started_at" | "expires_at"> & { reason: string | null };
    if (restricted && !lifted) {
      next = { ...enrollment, reason: blockReason, expires_at: covered?.expiresAt ?? lastEnd(validRights) ?? enrollment.expires_at };
    } else if (covered) {
      const knownEnds = [...links.map((link) => termOf(link).expiresAt), ...(adminRight.status === "known" ? [day(adminRight.term.expiresAt)] : [])];
      // Prazo além de todos os direitos conhecidos só existe por extensão do Admin: é mantido.
      const extendedByAdmin = !termsChanged && knownEnds.every((end) => enrollment.expires_at > end);
      const restarts = ["cancelled", "expired"].includes(status) || !isCurrent(enrollment.expires_at);
      next = {
        status: "active", reason: null,
        access_origin: covered.applied.some((right) => !right.commercial) ? "manual" : "hotmart",
        started_at: restarts ? covered.startedAt : enrollment.started_at,
        expires_at: extendedByAdmin && !restarts ? enrollment.expires_at : covered.expiresAt,
      };
    } else {
      const commercial = links.filter((link) => link.current_origin === "hotmart" && link.block_reason !== DUPLICATE_RIGHT);
      const cause = commercial.find((link) => link.id === causeLinkId && link.access_state !== "active");
      // Sem perda de direito em curso, uma matrícula ativa com compra em atraso foi liberada pelo Admin: a decisão é mantida.
      const keepsRelease = status === "active" && !causeLinkId && !lifted;
      const overdue = cause?.access_state === "paused" || (!keepsRelease && commercial.some((link) => link.block_reason === "hotmart_overdue" && isCurrent(termOf(link).expiresAt)));
      const revoked = cause?.access_state === "cancelled" ? cause.block_reason
        : commercial.length && commercial.every((link) => link.access_state === "cancelled" && link.block_reason?.startsWith("hotmart_")) ? commercial.at(-1)!.block_reason : null;
      next = {
        status: overdue ? "paused" : revoked ? "cancelled" : status, reason: overdue ? "hotmart_overdue" : revoked || blockReason,
        access_origin: enrollment.access_origin, started_at: enrollment.started_at,
        expires_at: (termsChanged && lastEnd(validRights)) || enrollment.expires_at,
      };
    }

    // A conversão antiga só é comprovada enquanto a origem for Hotmart: o prazo fica registrado antes de ela mudar.
    if (adminRight.status === "known" && adminRight.source === "legacy" && next.access_origin === "manual") await recordAdminRight(supabase, enrollment, { ...adminRight.term, base: true });
    const sameRestriction = next.status === enrollment.status && next.reason === enrollment.commercial_block_reason;
    const written = await writeEnrollment(supabase, enrollment, {
      status: next.status, access_origin: next.access_origin, started_at: next.started_at, expires_at: next.expires_at, commercial_block_reason: next.reason,
      ...(sameRestriction ? {} : { commercial_blocked_at: next.reason ? new Date().toISOString() : null }),
    });
    if (written) return { outcome: restricted && !lifted ? "admin_restricted" : "applied", enrollment: written, adminRightPending: !covered && (adminRight.status === "unproven" || (adminRight.status === "known" && isCurrent(adminRight.term.expiresAt))) };
    // Outra operação alterou a matrícula entre a leitura e a gravação: recalcula com o estado novo.
  }
  throw new Error("A matrícula está sendo alterada por outra operação. Tente novamente.");
}

export type Participant = { id: string; source: string; access_origin: string; access_status: string; commercial_block_reason: string | null; commercial_blocked_at: string | null; updated_at: string };
const PARTICIPANT_FIELDS = "id,source,access_origin,access_status,commercial_block_reason,commercial_blocked_at,updated_at";

export const loadParticipant = async (supabase: SupabaseClient, id: string) =>
  await read(supabase.from("simulado_event_participants").select(PARTICIPANT_FIELDS).eq("id", id).maybeSingle()) as Participant | null;

/** Mesma condição de `writeEnrollment`, para a participação em Evento. */
export async function writeParticipant(supabase: SupabaseClient, current: Participant, values: Record<string, unknown>) {
  const query = supabase.from("simulado_event_participants").update(values).eq("id", current.id).eq("updated_at", current.updated_at)
    .eq("access_status", current.access_status).eq("access_origin", current.access_origin);
  return await read((current.commercial_block_reason === null ? query.is("commercial_block_reason", null) : query.eq("commercial_block_reason", current.commercial_block_reason))
    .select(PARTICIPANT_FIELDS).maybeSingle()) as Participant | null;
}

/** Mesmo recálculo para Evento: `source` preserva a inscrição gratuita ou administrativa anterior à compra. */
export async function applyEventRights(supabase: SupabaseClient, participantId: string, options: Pick<JornadaRightsOptions, "causeLinkId" | "liftRestriction"> = {}): Promise<{ outcome: "applied" | "admin_restricted"; participant: Participant }> {
  const { causeLinkId, liftRestriction } = options;
  for (let attempt = 0; attempt < MAX_WRITE_ATTEMPTS; attempt += 1) {
    if (attempt) await pauseBeforeRetry(attempt);
    const participant = await loadParticipant(supabase, participantId);
    if (!participant) throw new Error("Participação vinculada à compra não encontrada.");
    const restricted = isAdministrativeRestriction(participant.access_status, participant.commercial_block_reason);
    if (restricted && !isSameRestriction(participant, liftRestriction)) {
      const marked = await writeParticipant(supabase, participant, { access_status: participant.access_status });
      if (marked) return { outcome: "admin_restricted", participant: marked };
      continue;
    }
    const links = await linksOf(supabase, "event_participant_id", participantId);
    const active = links.filter((link) => link.access_state === "active");
    const purchased = active.some((link) => link.current_origin === "hotmart");
    const blocked = links.filter((link) => link.current_origin === "hotmart" && link.access_state !== "active" && link.block_reason?.startsWith("hotmart_"));
    const reason = blocked.find((link) => link.id === causeLinkId)?.block_reason || (blocked.some((link) => link.block_reason === "hotmart_overdue") ? "hotmart_overdue" : blocked.at(-1)?.block_reason) || null;
    const next = participant.source !== "hotmart" || active.length || !reason
      ? { access_status: "active", access_origin: purchased ? "hotmart" : active.length || participant.source !== "hotmart" ? "manual" : participant.access_origin, commercial_block_reason: null as string | null }
      : { access_status: reason === "hotmart_overdue" ? "paused" : "cancelled", access_origin: participant.access_origin, commercial_block_reason: reason };
    const sameRestriction = next.access_status === participant.access_status && next.commercial_block_reason === participant.commercial_block_reason;
    const written = await writeParticipant(supabase, participant, { ...next, ...(sameRestriction ? {} : { commercial_blocked_at: next.commercial_block_reason ? new Date().toISOString() : null }) });
    if (written) return { outcome: "applied", participant: written };
  }
  throw new Error("A participação está sendo alterada por outra operação. Tente novamente.");
}

export type ExistingEnrollmentDecision = "admin_restricted" | "overdue" | "duplicate" | "add_right" | "renew";

/** Encerramentos financeiros que uma contratação posterior renova; chargeback e atraso seguem para análise. */
export const RENEWABLE_BLOCK_REASONS = ["hotmart_refund", "hotmart_cancelled"];

/** Compra anterior ao encerramento não é uma nova contratação, mesmo que só seja processada depois dele. */
export const isPurchaseAfterBlock = (purchaseDay: string, blockedAt: string | null) => !blockedAt || purchaseDay >= day(blockedAt);

/** O que uma nova contratação significa para quem já tem matrícula na mesma Jornada. */
export async function evaluateExistingEnrollment(supabase: SupabaseClient, enrollmentId: string, purchaseDay: string): Promise<{ decision: ExistingEnrollmentDecision; enrollment: Enrollment }> {
  const enrollment = await loadEnrollment(supabase, enrollmentId);
  if (!enrollment) throw new Error("Matrícula do aluno não encontrada.");
  const decide = (decision: ExistingEnrollmentDecision) => ({ decision, enrollment });
  if (isAdministrativeRestriction(enrollment.status, enrollment.commercial_block_reason)) return decide("admin_restricted");
  const purchases = (await linksOf(supabase, "student_jornada_id", enrollmentId)).filter((link) => link.current_origin === "hotmart" && link.block_reason !== DUPLICATE_RIGHT);
  if (enrollment.commercial_block_reason === "hotmart_overdue" || purchases.some((link) => link.block_reason === "hotmart_overdue")) return decide("overdue");
  if (purchases.some((link) => link.access_state !== "cancelled" && isCurrent(link.access_expires_at || enrollment.expires_at))) return decide("duplicate");
  if (enrollment.status === "cancelled") {
    if (!RENEWABLE_BLOCK_REASONS.includes(enrollment.commercial_block_reason || "") || !isPurchaseAfterBlock(purchaseDay, enrollment.commercial_blocked_at)) return decide("duplicate");
    const decisions = await jornadaActivity(supabase, enrollment.student_id, enrollment.jornada_id, ["jornada_assigned", "jornada_cancelled"]);
    return decide(decisions.at(-1)?.event_type === "jornada_cancelled" ? "admin_restricted" : "renew");
  }
  if (enrollment.status === "paused") return decide("duplicate");
  if (enrollment.access_origin === "manual") {
    if (enrollment.status !== "active" || !isCurrent(enrollment.expires_at)) return decide("renew");
    // A primeira compra soma-se ao acesso administrativo; outra contratação durante a vigência é recompra.
    return decide(purchases.length ? "duplicate" : "add_right");
  }
  // Compra feita durante a vigência continua sendo recompra, mesmo que só seja processada depois do vencimento.
  return decide((enrollment.status !== "expired" && isCurrent(enrollment.expires_at)) || purchaseDay < enrollment.expires_at ? "duplicate" : "renew");
}

/** Duas contratações simultâneas do mesmo destino: só a primeira a registrar o vínculo prossegue. */
export async function hasEarlierCommercialRight(supabase: SupabaseClient, column: "student_jornada_id" | "event_participant_id", targetId: string, linkId: string) {
  const links = (await linksOf(supabase, column, targetId)).filter((link) => link.current_origin === "hotmart" && link.access_state !== "cancelled" && (!link.access_expires_at || isCurrent(link.access_expires_at)));
  const own = links.find((link) => link.id === linkId);
  return Boolean(own && links.some((link) => link.id !== linkId && (link.created_at < own.created_at || (link.created_at === own.created_at && link.id < own.id))));
}

function addDays(date: string, days: number) {
  const result = new Date(`${day(date)}T00:00:00Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

type TermChange = { addDays: number } | { durationDays: number };

/** Prorroga um vínculo vigente a partir do prazo atual dele, refazendo a conta se outra operação o alterar. */
async function updateLinkTerm(supabase: SupabaseClient, linkId: string, change: TermChange, extraDays: number) {
  for (let attempt = 0; attempt < MAX_WRITE_ATTEMPTS; attempt += 1) {
    if (attempt) await pauseBeforeRetry(attempt);
    const link = await read(supabase.from("hotmart_access_links").select(LINK_FIELDS).eq("id", linkId).maybeSingle()) as Link | null;
    if (!link || link.access_state !== "active" || !link.access_started_at || !link.access_expires_at) return;
    const end = "addDays" in change ? addDays(link.access_expires_at, change.addDays + extraDays) : addDays(link.access_started_at, change.durationDays);
    if (end === day(link.access_expires_at)) return;
    const written = await read(supabase.from("hotmart_access_links").update({ access_expires_at: `${end}T00:00:00.000Z` })
      .eq("id", linkId).eq("access_state", "active").eq("access_expires_at", link.access_expires_at).select("id").maybeSingle());
    if (written) return;
  }
  throw new Error("O direito da compra está sendo alterado por outra operação. Tente novamente.");
}

/**
 * Novo prazo decidido pelo Admin: alcança cada direito vigente que sustenta a matrícula e, em seguida, a
 * matrícula é recalculada. Sem direito separado para atualizar, muda o prazo da própria matrícula.
 */
export async function updateRightTerms(supabase: SupabaseClient, enrollmentId: string, change: TermChange, actorId: string): Promise<{ previous: Enrollment; enrollment: Enrollment }> {
  for (let attempt = 0; attempt < MAX_WRITE_ATTEMPTS; attempt += 1) {
    if (attempt) await pauseBeforeRetry(attempt);
    const previous = await loadEnrollment(supabase, enrollmentId);
    if (!previous) throw new Error("Matrícula não encontrada.");
    const links = await linksOf(supabase, "student_jornada_id", enrollmentId);
    const inForce = (end: string) => isCurrent(end) || !isCurrent(previous.expires_at);
    const targets = links.filter((link) => link.access_state === "active" && link.access_started_at && link.access_expires_at && inForce(link.access_expires_at));
    const found = previous.access_origin === "manual" ? await findAdminRight(supabase, previous, links) : null;
    const adminRight = found?.status === "known" && inForce(found.term.expiresAt) ? found : null;

    if (!targets.length && !adminRight) {
      const expiresAt = "addDays" in change ? addDays(previous.expires_at, change.addDays) : addDays(previous.started_at, change.durationDays);
      const written = await writeEnrollment(supabase, previous, { expires_at: expiresAt, ...("addDays" in change && previous.status === "expired" ? { status: "active" } : {}) });
      if (written) return { previous, enrollment: written };
      continue;
    }

    // Prazo da matrícula além de todos os direitos (extensão antiga do Admin): os novos dias contam a partir dele.
    const ends = [...targets.map((link) => day(link.access_expires_at!)), ...(adminRight ? [day(adminRight.term.expiresAt)] : [])];
    const longest = ends.slice().sort().at(-1)!;
    const extended = "addDays" in change && [...links.flatMap((link) => (link.access_expires_at ? [day(link.access_expires_at)] : [])), ...ends].every((end) => previous.expires_at > end);
    const gap = extended ? Math.round((Date.parse(previous.expires_at) - Date.parse(longest)) / 86_400_000) : 0;
    const extraFor = (end: string) => (day(end) === longest ? gap : 0);
    if (adminRight) {
      if (adminRight.source !== "recorded") await recordAdminRight(supabase, previous, { ...adminRight.term, base: true }, { actorId });
      await recordAdminRight(supabase, previous, "addDays" in change ? { addedDays: change.addDays + extraFor(adminRight.term.expiresAt) } : { durationDays: change.durationDays }, { actorId });
    }
    for (const link of targets) await updateLinkTerm(supabase, link.id, change, extraFor(link.access_expires_at!));
    return { previous, enrollment: (await applyJornadaRights(supabase, enrollmentId, { termsChanged: true })).enrollment };
  }
  throw new Error("A matrícula está sendo alterada por outra operação. Tente novamente.");
}

/** Desfaz uma concessão administrativa não concluída: volta a valer o direito que existia antes dela. */
export async function restoreAdminRight(supabase: SupabaseClient, enrollment: { id: string; student_id: string }, previous: AdminRight, actorId: string) {
  await recordAdminRight(supabase, enrollment, previous.status === "known" ? previous.term : { withdrawn: true }, { actorId });
}

/** Direito administrativo que a matrícula tem neste momento. */
export const loadAdminRight = async (supabase: SupabaseClient, enrollment: Enrollment) =>
  findAdminRight(supabase, enrollment, await linksOf(supabase, "student_jornada_id", enrollment.id));
