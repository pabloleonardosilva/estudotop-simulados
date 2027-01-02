import "server-only";

import { Resend } from "resend";
import type { SupabaseClient } from "@supabase/supabase-js";
import { addHours, deriveHotmartFirstAccessToken, hashEmailActionToken } from "@/lib/security/registrationTokens";
import { logSystemError } from "@/app/lib/server/auditLogger";
import { getPublicAppUrl } from "@/lib/server/publicAppUrl";
import { buildEnrollmentEmail } from "@/lib/server/eventEnrollment";
import { buildJornadaEnrollmentEmail, isAccountRestricted } from "@/lib/server/jornadaEnrollment";
import { REPLY_TO_EMAIL } from "@/app/lib/server/sendFirstAccessEmail";
import { HOTMART_ACCOUNT_RESTRICTED, HOTMART_APPROVED_PURCHASE_STATUSES, loadHotmartPurchaseStanding } from "./processor";

const FROM_EMAIL = "EstudoTOP <estudotop@estudotop.com.br>";
const FIRST_ACCESS_HOURS = 72;
const EMAIL_LEASE_MINUTES = 15;
const MAX_EMAIL_ATTEMPTS = 5;
const RECOVERY_WINDOW = 500;

type FirstAccessTokenState = { used_at: string | null; expires_at: string } | null;

export function resolveHotmartAccessEmailDelivery(mustChangePassword: boolean, tokenState: FirstAccessTokenState, lookupError: unknown = null) {
  if (lookupError) return "lookup_failed" as const;
  if (tokenState?.used_at) return "reconcile_used" as const;
  if (tokenState || mustChangePassword) return "first_access" as const;
  return "login" as const;
}

export function buildHotmartAccessEmailIdentity(appUrl: string, transactionId: string, token: string | null) {
  return {
    ctaUrl: token ? `${appUrl}/primeiro-acesso?token=${token}` : `${appUrl}/login`,
    idempotencyKey: `hotmart-access-${transactionId}`,
    ctaLabel: token ? "Definir minha senha" : "Acessar o EstudoTOP",
  };
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[character] || character);
}

/** Importações de compradores antigos concedidas com o envio do e-mail desmarcado. */
async function loadOptedOutTransactions(supabase: SupabaseClient, transactionId?: string) {
  const query = supabase.from("hotmart_history").select("transaction_id,metadata").eq("action", "historical_buyer_reconciled");
  const { data, error } = await (transactionId ? query.eq("transaction_id", transactionId) : query);
  if (error) throw error;
  return new Set((data || []).filter((row) => row.metadata?.result_status === "processed" && row.metadata?.access_email_requested === false).map((row) => row.transaction_id as string));
}

/** O e-mail só sai se corresponder à situação atual da compra, do acesso e da conta. */
async function findEmailRecipient(supabase: SupabaseClient, transactionId: string, pending: boolean) {
  const { data: transaction, error } = await supabase.from("hotmart_transactions")
    .select("id,transaction_code,student_id,buyer_email,processing_status,purchase_status,refund_status").eq("id", transactionId).maybeSingle();
  if (error) throw error;
  if (!transaction) return null;
  if (pending) {
    const awaitingGrant = transaction.processing_status.startsWith("pending") && await loadHotmartPurchaseStanding(supabase, transaction) === "approved";
    return awaitingGrant ? { email: transaction.buyer_email as string, mustChangePassword: false, enrollmentId: null } : null;
  }
  if (transaction.processing_status !== "processed" || !transaction.student_id || (await loadOptedOutTransactions(supabase, transactionId)).size) return null;
  const [link, student, profile] = await Promise.all([
    supabase.from("hotmart_access_links").select("access_state,student_jornada_id").eq("hotmart_transaction_id", transactionId).maybeSingle(),
    supabase.from("students").select("email,status").eq("id", transaction.student_id).maybeSingle(),
    supabase.from("profiles").select("is_active,must_change_password").eq("id", transaction.student_id).maybeSingle(),
  ]);
  if (link.error || student.error || profile.error) throw link.error || student.error || profile.error;
  if (link.data?.access_state !== "active") return null;
  if (!student.data || isAccountRestricted(student.data, profile.data)) {
    await supabase.from("hotmart_transactions").update({ processing_error_code: HOTMART_ACCOUNT_RESTRICTED.errorCode, processing_error_message: HOTMART_ACCOUNT_RESTRICTED.errorMessage }).eq("id", transactionId);
    return null;
  }
  // O destinatário é sempre o dono da conta que recebeu o acesso.
  return { email: student.data.email as string, mustChangePassword: Boolean(profile.data?.must_change_password), enrollmentId: link.data.student_jornada_id as string | null };
}

export async function sendHotmartTransactionEmail(supabase: SupabaseClient, transactionId: string, pending: boolean) {
  const emailType = pending ? "pending" : "access";
  let recipient: Awaited<ReturnType<typeof findEmailRecipient>>;
  try {
    recipient = await findEmailRecipient(supabase, transactionId, pending);
  } catch (error) {
    await logSystemError({ source: "hotmart.transaction_email", error, metadata: { transaction_id: transactionId, email_type: emailType } });
    return false;
  }
  if (!recipient) return false;
  const { data: claimRows, error: claimError } = await supabase.rpc("claim_hotmart_transaction_email", {
    p_transaction_id: transactionId, p_email_type: emailType, p_lease_seconds: 900,
  });
  const claim = claimRows?.[0] as { claimed?: boolean; claimed_at?: string } | undefined;
  if (claimError || !claim?.claimed || !claim.claimed_at) return false;
  const claimedAt = claim.claimed_at;
  const { data: claimed } = await supabase.from("hotmart_transactions")
    .select("id,student_id,buyer_email,buyer_name,product_name_snapshot,destination_type,event_id")
    .eq("id", transactionId).maybeSingle();
  if (!claimed) {
    await supabase.rpc("complete_hotmart_transaction_email", { p_transaction_id: transactionId, p_email_type: emailType, p_claimed_at: claimedAt, p_success: false, p_error: "Transação não encontrada após claim." });
    return false;
  }
  try {
    let accessToken: string | null = null;
    let linkExpiresAt = "";
    let existingToken: FirstAccessTokenState = null;
    if (!pending && claimed.student_id) {
      accessToken = deriveHotmartFirstAccessToken(transactionId, claimed.student_id);
      const tokenHash = hashEmailActionToken(accessToken);
      const { data, error: tokenLookupError } = await supabase.from("student_registration_confirmations")
        .select("id,used_at,expires_at").eq("purpose", "first_access").eq("token_hash", tokenHash)
        .order("created_at", { ascending: false }).limit(1).maybeSingle();
      existingToken = data;
      // Quem já definiu a senha entra com ela, mesmo que um link antigo ainda não tenha sido usado.
      if (!recipient.mustChangePassword && !existingToken?.used_at) existingToken = null;
      const delivery = resolveHotmartAccessEmailDelivery(recipient.mustChangePassword, existingToken, tokenLookupError);
      if (delivery === "lookup_failed") throw new Error("HOTMART_FIRST_ACCESS_LOOKUP_FAILED");
      if (delivery === "reconcile_used") {
        const { data: completed } = await supabase.rpc("complete_hotmart_transaction_email", {
          p_transaction_id: transactionId, p_email_type: emailType, p_claimed_at: claimedAt, p_success: true, p_error: null,
        });
        return Boolean(completed);
      }
      if (existingToken) linkExpiresAt = existingToken.expires_at;
      if (delivery === "first_access" && existingToken && existingToken.expires_at <= new Date().toISOString()) {
        linkExpiresAt = addHours(FIRST_ACCESS_HOURS);
        const { error: tokenError } = await supabase.from("student_registration_confirmations")
          .update({ expires_at: linkExpiresAt }).eq("token_hash", tokenHash).eq("purpose", "first_access").is("used_at", null);
        if (tokenError) throw tokenError;
      } else if (delivery === "first_access" && !existingToken) {
        linkExpiresAt = addHours(FIRST_ACCESS_HOURS);
        const { error: tokenError } = await supabase.from("student_registration_confirmations").insert({
          purpose: "first_access", user_id: claimed.student_id, full_name: claimed.buyer_name || claimed.buyer_email,
          email: recipient.email, token_hash: tokenHash, desired_status: "active",
          expires_at: linkExpiresAt, metadata: { source: "hotmart", transaction_id: transactionId },
        });
        if (tokenError) throw tokenError;
      }
      if (delivery === "login") accessToken = null;
    }
    const resendKey = process.env.RESEND_API_KEY;
    if (!resendKey) throw new Error("RESEND_API_KEY_NOT_CONFIGURED");
    const appUrl = getPublicAppUrl();
    const accessIdentity = buildHotmartAccessEmailIdentity(appUrl, transactionId, accessToken);
    const ctaUrl = pending ? `${appUrl}/login` : accessIdentity.ctaUrl;
    const title = pending ? "Recebemos sua compra" : "Seu acesso EstudoTOP está disponível";
    const message = pending
      ? "Recebemos sua compra pela Hotmart e estamos concluindo a liberação. Esta mensagem não confirma que o acesso já foi concedido."
      : `Sua compra de ${claimed.product_name_snapshot} foi processada pela Hotmart. O acesso educacional acontece pelo EstudoTOP Simulados, e não pela área da Hotmart.`;
    const safeTitle = escapeHtml(title);
    const safeName = escapeHtml(claimed.buyer_name || "aluno");
    const safeMessage = escapeHtml(message);
    // Matrícula em Jornada e inscrição criada pela compra recebem a confirmação padrão.
    // Conversão de inscrição anterior em Evento mantém o e-mail de acesso.
    let enrollmentEmail: { subject: string; html: string; text: string; replyTo?: string } | null = null;
    if (!pending && recipient.enrollmentId) {
      const { data: renewed, error: renewedError } = await supabase.from("hotmart_history").select("id")
        .eq("transaction_id", transactionId).eq("action", "jornada_access_renewed").limit(1).maybeSingle();
      if (renewedError) throw new Error("HOTMART_ENROLLMENT_LOOKUP_FAILED");
      enrollmentEmail = {
        replyTo: REPLY_TO_EMAIL,
        ...await buildJornadaEnrollmentEmail(supabase, { enrollmentId: recipient.enrollmentId, studentName: claimed.buyer_name, link: accessToken ? { token: accessToken, expiresAt: linkExpiresAt } : null, purchasedProduct: claimed.product_name_snapshot, renewed: Boolean(renewed) }),
      };
    }
    if (!pending && claimed.destination_type === "event" && claimed.event_id) {
      const { data: granted, error: grantedError } = await supabase.from("hotmart_history").select("id")
        .eq("transaction_id", transactionId).eq("action", "event_access_granted").limit(1).maybeSingle();
      if (grantedError) throw new Error("HOTMART_ENROLLMENT_LOOKUP_FAILED");
      if (granted) enrollmentEmail = await buildEnrollmentEmail(supabase, { eventId: claimed.event_id, studentName: claimed.buyer_name, firstAccessToken: accessToken, purchasedProduct: claimed.product_name_snapshot });
    }
    const { error } = await new Resend(resendKey).emails.send(enrollmentEmail ? { from: FROM_EMAIL, to: recipient.email, ...enrollmentEmail } : {
      from: FROM_EMAIL, to: recipient.email, subject: title,
      html: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto"><h1>${safeTitle}</h1><p>Olá, ${safeName}.</p><p>${safeMessage}</p><p><a href="${ctaUrl}">${pending ? "Acompanhar no EstudoTOP" : accessIdentity.ctaLabel}</a></p><p>Nos próximos acessos, utilize sempre o EstudoTOP.</p></div>`,
      text: `${title}\n\n${message}\n\n${ctaUrl}\n\nNos próximos acessos, utilize sempre o EstudoTOP.`,
    }, { idempotencyKey: pending ? `hotmart-pending-${transactionId}` : accessIdentity.idempotencyKey });
    if (error) throw error;
    const { data: completed, error: completeError } = await supabase.rpc("complete_hotmart_transaction_email", {
      p_transaction_id: transactionId, p_email_type: emailType, p_claimed_at: claimedAt, p_success: true, p_error: null,
    });
    if (completeError || !completed) throw completeError || new Error("HOTMART_EMAIL_CLAIM_EXPIRED");
    if (!pending) {
      await supabase.from("hotmart_transactions").update({ processing_error_code: null, processing_error_message: null }).eq("id", transactionId).eq("processing_error_code", HOTMART_ACCOUNT_RESTRICTED.errorCode);
    }
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message.slice(0, 500) : "Falha no envio.";
    await supabase.rpc("complete_hotmart_transaction_email", {
      p_transaction_id: transactionId, p_email_type: emailType, p_claimed_at: claimedAt, p_success: false, p_error: message,
    });
    return false;
  }
}

export async function recoverHotmartTransactionEmails(supabase: SupabaseClient, requestedLimit = 20) {
  const limit = Math.max(1, Math.min(requestedLimit, 50));
  const staleBefore = new Date(Date.now() - EMAIL_LEASE_MINUTES * 60_000).toISOString();
  const fields = "id,processing_status,access_email_sent_at,access_email_claimed_at,access_email_attempt_count,pending_email_sent_at,pending_email_claimed_at,pending_email_attempt_count";
  // Conta restrita e compra não aprovada não podem ocupar o lugar de quem tem e-mail a receber.
  const [optedOut, processedResult, pendingResult] = await Promise.all([
    loadOptedOutTransactions(supabase),
    supabase.from("hotmart_transactions").select(fields).eq("processing_status", "processed").is("access_email_sent_at", null).is("processing_error_code", null).order("created_at", { ascending: true }).limit(RECOVERY_WINDOW),
    supabase.from("hotmart_transactions").select(fields).like("processing_status", "pending%").in("purchase_status", HOTMART_APPROVED_PURCHASE_STATUSES).is("pending_email_sent_at", null).order("created_at", { ascending: true }).limit(RECOVERY_WINDOW),
  ]);
  if (processedResult.error || pendingResult.error) throw processedResult.error || pendingResult.error;
  const data = [...(processedResult.data || []), ...(pendingResult.data || [])].filter((item) => !optedOut.has(item.id));
  let recovered = 0;
  let attempted = 0;
  for (const transaction of data || []) {
    if (attempted >= limit) break;
    const pending = transaction.processing_status.startsWith("pending");
    const sentAt = pending ? transaction.pending_email_sent_at : transaction.access_email_sent_at;
    const claimedAt = pending ? transaction.pending_email_claimed_at : transaction.access_email_claimed_at;
    const attempts = pending ? transaction.pending_email_attempt_count : transaction.access_email_attempt_count;
    if (sentAt || attempts >= MAX_EMAIL_ATTEMPTS || (claimedAt && claimedAt >= staleBefore)) continue;
    attempted += 1;
    if (await sendHotmartTransactionEmail(supabase, transaction.id, pending)) recovered += 1;
  }
  return { inspected: data?.length || 0, attempted, recovered, limit };
}
