"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Loader2, Mail, RefreshCw, Search, Send } from "lucide-react";
import { adminFetch } from "@/app/lib/supabase/adminFetch";
import PremiumButton from "@/app/components/ui/PremiumButton";
import PremiumInput from "@/app/components/ui/PremiumInput";
import PremiumModal from "@/app/components/ui/PremiumModal";
import PremiumSimpleSelect from "@/app/components/ui/PremiumSimpleSelect";
import { buildWhatsAppLink, CONTACT_MESSAGE_MAX, CONTACT_SUBJECT_MAX, selectEventContacts, validateContactEmail, WHATSAPP_MESSAGE_MAX, type ContactChannel, type ContactSituation, type ContactSort, type ContactTab, type EventContact } from "@/lib/eventParticipantContacts";

const PAGE_SIZE = 25;

export const PARTICIPANT_TABS: ReadonlyArray<{ key: ContactTab; label: string; hint: string }> = [
  { key: "registered", label: "Inscritos", hint: "Todos os participantes do Evento" },
  { key: "completed", label: "Concluintes", hint: "Com ao menos uma conclusão válida" },
  { key: "not_started", label: "Não realizaram", hint: "Nunca iniciaram uma tentativa" },
  { key: "not_completed", label: "Não concluíram", hint: "Iniciaram, mas não têm conclusão válida" },
];

const SITUATION: Record<ContactSituation, { label: string; dark: string; light: string }> = {
  completed: { label: "Concluiu", dark: "border-emerald-400/20 bg-emerald-500/10 text-emerald-300", light: "border-emerald-500/20 bg-emerald-500/10 text-emerald-700" },
  not_started: { label: "Não realizou", dark: "border-slate-400/25 bg-slate-400/10 text-slate-300", light: "border-slate-500/20 bg-slate-500/10 text-slate-700" },
  in_progress: { label: "Não concluiu · em andamento", dark: "border-blue-400/20 bg-blue-500/10 text-blue-300", light: "border-blue-500/25 bg-blue-500/10 text-blue-700" },
  disqualified: { label: "Não concluiu · desclassificado", dark: "border-red-400/20 bg-red-500/10 text-red-300", light: "border-red-500/25 bg-red-500/10 text-red-700" },
  admin_terminated: { label: "Não concluiu · encerrada pelo administrador", dark: "border-white/10 bg-white/[0.05] text-slate-300", light: "border-slate-500/20 bg-slate-500/10 text-slate-700" },
  expired: { label: "Não concluiu · expirado", dark: "border-amber-400/20 bg-amber-500/10 text-amber-300", light: "border-amber-500/20 bg-amber-500/10 text-amber-700" },
  abandoned: { label: "Não concluiu · abandonado", dark: "border-amber-400/20 bg-amber-500/10 text-amber-300", light: "border-amber-500/20 bg-amber-500/10 text-amber-700" },
  without_result: { label: "Não concluiu · sem resultado", dark: "border-amber-400/20 bg-amber-500/10 text-amber-300", light: "border-amber-500/20 bg-amber-500/10 text-amber-700" },
};

const STYLES = {
  dark: {
    tabs: "border-white/[0.07] bg-black/20", tab: "text-slate-400 hover:bg-white/[0.05] hover:text-white", tabActive: "bg-orange-500/15 text-orange-200 ring-1 ring-orange-400/30",
    row: "border-white/[0.06] bg-white/[0.02]", name: "text-white", text: "text-slate-400", muted: "text-slate-500", empty: "border-white/10 bg-white/[0.02] text-slate-500",
    icon: "et-event-icon-button", mail: "et-event-contact et-event-contact-mail", whatsapp: "et-event-contact et-event-contact-whatsapp",
    field: "border-white/10 bg-white/[0.04]", error: "border-rose-400/20 bg-rose-500/10 text-rose-300", success: "border-emerald-400/20 bg-emerald-500/10 text-emerald-200",
  },
  light: {
    tabs: "border-slate-200 bg-white/80", tab: "text-slate-500 hover:bg-slate-50 hover:text-slate-900", tabActive: "bg-orange-50 text-orange-700 ring-1 ring-orange-200",
    row: "border-slate-200/90 bg-white", name: "text-slate-950", text: "text-slate-600", muted: "text-slate-500", empty: "border-slate-300 bg-white/90 text-slate-500",
    icon: "border-slate-200 bg-white text-slate-500 hover:text-slate-900", mail: "border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100", whatsapp: "border-emerald-200 bg-emerald-50 text-emerald-600 hover:bg-emerald-100",
    field: "border-slate-200 bg-slate-50", error: "border-red-200 bg-red-50 text-red-700", success: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
};

const dateTime = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });
const decimal = (value: number) => value.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
const greeting = (contact: EventContact) => `Olá, ${contact.name.trim().split(/\s+/)[0]}!\n\n`;

function initials(name: string) {
  const words = name.trim().split(/\s+/);
  return [words[0], words.length > 1 ? words[words.length - 1] : ""].map((word) => Array.from(word)[0] || "").join("").toLocaleUpperCase("pt-BR");
}

export function ParticipantAvatar({ name }: { name: string }) {
  return <span aria-hidden="true" className="et-event-avatar">{initials(name)}</span>;
}

export function WhatsAppIcon({ size = 16 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
    </svg>
  );
}

export default function EventParticipantContacts({ eventId, eventName, theme, reloadKey = 0, tab: controlledTab, onCounts, renderAction, renderNote }: {
  eventId: string;
  eventName: string;
  theme: "dark" | "light";
  reloadKey?: number;
  /** Grupo escolhido fora do painel (indicadores do Admin); sem ele, o painel exibe as próprias abas. */
  tab?: ContactTab;
  onCounts?: (counts: Record<ContactTab, number>) => void;
  renderAction?: (contact: EventContact) => ReactNode;
  /** Linha extra abaixo dos dados do participante (tema dark). */
  renderNote?: (contact: EventContact) => ReactNode;
}) {
  const style = STYLES[theme];
  const [contacts, setContacts] = useState<EventContact[] | null>(null);
  const [counts, setCounts] = useState<Record<ContactTab, number> | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [ownTab, setOwnTab] = useState<ContactTab>("registered");
  const tab = controlledTab ?? ownTab;
  const [pagedTab, setPagedTab] = useState(tab);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<ContactSort>("name");
  const [page, setPage] = useState(0);
  const [notice, setNotice] = useState("");
  const [target, setTarget] = useState<{ channel: ContactChannel; contact: EventContact } | null>(null);
  if (pagedTab !== tab) { setPagedTab(tab); setPage(0); }

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const response = await adminFetch(`/api/professor/events/${eventId}/contacts`, { cache: "no-store" });
      const json = await response.json();
      if (!json.ok) { setLoadError(json.message); return; }
      setContacts(json.contacts);
      setCounts(json.counts);
      onCounts?.(json.counts);
    } catch {
      setLoadError("Não foi possível carregar os participantes. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }, [eventId, onCounts]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load, reloadKey]);

  const filtered = useMemo(() => selectEventContacts(contacts || [], { tab, search, sort }), [contacts, tab, search, sort]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const visible = filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  function openContact(channel: ContactChannel, contact: EventContact) {
    setNotice("");
    setTarget({ channel, contact });
  }

  const contactButtons = (contact: EventContact) => <>
    <ContactButton label={`Enviar WhatsApp para ${contact.name}`} tooltip="Enviar mensagem por WhatsApp" reason={contact.whatsapp_block_reason} className={style.whatsapp} onClick={() => openContact("whatsapp", contact)}><WhatsAppIcon /></ContactButton>
    <ContactButton label={`Enviar e-mail para ${contact.name}`} tooltip="Enviar e-mail" reason={contact.email_block_reason} className={style.mail} onClick={() => openContact("email", contact)}><Mail size={16} /></ContactButton>
  </>;

  return (
    <div className={theme === "dark" ? "et-event-people" : "mt-4"}>
      {!controlledTab && <div role="tablist" aria-label="Grupos de participantes" className={`grid grid-cols-2 gap-1 rounded-2xl border p-1 ${theme === "light" ? "sm:grid-cols-4" : ""} ${style.tabs}`}>
        {PARTICIPANT_TABS.map((item) => (
          <button key={item.key} type="button" role="tab" aria-selected={tab === item.key} title={item.hint} onClick={() => { setOwnTab(item.key); setPage(0); }} className={`flex min-h-10 items-center justify-center gap-2 rounded-xl px-2 text-xs font-bold transition ${tab === item.key ? style.tabActive : style.tab}`}>
            {item.label}<span className="tabular-nums opacity-80">({counts ? counts[item.key] : "…"})</span>
          </button>
        ))}
      </div>}

      <div className={theme === "dark" ? "et-event-toolbar" : "mt-3 flex flex-wrap items-center gap-2"}>
        <div className={theme === "dark" ? "et-event-search" : "relative min-w-[200px] flex-1"}>
          <Search size={theme === "dark" ? 16 : 15} className={theme === "dark" ? undefined : `pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 ${style.muted}`} />
          <PremiumInput variant={theme === "dark" ? "jornada" : "light"} className="!pl-9" aria-label="Buscar participante por nome ou e-mail" placeholder="Buscar por nome ou e-mail..." value={search} onChange={(event: ChangeEvent<HTMLInputElement>) => { setSearch(event.target.value); setPage(0); }} />
        </div>
        <PremiumSimpleSelect dark={theme === "dark"} className={theme === "dark" ? "et-event-select" : "w-44"} value={sort} onChange={(value) => { setSort(value as ContactSort); setPage(0); }} options={[["name", "Nome (A–Z)"], ["score", "Maior nota"], ["completed_at", "Conclusão recente"]]} />
        <button type="button" onClick={() => void load()} disabled={loading} title="Atualizar lista" aria-label="Atualizar lista" className={`flex h-10 w-10 items-center justify-center rounded-xl border transition disabled:opacity-50 ${style.icon}`}><RefreshCw size={15} className={loading ? "animate-spin" : ""} /></button>
      </div>

      {notice && <p role="status" className={`mt-3 rounded-xl border px-4 py-3 text-sm ${style.success}`}>{notice}</p>}
      {loadError && <p role="alert" className={`mt-3 rounded-xl border px-4 py-3 text-sm ${style.error}`}>{loadError}</p>}

      {!contacts ? (!loadError && <p className={`mt-4 text-sm ${style.muted}`}>Carregando...</p>) : visible.length === 0 ? (
        <p className={`mt-4 rounded-xl border border-dashed p-4 text-sm ${style.empty}`}>{search.trim() ? "Nenhum participante encontrado para esta busca." : tab === "registered" ? "Nenhum aluno participa deste Evento ainda." : "Nenhum participante neste grupo."}</p>
      ) : theme === "dark" ? (
        <div className="et-event-list-box">
          <ul className="et-event-list" tabIndex={0} aria-label="Lista de participantes">
            {visible.map((contact) => {
              const situation = SITUATION[contact.situation];
              return (
                <li key={contact.id} data-contact={contact.id} className="et-event-person">
                  <ParticipantAvatar name={contact.name} />
                  <div className="et-event-person-info">
                    <p className="et-event-person-name">{contact.name}</p>
                    <p className="et-event-person-contact"><span>{contact.email || "Sem e-mail cadastrado"}</span><span>{contact.phone || "Sem telefone cadastrado"}</span></p>
                    <p className="et-event-person-date"><CalendarDays size={13} aria-hidden="true" /><span>Entrou em {dateTime.format(new Date(contact.joined_at))} · {contact.source === "admin" ? "adicionado pelo Admin" : "link público"}</span></p>
                    {contact.group === "completed" && <p className="et-event-person-result">
                      <span>Nota: <strong>{contact.score === null ? "—" : decimal(contact.score)}</strong></span>
                      <span>Aproveitamento: <strong>{contact.percentage === null ? "—" : `${decimal(contact.percentage)}%`}</strong></span>
                      {contact.completed_at && <span>Concluiu em {dateTime.format(new Date(contact.completed_at))}</span>}
                    </p>}
                    {renderNote?.(contact)}
                  </div>
                  <div className="et-event-person-contacts">{contactButtons(contact)}</div>
                  <span className={`et-event-person-status border ${situation.dark}`}>{situation.label}</span>
                  <div className="et-event-person-action">{renderAction?.(contact)}</div>
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        <ul className="mt-4 space-y-2.5">
          {visible.map((contact) => {
            const situation = SITUATION[contact.situation];
            return (
              <li key={contact.id} data-contact={contact.id} className={`rounded-xl border p-3.5 ${style.row}`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 basis-52">
                    <p className={`break-words text-sm font-bold ${style.name}`}>{contact.name}</p>
                    <p className={`break-all text-xs ${style.text}`}>{contact.email || "Sem e-mail cadastrado"}</p>
                    <p className={`text-xs ${style.text}`}>{contact.phone || "Sem telefone cadastrado"}</p>
                    <p className={`mt-1 text-[11px] ${style.muted}`}>Entrou em {dateTime.format(new Date(contact.joined_at))} · {contact.source === "admin" ? "adicionado pelo Admin" : "link público"}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">{contactButtons(contact)}</div>
                </div>
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className={`flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs ${style.text}`}>
                    <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${situation.light}`}>{situation.label}</span>
                    {contact.group === "completed" && <>
                      <span>Nota: <strong className={style.name}>{contact.score === null ? "—" : decimal(contact.score)}</strong></span>
                      <span>Aproveitamento: <strong className={style.name}>{contact.percentage === null ? "—" : `${decimal(contact.percentage)}%`}</strong></span>
                      {contact.completed_at && <span>Concluiu em {dateTime.format(new Date(contact.completed_at))}</span>}
                    </>}
                  </div>
                  {renderAction?.(contact)}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {pageCount > 1 && (
        <div className={`mt-3 flex items-center justify-between gap-3 text-xs ${style.text}`}>
          <span>{filtered.length} participantes · página {safePage + 1} de {pageCount}</span>
          <div className="flex gap-1.5">
            <button type="button" aria-label="Página anterior" disabled={safePage === 0} onClick={() => setPage(safePage - 1)} className={`flex h-9 w-9 items-center justify-center rounded-xl border transition disabled:opacity-40 ${style.icon}`}><ChevronLeft size={16} /></button>
            <button type="button" aria-label="Próxima página" disabled={safePage === pageCount - 1} onClick={() => setPage(safePage + 1)} className={`flex h-9 w-9 items-center justify-center rounded-xl border transition disabled:opacity-40 ${style.icon}`}><ChevronRight size={16} /></button>
          </div>
        </div>
      )}

      {target?.channel === "whatsapp" && <WhatsAppModal key={target.contact.id} eventId={eventId} contact={target.contact} theme={theme} onClose={() => setTarget(null)} />}
      {target?.channel === "email" && <EmailModal key={target.contact.id} eventId={eventId} eventName={eventName} contact={target.contact} theme={theme} onClose={() => setTarget(null)} onSent={(message) => { setTarget(null); setNotice(`${target.contact.name}: ${message}`); }} />}
    </div>
  );
}

function ContactButton({ label, tooltip, reason, className, onClick, children }: { label: string; tooltip: string; reason: string | null; className: string; onClick: () => void; children: ReactNode }) {
  return (
    <span title={reason || tooltip}>
      <button type="button" disabled={Boolean(reason)} aria-label={reason ? `${label}. ${reason}` : label} onClick={onClick} className={`flex h-9 w-9 items-center justify-center rounded-xl border transition disabled:pointer-events-none disabled:opacity-35 disabled:grayscale ${className}`}>{children}</button>
    </span>
  );
}

function Recipient({ theme, name, label, value }: { theme: "dark" | "light"; name: string; label: string; value: string }) {
  const style = STYLES[theme];
  return (
    <div className={`rounded-xl border px-4 py-3 ${style.field}`}>
      <p className={`text-sm font-bold ${style.name}`}>{name}</p>
      <p className={`mt-0.5 break-all text-xs ${style.text}`}>{label}: {value}</p>
    </div>
  );
}

type ContactModalProps = { eventId: string; contact: EventContact; theme: "dark" | "light"; onClose: () => void };

function postContact(eventId: string, participantId: string, body: Record<string, string>) {
  return adminFetch(`/api/professor/events/${eventId}/contacts/${participantId}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
}

function WhatsAppModal({ eventId, contact, theme, onClose }: ContactModalProps) {
  const style = STYLES[theme];
  const [message, setMessage] = useState(() => greeting(contact));
  const link = buildWhatsAppLink(contact.phone, message);

  function handleOpen() {
    // Registra só a abertura da conversa; uma falha aqui não impede o contato.
    void postContact(eventId, contact.id, { channel: "whatsapp" }).catch(() => undefined);
    onClose();
  }

  return (
    <PremiumModal open theme={theme} icon={<WhatsAppIcon size={28} />} title="Mensagem por WhatsApp" onClose={onClose} actions={<>
      <PremiumButton variant={theme === "dark" ? "dark" : "secondary"} onClick={onClose}>Cancelar</PremiumButton>
      <PremiumButton variant={theme === "dark" ? "dark-success" : "primary"} href={link || "#"} target="_blank" rel="noopener noreferrer" disabled={!link} onClick={handleOpen} icon={<WhatsAppIcon />}>Abrir WhatsApp</PremiumButton>
    </>}>
      <div className="max-h-[calc(100vh-23rem)] space-y-3 overflow-y-auto p-1">
        <Recipient theme={theme} name={contact.name} label="Telefone" value={contact.phone} />
        <PremiumInput textarea variant={theme === "dark" ? "jornada" : "light"} label="Mensagem" aria-label="Mensagem" autoFocus maxLength={WHATSAPP_MESSAGE_MAX} value={message} onChange={(event: ChangeEvent<HTMLTextAreaElement>) => setMessage(event.target.value)} />
        <p className={`text-xs ${style.muted}`}>O WhatsApp abrirá com a mensagem preenchida. O envio é confirmado por você naquele aplicativo.</p>
      </div>
    </PremiumModal>
  );
}

function EmailModal({ eventId, eventName, contact, theme, onClose, onSent }: ContactModalProps & { eventName: string; onSent: (message: string) => void }) {
  const style = STYLES[theme];
  const [subject, setSubject] = useState(() => eventName.slice(0, CONTACT_SUBJECT_MAX));
  const [message, setMessage] = useState(() => greeting(contact));
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const sendingRef = useRef(false);
  const untouched = message.trim() === greeting(contact).trim();

  async function send() {
    if (sendingRef.current) return;
    const input = validateContactEmail({ subject, message });
    if (!input.ok) { setError(input.message); return; }
    sendingRef.current = true;
    setSending(true);
    setError("");
    try {
      const response = await postContact(eventId, contact.id, { channel: "email", subject: input.subject, message: input.message });
      const json = await response.json();
      if (json.ok) { onSent(json.message); return; }
      setError(json.message || "Não foi possível enviar o e-mail.");
    } catch {
      setError("Não foi possível confirmar o envio. Tente novamente sem alterar o texto: a mesma mensagem não será enviada duas vezes.");
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }

  const variant = theme === "dark" ? "jornada" : "light";
  return (
    <PremiumModal open theme={theme} icon={<Mail size={28} />} title="Enviar e-mail" dismissible={!sending} onClose={onClose} actions={<>
      <PremiumButton variant={theme === "dark" ? "dark" : "secondary"} disabled={sending} onClick={onClose}>Cancelar</PremiumButton>
      <PremiumButton variant={theme === "dark" ? "dark-primary" : "primary"} disabled={sending || untouched || !message.trim() || !subject.trim()} onClick={() => void send()} icon={sending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}>{sending ? "Enviando..." : "Enviar e-mail"}</PremiumButton>
    </>}>
      <div className="max-h-[calc(100vh-23rem)] space-y-3 overflow-y-auto p-1">
        <Recipient theme={theme} name={contact.name} label="E-mail" value={contact.email} />
        <PremiumInput variant={variant} label="Assunto" aria-label="Assunto" maxLength={CONTACT_SUBJECT_MAX} disabled={sending} value={subject} onChange={(event: ChangeEvent<HTMLInputElement>) => setSubject(event.target.value)} />
        <PremiumInput textarea variant={variant} label="Mensagem" aria-label="Mensagem" autoFocus maxLength={CONTACT_MESSAGE_MAX} disabled={sending} value={message} onChange={(event: ChangeEvent<HTMLTextAreaElement>) => setMessage(event.target.value)} />
        <p className={`text-xs ${style.muted}`}>Enviado por EstudoTOP. Respostas chegam a estudotop@estudotop.com.br.</p>
      </div>
      {error && <p role="alert" className={`mt-3 rounded-xl border px-4 py-3 text-sm font-semibold ${style.error}`}>{error}</p>}
    </PremiumModal>
  );
}
