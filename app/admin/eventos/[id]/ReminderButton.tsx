"use client";

import { useEffect, useMemo, useState } from "react";
import { DEFAULT_REMINDER_WINDOW, isRecentlyReminded, lastReminders, type ReminderHistory, type ReminderWindow } from "@/lib/eventReminderHistory";
import { BellRing, Loader2, Mail } from "lucide-react";
import PremiumButton from "@/app/components/ui/PremiumButton";
import PremiumModal from "@/app/components/ui/PremiumModal";
import ReminderDialog, { ChannelCard, Counters } from "./ReminderDialog";
import { RecentReminderFilter, type RecentFilter } from "./ReminderHistory";

export type ReminderInfo = {
  can_send: boolean;
  state: "available" | "cooldown" | "sending";
  last_sent_at: string | null;
  next_available_at: string | null;
};

function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = String(Math.floor(totalSeconds / 3600)).padStart(2, "0");
  const minutes = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, "0");
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  return `${hours}:${minutes}:${seconds}`;
}

function formatLastSent(iso: string) {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" }).format(new Date(iso));
}

export default function ReminderButton({
  eventId,
  reminder,
  participantCount,
  history,
  onSend,
  onHistoryChange,
}: {
  eventId: string;
  reminder: ReminderInfo;
  participantCount: number;
  history: ReminderHistory | null;
  onSend: (recentWindow: ReminderWindow | null) => Promise<{ ok: boolean; message: string }>;
  onHistoryChange: () => Promise<void>;
}) {
  const [choosing, setChoosing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [recent, setRecent] = useState<RecentFilter>({ enabled: true, window: DEFAULT_REMINDER_WINDOW });
  const recentWindow = recent.enabled ? recent.window : null;
  // Prévia dos totais; quem decide os destinatários é sempre o servidor.
  const totals = useMemo(() => {
    if (!history) return null;
    const last = lastReminders(history.records, "email");
    const excluded = history.email_eligible_ids.filter((id) => isRecentlyReminded(last.get(id)?.at, recentWindow, history.generated_at)).length;
    return { registered: history.registered_count, eligible: history.email_eligible_ids.length, excluded, selected: history.email_eligible_ids.length - excluded };
  }, [history, recentWindow]);

  const isCooldown = reminder.state === "cooldown";
  const isSendingInProgress = reminder.state === "sending";
  const isDisabled = isCooldown || isSendingInProgress;
  const nextAvailableAt = reminder.next_available_at ? new Date(reminder.next_available_at).getTime() : null;

  useEffect(() => {
    if (!isCooldown) return;
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [isCooldown]);

  const remainingLabel = useMemo(() => (nextAvailableAt ? formatCountdown(nextAvailableAt - now) : ""), [nextAvailableAt, now]);

  if (!reminder.can_send) return null;

  async function confirmSend() {
    setSending(true);
    setError("");
    try {
      const result = await onSend(recentWindow);
      if (result.ok) {
        setConfirming(false);
      } else {
        setError(result.message);
      }
    } finally {
      setSending(false);
    }
  }

  const helperText = isSendingInProgress
    ? "Envio de lembrete em andamento..."
    : isCooldown
      ? <>Novo lembrete por e-mail disponível em <span className="tabular-nums text-slate-200">{remainingLabel}</span></>
      : null;

  return (
    <div className="flex flex-col items-start gap-2">
      {helperText && (
        <p className="text-xs font-semibold text-slate-400" title={isCooldown ? "Um lembrete foi enviado recentemente." : "Aguarde o envio atual terminar."}>
          {helperText}
        </p>
      )}
      <PremiumButton variant="dark" onClick={() => setChoosing(true)} icon={<BellRing size={17} />}>Enviar lembrete</PremiumButton>
      {reminder.last_sent_at && (
        <p className="text-[11px] text-slate-500">Último lembrete por e-mail: {formatLastSent(reminder.last_sent_at)}</p>
      )}

      {choosing && (
        <ReminderDialog
          eventId={eventId}
          onClose={() => setChoosing(false)}
          onHistoryChange={onHistoryChange}
          emailOption={
            <ChannelCard
              channel="email"
              icon={<Mail size={28} />}
              title="E-mail"
              description="Envio pelo sistema de e-mails."
              note={helperText}
              disabled={isDisabled}
              onClick={() => { setChoosing(false); if (!isDisabled) setConfirming(true); void onHistoryChange(); }}
            />
          }
        />
      )}

      <PremiumModal
        open={confirming}
        theme="dark"
        title="Enviar lembrete agora?"
        message="Este lembrete será enviado aos participantes elegíveis do Evento."
        dismissible={!sending}
        onClose={() => { if (!sending) { setConfirming(false); setError(""); } }}
        actions={
          <>
            <PremiumButton variant="dark" disabled={sending} onClick={() => { setConfirming(false); setError(""); }}>Cancelar</PremiumButton>
            <PremiumButton variant="dark-primary" disabled={sending || totals?.selected === 0} onClick={() => void confirmSend()} icon={sending ? <Loader2 size={16} className="animate-spin" /> : <BellRing size={16} />}>
              {sending ? "Enviando..." : "Enviar lembrete"}
            </PremiumButton>
          </>
        }
      >
        <div className="et-event-email-reminder">
        <RecentReminderFilter value={recent} onChange={setRecent} disabled={sending} />
        {totals && <Counters items={[["info", "Inscritos", totals.registered], ["info", "Elegíveis", totals.eligible], ["warning", "Excluídos por lembrete recente", totals.excluded], ["success", "Destinatários selecionados", totals.selected]]} />}
        {totals?.selected === 0 && <p role="status" className="et-event-dialog-notice" data-tone="warning">{totals.eligible ? "Todos os elegíveis já receberam lembrete por e-mail neste período. Para incluí-los novamente, desmarque a opção acima." : "Este Evento não possui participantes elegíveis para o lembrete."}</p>}
        <p className="text-sm text-slate-300">Aproximadamente {totals?.selected ?? participantCount} participante(s) elegível(is) receberão este lembrete por e-mail.</p>
        </div>
        {error && <p role="alert" className="mt-3 rounded-xl border border-rose-400/20 bg-rose-500/10 px-4 py-3 text-sm font-semibold text-rose-300">{error}</p>}
      </PremiumModal>
    </div>
  );
}
