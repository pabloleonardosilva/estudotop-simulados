// Lembrete de Evento por WhatsApp: regras puras e fila de abertura assistida.
// A fila só abre conversas preenchidas; quem envia cada mensagem é o Admin.
import { contactBlockReason, normalizeWhatsAppPhone } from "@/lib/eventParticipantContacts";

/** Intervalos do avanço automático, em segundos. O padrão é o avanço manual. */
export const REMINDER_INTERVALS = [10, 15, 20, 30] as const;
export type ReminderInterval = (typeof REMINDER_INTERVALS)[number];
export const FIRST_NAME_TOKEN = "{primeiro_nome}";
// Um clique duplo não pode agir sobre dois destinatários seguidos.
const CLICK_GUARD_MS = 600;
const TICK_MS = 250;

export type ReminderStudent = { name: string | null; email: string | null; phone: string | null; status: string | null };
export type WhatsAppReminderRecipient = { participant_id: string; name: string; phone: string };
export type WhatsAppReminderIssue = { participant_id: string; name: string; reason: string };
export type WhatsAppReminderPlan = {
  eligible_count: number;
  recipients: WhatsAppReminderRecipient[];
  invalid: WhatsAppReminderIssue[];
  shared: WhatsAppReminderIssue[];
};

/** Elegibilidade do e-mail, igual à do lote (sendEventReminderBatch). Não vale para o WhatsApp. */
export function isReminderEligible(student: Pick<ReminderStudent, "email" | "status"> | null | undefined): boolean {
  return Boolean(student && student.email && student.status === "active");
}

// Cada canal depende só do próprio contato: aqui basta o cadastro ativo.
export function planWhatsAppReminder(participants: Array<{ id: string; student: ReminderStudent | null }>): WhatsAppReminderPlan {
  const eligible = participants
    .filter((item): item is { id: string; student: ReminderStudent } => item.student?.status === "active")
    .map(({ id, student }) => ({ id, student, name: student.name?.trim() || "", number: normalizeWhatsAppPhone(student.phone) }))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" }) || a.id.localeCompare(b.id));
  const uses = new Map<string, number>();
  for (const { number } of eligible) if (number) uses.set(number, (uses.get(number) || 0) + 1);

  const plan: WhatsAppReminderPlan = { eligible_count: eligible.length, recipients: [], invalid: [], shared: [] };
  for (const { id, student, name, number } of eligible) {
    const label = name || "Participante sem nome";
    if (!number) plan.invalid.push({ participant_id: id, name: label, reason: contactBlockReason("whatsapp", student) || "Telefone inválido." });
    // Número compartilhado: não há como saber de quem é, e a mensagem é nominal.
    else if ((uses.get(number) || 0) > 1) plan.shared.push({ participant_id: id, name: label, reason: "Telefone compartilhado com outro participante deste Evento." });
    else plan.recipients.push({ participant_id: id, name, phone: student.phone as string });
  }
  return plan;
}

export function personalizeReminder(message: string, name: string): string {
  const first = name.trim().split(/\s+/)[0];
  return first ? message.replaceAll(FIRST_NAME_TOKEN, () => first) : message.replace(/,?[ \t]*\{primeiro_nome\}/g, "");
}

export type MessagePart = { type: "text" | "bold" | "italic" | "link"; text: string };
/** Divide a mensagem como o WhatsApp a exibe (negrito, itálico e links), só para a prévia. */
export function parseWhatsAppMessage(message: string): MessagePart[] {
  const parts: MessagePart[] = [];
  let last = 0;
  for (const match of message.matchAll(/(https?:\/\/[^\s*]+)|\*(\S(?:[^*\n]*\S)?)\*|(?<![\p{L}\p{N}_])_(\S(?:[^_\n]*\S)?)_(?![\p{L}\p{N}_])/gu)) {
    if (match.index > last) parts.push({ type: "text", text: message.slice(last, match.index) });
    parts.push(match[1] ? { type: "link", text: match[1] } : match[2] ? { type: "bold", text: match[2] } : { type: "italic", text: match[3] });
    last = match.index + match[0].length;
  }
  if (last < message.length) parts.push({ type: "text", text: message.slice(last) });
  return parts;
}

export type ReminderQueueStatus = "running" | "paused" | "blocked" | "completed" | "ended";
export type ReminderQueueItem = { participant_id: string; name: string; status: "pending" | "opened" | "skipped" | "failed" };
export type ReminderQueueState = {
  status: ReminderQueueStatus;
  total: number;
  opened: number;
  skipped: number;
  pending: number;
  blockedAttempts: number;
  /** Situação de cada destinatário; "failed" continua pendente até abrir ou ser pulado. */
  items: ReminderQueueItem[];
  next: (WhatsAppReminderRecipient & { position: number }) | null;
  /** Segundos até a próxima abertura; null quando nenhuma está programada. */
  secondsLeft: number | null;
};

type QueueOptions = {
  recipients: WhatsAppReminderRecipient[];
  /** Avanço automático, em segundos; null no manual, em que só um clique abre conversas. */
  interval: ReminderInterval | null;
  /** Abre a conversa e devolve false quando o navegador não a abriu. */
  open: (recipient: WhatsAppReminderRecipient) => boolean;
  onChange: (state: ReminderQueueState) => void;
};

/**
 * Fila local de uma única operação. O prazo é um horário, não uma contagem de
 * ticks: se o navegador suspender o timer, no máximo UMA conversa abre na volta
 * e o intervalo recomeça.
 */
export function createWhatsAppReminderQueue({ recipients, interval, open, onChange }: QueueOptions) {
  const results: Array<"pending" | "opened" | "skipped"> = recipients.map(() => "pending");
  let status: ReminderQueueStatus | "idle" = "idle";
  const failed = new Set<number>();
  let blockedAttempts = 0;
  let deadline: number | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let lastClick = -Infinity;
  let disposed = false;
  let opening = false;

  const nextIndex = () => results.indexOf("pending");
  const finished = () => disposed || status === "completed" || status === "ended";

  function snapshot(): ReminderQueueState {
    const index = nextIndex();
    const count = (value: string) => results.filter((result) => result === value).length;
    return {
      status: status === "idle" ? "paused" : status,
      total: recipients.length,
      opened: count("opened"),
      skipped: count("skipped"),
      pending: count("pending"),
      blockedAttempts,
      items: recipients.map(({ participant_id, name }, i) => ({ participant_id, name, status: results[i] === "pending" && failed.has(i) ? "failed" : results[i] })),
      next: index === -1 ? null : { ...recipients[index], position: index + 1 },
      secondsLeft: deadline === null ? null : Math.max(0, Math.ceil((deadline - Date.now()) / 1000)),
    };
  }
  function emit() { if (!disposed) onChange(snapshot()); }
  function clear() {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    deadline = null;
  }
  function tick() {
    timer = null;
    if (status !== "running" || deadline === null) return;
    if (Date.now() >= deadline) { attempt(); return; }
    emit();
    timer = setTimeout(tick, Math.min(TICK_MS, deadline - Date.now()));
  }
  function schedule() {
    clear();
    if (interval === null) return;
    deadline = Date.now() + interval * 1000;
    timer = setTimeout(tick, TICK_MS);
  }
  function settle() {
    if (nextIndex() !== -1) return false;
    clear();
    status = "completed";
    emit();
    return true;
  }
  function attempt() {
    const index = nextIndex();
    if (opening || finished() || index === -1) return;
    opening = true;
    const wasPaused = status === "paused";
    clear();
    let success = false;
    try { success = open(recipients[index]); } catch { success = false; }
    opening = false;
    if (finished()) return;
    if (!success) {
      blockedAttempts += 1;
      failed.add(index);
      status = "blocked";
      emit();
      return;
    }
    results[index] = "opened";
    if (settle()) return;
    // Abrir manualmente durante a pausa não reativa as aberturas programadas.
    if (!wasPaused) { status = "running"; schedule(); }
    emit();
  }
  function click(action: () => void) {
    const now = Date.now();
    if (finished() || now - lastClick < CLICK_GUARD_MS) return;
    lastClick = now;
    action();
  }

  return {
    start() { if (status === "idle") click(() => { status = "running"; attempt(); }); },
    openNow() { if (status !== "idle") click(attempt); },
    pause() { if (status !== "running" || finished()) return; clear(); status = "paused"; emit(); },
    resume() { if (status !== "paused" || finished()) return; status = "running"; schedule(); emit(); },
    skip() {
      if (status === "idle") return;
      click(() => { results[nextIndex()] = "skipped"; if (!settle()) emit(); });
    },
    end() { if (finished() || status === "idle") return; clear(); status = "ended"; emit(); },
    dispose() { clear(); disposed = true; },
    snapshot,
  };
}
export type WhatsAppReminderQueue = ReturnType<typeof createWhatsAppReminderQueue>;
