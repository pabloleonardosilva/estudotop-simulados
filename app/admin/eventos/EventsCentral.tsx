"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Activity, AlertTriangle, Archive, ArrowRight, CalendarClock, CalendarDays, CalendarX2, Check, Clock3, Flag, Hourglass, LayoutGrid, Link2, List, Plus, RotateCcw, Search, SearchX, Users, X, type LucideIcon } from "lucide-react";
import PremiumButton from "@/app/components/ui/PremiumButton";
import PremiumSimpleSelect from "@/app/components/ui/PremiumSimpleSelect";
import { eventStatusLabel, type SimuladoEventStatus } from "@/lib/ui/eventStatus";
import { countEventsByStatus, EVENT_SORT_OPTIONS, EVENT_STATUSES, selectEvents, type EventRow, type EventSort, type EventStatusFilter } from "./listing";

type CopyLink = (registrationUrl: string | null) => Promise<boolean>;
type CardProps = { event: EventRow; copied: boolean; onCopy: (event: EventRow) => void };

const INDICATORS: Record<SimuladoEventStatus, { label: string; icon: LucideIcon }> = {
  scheduled: { label: "Agendados", icon: CalendarClock },
  active: { label: "Em andamento", icon: Activity },
  closed: { label: "Encerrados", icon: Flag },
  archived: { label: "Arquivados", icon: Archive },
};

const STATUS_OPTIONS = [["all", "Todos os status"], ...EVENT_STATUSES.map((status) => [status, eventStatusLabel(status)] as const)] as const;

const dateFormatter = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric" });
const timeFormatter = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
const formatDate = (value: string) => dateFormatter.format(new Date(value));
const formatTime = (value: string) => timeFormatter.format(new Date(value));

function formatDurationHours(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  if (hours <= 0) return `${remainder}min`;
  if (remainder === 0) return `${hours}h`;
  return `${hours}h ${remainder}min`;
}

function StatusBadge({ status }: { status: string }) {
  return <span className="et-events-badge" data-status={status}><i aria-hidden="true" />{eventStatusLabel(status)}</span>;
}

function MissingSimulado() {
  return <p className="et-events-warning"><AlertTriangle size={15} aria-hidden="true" />Configuração incompleta: vincule um Simulado antes de iniciar.</p>;
}

function ManageButton({ event, highlighted = false }: { event: EventRow; highlighted?: boolean }) {
  return (
    <PremiumButton href={`/admin/eventos/${event.id}`} variant={highlighted ? "dark-primary" : "dark"} className={highlighted ? "et-events-button-primary" : "et-events-button-manage"}>
      {highlighted ? "Gerenciar evento" : "Gerenciar"}<span className="sr-only">: {event.name}</span><ArrowRight size={16} aria-hidden="true" />
    </PremiumButton>
  );
}

function CopyLinkButton({ event, copied, onCopy }: CardProps) {
  return (
    <button type="button" className="et-events-icon-button" data-copied={copied} data-tooltip={copied ? "Link copiado" : "Copiar link de cadastro"} aria-label={`Copiar link de cadastro: ${event.name}`} onClick={() => onCopy(event)}>
      {copied ? <Check size={17} aria-hidden="true" /> : <Link2 size={17} aria-hidden="true" />}
    </button>
  );
}

function NextEvent({ event, copied, onCopy }: CardProps) {
  return (
    <section aria-labelledby="proximo-evento">
      <h2 id="proximo-evento" className="et-events-section-title">Próximo evento</h2>
      <article className="et-events-next">
        <div className="et-events-next-head">
          <span className="et-events-next-icon"><CalendarClock size={26} aria-hidden="true" /></span>
          <div className="et-events-next-names">
            <h3>{event.name}</h3>
            <p>{event.simulados?.title || "Sem Simulado"}</p>
          </div>
          <StatusBadge status={event.effective_status} />
        </div>
        {!event.simulados && <MissingSimulado />}
        <dl className="et-events-next-data">
          <div><dt>Início</dt><dd><strong>{formatDate(event.starts_at)}</strong><span>às {formatTime(event.starts_at)}</span></dd></div>
          <div><dt>Encerramento</dt><dd><strong>{formatDate(event.ends_at)}</strong><span>às {formatTime(event.ends_at)}</span></dd></div>
          <div><dt>Participantes</dt><dd className="et-events-next-count"><strong>{event.participant_count}</strong><span>{event.participant_count === 1 ? "Inscrito" : "Inscritos"}</span></dd></div>
          <div className="et-events-next-duration"><dt>Duração:</dt><dd>{formatDurationHours(event.duration_minutes)}</dd></div>
        </dl>
        <div className="et-events-next-footer">
          <p><Clock3 size={15} aria-hidden="true" />Próxima aplicação</p>
          <div>
            <PremiumButton variant="dark" className="et-events-button-link" onClick={() => onCopy(event)} icon={copied ? <Check size={16} /> : <Link2 size={16} />}>{copied ? "Link copiado" : "Copiar link"}</PremiumButton>
            <ManageButton event={event} highlighted />
          </div>
        </div>
      </article>
    </section>
  );
}

function EventCard({ event, copied, onCopy }: CardProps) {
  return (
    <li className="et-events-card">
      <div className="et-events-card-head"><CalendarDays size={22} aria-hidden="true" /><StatusBadge status={event.effective_status} /></div>
      <h3>{event.name}</h3>
      <p className="et-events-card-simulado">{event.simulados?.title || "Sem Simulado"}</p>
      {!event.simulados && <MissingSimulado />}
      <hr />
      <dl className="et-events-card-data">
        <div><CalendarDays size={14} aria-hidden="true" /><dt>Início</dt><dd>{formatDate(event.starts_at)} às {formatTime(event.starts_at)}</dd></div>
        <div><Flag size={14} aria-hidden="true" /><dt>Encerramento</dt><dd>{formatDate(event.ends_at)} às {formatTime(event.ends_at)}</dd></div>
        <div><Hourglass size={14} aria-hidden="true" /><dt>Duração</dt><dd>{formatDurationHours(event.duration_minutes)}</dd></div>
      </dl>
      <p className="et-events-card-count"><Users size={19} aria-hidden="true" /><strong>{event.participant_count}</strong><span>{event.participant_count === 1 ? "Participante" : "Participantes"}</span></p>
      <hr />
      <div className="et-events-card-actions"><ManageButton event={event} /><CopyLinkButton event={event} copied={copied} onCopy={onCopy} /></div>
    </li>
  );
}

function EventListRow({ event, copied, onCopy }: CardProps) {
  return (
    <li className="et-events-row">
      <CalendarDays className="et-events-row-icon" size={20} aria-hidden="true" />
      <div className="et-events-row-names">
        <h3>{event.name}</h3>
        <p>{event.simulados?.title || "Sem Simulado"}</p>
        {!event.simulados && <MissingSimulado />}
      </div>
      <div className="et-events-row-status"><StatusBadge status={event.effective_status} /></div>
      <dl className="et-events-row-data">
        <div><dt>Início</dt><dd>{formatDate(event.starts_at)}<span> às {formatTime(event.starts_at)}</span></dd></div>
        <div><dt>Encerramento</dt><dd>{formatDate(event.ends_at)}<span> às {formatTime(event.ends_at)}</span></dd></div>
        <div><dt>Duração</dt><dd>{formatDurationHours(event.duration_minutes)}</dd></div>
        <div><dt>Participantes</dt><dd className="et-events-row-count">{event.participant_count}</dd></div>
      </dl>
      <div className="et-events-row-actions"><ManageButton event={event} /><CopyLinkButton event={event} copied={copied} onCopy={onCopy} /></div>
    </li>
  );
}

function StatePanel({ icon: Icon, title, text, children }: { icon: LucideIcon; title: string; text: string; children: React.ReactNode }) {
  return <div className="et-events-state"><span><Icon size={26} aria-hidden="true" /></span><h2>{title}</h2><p>{text}</p>{children}</div>;
}

function LoadingState() {
  return (
    <div className="et-events-content" role="status">
      <span className="sr-only">Carregando eventos</span>
      <div className="et-events-stack" aria-hidden="true">
        <div className="et-events-indicators">{EVENT_STATUSES.map((status) => <div key={status} className="et-events-skeleton" />)}</div>
        <div className="et-events-toolbar"><div className="et-events-skeleton" /><div className="et-events-skeleton" /><div className="et-events-skeleton" /></div>
        <div className="et-events-skeleton et-events-skeleton-next" />
        <div className="et-events-grid"><div className="et-events-skeleton et-events-skeleton-card" /><div className="et-events-skeleton et-events-skeleton-card" /></div>
      </div>
    </div>
  );
}

export default function EventsCentral({ events, loadedAt, failed, onRetry, onCopyLink, onNewEvent }: {
  events: EventRow[] | null;
  loadedAt: number;
  failed: boolean;
  onRetry: () => void;
  onCopyLink: CopyLink;
  onNewEvent: () => void;
}) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<EventStatusFilter>("all");
  const [sort, setSort] = useState<EventSort>("newest");
  const [view, setView] = useState<"cards" | "list">("cards");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copiedTimer = useRef<number | undefined>(undefined);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => window.clearTimeout(copiedTimer.current), []);

  const counts = useMemo(() => countEventsByStatus(events || []), [events]);
  const { filtered, next, others } = useMemo(() => selectEvents(events || [], { search, status, sort }, loadedAt), [events, loadedAt, search, sort, status]);

  async function copyLink(event: EventRow) {
    if (!await onCopyLink(event.registration_url)) return;
    setCopiedId(event.id);
    window.clearTimeout(copiedTimer.current);
    copiedTimer.current = window.setTimeout(() => setCopiedId(null), 2200);
  }

  function clearFilters() {
    setSearch("");
    setStatus("all");
  }

  if (!events) {
    if (!failed) return <LoadingState />;
    return (
      <div className="et-events-content" role="alert">
        <StatePanel icon={AlertTriangle} title="Não foi possível carregar os Eventos." text="Verifique sua conexão e tente novamente.">
          <PremiumButton variant="dark" className="et-events-button-link" onClick={onRetry} icon={<RotateCcw size={16} />}>Tentar novamente</PremiumButton>
        </StatePanel>
      </div>
    );
  }

  const Item = view === "cards" ? EventCard : EventListRow;
  const items = others.map((event) => <Item key={event.id} event={event} copied={copiedId === event.id} onCopy={copyLink} />);

  return (
    <div className="et-events-content">
      <p className="sr-only" role="status">{copiedId ? "Link de cadastro copiado." : ""}</p>
      <div className="et-events-stack">
        <div className="et-events-indicators" role="group" aria-label="Eventos por status">
          {EVENT_STATUSES.map((item) => {
            const { label, icon: Icon } = INDICATORS[item];
            const selected = status === item;
            return (
              <button key={item} type="button" className="et-events-indicator" data-status={item} aria-pressed={selected} onClick={() => setStatus(selected ? "all" : item)}>
                <Icon size={22} aria-hidden="true" />
                <strong>{String(counts[item]).padStart(2, "0")}</strong>
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {events.length === 0 ? (
          <StatePanel icon={CalendarX2} title="Nenhum evento cadastrado" text="Crie o primeiro evento para programar uma aplicação.">
            <PremiumButton variant="dark-primary" className="et-events-button-primary" onClick={onNewEvent} icon={<Plus size={17} />}>Novo evento</PremiumButton>
          </StatePanel>
        ) : (
          <>
            <div className="et-events-toolbar">
              <div className="et-events-search">
                <Search size={17} aria-hidden="true" />
                <input ref={searchRef} type="text" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar evento..." aria-label="Buscar evento por nome do evento ou do simulado" autoComplete="off" />
                {search && <button type="button" aria-label="Limpar pesquisa" onClick={() => { setSearch(""); searchRef.current?.focus(); }}><X size={16} aria-hidden="true" /></button>}
              </div>
              <div role="group" aria-label="Filtrar por status"><PremiumSimpleSelect dark className="et-events-select" value={status} onChange={(value) => setStatus(value as EventStatusFilter)} options={STATUS_OPTIONS} /></div>
              <div role="group" aria-label="Ordenar eventos"><PremiumSimpleSelect dark className="et-events-select" value={sort} onChange={(value) => setSort(value as EventSort)} options={EVENT_SORT_OPTIONS} /></div>
            </div>

            {next && <NextEvent event={next} copied={copiedId === next.id} onCopy={copyLink} />}

            {filtered.length === 0 && (
              <StatePanel icon={SearchX} title="Nenhum evento encontrado." text="Experimente alterar os filtros ou pesquisar outro termo.">
                <PremiumButton variant="dark" className="et-events-button-link" onClick={clearFilters} icon={<X size={16} />}>Limpar filtros</PremiumButton>
              </StatePanel>
            )}

            {others.length > 0 && (
              <section aria-labelledby="demais-eventos">
                <div className="et-events-section-head">
                  <h2 id="demais-eventos" className="et-events-section-title">{next ? "Demais eventos" : "Eventos"}</h2>
                  <p aria-live="polite">{others.length} {others.length === 1 ? "evento" : "eventos"}</p>
                  <div role="group" aria-label="Modo de visualização">
                    <button type="button" className="et-events-toggle" data-tooltip="Exibir em cards" aria-label="Exibir em cards" aria-pressed={view === "cards"} onClick={() => setView("cards")}><LayoutGrid size={17} aria-hidden="true" /></button>
                    <button type="button" className="et-events-toggle" data-tooltip="Exibir em lista" aria-label="Exibir em lista" aria-pressed={view === "list"} onClick={() => setView("list")}><List size={18} aria-hidden="true" /></button>
                  </div>
                </div>
                {view === "cards" ? <ul className="et-events-grid">{items}</ul> : (
                  <div className="et-events-list">
                    <div className="et-events-list-head" aria-hidden="true"><span /><span>Evento</span><span>Status</span><span>Início</span><span>Encerramento</span><span>Duração</span><span>Participantes</span><span>Ações</span></div>
                    <ul>{items}</ul>
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
