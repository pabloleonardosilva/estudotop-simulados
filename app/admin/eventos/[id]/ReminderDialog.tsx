"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { AlertTriangle, BellRing, Check, ChevronRight, Loader2, Pause, Pencil, Play, RotateCcw, Send, SkipForward, Square, X } from "lucide-react";
import { adminFetch } from "@/app/lib/supabase/adminFetch";
import PremiumButton from "@/app/components/ui/PremiumButton";
import { WhatsAppIcon } from "@/app/components/events/EventParticipantContacts";
import { buildWhatsAppLink, WHATSAPP_MESSAGE_MAX } from "@/lib/eventParticipantContacts";
import { createWhatsAppReminderQueue, FIRST_NAME_TOKEN, parseWhatsAppMessage, personalizeReminder, REMINDER_INTERVALS, type ReminderInterval, type ReminderQueueItem, type ReminderQueueState, type WhatsAppReminderPlan, type WhatsAppReminderQueue, type WhatsAppReminderRecipient } from "@/lib/eventWhatsAppReminder";
import { DEFAULT_REMINDER_WINDOW, isRecentlyReminded, type WhatsAppReminderAction } from "@/lib/eventReminderHistory";
import { RecentReminderFilter, type RecentFilter } from "./ReminderHistory";

type Recipient = WhatsAppReminderRecipient & { last_reminder_at: string | null };
type Unconfirmed = { participant_id: string; name: string; operation_id: string; opened_at: string };
type Reminder = Omit<WhatsAppReminderPlan, "recipients"> & { event_name: string; template: string; registered_count: number; recipients: Recipient[]; unconfirmed: Unconfirmed[]; generated_at: string };
type Confirmation = "saving" | "confirmed" | "failed" | "skipped";
type Advance = { automatic: boolean; seconds: ReminderInterval };

// Ao abrir uma conversa ou confirmar um item, o botão sob o cursor passa a ser
// de outra pessoa. A trava impede que um clique atrasado confirme quem não devia.
const HOLD_AFTER_OPEN_MS = 1500;
const HOLD_AFTER_CONFIRM_MS = 600;

const STATUS_LABEL = { running: "Em andamento", paused: "Pausado", blocked: "Aguardando você", completed: "Concluído", ended: "Encerrado" } as const;
const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

export function ChannelCard({ channel, icon, title, description, note, disabled = false, onClick }: { channel: "whatsapp" | "email"; icon: ReactNode; title: string; description: string; note?: ReactNode; disabled?: boolean; onClick: () => void }) {
  return (
    <button type="button" data-channel={channel} disabled={disabled} onClick={onClick} className="et-event-channel">
      <span className="et-event-channel-icon" aria-hidden="true">{icon}</span>
      <span className="et-event-channel-text"><strong>{title}</strong><span>{description}</span>{note && <span>{note}</span>}</span>
      <ChevronRight size={20} aria-hidden="true" />
    </button>
  );
}

// Escolha do canal e envio assistido por WhatsApp. O <dialog> nativo prende o
// foco, torna a página inerte e devolve o foco ao botão de origem ao fechar.
export default function ReminderDialog({ eventId, emailOption, onClose: closeDialog, onHistoryChange }: { eventId: string; emailOption: ReactNode; onClose: () => void; onHistoryChange: () => Promise<void> }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const queueRef = useRef<WhatsAppReminderQueue | null>(null);
  const [step, setStep] = useState<"channel" | "whatsapp">("channel");
  const [reminder, setReminder] = useState<Reminder | null>(null);
  const [loadError, setLoadError] = useState("");
  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState(false);
  const [queue, setQueue] = useState<ReminderQueueState | null>(null);
  const [confirmingExit, setConfirmingExit] = useState(false);
  const resumeAfterConfirm = useRef(false);
  const [recent, setRecent] = useState<RecentFilter>({ enabled: true, window: DEFAULT_REMINDER_WINDOW });
  const [advance, setAdvance] = useState<Advance>({ automatic: false, seconds: REMINDER_INTERVALS[0] });
  const [openedList, setOpenedList] = useState<Unconfirmed[]>([]);
  const [confirmations, setConfirmations] = useState<Record<string, Confirmation>>({});
  const [held, setHeld] = useState(false);
  const operationId = useRef("");
  const holdTimer = useRef<number | null>(null);
  const confirmed = useRef(new Set<string>());
  const pendingRecords = useRef(new Set<Promise<boolean>>());

  const recentWindow = recent.enabled ? recent.window : null;
  const selected = reminder?.recipients.filter((item) => !isRecentlyReminded(item.last_reminder_at, recentWindow, reminder.generated_at)) ?? [];
  const recentCount = (reminder?.recipients.length ?? 0) - selected.length;

  const active = queue !== null && queue.status !== "completed" && queue.status !== "ended";
  const view = step === "channel" ? "channel" : !queue ? "prepare" : active ? "running" : "report";

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  useEffect(() => { titleRef.current?.focus(); }, [view]);
  // Nenhuma conversa abre depois de sair da página, inclusive ao voltar do cache do navegador.
  useEffect(() => {
    const stop = () => queueRef.current?.end();
    window.addEventListener("pagehide", stop);
    return () => { window.removeEventListener("pagehide", stop); queueRef.current?.dispose(); };
  }, []);

  useEffect(() => () => { if (holdTimer.current !== null) window.clearTimeout(holdTimer.current); }, []);
  function hold(ms: number) {
    if (holdTimer.current !== null) window.clearTimeout(holdTimer.current);
    holdTimer.current = window.setTimeout(() => { holdTimer.current = null; setHeld(false); }, ms);
    setHeld(true);
  }

  // O histórico da página é recarregado só depois dos registros em andamento.
  function onClose() {
    void Promise.allSettled([...pendingRecords.current]).then(onHistoryChange);
    closeDialog();
  }

  function record(participantId: string, operation: string, action: WhatsAppReminderAction): Promise<boolean> {
    const request = adminFetch(`/api/admin/events/${eventId}/whatsapp-reminder`, { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ participant_id: participantId, operation_id: operation, action }) })
      .then(async (response) => (await response.json()).ok === true)
      .catch(() => false);
    pendingRecords.current.add(request);
    void request.then(() => pendingRecords.current.delete(request));
    return request;
  }

  async function confirmSent(item: Unconfirmed, openNext = false) {
    const key = `${item.operation_id}/${item.participant_id}`;
    if (confirmed.current.has(key) || holdTimer.current !== null) return;
    confirmed.current.add(key);
    setConfirmations((current) => ({ ...current, [key]: "saving" }));
    // O avanço acontece no próprio clique, sem esperar a gravação: o navegador
    // só garante a nova guia durante a ação direta do operador.
    const saved = record(item.participant_id, item.operation_id, "confirmed");
    if (openNext) queueRef.current?.openNow();
    const ok = await saved;
    if (holdTimer.current === null) hold(HOLD_AFTER_CONFIRM_MS);
    if (!ok) confirmed.current.delete(key);
    setConfirmations((current) => ({ ...current, [key]: ok ? "confirmed" : "failed" }));
    if (ok && !operationId.current) {
      setReminder((current) => current && { ...current, unconfirmed: current.unconfirmed.filter((other) => other !== item), recipients: current.recipients.map((other) => other.participant_id === item.participant_id ? { ...other, last_reminder_at: current.generated_at } : other) });
    }
  }

  // A conversa foi aberta, mas o operador decidiu não enviar.
  function skipOpened(item: Unconfirmed) {
    const key = `${item.operation_id}/${item.participant_id}`;
    if (confirmed.current.has(key) || holdTimer.current !== null) return;
    confirmed.current.add(key);
    setConfirmations((current) => ({ ...current, [key]: "skipped" }));
    void record(item.participant_id, item.operation_id, "skipped");
    hold(HOLD_AFTER_CONFIRM_MS);
  }

  function skip() {
    const next = queue?.next;
    const before = queueRef.current?.snapshot().skipped ?? 0;
    queueRef.current?.skip();
    if (next && (queueRef.current?.snapshot().skipped ?? 0) > before) void record(next.participant_id, operationId.current, "skipped");
  }

  async function chooseWhatsApp() {
    setStep("whatsapp");
    setLoadError("");
    try {
      const response = await adminFetch(`/api/admin/events/${eventId}/whatsapp-reminder`, { cache: "no-store" });
      const json = await response.json();
      if (!json.ok) { setLoadError(json.message); return; }
      setReminder(json);
      setMessage(json.template);
    } catch {
      setLoadError("Não foi possível preparar os lembretes. Tente novamente.");
    }
  }

  function openConversation(recipient: WhatsAppReminderRecipient) {
    const link = buildWhatsAppLink(recipient.phone, personalizeReminder(message, recipient.name));
    // Sem "noopener": com ele o navegador sempre devolve null e o bloqueio seria indetectável.
    const conversation = link ? window.open(link, "_blank") : null;
    if (!conversation || conversation.closed) { void record(recipient.participant_id, operationId.current, "open_failed"); return false; }
    try { conversation.opener = null; } catch { /* a conversa já mudou de origem */ }
    // Abrir não é enviar: uma falha neste registro não impede o contato.
    void record(recipient.participant_id, operationId.current, "opened");
    hold(HOLD_AFTER_OPEN_MS);
    setOpenedList((current) => [...current, { participant_id: recipient.participant_id, name: recipient.name || "Participante sem nome", operation_id: operationId.current, opened_at: new Date().toISOString() }]);
    return true;
  }

  function start() {
    if (queueRef.current || !selected.length || !message.trim()) return;
    operationId.current = crypto.randomUUID();
    queueRef.current = createWhatsAppReminderQueue({ recipients: selected, interval: advance.automatic ? advance.seconds : null, open: openConversation, onChange: setQueue });
    queueRef.current.start();
  }

  function requestClose() {
    if (!active) { onClose(); return; }
    if (confirmingExit) return;
    resumeAfterConfirm.current = queue?.status === "running";
    queueRef.current?.pause();
    setConfirmingExit(true);
  }
  function stay() {
    setConfirmingExit(false);
    if (resumeAfterConfirm.current) queueRef.current?.resume();
  }
  function end() {
    setConfirmingExit(false);
    queueRef.current?.end();
  }

  const sample = selected[0] ?? reminder?.recipients[0];
  const stateOf = (item: Unconfirmed) => confirmations[`${item.operation_id}/${item.participant_id}`];
  const lastOpened = openedList.at(-1);
  const openedState = (participantId: string) => {
    const item = openedList.find((other) => other.participant_id === participantId);
    return item && stateOf(item);
  };
  const settled = (item: Unconfirmed) => stateOf(item) === "confirmed" || stateOf(item) === "skipped";
  const awaiting = openedList.filter((item) => !settled(item) && (view === "report" || item !== lastOpened));
  const confirmedCount = openedList.filter((item) => stateOf(item) === "confirmed").length;
  const awaitingCount = openedList.filter((item) => !settled(item)).length;
  const skippedCount = (queue?.skipped ?? 0) + openedList.filter((item) => stateOf(item) === "skipped").length;
  const failedCount = queue?.items.filter((item) => item.status === "failed").length ?? 0;
  const title = step === "channel" ? "Enviar lembrete" : view === "report" ? "Resumo dos lembretes" : "Lembretes pelo WhatsApp";
  const processed = queue ? queue.opened + queue.skipped : 0;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="et-event-dialog-title"
      className="et-event-dialog fixed"
      data-view={view}
      onKeyDown={(event) => { if (event.key === "Escape") { event.preventDefault(); requestClose(); } }}
      onCancel={(event) => { event.preventDefault(); requestClose(); }}
      onClose={() => {
        // O navegador pode forçar o fechamento; uma operação ativa nunca some sem confirmação.
        if (dialogRef.current?.open) return;
        if (active) { dialogRef.current?.showModal(); requestClose(); } else onClose();
      }}
    >
      <header className="et-event-dialog-head">
        <span className="et-event-dialog-icon" data-channel={step} aria-hidden="true">{step === "channel" ? <BellRing size={24} /> : <WhatsAppIcon size={26} />}</span>
        <div>
          <h2 id="et-event-dialog-title" ref={titleRef} tabIndex={-1}>{title}</h2>
          <p>{step === "channel" ? "Escolha o canal de comunicação." : reminder?.event_name || "Envio individual e assistido."}</p>
        </div>
        {queue && <span className="et-event-dialog-status" data-status={queue.status}>{STATUS_LABEL[queue.status]}</span>}
        <button type="button" onClick={requestClose} aria-label="Fechar" className="et-event-dialog-close"><X size={20} /></button>
      </header>

      <div className="et-event-dialog-body">
        {view === "channel" && (
          <div className="et-event-channels">
            <ChannelCard channel="whatsapp" icon={<WhatsAppIcon size={28} />} title="WhatsApp" description="Envio individual e assistido." note="Avanço manual ou automático." onClick={() => void chooseWhatsApp()} />
            {emailOption}
          </div>
        )}

        {view === "prepare" && !reminder && (loadError
          ? <p role="alert" className="et-event-dialog-notice" data-tone="danger"><AlertTriangle size={18} aria-hidden="true" />{loadError}</p>
          : <p role="status" className="et-event-dialog-loading"><Loader2 size={20} className="animate-spin" aria-hidden="true" />Preparando os lembretes...</p>)}

        {view === "prepare" && reminder && <>
          <Counters items={[
            ["info", "Inscritos", reminder.registered_count],
            ["info", "Participantes elegíveis", reminder.eligible_count],
            ["warning", "Sem telefone válido", reminder.invalid.length],
            ...(reminder.shared.length ? [["warning", "Telefone compartilhado", reminder.shared.length] as const] : []),
            ["warning", "Excluídos por lembrete recente", recentCount],
            ["success", "Destinatários selecionados", selected.length],
          ]} />
          {reminder.recipients.length > 0 && <RecentReminderFilter value={recent} onChange={setRecent} />}
          {reminder.recipients.length > 0 && <AdvanceMode value={advance} onChange={setAdvance} />}
          {reminder.unconfirmed.length > 0 && <Awaiting title="Conversas abertas em um envio anterior, sem confirmação" hint="Confirme somente quem você sabe que recebeu a mensagem. Os demais continuam na lista de envio." items={reminder.unconfirmed} stateOf={stateOf} held={held} onConfirm={(item) => void confirmSent(item)} />}
          {reminder.invalid.length + reminder.shared.length > 0 && (
            <details className="et-event-dialog-issues">
              <summary>Ver quem ficou fora do envio ({reminder.invalid.length + reminder.shared.length})</summary>
              <ul>{[...reminder.invalid, ...reminder.shared].map((item) => <li key={item.participant_id}><strong>{item.name}</strong> {item.reason}</li>)}</ul>
              {reminder.shared.length > 0 && <p>Números compartilhados ficam fora porque a mensagem é nominal. Contate essas pessoas pelo botão individual na lista de participantes.</p>}
            </details>
          )}
          {reminder.recipients.length === 0 ? (
            <p role="status" className="et-event-dialog-notice" data-tone="warning"><AlertTriangle size={18} aria-hidden="true" />{reminder.eligible_count ? "Nenhum participante elegível possui um telefone que possa ser usado neste envio." : "Este Evento não possui participantes elegíveis para o lembrete."}</p>
          ) : <>
            {selected.length === 0 && <p role="status" className="et-event-dialog-notice" data-tone="warning"><AlertTriangle size={18} aria-hidden="true" />Todos já receberam lembrete pelo WhatsApp neste período. Para incluí-los novamente, desmarque a opção acima.</p>}
            <section className="et-event-message-box">
              <div>
                <h3>{editing ? "Editar mensagem" : "Prévia da mensagem"}</h3>
                {message !== reminder.template && <button type="button" onClick={() => setMessage(reminder.template)}><RotateCcw size={14} aria-hidden="true" />Restaurar original</button>}
                <button type="button" onClick={() => setEditing(!editing)}><Pencil size={14} aria-hidden="true" />{editing ? "Ver prévia" : "Editar mensagem"}</button>
              </div>
              {editing ? <>
                <textarea aria-label="Mensagem do lembrete" value={message} maxLength={WHATSAPP_MESSAGE_MAX} onChange={(event) => setMessage(event.target.value)} />
                <p>A alteração vale só para este envio. {FIRST_NAME_TOKEN} é trocado pelo primeiro nome de cada participante.</p>
              </> : (
                <div className="et-event-chat">
                  <p>{parseWhatsAppMessage(personalizeReminder(message, sample?.name || "")).map((part, index) => part.type === "bold" ? <strong key={index}>{part.text}</strong> : part.type === "italic" ? <em key={index}>{part.text}</em> : part.type === "link" ? <u key={index}>{part.text}</u> : part.text)}</p>
                  <small>Exemplo para {sample?.name || "o primeiro participante"}. Nada foi enviado.</small>
                </div>
              )}
              {!message.trim() ? <p role="alert" data-tone="danger">Escreva a mensagem antes de iniciar.</p> : !message.includes(FIRST_NAME_TOKEN) && <p role="status" data-tone="warning">Sem {FIRST_NAME_TOKEN}, a mensagem não terá o nome do participante.</p>}
            </section>
            <ul className="et-event-dialog-steps">
              <li><strong>{plural(selected.length, "conversa será aberta", "conversas serão abertas")}</strong>{advance.automatic ? `, com intervalo de ${advance.seconds} segundos entre elas.` : ", uma por vez, sempre pelo seu clique."}</li>
              <li>Em cada conversa, <strong>você precisa pressionar “Enviar”</strong> no WhatsApp e depois confirmar o envio aqui. Só o envio confirmado entra no histórico como lembrete.</li>
              <li>O navegador pode bloquear a abertura de novas janelas. Se isso acontecer, o envio para e você abre a próxima conversa por um botão.</li>
            </ul>
          </>}
        </>}

        {view === "running" && queue && <>
          <Counters items={[["info", "Pendentes", queue.pending], ["info", "Conversas abertas", queue.opened], ["warning", "Aguardando confirmação", awaitingCount], ["success", "Envios confirmados", confirmedCount], ...(skippedCount ? [["neutral", "Pulados", skippedCount] as const] : []), ...(failedCount ? [["warning", "Falhas de abertura", failedCount] as const] : [])]} />
          <div className="et-event-progress">
            <p>{processed} de {queue.total} processados</p>
            <div role="progressbar" aria-label="Destinatários processados" aria-valuemin={0} aria-valuemax={queue.total} aria-valuenow={processed}>
              <svg viewBox="0 0 100 1" preserveAspectRatio="none" aria-hidden="true"><rect width={(processed / queue.total) * 100} height="1" /></svg>
            </div>
          </div>
          <p role="status" className="sr-only">{`${STATUS_LABEL[queue.status]}. ${plural(queue.opened, "conversa aberta", "conversas abertas")}, ${plural(queue.pending, "pendente", "pendentes")}. Próximo: ${queue.next?.name || "participante"}.`}</p>
          {lastOpened && (
            <section className="et-event-confirm" aria-label="Participante atual">
              <div><p>Participante atual · conversa aberta</p><strong>{lastOpened.name}</strong>{stateOf(lastOpened) === "failed" && <span role="alert">Não foi possível registrar a confirmação. Tente novamente.</span>}</div>
              {stateOf(lastOpened) === "confirmed"
                ? <p role="status"><Check size={16} aria-hidden="true" />Envio confirmado</p>
                : stateOf(lastOpened) === "skipped" ? <p role="status" data-skipped><SkipForward size={16} aria-hidden="true" />Participante pulado</p>
                : <>
                  <PremiumButton variant="dark" disabled={held || stateOf(lastOpened) === "saving"} onClick={() => skipOpened(lastOpened)}>Pular participante</PremiumButton>
                  <PremiumButton variant="dark-primary" icon={<Check size={16} />} disabled={held || stateOf(lastOpened) === "saving"} onClick={() => void confirmSent(lastOpened, true)}>Confirmar envio e avançar</PremiumButton>
                </>}
            </section>
          )}
          {queue.status === "blocked" && !confirmingExit && <p role="alert" className="et-event-dialog-notice" data-tone="warning"><AlertTriangle size={18} aria-hidden="true" />O navegador bloqueou a abertura desta conversa. Ela não foi contada como aberta. Clique em “Abrir próxima conversa” para continuar.{advance.automatic && " Para as próximas abrirem sozinhas, permita pop-ups deste site no navegador."}</p>}
          {queue.next && (
            <section className="et-event-next-person" aria-label="Próximo participante">
              <div><p>Próximo participante · {queue.next.position} de {queue.total}</p><strong>{queue.next.name || "Participante sem nome"}</strong><span>{queue.next.phone}</span></div>
              <p className="et-event-countdown">{queue.status === "running" && queue.secondsLeft !== null ? <>Próxima abertura em <strong>{plural(queue.secondsLeft, "segundo", "segundos")}</strong>.</> : queue.status === "paused" ? "Aberturas pausadas." : queue.status === "blocked" ? "Aguardando a sua ação." : "Só abre quando você avançar."}</p>
            </section>
          )}
          {awaiting.length > 0 && <Awaiting title="Aguardando confirmação" items={awaiting} stateOf={stateOf} held={held} onConfirm={(item) => void confirmSent(item)} onSkip={skipOpened} />}
          <Participants items={queue.items} current={lastOpened} next={queue.next?.participant_id} openedState={openedState} />
          <p className="et-event-dialog-hint">Pressione “Enviar” em cada conversa e confirme aqui. Conversa aberta não significa mensagem enviada. Depois de enviar, você pode fechar a guia da conversa.</p>
        </>}

        {view === "report" && queue && reminder && <>
          <p className="et-event-dialog-hint">{queue.status === "completed" ? "Todos os destinatários foram processados." : "Operação encerrada antes do fim. As conversas já abertas continuam abertas."}</p>
          {awaiting.length > 0 && <Awaiting title="Aguardando confirmação" hint="Sem confirmação, o participante não consta como lembrado e volta a ser incluído no próximo envio." items={awaiting} stateOf={stateOf} held={held} onConfirm={(item) => void confirmSent(item)} onSkip={skipOpened} />}
          <dl className="et-event-report">
            {([
              ["Destinatários elegíveis", reminder.eligible_count],
              ["Excluídos por lembrete recente", recentCount],
              ["Conversas abertas", queue.opened],
              ["Envios confirmados por você", confirmedCount],
              ["Aguardando confirmação", awaitingCount],
              ["Participantes pulados", skippedCount],
              ["Telefones inválidos ou ausentes", reminder.invalid.length],
              ["Telefones compartilhados, fora do envio", reminder.shared.length],
              ["Tentativas de abertura bloqueadas pelo navegador", queue.blockedAttempts],
              ["Destinatários não processados", queue.pending],
            ] as const).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
          </dl>
          <Participants items={queue.items} openedState={openedState} />
          <p className="et-event-dialog-notice" data-tone="info"><AlertTriangle size={18} aria-hidden="true" />Conversa aberta não significa mensagem enviada. O sistema não recebe confirmação de envio, entrega ou leitura.</p>
        </>}
      </div>

      <footer className="et-event-dialog-foot">
        {view === "channel" && <PremiumButton variant="dark" onClick={onClose}>Cancelar</PremiumButton>}
        {view === "prepare" && <>
          <PremiumButton variant="dark" onClick={onClose}>Cancelar</PremiumButton>
          {loadError
            ? <PremiumButton variant="dark-primary" icon={<RotateCcw size={16} />} onClick={() => void chooseWhatsApp()}>Tentar novamente</PremiumButton>
            : <PremiumButton variant="dark-success" icon={<Send size={16} />} disabled={!selected.length || !message.trim()} onClick={start}>Iniciar envio assistido</PremiumButton>}
        </>}
        {view === "running" && queue && (confirmingExit ? (
          <div role="alertdialog" aria-label="Encerrar envio assistido?" className="et-event-exit">
            <p><strong>Encerrar envio assistido?</strong> A abertura das próximas conversas será interrompida. As conversas já abertas não serão fechadas.</p>
            <PremiumButton variant="dark" onClick={stay}>Continuar envio</PremiumButton>
            <PremiumButton variant="dark-danger" onClick={end}>Encerrar operação</PremiumButton>
          </div>
        ) : <>
          <PremiumButton variant="dark-danger" icon={<Square size={15} />} onClick={end}>Encerrar</PremiumButton>
          <PremiumButton variant="dark" icon={<SkipForward size={16} />} onClick={skip}>Pular próximo</PremiumButton>
          {advance.automatic && queue.status === "running" && <PremiumButton variant="dark" icon={<Pause size={16} />} onClick={() => queueRef.current?.pause()}>Pausar</PremiumButton>}
          {advance.automatic && queue.status === "paused" && <PremiumButton variant="dark" icon={<Play size={16} />} onClick={() => queueRef.current?.resume()}>Retomar</PremiumButton>}
          <PremiumButton variant="dark-success" icon={<WhatsAppIcon size={16} />} onClick={() => queueRef.current?.openNow()}>{!advance.automatic || queue.status === "blocked" ? "Abrir próxima conversa" : "Abrir próximo agora"}</PremiumButton>
        </>)}
        {view === "report" && <PremiumButton variant="dark-primary" onClick={onClose}>Concluir</PremiumButton>}
      </footer>
    </dialog>
  );
}

function AdvanceMode({ value, onChange }: { value: Advance; onChange: (value: Advance) => void }) {
  return (
    <fieldset className="et-event-recent">
      <strong>Como avançar entre as conversas</strong>
      <div role="radiogroup" aria-label="Modalidade de avanço">
        <label><input type="radio" name="et-event-advance" checked={!value.automatic} onChange={() => onChange({ ...value, automatic: false })} /><span>Avanço manual</span></label>
        <label><input type="radio" name="et-event-advance" checked={value.automatic} onChange={() => onChange({ ...value, automatic: true })} /><span>Avanço automático</span></label>
      </div>
      {value.automatic && (
        <div role="radiogroup" aria-label="Intervalo entre as conversas">
          {REMINDER_INTERVALS.map((seconds) => <label key={seconds}><input type="radio" name="et-event-interval" checked={value.seconds === seconds} onChange={() => onChange({ ...value, seconds })} /><span>{seconds} segundos</span></label>)}
        </div>
      )}
    </fieldset>
  );
}

const ITEM_LABEL = { pending: "Pendente", failed: "Falha de abertura", awaiting: "Conversa aberta, aguardando confirmação", confirmed: "Envio confirmado", skipped: "Pulado" } as const;
function Participants({ items, current, next, openedState }: { items: ReminderQueueItem[]; current?: Unconfirmed; next?: string; openedState: (participantId: string) => Confirmation | undefined }) {
  return (
    <details className="et-event-dialog-issues">
      <summary>Acompanhar participantes ({items.length})</summary>
      <ul>{items.map((item) => {
        const opened = openedState(item.participant_id);
        const state = item.status !== "opened" ? item.status : opened === "confirmed" || opened === "skipped" ? opened : "awaiting";
        const place = item.participant_id === current?.participant_id ? "Atual · " : item.participant_id === next ? "Próximo · " : "";
        return <li key={item.participant_id} data-state={state}><strong>{item.name || "Participante sem nome"}</strong> {place}{ITEM_LABEL[state]}</li>;
      })}</ul>
    </details>
  );
}

function Awaiting({ title, hint, items, stateOf, held, onConfirm, onSkip }: { title: string; hint?: string; items: Unconfirmed[]; stateOf: (item: Unconfirmed) => Confirmation | undefined; held: boolean; onConfirm: (item: Unconfirmed) => void; onSkip?: (item: Unconfirmed) => void }) {
  return (
    <section className="et-event-awaiting" aria-label={title}>
      <h3>{title} ({items.length})</h3>
      {hint && <p>{hint}</p>}
      <ul>{items.map((item) => (
        <li key={`${item.operation_id}/${item.participant_id}`}>
          <span>{item.name}{stateOf(item) === "failed" && <em role="alert">Não foi possível registrar. Tente novamente.</em>}</span>
          {onSkip && <button type="button" data-quiet disabled={held || stateOf(item) === "saving"} aria-label={`Pular ${item.name}`} onClick={() => onSkip(item)}>Pular</button>}
          <button type="button" disabled={held || stateOf(item) === "saving"} aria-label={`Confirmar envio para ${item.name}`} onClick={() => onConfirm(item)}><Check size={15} aria-hidden="true" />Confirmar envio</button>
        </li>
      ))}</ul>
    </section>
  );
}

export function Counters({ items }: { items: ReadonlyArray<readonly ["info" | "success" | "warning" | "neutral", string, number]> }) {
  return <dl className="et-event-counters">{items.map(([tone, label, value]) => <div key={label} data-tone={tone}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
}
