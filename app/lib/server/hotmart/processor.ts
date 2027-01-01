import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { calcReleaseSchedule, isReleaseWindowClosed } from "@/app/admin/jornadas/utils";
import { createStudentAccount, ensureStudentRecordForExistingIdentity } from "@/lib/server/studentAccountService";
import { findAuthUserByEmail } from "@/lib/server/studentAccountRepair";
import { effectiveEventStatus } from "@/lib/server/simuladoEvents";
import { generateTemporaryPassword } from "@/lib/utils/password";
import type { NormalizedHotmartEvent } from "./types";
import { recordHotmartHistory } from "./history";

type Mapping = {
  id: string;
  status: "active" | "inactive" | "archived";
  destination_type: "jornada" | "event";
  jornada_id: string | null;
  event_id: string | null;
};

export function shouldApplyHotmartFinancialTransition(
  currentOrigin: string,
  currentState: string,
  currentReason: string | null,
  nextState: string,
  nextReason: string,
) {
  return currentOrigin === "hotmart" && (currentState !== nextState || currentReason !== nextReason);
}

export function isHotmartRefundAlreadyConfirmed(refundStatus: string | null, refundRequestState: string | null) {
  return refundStatus === "confirmed" && refundRequestState === "confirmed";
}

export function shouldRegisterHotmartProtest(refundStatus: string | null, refundRequestState: string | null) {
  return refundStatus !== "confirmed" && !["requesting", "accepted", "manual_required", "reconciliation_required", "confirmed"].includes(refundRequestState || "");
}

const HOTMART_COMMERCIAL_PROCESSING_ELIGIBLE = ["received", "pending_mapping", "pending_destination", "processing_error", "refund_reconciliation_required"];

export function getHotmartCommercialProcessingDecision(processingStatus: string) {
  if (processingStatus === "processing") return "wait" as const;
  if (processingStatus === "processed") return "complete" as const;
  if (HOTMART_COMMERCIAL_PROCESSING_ELIGIBLE.includes(processingStatus)) return "process" as const;
  return "preserve" as const;
}

type HotmartLedgerEvent = { external_event_id: string; hotmart_event: string; hotmart_creation_date: string | null };
type HotmartPurchaseStanding = "approved" | "unpaid" | "reversed" | "undetermined";

const APPROVAL_EVENTS = ["PURCHASE_APPROVED", "PURCHASE_COMPLETE"];
const REVERSAL_EVENTS = ["PURCHASE_REFUNDED", "PURCHASE_CHARGEBACK"];
const UNPAID_EVENTS = ["PURCHASE_CANCELED", "PURCHASE_DELAYED", "PURCHASE_EXPIRED"];
export const HOTMART_APPROVED_PURCHASE_STATUSES = ["APPROVED", "COMPLETE", "COMPLETED"];
const PROCESSING_LEASE_MS = 10 * 60_000;

const eventTime = (value: string | null) => (value ? new Date(value).getTime() : Number.NaN);

/**
 * Situação financeira conhecida da compra. Vale a data em que a Hotmart criou cada
 * notificação, não a ordem de chegada. Reembolso e chargeback são definitivos; sem como
 * ordenar aprovação e cancelamento/atraso, a situação é indeterminada.
 */
export function evaluateHotmartPurchaseStanding(events: HotmartLedgerEvent[], purchaseStatus: string | null, refundStatus: string | null): HotmartPurchaseStanding {
  const status = (purchaseStatus || "").toUpperCase();
  const of = (kinds: string[]) => events.filter((item) => kinds.includes(item.hotmart_event)).map((item) => eventTime(item.hotmart_creation_date));
  if (refundStatus === "confirmed" || ["REFUNDED", "CHARGEBACK"].includes(status) || of(REVERSAL_EVENTS).length) return "reversed";
  const approvals = of(APPROVAL_EVENTS);
  const unpaid = of(UNPAID_EVENTS);
  if (!unpaid.length) return approvals.length || HOTMART_APPROVED_PURCHASE_STATUSES.includes(status) ? "approved" : "unpaid";
  if (!approvals.length) return "unpaid";
  const lastApproval = Math.max(...approvals);
  const lastUnpaid = Math.max(...unpaid);
  if (Number.isNaN(lastApproval) || Number.isNaN(lastUnpaid) || lastApproval === lastUnpaid) return "undetermined";
  return lastApproval > lastUnpaid ? "approved" : "unpaid";
}

/** Com verifiedAt, a aprovação conferida na Hotmart naquele instante supera atrasos e cancelamentos anteriores. */
async function loadLedgerEvents(supabase: SupabaseClient, transactionCode: string, verifiedAt?: string) {
  const { data, error } = await supabase.from("hotmart_webhook_events")
    .select("external_event_id,hotmart_event,hotmart_creation_date").eq("transaction_code", transactionCode);
  if (error) throw error;
  const events = (data || []) as HotmartLedgerEvent[];
  return verifiedAt ? events.filter((item) => !UNPAID_EVENTS.includes(item.hotmart_event) || eventTime(item.hotmart_creation_date) > eventTime(verifiedAt)) : events;
}

export async function loadHotmartPurchaseStanding(supabase: SupabaseClient, transaction: { transaction_code: string; purchase_status: string | null; refund_status: string | null }) {
  return evaluateHotmartPurchaseStanding(await loadLedgerEvents(supabase, transaction.transaction_code), transaction.purchase_status, transaction.refund_status);
}

/** Nenhuma gravação da concessão pode falhar em silêncio. */
export async function checked<T>(query: PromiseLike<{ data: T; error: unknown }>): Promise<T> {
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

async function recordGrantHistory(supabase: SupabaseClient, input: Parameters<typeof recordHotmartHistory>[1]) {
  const error = await recordHotmartHistory(supabase, input);
  if (error) throw error;
}

const normalizedEmail = (value: string | null | undefined) => (value || "").trim().toLowerCase();

type GrantPendency = { status: "processing_error"; errorCode: string; errorMessage: string };

function pendency(errorCode: string, errorMessage: string): GrantPendency {
  return { status: "processing_error", errorCode, errorMessage };
}

function isoDate(value: Date) {
  return value.toISOString().slice(0, 10);
}

export function evaluateHotmartJornadaCommercialDates(approvedAt: string | null, durationDays: number, processingTime = new Date()) {
  if (!approvedAt) return { ok: false as const, reason: "missing_approved_at" as const, approvedAt: null, expiresAt: null };
  const approved = new Date(approvedAt);
  if (Number.isNaN(approved.getTime())) return { ok: false as const, reason: "invalid_approved_at" as const, approvedAt: null, expiresAt: null };
  const expires = new Date(approved);
  expires.setUTCDate(expires.getUTCDate() + durationDays);
  if (expires.getTime() < processingTime.getTime()) {
    return { ok: false as const, reason: "expired" as const, approvedAt: approved.toISOString(), expiresAt: expires.toISOString() };
  }
  return { ok: true as const, approvedAt: approved.toISOString(), expiresAt: expires.toISOString() };
}

type ResolvedStudent = { id: string; status: string };

/** "_" e "%" são curingas no ilike: o filtro escapa os dois e a igualdade é conferida em memória. */
async function findStudentByExactEmail(supabase: SupabaseClient, email: string): Promise<ResolvedStudent | null> {
  const target = normalizedEmail(email);
  const data = await checked(supabase.from("students").select("id,email,status").ilike("email", target.replace(/[\\%_]/g, "\\$&")));
  const matches = ((data || []) as Array<ResolvedStudent & { email: string }>).filter((row) => normalizedEmail(row.email) === target);
  if (matches.length > 1) throw new Error("Mais de uma conta corresponde ao e-mail da compra.");
  return matches[0] ? { id: matches[0].id, status: matches[0].status } : null;
}

/** Conta criada por uma compra cuja ativação foi interrompida: sem o registro "student_created", conclui o que faltou. */
async function completeInterruptedAccount(supabase: SupabaseClient, student: ResolvedStudent, transactionId: string) {
  if (student.status !== "active") return;
  const profile = await checked(supabase.from("profiles").select("is_active,must_change_password").eq("id", student.id).maybeSingle());
  if (!profile || profile.is_active !== false || !profile.must_change_password) return;
  const account = await checked(supabase.from("students").select("origin").eq("id", student.id).maybeSingle());
  if (account?.origin !== "Hotmart") return;
  const created = await checked(supabase.from("hotmart_history").select("id").eq("student_id", student.id).eq("action", "student_created").limit(1).maybeSingle());
  if (!created) await activateCreatedAccount(supabase, student.id, transactionId, null);
}

async function activateCreatedAccount(supabase: SupabaseClient, studentId: string, transactionId: string, duplicateStudentId: string | null) {
  await checked(supabase.from("profiles").update({ is_active: true, must_change_password: true }).eq("id", studentId));
  await recordGrantHistory(supabase, {
    action: "student_created",
    actorType: "hotmart",
    studentId,
    transactionId,
    metadata: { possible_duplicate: Boolean(duplicateStudentId), duplicate_student_id: duplicateStudentId },
  });
}

/** Professor ativo ganha a condição de aluno na mesma identidade; qualquer outro papel exige decisão do Admin. */
async function extendProfessorIdentity(supabase: SupabaseClient, event: NormalizedHotmartEvent, transactionId: string): Promise<ResolvedStudent | GrantPendency> {
  const refused = pendency("ACCOUNT_NOT_ELIGIBLE", "O e-mail da compra pertence a uma conta que não pode receber acesso de aluno automaticamente.");
  const email = normalizedEmail(event.buyer.email);
  const authUser = await findAuthUserByEmail(supabase, email);
  if (!authUser) return refused;
  const [profile, professor] = await Promise.all([
    checked(supabase.from("profiles").select("full_name,role,is_active").eq("id", authUser.id).maybeSingle()),
    checked(supabase.from("professors").select("status").eq("id", authUser.id).maybeSingle()),
  ]);
  if (profile?.role !== "professor" || !profile.is_active || professor?.status !== "active") return refused;
  const ensured = await ensureStudentRecordForExistingIdentity(supabase, { userId: authUser.id, email, fullName: profile.full_name, origin: "Hotmart" });
  if (!ensured.ok) throw new Error("Falha ao conceder a condição de aluno ao professor.");
  const student = await checked(supabase.from("students").select("id,status").eq("id", authUser.id).maybeSingle());
  if (!student) throw new Error("Cadastro de aluno do professor não encontrado.");
  if (!ensured.alreadyExisted) await recordHotmartHistory(supabase, { action: "student_identity_extended", actorType: "hotmart", studentId: student.id, transactionId });
  return student as ResolvedStudent;
}

async function resolveStudent(supabase: SupabaseClient, event: NormalizedHotmartEvent, transactionId: string): Promise<ResolvedStudent | GrantPendency> {
  const existing = await findStudentByExactEmail(supabase, event.buyer.email);
  if (existing) {
    await completeInterruptedAccount(supabase, existing, transactionId);
    return existing;
  }

  const document = event.buyer.document?.replace(/\D/g, "") || null;
  const phone = event.buyer.phone?.replace(/\D/g, "") || null;
  const duplicateFilters = [document ? `cpf.eq.${document}` : null, phone ? `phone.eq.${phone}` : null].filter(Boolean);
  const { data: duplicate } = duplicateFilters.length
    ? await supabase.from("students").select("id,cpf,phone").or(duplicateFilters.join(",")).limit(1).maybeSingle()
    : { data: null };

  let account: { userId: string };
  try {
    account = await createStudentAccount(supabase, {
      fullName: event.buyer.name || event.buyer.email.split("@")[0],
      email: event.buyer.email,
      cpf: duplicate ? null : document,
      phone,
      desiredContests: null,
      temporaryPassword: generateTemporaryPassword(),
      status: "active",
      extraStudentFields: { origin: "Hotmart" },
    });
  } catch (error) {
    if ((error as { code?: string } | null)?.code === "STUDENT_EMAIL_USED_BY_ADMIN") return extendProfessorIdentity(supabase, event, transactionId);
    throw error;
  }
  if (duplicate) {
    const sameCpf = Boolean(document && duplicate.cpf?.replace(/\D/g, "") === document);
    const samePhone = Boolean(phone && duplicate.phone?.replace(/\D/g, "") === phone);
    await checked(supabase.from("hotmart_transactions").update({
      possible_duplicate_student_id: duplicate.id,
      duplicate_match_reason: sameCpf && samePhone ? "cpf_and_phone" : sameCpf ? "cpf" : "phone",
    }).eq("id", transactionId));
  }
  await activateCreatedAccount(supabase, account.userId, transactionId, duplicate?.id || null);
  return { id: account.userId, status: "active" };
}

type AccessLinkTarget = { destination_type: "jornada"; student_jornada_id: string } | { destination_type: "event"; event_participant_id: string };

/**
 * Acesso gravado por uma concessão interrompida antes do vínculo comercial: nenhum vínculo
 * aponta para ele e nenhuma outra compra do mesmo destino está em andamento ou com falha.
 */
async function isInterruptedGrant(supabase: SupabaseClient, transactionId: string, studentId: string, target: AccessLinkTarget, destinationId: string) {
  const [column, value] = target.destination_type === "jornada" ? ["student_jornada_id", target.student_jornada_id] : ["event_participant_id", target.event_participant_id];
  const link = await checked(supabase.from("hotmart_access_links").select("id").eq(column, value).limit(1).maybeSingle());
  if (link) return false;
  const others = await checked(supabase.from("hotmart_transactions").select("id")
    .eq("student_id", studentId).eq(target.destination_type === "jornada" ? "jornada_id" : "event_id", destinationId)
    .in("processing_status", ["processing", "processing_error"]).neq("id", transactionId).limit(1));
  return !others?.length;
}

async function insertAccessLink(supabase: SupabaseClient, transactionId: string, studentId: string, target: AccessLinkTarget & { access_started_at?: string | null; access_expires_at?: string }) {
  const link = await checked(supabase.from("hotmart_access_links").insert({
    hotmart_transaction_id: transactionId, student_id: studentId, current_origin: "hotmart", access_state: "active", ...target,
  }).select("id").single());
  if (!link) throw new Error("Falha ao vincular acesso Hotmart.");
  return link.id as string;
}

/** A concessão já foi vinculada a esta compra e só faltou encerrar o processamento. */
async function resumeLinkedGrant(supabase: SupabaseClient, transactionId: string, mapping: Mapping, studentId: string) {
  const link = await checked(supabase.from("hotmart_access_links").select("id,access_state,event_participant_id").eq("hotmart_transaction_id", transactionId).maybeSingle());
  if (!link) return null;
  if (link.access_state !== "active") return { status: "blocked_financial" as const };
  const recorded = await checked(supabase.from("hotmart_history").select("id").eq("access_link_id", link.id).eq("transaction_id", transactionId).limit(1).maybeSingle());
  if (!recorded) {
    const participant = link.event_participant_id
      ? await checked(supabase.from("simulado_event_participants").select("source").eq("id", link.event_participant_id).maybeSingle())
      : null;
    await recordGrantHistory(supabase, {
      action: !link.event_participant_id ? "jornada_access_granted" : participant?.source === "hotmart" ? "event_access_granted" : "manual_event_converted_to_hotmart",
      actorType: "hotmart", studentId, transactionId, mappingId: mapping.id, accessLinkId: link.id, metadata: { resumed: true },
    });
  }
  return { status: "processed" as const };
}

async function grantJornada(supabase: SupabaseClient, event: NormalizedHotmartEvent, transactionId: string, mapping: Mapping, studentId: string) {
  const jornada = await checked(supabase.from("jornadas")
    .select("id,title,status,duration_days,duration_months,planned_simulados_count,exam_date")
    .eq("id", mapping.jornada_id).maybeSingle());
  if (!jornada || jornada.status !== "published") return { status: "pending_destination" as const };

  const durationDays = Number(jornada.duration_days || jornada.duration_months * 30);
  const commercialDates = evaluateHotmartJornadaCommercialDates(event.purchase.approvedAt, durationDays);
  if (!commercialDates.ok) {
    await recordHotmartHistory(supabase, {
      action: "commercial_date_requires_review",
      actorType: "hotmart",
      studentId,
      transactionId,
      mappingId: mapping.id,
      metadata: {
        approved_at: commercialDates.approvedAt,
        calculated_expires_at: commercialDates.expiresAt,
        destination_type: "jornada",
        jornada_id: jornada.id,
        reason: commercialDates.reason,
      },
    });
    return {
      status: "processing_error" as const,
      errorCode: "COMMERCIAL_DATE_REQUIRES_REVIEW",
      errorMessage: "A data de aprovação informada pela Hotmart requer verificação antes da concessão do acesso.",
    };
  }

  const existing = await checked(supabase.from("student_jornadas")
    .select("id,status,access_origin,started_at,expires_at")
    .eq("student_id", studentId).eq("jornada_id", jornada.id).maybeSingle());

  const approvedAt = new Date(commercialDates.approvedAt);
  const startedAt = isoDate(approvedAt);
  const expires = new Date(commercialDates.expiresAt);

  const interrupted = Boolean(existing && existing.access_origin === "hotmart" && existing.status === "active"
    && existing.started_at === startedAt && existing.expires_at === isoDate(expires)
    && await isInterruptedGrant(supabase, transactionId, studentId, { destination_type: "jornada", student_jornada_id: existing.id }, jornada.id));
  if (existing?.access_origin === "hotmart" && existing.status !== "expired" && !interrupted) {
    return { status: "pending_duplicate_purchase" as const };
  }

  const schedule = await checked(supabase.from("jornada_simulados")
    .select("id,simulado_id,order_number")
    .eq("jornada_id", jornada.id).order("order_number"));
  const ordered = schedule || [];
  const examDate = jornada.exam_date ? new Date(`${jornada.exam_date}T00:00:00Z`) : null;
  const releaseDates = calcReleaseSchedule(
    approvedAt,
    ordered.length,
    expires,
    examDate,
    Number(jornada.planned_simulados_count || ordered.length),
  );

  let enrollmentId: string;
  if (existing) {
    enrollmentId = existing.id;
    await checked(supabase.from("student_jornadas").update({
      started_at: startedAt, expires_at: isoDate(expires), status: "active", access_origin: "hotmart",
      commercial_block_reason: null, commercial_blocked_at: null,
    }).eq("id", existing.id));
  } else {
    const { data, error } = await supabase.from("student_jornadas").insert({
      student_id: studentId, jornada_id: jornada.id, started_at: startedAt, expires_at: isoDate(expires),
      status: "active", access_origin: "hotmart",
    }).select("id").single();
    if (error || !data) throw error || new Error("Falha ao criar matrícula Hotmart.");
    enrollmentId = data.id;
  }

  if (ordered.length) {
    const releaseAll = isReleaseWindowClosed(approvedAt, expires, examDate);
    const currentSchedule = await checked(supabase.from("student_jornada_simulados")
      .select("id,jornada_simulado_id,status,released_at")
      .eq("student_jornada_id", enrollmentId));
    const currentByJornadaSimulado = new Map((currentSchedule || []).map((item) => [item.jornada_simulado_id, item]));
    const safeRows = ordered.flatMap((item, index) => {
      const current = currentByJornadaSimulado.get(item.id);
      if (current && current.status !== "locked") return [];
      return [{
      student_jornada_id: enrollmentId,
      jornada_simulado_id: item.id,
      simulado_id: item.simulado_id,
      order_number: item.order_number,
      scheduled_release_at: isoDate(releaseDates[index]),
      status: releaseAll || index === 0 ? "available" : "locked",
      released_at: releaseAll || index === 0 ? new Date().toISOString() : null,
      }];
    });
    if (safeRows.length) await checked(supabase.from("student_jornada_simulados").upsert(safeRows, { onConflict: "student_jornada_id,jornada_simulado_id" }));
  }

  const linkId = await insertAccessLink(supabase, transactionId, studentId, {
    destination_type: "jornada", student_jornada_id: enrollmentId,
    access_started_at: event.purchase.approvedAt || event.creationDate, access_expires_at: expires.toISOString(),
  });
  await recordGrantHistory(supabase, { action: existing && !interrupted ? "manual_access_converted_to_hotmart" : "jornada_access_granted", actorType: "hotmart", studentId, transactionId, mappingId: mapping.id, accessLinkId: linkId });
  return { status: "processed" as const };
}

async function grantEvent(supabase: SupabaseClient, transactionId: string, mapping: Mapping, studentId: string) {
  const event = await checked(supabase.from("simulado_events").select("id,status,starts_at,ends_at,started_at,simulado_id")
    .eq("id", mapping.event_id).maybeSingle());
  if (!event || !["scheduled", "active"].includes(effectiveEventStatus(event))) return { status: "pending_destination" as const };
  const existing = await checked(supabase.from("simulado_event_participants")
    .select("id,access_origin,access_status,source").eq("event_id", event.id).eq("student_id", studentId).maybeSingle());
  const interrupted = Boolean(existing && existing.access_origin === "hotmart" && existing.access_status === "active"
    && await isInterruptedGrant(supabase, transactionId, studentId, { destination_type: "event", event_participant_id: existing.id }, event.id));
  if (existing?.access_origin === "hotmart" && !interrupted) return { status: "pending_duplicate_purchase" as const };
  const { data: participant, error } = existing
    ? await supabase.from("simulado_event_participants").update({ access_origin: "hotmart", access_status: "active", commercial_block_reason: null, commercial_blocked_at: null }).eq("id", existing.id).select("id").single()
    : await supabase.from("simulado_event_participants").insert({ event_id: event.id, student_id: studentId, source: "hotmart", access_origin: "hotmart" }).select("id").single();
  if (error || !participant) throw error || new Error("Falha ao criar participação Hotmart.");
  const linkId = await insertAccessLink(supabase, transactionId, studentId, { destination_type: "event", event_participant_id: participant.id });
  const createdByPurchase = !existing || (interrupted && existing.source === "hotmart");
  await recordGrantHistory(supabase, { action: createdByPurchase ? "event_access_granted" : "manual_event_converted_to_hotmart", actorType: "hotmart", studentId, transactionId, mappingId: mapping.id, accessLinkId: linkId });
  return { status: "processed" as const };
}

/** Concessão interrompida antes do vínculo: o vínculo é criado agora para que o estado financeiro alcance o acesso. */
async function linkInterruptedGrant(supabase: SupabaseClient, transactionId: string) {
  const transaction = await checked(supabase.from("hotmart_transactions").select("student_id,jornada_id,event_id,purchase_approved_at,processing_status").eq("id", transactionId).maybeSingle());
  if (!transaction?.student_id || transaction.processing_status !== "processing_error") return;
  if (transaction.jornada_id && transaction.purchase_approved_at) {
    const enrollment = await checked(supabase.from("student_jornadas").select("id,expires_at").eq("student_id", transaction.student_id).eq("jornada_id", transaction.jornada_id)
      .eq("access_origin", "hotmart").eq("status", "active").eq("started_at", isoDate(new Date(transaction.purchase_approved_at))).maybeSingle());
    if (!enrollment) return;
    const target = { destination_type: "jornada" as const, student_jornada_id: enrollment.id as string };
    if (await isInterruptedGrant(supabase, transactionId, transaction.student_id, target, transaction.jornada_id)) {
      await insertAccessLink(supabase, transactionId, transaction.student_id, { ...target, access_started_at: transaction.purchase_approved_at, access_expires_at: `${enrollment.expires_at}T00:00:00.000Z` });
    }
  } else if (transaction.event_id) {
    const participant = await checked(supabase.from("simulado_event_participants").select("id").eq("student_id", transaction.student_id).eq("event_id", transaction.event_id)
      .eq("access_origin", "hotmart").eq("access_status", "active").maybeSingle());
    if (!participant) return;
    const target = { destination_type: "event" as const, event_participant_id: participant.id as string };
    if (await isInterruptedGrant(supabase, transactionId, transaction.student_id, target, transaction.event_id)) await insertAccessLink(supabase, transactionId, transaction.student_id, target);
  }
}

async function applyFinancialState(supabase: SupabaseClient, eventType: string, transactionId: string) {
  const loadLink = () => checked(supabase.from("hotmart_access_links")
    .select("id,student_id,student_jornada_id,event_participant_id,current_origin,access_state,block_reason")
    .eq("hotmart_transaction_id", transactionId).maybeSingle());
  let link = await loadLink();
  if (!link) {
    await linkInterruptedGrant(supabase, transactionId);
    link = await loadLink();
  }
  if (!link) return REVERSAL_EVENTS.includes(eventType) ? "blocked_financial" : "pending_destination";
  if (link.current_origin !== "hotmart") return "pending_destination";
  const delayed = eventType === "PURCHASE_DELAYED";
  const reason = delayed ? "hotmart_overdue" : eventType === "PURCHASE_REFUNDED" ? "hotmart_refund" : eventType === "PURCHASE_CHARGEBACK" ? "hotmart_chargeback" : "hotmart_cancelled";
  const status = delayed ? "paused" : "cancelled";
  if (!shouldApplyHotmartFinancialTransition(link.current_origin, link.access_state, link.block_reason, status, reason)) {
    return "blocked_financial";
  }
  const blockedAt = new Date().toISOString();
  if (link.student_jornada_id) await checked(supabase.from("student_jornadas").update({ status, commercial_block_reason: reason, commercial_blocked_at: blockedAt }).eq("id", link.student_jornada_id));
  if (link.event_participant_id) await checked(supabase.from("simulado_event_participants").update({ access_status: status, commercial_block_reason: reason, commercial_blocked_at: blockedAt }).eq("id", link.event_participant_id));
  await checked(supabase.from("hotmart_access_links").update({ access_state: status, blocked_at: blockedAt, block_reason: reason }).eq("id", link.id));
  await recordHotmartHistory(supabase, { action: reason, actorType: "hotmart", studentId: link.student_id, transactionId, accessLinkId: link.id });
  return "blocked_financial";
}

async function reactivateOverdueAccess(supabase: SupabaseClient, transactionId: string) {
  const link = await checked(supabase.from("hotmart_access_links")
    .select("id,student_id,student_jornada_id,event_participant_id,current_origin,block_reason")
    .eq("hotmart_transaction_id", transactionId).maybeSingle());
  if (!link || link.current_origin !== "hotmart" || link.block_reason !== "hotmart_overdue") return false;
  if (link.student_jornada_id) await checked(supabase.from("student_jornadas").update({ status: "active", commercial_block_reason: null, commercial_blocked_at: null }).eq("id", link.student_jornada_id));
  if (link.event_participant_id) await checked(supabase.from("simulado_event_participants").update({ access_status: "active", commercial_block_reason: null, commercial_blocked_at: null }).eq("id", link.event_participant_id));
  await checked(supabase.from("hotmart_access_links").update({ access_state: "active", blocked_at: null, block_reason: null }).eq("id", link.id));
  await checked(supabase.from("hotmart_transactions").update({ processing_status: "processed", processed_at: new Date().toISOString() }).eq("id", transactionId));
  await recordHotmartHistory(supabase, { action: "financial_access_reactivated", actorType: "hotmart", studentId: link.student_id, transactionId, accessLinkId: link.id });
  return true;
}

async function waitForHotmartCommercialProcessing(supabase: SupabaseClient, transactionId: string) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    const { data } = await supabase.from("hotmart_transactions").select("processing_status").eq("id", transactionId).maybeSingle();
    if (data?.processing_status && data.processing_status !== "processing") return data.processing_status as string;
  }
  return "processing";
}

async function claimHotmartCommercialProcessing(supabase: SupabaseClient, transactionId: string) {
  const { data, error } = await supabase.from("hotmart_transactions")
    .update({ processing_status: "processing" })
    .eq("id", transactionId)
    .in("processing_status", HOTMART_COMMERCIAL_PROCESSING_ELIGIBLE)
    .select("id")
    .maybeSingle();
  if (error) throw error;
  return Boolean(data);
}

async function registerHotmartProtest(supabase: SupabaseClient, transaction: {
  id: string;
  student_id: string | null;
  refund_status: string | null;
  refund_request_state: string | null;
}) {
  if (!shouldRegisterHotmartProtest(transaction.refund_status, transaction.refund_request_state)) {
    return transaction.refund_request_state === "confirmed" ? "blocked_financial" : "refund_reconciliation_required";
  }
  const receivedAt = new Date().toISOString();
  const { data: registered, error } = await supabase.from("hotmart_transactions").update({
    processing_status: "refund_reconciliation_required",
    refund_request_state: "reconciliation_required",
    refund_requested_at: receivedAt,
    processed_at: receivedAt,
  }).eq("id", transaction.id)
    .is("refund_request_state", null)
    .or("refund_status.is.null,refund_status.neq.confirmed")
    .select("id")
    .maybeSingle();
  if (error) throw error;
  if (!registered) return "refund_reconciliation_required";
  await recordHotmartHistory(supabase, {
    action: "refund_request_received",
    actorType: "hotmart",
    studentId: transaction.student_id,
    transactionId: transaction.id,
    metadata: { purchase_status: "DISPUTE" },
  });
  return "refund_reconciliation_required";
}

/** Processamento interrompido (queda do servidor) há mais tempo que a execução máxima: libera a retomada. */
async function releaseStaleProcessing(supabase: SupabaseClient, transaction: { id: string; processing_status: string; updated_at: string }) {
  if (transaction.processing_status !== "processing" || Date.now() - new Date(transaction.updated_at).getTime() < PROCESSING_LEASE_MS) return;
  await checked(supabase.from("hotmart_transactions").update({ processing_status: "processing_error" })
    .eq("id", transaction.id).eq("processing_status", "processing").eq("updated_at", transaction.updated_at));
}

/** Compra sem pagamento confirmado não concede acesso; situação sem ordem comprovável vira pendência. */
async function withholdGrant(supabase: SupabaseClient, transaction: { id: string; student_id: string | null; processing_status: string }, standing: Exclude<HotmartPurchaseStanding, "approved">) {
  if (getHotmartCommercialProcessingDecision(transaction.processing_status) !== "process") return transaction.processing_status;
  const outcome = {
    reversed: { processing_status: "blocked_financial", processing_error_code: null, processing_error_message: null, processed_at: new Date().toISOString() },
    unpaid: { processing_error_code: "PURCHASE_NOT_APPROVED", processing_error_message: "A última situação informada pela Hotmart não é de compra aprovada. Nenhum acesso foi concedido." },
    undetermined: { processing_status: "processing_error", processing_error_code: "FINANCIAL_STATE_REQUIRES_REVIEW", processing_error_message: "Não foi possível determinar a situação financeira atual desta compra. Confira na Hotmart antes de conceder o acesso." },
  }[standing];
  await checked(supabase.from("hotmart_transactions").update(outcome).eq("id", transaction.id).in("processing_status", HOTMART_COMMERCIAL_PROCESSING_ELIGIBLE));
  await recordHotmartHistory(supabase, { action: "grant_withheld_financial_state", actorType: "system", studentId: transaction.student_id, transactionId: transaction.id, metadata: { standing } });
  return "processing_status" in outcome ? outcome.processing_status : transaction.processing_status;
}

const TRANSACTION_STATE_FIELDS = "id,transaction_code,student_id,buyer_email,purchase_status,processing_status,refund_status,refund_request_state,refund_confirmed_at,updated_at";

export async function processHotmartEvent(supabase: SupabaseClient, event: NormalizedHotmartEvent, options: { reprocess?: boolean; verifiedAt?: string } = {}) {
  const loadTransaction = () => checked(supabase.from("hotmart_transactions").select(TRANSACTION_STATE_FIELDS).eq("transaction_code", event.transactionCode).maybeSingle());
  const isApproval = APPROVAL_EVENTS.includes(event.event);
  const previous = await loadTransaction();
  if (previous && isApproval && previous.processing_status === "processing") {
    await releaseStaleProcessing(supabase, previous);
    const status = await waitForHotmartCommercialProcessing(supabase, previous.id);
    if (status !== "processing_error") return status;
  }

  const ledger = await loadLedgerEvents(supabase, event.transactionCode, options.verifiedAt);
  const current = ledger.find((item) => item.external_event_id === event.externalEventId);
  const superseded = Boolean(current && ledger.some((item) => eventTime(item.hotmart_creation_date) > eventTime(current.hotmart_creation_date)));
  const transactionPayload = {
    transaction_code: event.transactionCode,
    hotmart_product_ucode: event.product.ucode,
    hotmart_product_id: event.product.id,
    product_name_snapshot: event.product.name,
    offer_name_snapshot: event.product.offerName,
    buyer_name: event.buyer.name,
    buyer_email: event.buyer.email,
    buyer_document: event.buyer.document,
    buyer_document_type: event.buyer.documentType,
    buyer_phone: event.buyer.phone,
    purchase_status: event.purchase.status,
    purchase_approved_at: event.purchase.approvedAt,
    purchase_created_at: event.purchase.createdAt,
    currency: event.purchase.currency,
    amount: event.purchase.amount,
    payment_type: event.purchase.paymentType,
    installments: event.purchase.installments,
  };
  // Notificação mais antiga que outra já recebida só cria o registro ausente, nunca sobrescreve o atual.
  if (!options.reprocess) await checked(supabase.from("hotmart_transactions").upsert(transactionPayload, { onConflict: "transaction_code", ignoreDuplicates: superseded }).select("id"));
  const transaction = await loadTransaction();
  if (!transaction) throw new Error("Falha ao registrar transação Hotmart.");

  if (event.event === "PURCHASE_PROTEST") return registerHotmartProtest(supabase, transaction);
  const standing = evaluateHotmartPurchaseStanding(ledger, transaction.purchase_status, transaction.refund_status);

  if (["PURCHASE_DELAYED", "PURCHASE_REFUNDED", "PURCHASE_CHARGEBACK", "PURCHASE_CANCELED"].includes(event.event)) {
    if (event.event === "PURCHASE_REFUNDED" && isHotmartRefundAlreadyConfirmed(transaction.refund_status, transaction.refund_request_state)) {
      return "blocked_financial";
    }
    // Atraso ou cancelamento anterior a um pagamento já confirmado não desfaz o acesso.
    if (superseded && standing === "approved" && UNPAID_EVENTS.includes(event.event)) return transaction.processing_status;
    const status = await applyFinancialState(supabase, event.event, transaction.id);
    await checked(supabase.from("hotmart_transactions").update({ processing_status: status, processed_at: new Date().toISOString(), refund_status: event.event === "PURCHASE_REFUNDED" ? "confirmed" : undefined, refund_confirmed_at: event.event === "PURCHASE_REFUNDED" ? transaction.refund_confirmed_at || new Date().toISOString() : undefined, refund_request_state: event.event === "PURCHASE_REFUNDED" ? "confirmed" : undefined }).eq("id", transaction.id));
    return status;
  }

  if (!isApproval) return "received";
  if (transaction.processing_status === "processed") return "processed";
  if (standing !== "approved") return withholdGrant(supabase, transaction, standing);
  if (await reactivateOverdueAccess(supabase, transaction.id)) return "processed";
  if (transaction.refund_request_state === "reconciliation_required") {
    const existingAccess = await checked(supabase.from("hotmart_access_links").select("id").eq("hotmart_transaction_id", transaction.id).maybeSingle());
    if (existingAccess) return "refund_reconciliation_required";
  }
  const processingDecision = getHotmartCommercialProcessingDecision(transaction.processing_status);
  if (processingDecision === "preserve") return transaction.processing_status;
  if (processingDecision === "complete") return "processed";
  if (processingDecision === "wait") return waitForHotmartCommercialProcessing(supabase, transaction.id);
  if (!(await claimHotmartCommercialProcessing(supabase, transaction.id))) {
    return waitForHotmartCommercialProcessing(supabase, transaction.id);
  }

  try {
    const result = await grantPurchasedAccess(supabase, event, transaction);
    // Só encerra o que ainda está em processamento: uma notificação financeira simultânea prevalece.
    await checked(supabase.from("hotmart_transactions").update({
      processing_status: result.status,
      processing_error_code: "errorCode" in result ? result.errorCode : null,
      processing_error_message: "errorMessage" in result ? result.errorMessage : null,
      processed_at: result.status === "processed" ? new Date().toISOString() : null,
    }).eq("id", transaction.id).eq("processing_status", "processing"));
    return await settleConcurrentFinancialState(supabase, event.transactionCode, result.status, options.verifiedAt);
  } catch (error) {
    await supabase.from("hotmart_transactions").update({
      processing_status: "processing_error",
      processing_error_code: "COMMERCIAL_PROCESSING_FAILED",
      processing_error_message: "Falha no processamento comercial do evento.",
    }).eq("id", transaction.id).eq("processing_status", "processing");
    throw error;
  }
}

async function grantPurchasedAccess(supabase: SupabaseClient, event: NormalizedHotmartEvent, transaction: { id: string; student_id: string | null; buyer_email: string }) {
  let student: ResolvedStudent | GrantPendency;
  if (transaction.student_id) {
    const linked = await checked(supabase.from("students").select("id,email,status").eq("id", transaction.student_id).maybeSingle());
    if (linked && normalizedEmail(linked.email) !== normalizedEmail(transaction.buyer_email)) {
      return pendency("IDENTITY_REQUIRES_REVIEW", "O e-mail da compra não corresponde ao e-mail da conta vinculada. Confira a identidade antes de conceder o acesso.");
    }
    // A chave estrangeira garante que a conta vinculada existe.
    student = { id: transaction.student_id, status: linked?.status ?? "active" };
  } else {
    student = await resolveStudent(supabase, event, transaction.id);
  }
  if ("errorCode" in student) return student;

  const mapping = await checked(supabase.from("hotmart_product_mappings")
    .select("id,status,destination_type,jornada_id,event_id").eq("hotmart_product_ucode", event.product.ucode.toLowerCase()).maybeSingle()) as Mapping | null;
  if (!mapping || mapping.status !== "active") {
    await checked(supabase.from("hotmart_transactions").update({ student_id: student.id }).eq("id", transaction.id));
    return { status: "pending_mapping" as const };
  }
  await checked(supabase.from("hotmart_transactions").update({
    student_id: student.id, mapping_id: mapping.id, destination_type: mapping.destination_type,
    jornada_id: mapping.jornada_id, event_id: mapping.event_id,
  }).eq("id", transaction.id));
  const result = await resumeLinkedGrant(supabase, transaction.id, mapping, student.id)
    || (mapping.destination_type === "jornada"
      ? await grantJornada(supabase, event, transaction.id, mapping, student.id)
      : await grantEvent(supabase, transaction.id, mapping, student.id));
  if (result.status === "processed" && ["blocked", "inactive"].includes(student.status)) return { status: result.status, ...HOTMART_ACCOUNT_RESTRICTED };
  return result;
}

/** O direito fica registrado, mas a restrição da conta permanece e nenhum e-mail anuncia o acesso. */
export const HOTMART_ACCOUNT_RESTRICTED = {
  errorCode: "ACCOUNT_RESTRICTED",
  errorMessage: "O acesso foi registrado, mas a conta está bloqueada ou inativa e não consegue entrar. Nenhum e-mail foi enviado ao aluno.",
};

/** Cancelamento, atraso ou reembolso que chegou durante a concessão alcança o acesso recém-criado. */
async function settleConcurrentFinancialState(supabase: SupabaseClient, transactionCode: string, grantedStatus: string, verifiedAt?: string) {
  const transaction = await checked(supabase.from("hotmart_transactions").select("id,processing_status,purchase_status,refund_status").eq("transaction_code", transactionCode).maybeSingle());
  if (!transaction) return grantedStatus;
  if (grantedStatus !== "processed") return transaction.processing_status as string;
  const ledger = await loadLedgerEvents(supabase, transactionCode, verifiedAt);
  const standing = evaluateHotmartPurchaseStanding(ledger, transaction.purchase_status, transaction.refund_status);
  if (standing !== "reversed" && standing !== "unpaid") return transaction.processing_status as string;
  const kinds = standing === "reversed" ? REVERSAL_EVENTS : UNPAID_EVENTS;
  const latest = ledger.filter((item) => kinds.includes(item.hotmart_event)).sort((a, b) => eventTime(b.hotmart_creation_date) - eventTime(a.hotmart_creation_date))[0];
  const status = await applyFinancialState(supabase, latest?.hotmart_event || "PURCHASE_REFUNDED", transaction.id);
  await checked(supabase.from("hotmart_transactions").update({ processing_status: status, processed_at: new Date().toISOString() }).eq("id", transaction.id));
  return status;
}

/** `verifiedPurchase`: aprovação conferida agora na própria Hotmart (reconciliação de compradores). */
export async function reprocessHotmartTransaction(supabase: SupabaseClient, transactionId: string, verifiedPurchase?: { status: string; approvedAt: string | null }) {
  const { data: transaction, error } = await supabase.from("hotmart_transactions").select(`
    id, transaction_code, hotmart_product_ucode, hotmart_product_id,
    product_name_snapshot, offer_name_snapshot, student_id,
    buyer_name, buyer_email, buyer_document, buyer_document_type, buyer_phone,
    purchase_status, purchase_approved_at, purchase_created_at, currency, amount,
    payment_type, installments, processing_status, updated_at
  `).eq("id", transactionId).maybeSingle();
  if (error || !transaction) throw error || new Error("Transação Hotmart não encontrada.");
  if (["processed", "resolved", "refund_requested", "manual_refund_required", "blocked_financial"].includes(transaction.processing_status)) return transaction.processing_status;
  await releaseStaleProcessing(supabase, transaction);
  const { error: attemptError } = await supabase.rpc("increment_hotmart_processing_attempt", { p_transaction_id: transactionId });
  if (attemptError) {
    await recordHotmartHistory(supabase, { action: "transaction_reprocess_attempt_failed", actorType: "system", transactionId, metadata: { error_code: attemptError.code || "RPC_ERROR" } });
    throw new Error("Não foi possível registrar a tentativa de reprocessamento.");
  }
  if (verifiedPurchase) {
    Object.assign(transaction, { purchase_status: verifiedPurchase.status, purchase_approved_at: verifiedPurchase.approvedAt || transaction.purchase_approved_at });
    await checked(supabase.from("hotmart_transactions").update({ purchase_status: transaction.purchase_status, purchase_approved_at: transaction.purchase_approved_at }).eq("id", transactionId));
  }
  const normalized: NormalizedHotmartEvent = {
    externalEventId: `reprocess:${transaction.id}`,
    event: "PURCHASE_APPROVED",
    version: null,
    creationDate: transaction.purchase_created_at,
    transactionCode: transaction.transaction_code,
    product: { id: transaction.hotmart_product_id, ucode: transaction.hotmart_product_ucode, name: transaction.product_name_snapshot, offerName: transaction.offer_name_snapshot },
    buyer: { name: transaction.buyer_name, email: transaction.buyer_email, document: transaction.buyer_document, documentType: transaction.buyer_document_type, phone: transaction.buyer_phone },
    purchase: { status: transaction.purchase_status, approvedAt: transaction.purchase_approved_at, createdAt: transaction.purchase_created_at, currency: transaction.currency, amount: transaction.amount, paymentType: transaction.payment_type, installments: transaction.installments },
  };
  return processHotmartEvent(supabase, normalized, { reprocess: true, verifiedAt: verifiedPurchase ? new Date().toISOString() : undefined });
}
