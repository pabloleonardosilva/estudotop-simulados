// Histórico de lembretes de Evento: regras puras, usadas na tela e no servidor.
export type ReminderChannel = "email" | "whatsapp";
export type WhatsAppReminderAction = "opened" | "confirmed" | "skipped" | "open_failed";
export type ReminderRecord = {
  id: string;
  participant_id: string;
  channel: ReminderChannel;
  status: "sent" | "failed" | WhatsAppReminderAction;
  at: string;
  operator: string | null;
  operation_id: string | null;
};
export type ReminderHistory = { registered_count: number; email_eligible_ids: string[]; records: ReminderRecord[]; generated_at: string };

export const REMINDER_WINDOWS = [
  ["6h", "Últimas 6 horas"],
  ["24h", "Últimas 24 horas"],
  ["48h", "Últimas 48 horas"],
  ["all", "Desde o primeiro lembrete deste Evento"],
] as const;
export type ReminderWindow = (typeof REMINDER_WINDOWS)[number][0];
export const DEFAULT_REMINDER_WINDOW: ReminderWindow = "24h";
const HOUR_MS = 60 * 60 * 1000;

export function isReminderWindow(value: unknown): value is ReminderWindow {
  return REMINDER_WINDOWS.some(([key]) => key === value);
}

/** Lembrete realizado: aceito pelo provedor (e-mail) ou confirmado pelo operador (WhatsApp). */
export function isReminderDone(record: Pick<ReminderRecord, "status">): boolean {
  return record.status === "sent" || record.status === "confirmed";
}

export function lastReminders(records: ReminderRecord[], channel?: ReminderChannel): Map<string, ReminderRecord> {
  const last = new Map<string, ReminderRecord>();
  for (const record of records) {
    if (!isReminderDone(record) || (channel && record.channel !== channel)) continue;
    const current = last.get(record.participant_id);
    if (!current || Date.parse(record.at) > Date.parse(current.at)) last.set(record.participant_id, record);
  }
  return last;
}

export function isRecentlyReminded(lastAt: string | null | undefined, window: ReminderWindow | null, now: string | number): boolean {
  if (!lastAt || !window) return false;
  return window === "all" || Date.parse(lastAt) > new Date(now).getTime() - Number.parseInt(window, 10) * HOUR_MS;
}

/** Conversas abertas nas últimas 24 horas, não puladas e nunca confirmadas depois disso, para retomar um envio interrompido. */
export function unconfirmedOpenings(records: ReminderRecord[], now: string | number): ReminderRecord[] {
  const confirmed = lastReminders(records, "whatsapp");
  const skipped = new Set(records.filter((record) => record.status === "skipped").map((record) => `${record.operation_id}/${record.participant_id}`));
  const last = new Map<string, ReminderRecord>();
  for (const record of records) {
    if (record.status !== "opened" || !record.operation_id || !isRecentlyReminded(record.at, "24h", now) || skipped.has(`${record.operation_id}/${record.participant_id}`)) continue;
    const done = confirmed.get(record.participant_id);
    if (done && (done.operation_id === record.operation_id || Date.parse(done.at) >= Date.parse(record.at))) continue;
    const current = last.get(record.participant_id);
    if (!current || Date.parse(record.at) > Date.parse(current.at)) last.set(record.participant_id, record);
  }
  return [...last.values()];
}
