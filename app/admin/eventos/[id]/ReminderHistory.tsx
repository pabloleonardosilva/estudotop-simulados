"use client";

import { useState } from "react";
import { BellRing, Mail } from "lucide-react";
import PremiumButton from "@/app/components/ui/PremiumButton";
import PremiumModal from "@/app/components/ui/PremiumModal";
import { WhatsAppIcon } from "@/app/components/events/EventParticipantContacts";
import { REMINDER_WINDOWS, type ReminderChannel, type ReminderRecord, type ReminderWindow } from "@/lib/eventReminderHistory";

const dateTime = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });
const CHANNEL_LABEL = { email: "E-mail", whatsapp: "WhatsApp" } as const;
const STATUS_LABEL: Record<ReminderRecord["status"], string> = {
  sent: "Aceito pelo provedor",
  failed: "Falha no envio",
  opened: "Conversa aberta",
  confirmed: "Envio confirmado pelo operador",
  skipped: "Participante pulado",
  open_failed: "Falha de abertura",
};

export type RecentFilter = { enabled: boolean; window: ReminderWindow };

export function RecentReminderFilter({ value, onChange, disabled = false }: { value: RecentFilter; onChange: (value: RecentFilter) => void; disabled?: boolean }) {
  return (
    <fieldset className="et-event-recent" disabled={disabled}>
      <label className="et-event-recent-toggle">
        <input type="checkbox" checked={value.enabled} onChange={(event) => onChange({ ...value, enabled: event.target.checked })} />
        <span>Não incluir participantes com lembrete recente</span>
      </label>
      {value.enabled ? (
        <div role="radiogroup" aria-label="Período do lembrete recente">
          {REMINDER_WINDOWS.map(([key, label]) => (
            <label key={key}><input type="radio" name="et-event-recent-window" checked={value.window === key} onChange={() => onChange({ ...value, window: key })} /><span>{label}</span></label>
          ))}
        </div>
      ) : <p>Quem já recebeu lembrete por este canal também será incluído.</p>}
    </fieldset>
  );
}

/** Linha discreta na lista de participantes; abre os registros completos. */
export function ReminderNote({ name, last, hasRecords, onOpen }: { name: string; last: ReminderRecord | undefined; hasRecords: boolean; onOpen: () => void }) {
  if (!hasRecords) return <p className="et-event-last-reminder"><BellRing size={13} aria-hidden="true" /><span>Nenhum lembrete realizado</span></p>;
  return (
    <button type="button" className="et-event-last-reminder" data-channel={last?.channel} aria-label={`Ver lembretes de ${name}`} onClick={onOpen}>
      {last?.channel === "email" ? <Mail size={13} aria-hidden="true" /> : last ? <WhatsAppIcon size={13} /> : <BellRing size={13} aria-hidden="true" />}
      <span>{last ? `Último lembrete: ${CHANNEL_LABEL[last.channel]} · ${dateTime.format(new Date(last.at))}` : "Nenhum lembrete realizado · ver registros"}</span>
    </button>
  );
}

export function ReminderHistoryModal({ name, records, onClose }: { name: string; records: ReminderRecord[]; onClose: () => void }) {
  const [channel, setChannel] = useState<ReminderChannel>(records[0]?.channel ?? "email");
  const visible = records.filter((record) => record.channel === channel);
  return (
    <PremiumModal open theme="dark" icon={<BellRing size={28} />} title="Lembretes deste Evento" message={name} onClose={onClose} actions={<PremiumButton variant="dark" onClick={onClose}>Fechar</PremiumButton>}>
      <div role="tablist" aria-label="Canal do lembrete" className="et-event-history-tabs">
        {(["email", "whatsapp"] as const).map((key) => (
          <button key={key} type="button" role="tab" aria-selected={channel === key} onClick={() => setChannel(key)}>{CHANNEL_LABEL[key]} ({records.filter((record) => record.channel === key).length})</button>
        ))}
      </div>
      <div role="tabpanel" aria-label={CHANNEL_LABEL[channel]} tabIndex={0} className="et-event-history">
        {visible.length === 0 ? <p>Nenhum registro por este canal.</p> : (
          <ul>{visible.map((record) => (
            <li key={record.id} data-status={record.status}><strong>{STATUS_LABEL[record.status]}</strong><span>{dateTime.format(new Date(record.at))} · {record.operator || "Operador não identificado"}</span></li>
          ))}</ul>
        )}
      </div>
      <p className="et-event-history-note">{channel === "email" ? "Aceito pelo provedor não significa entregue nem lido." : "Só o envio confirmado pelo operador conta como lembrete realizado."}</p>
    </PremiumModal>
  );
}
