"use client";
import ContextSettingsFields, { type ContextSettingsForm } from "@/app/simulados/components/ContextSettingsFields";

import { sortByPtBrLabel } from "@/app/lib/utils/sort";


import { ChangeEvent, FormEvent, MouseEvent, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Archive, ArrowLeft, Ban, CalendarClock, Check, CheckCircle2, CircleCheck, CircleX, ClipboardCopy, Clock3, Copy, ImageIcon, LayoutDashboard, Loader2, Pencil, PlayCircle, RotateCcw, Save, Search, ShieldCheck, Square, Unlock, UserPlus, Users, X, type LucideIcon } from "lucide-react";
import { adminFetch } from "@/app/lib/supabase/adminFetch";
import PremiumButton from "@/app/components/ui/PremiumButton";
import PremiumInput from "@/app/components/ui/PremiumInput";
import PremiumSimpleSelect from "@/app/components/ui/PremiumSimpleSelect";
import SearchableSelect from "@/app/components/ui/SearchableSelect";
import ImageLibraryPicker, { loadSystemImages } from "@/app/admin/configuracoes/imagens-do-sistema/ImageLibraryPicker";
import type { SystemImage } from "@/lib/system-images";
import BannerPositionModal from "../BannerPositionModal";
import ProfessorAssignmentPicker from "./ProfessorAssignmentPicker";
import ReminderButton, { type ReminderInfo } from "./ReminderButton";
import { ReminderHistoryModal, ReminderNote } from "./ReminderHistory";
import { lastReminders, type ReminderHistory, type ReminderRecord, type ReminderWindow } from "@/lib/eventReminderHistory";
import EventParticipantContacts, { PARTICIPANT_TABS, ParticipantAvatar } from "@/app/components/events/EventParticipantContacts";
import type { ContactTab, EventContact } from "@/lib/eventParticipantContacts";

type EventData = ContextSettingsForm & { max_attempts: number;
  id: string;
  name: string;
  code: string;
  public_slug: string;
  registration_url: string | null;
  effective_status: string;
  result_policy: "blocked" | "released";
  simulado_id: string | null;
  starts_at: string;
  ends_at: string;
  duration_minutes: number;
  card_image_id: string | null;
  professor_banner_image_id: string | null;
  professor_banner_position_x: number | null;
  professor_banner_position_y: number | null;
  simulados?: { title?: string } | null;
  simulado_event_professors: Array<{ professor_id: string }>;
  simulado_event_participants: Array<{ id: string; result_released_at: string | null; representative_attempt_id: string | null }>;
};

type Simulado = { id: string; title: string };
type Professor = { id: string; name: string; email: string; status: string };
type EligibleStudent = { id: string; name: string; email: string; status: string };

type EditForm = ContextSettingsForm & { maxAttempts: number;
  name: string;
  simuladoId: string;
  startsAt: string;
  endsAt: string;
  durationMinutes: number;
  resultPolicy: "blocked" | "released";
  professorIds: string[];
  cardImageId: string | null;
  bannerImageId: string | null;
  bannerPositionX: number;
  bannerPositionY: number;
};

const TAB_ICONS: Record<ContactTab, LucideIcon> = { registered: Users, completed: CircleCheck, not_started: CircleX, not_completed: Clock3 };

function toDateTimeLocal(date: Date) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatDurationHours(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  if (hours <= 0) return `${remainder}min`;
  if (remainder === 0) return `${hours}h`;
  return `${hours}h ${remainder}min`;
}

function formFromEvent(event: EventData): EditForm {
  return {
    name: event.name,
    simuladoId: event.simulado_id || "",
    startsAt: toDateTimeLocal(new Date(event.starts_at)),
    endsAt: toDateTimeLocal(new Date(event.ends_at)),
    maxAttempts: event.max_attempts,
    feedback_mode: event.feedback_mode, navigation_override: event.navigation_override, owl_help_enabled: event.owl_help_enabled, owl_help_limit: event.owl_help_limit,
    durationMinutes: event.duration_minutes,
    resultPolicy: event.result_policy,
    professorIds: event.simulado_event_professors.map((item) => item.professor_id),
    cardImageId: event.card_image_id || null,
    bannerImageId: event.professor_banner_image_id || null,
    bannerPositionX: Number(event.professor_banner_position_x ?? 50),
    bannerPositionY: Number(event.professor_banner_position_y ?? 50),
  };
}

function openDateTimePicker(event: MouseEvent<HTMLInputElement>) {
  event.currentTarget.showPicker?.();
}

export default function EventoAdminDetailClient({ id }: { id: string }) {
  const [event, setEvent] = useState<EventData | null>(null);
  const [reminder, setReminder] = useState<ReminderInfo | null>(null);
  const [simulados, setSimulados] = useState<Simulado[]>([]);
  const [professors, setProfessors] = useState<Professor[]>([]);
  const [form, setForm] = useState<EditForm | null>(null);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reopening, setReopening] = useState(false);
  const [reopenEndsAt, setReopenEndsAt] = useState("");
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [cardImages, setCardImages] = useState<SystemImage[]>([]);
  const [bannerImages, setBannerImages] = useState<SystemImage[]>([]);
  const [positioningBanner, setPositioningBanner] = useState(false);
  useEffect(() => { void Promise.all([loadSystemImages("event_card"), loadSystemImages("professor_event_banner")]).then(([cards, banners]) => { setCardImages(cards); setBannerImages(banners); }); }, []);

  const [participantCounts, setParticipantCounts] = useState<Record<ContactTab, number> | null>(null);
  const [participantTab, setParticipantTab] = useState<ContactTab>("registered");
  const [participantsVersion, setParticipantsVersion] = useState(0);
  const [eligibleStudents, setEligibleStudents] = useState<EligibleStudent[] | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);
  const [participantSearch, setParticipantSearch] = useState("");
  const [addingParticipantId, setAddingParticipantId] = useState<string | null>(null);
  const [removeTarget, setRemoveTarget] = useState<EventContact | null>(null);
  const [removingParticipant, setRemovingParticipant] = useState(false);
  const [reminderHistory, setReminderHistory] = useState<ReminderHistory | null>(null);
  const [reminderHistoryFailed, setReminderHistoryFailed] = useState(false);
  const [historyTarget, setHistoryTarget] = useState<EventContact | null>(null);

  // Bloqueio de troca de Simulado por tentativa ativa (ver PATCH .../events/[id]):
  // guarda o payload original de save() para reenviar automaticamente depois
  // que o Admin encerrar as tentativas em andamento pela segunda confirmação.
  const [activeAttemptsBlock, setActiveAttemptsBlock] = useState<{
    attempts: Array<{ attempt_id: string; student_name: string; started_at: string }>;
    pendingPayload: Record<string, unknown>;
  } | null>(null);
  const [confirmTerminate, setConfirmTerminate] = useState(false);
  const [terminating, setTerminating] = useState(false);

  const loadParticipants = useCallback(async () => {
    const response = await adminFetch(`/api/admin/events/${id}/participants`);
    const json = await response.json();
    setEligibleStudents((current) => json.ok ? json.eligible_students || [] : current || []);
  }, [id]);

  const loadReminderHistory = useCallback(async () => {
    try {
      const json = await (await adminFetch(`/api/admin/events/${id}/reminder-history`, { cache: "no-store" })).json();
      setReminderHistory(json.ok ? json : null);
      setReminderHistoryFailed(!json.ok);
    } catch {
      setReminderHistory(null);
      setReminderHistoryFailed(true);
    }
  }, [id]);
  useEffect(() => {
    const timer = window.setTimeout(() => void loadReminderHistory(), 0);
    return () => window.clearTimeout(timer);
  }, [loadReminderHistory, participantsVersion]);
  const reminderRecords = useMemo(() => {
    const byParticipant = new Map<string, ReminderRecord[]>();
    for (const record of reminderHistory?.records || []) byParticipant.set(record.participant_id, [...(byParticipant.get(record.participant_id) || []), record]);
    return { byParticipant, last: lastReminders(reminderHistory?.records || []) };
  }, [reminderHistory]);

  const load = useCallback(async () => {
    const [eventResponse, simuladoResponse, professorResponse] = await Promise.all([
      adminFetch(`/api/admin/events/${id}`, { cache: "no-store" }),
      adminFetch("/api/admin/simulados"),
      adminFetch("/api/admin/professors"),
    ]);
    const eventJson = await eventResponse.json();
    const simuladoJson = await simuladoResponse.json();
    const professorJson = await professorResponse.json();
    if (eventJson.ok) {
      setEvent(eventJson.event);
      setForm(formFromEvent(eventJson.event));
      setReminder(eventJson.reminder || null);
    } else {
      setMessage(eventJson.message);
      setIsError(true);
    }
    if (simuladoJson.ok) setSimulados(simuladoJson.simulados || []);
    if (professorJson.ok) setProfessors((professorJson.professors || []).filter((item: Professor) => item.status === "active" || eventJson.event?.simulado_event_professors?.some((link: { professor_id: string }) => link.professor_id === item.id)));
  }, [id]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); void loadParticipants(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load, loadParticipants]);

  // Enquanto um lote de lembrete está "sending", faz polling discreto para
  // descobrir quando termina (sent/failed) e atualizar o botão sem exigir
  // refresh. Sem WebSocket — reaproveita o mesmo load() já usado em toda a
  // página.
  useEffect(() => {
    if (reminder?.state !== "sending") return;
    const interval = window.setInterval(() => void load(), 4000);
    return () => window.clearInterval(interval);
  }, [reminder?.state, load]);

  useEffect(() => {
    if (!linkCopied) return;
    const timer = window.setTimeout(() => setLinkCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [linkCopied]);

  const filteredEligibleStudents = sortByPtBrLabel(useMemo(() => {
    const term = participantSearch.toLowerCase().trim();
    if (!term) return eligibleStudents || [];
    return (eligibleStudents || []).filter((student) => student.name.toLowerCase().includes(term) || student.email.toLowerCase().includes(term));
  }, [eligibleStudents, participantSearch]), (item) => item.name);

  async function addParticipant(studentId: string) {
    setAddingParticipantId(studentId);
    setMessage("");
    try {
      const response = await adminFetch(`/api/admin/events/${id}/participants`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ student_id: studentId }),
      });
      const json = await response.json();
      setMessage(json.message);
      setIsError(!json.ok);
      if (json.ok) { setParticipantsVersion((version) => version + 1); await Promise.all([load(), loadParticipants()]); setParticipantSearch(""); }
    } finally {
      setAddingParticipantId(null);
    }
  }

  async function removeParticipant() {
    if (!removeTarget) return;
    setRemovingParticipant(true);
    setMessage("");
    try {
      const response = await adminFetch(`/api/admin/events/${id}/participants/${removeTarget.student_id}`, { method: "DELETE" });
      const json = await response.json();
      setMessage(json.message);
      setIsError(!json.ok);
      if (json.ok) { setParticipantsVersion((version) => version + 1); await Promise.all([load(), loadParticipants()]); setRemoveTarget(null); }
    } finally {
      setRemovingParticipant(false);
    }
  }

  function updateForm<K extends keyof EditForm>(key: K, value: EditForm[K]) {
    setForm((current) => current ? { ...current, [key]: value } : current);
  }

  function handleStartChange(value: string) {
    if (!form) return;
    const startTime = new Date(value).getTime();
    setForm({
      ...form,
      startsAt: value,
      endsAt: Number.isFinite(startTime) && form.durationMinutes > 0
        ? toDateTimeLocal(new Date(startTime + form.durationMinutes * 60_000))
        : form.endsAt,
    });
  }

  function handleEndChange(value: string) {
    if (!form) return;
    const duration = Math.round((new Date(value).getTime() - new Date(form.startsAt).getTime()) / 60_000);
    setForm({ ...form, endsAt: value, durationMinutes: duration > 0 ? duration : form.durationMinutes });
  }

  function handleDurationChange(value: number) {
    if (!form) return;
    const startTime = new Date(form.startsAt).getTime();
    setForm({
      ...form,
      durationMinutes: value,
      endsAt: Number.isFinite(startTime) && Number.isInteger(value) && value > 0
        ? toDateTimeLocal(new Date(startTime + value * 60_000))
        : form.endsAt,
    });
  }

  async function action(value: string, extra: Record<string, string> = {}) {
    setSaving(true);
    setMessage("");
    try {
      const response = await adminFetch(`/api/admin/events/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: value, ...extra }),
      });
      const json = await response.json();
      setMessage(json.message);
      setIsError(!json.ok);
      if (json.ok) await load();
    } finally {
      setSaving(false);
    }
  }

  async function sendReminder(recentWindow: ReminderWindow | null) {
    const response = await adminFetch(`/api/admin/events/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "send_reminder", recent_window: recentWindow }),
    });
    const json = await response.json();
    // Sempre recarrega do servidor (sucesso ou falha): o estado exibido
    // (available/cooldown/sending) é sempre recalculado lá, nunca inferido
    // localmente a partir da resposta deste único clique.
    await Promise.all([load(), loadReminderHistory()]);
    return { ok: Boolean(json.ok), message: json.message as string };
  }

  async function reopenEvent(eventSubmit: FormEvent<HTMLFormElement>) {
    eventSubmit.preventDefault();
    if (!reopenEndsAt || new Date(reopenEndsAt).getTime() <= Date.now()) {
      setMessage("Informe um novo término futuro.");
      setIsError(true);
      return;
    }
    await action("reopen", { ends_at: new Date(reopenEndsAt).toISOString() });
    setReopening(false);
  }

  async function copyRegistrationLink() {
    if (!event?.registration_url) {
      setMessage("Configure NEXT_PUBLIC_APP_URL com a URL pública do sistema antes de copiar o link.");
      setIsError(true);
      return;
    }
    try {
      await navigator.clipboard.writeText(event.registration_url);
      setLinkCopied(true);
      setMessage("Link de cadastro copiado.");
      setIsError(false);
    } catch {
      setMessage("Não foi possível copiar o link de cadastro.");
      setIsError(true);
    }
  }

  async function save(eventSubmit: FormEvent<HTMLFormElement>) {
    eventSubmit.preventDefault();
    if (!form) return;
    const startDate = new Date(form.startsAt);
    const endDate = new Date(form.endsAt);
    if (form.name.trim().length < 3 || !Number.isInteger(form.durationMinutes) || form.durationMinutes <= 0 || endDate <= startDate || !form.cardImageId) {
      setMessage("Informe os dados do Evento e selecione a imagem do card.");
      setIsError(true);
      return;
    }

    const payload = {
      name: form.name.trim(),
      simulado_id: form.simuladoId || null,
      starts_at: startDate.toISOString(),
      ends_at: endDate.toISOString(),
      feedback_mode: form.feedback_mode, navigation_override: form.navigation_override, owl_help_enabled: form.owl_help_enabled, owl_help_limit: form.owl_help_limit,
      max_attempts: form.maxAttempts, duration_minutes: form.durationMinutes,
      result_policy: form.resultPolicy,
      professor_ids: form.professorIds,
      card_image_id: form.cardImageId,
      professor_banner_image_id: form.bannerImageId,
      professor_banner_position_x: form.bannerPositionX,
      professor_banner_position_y: form.bannerPositionY,
    };

    setSaving(true);
    setMessage("");
    try {
      const response = await adminFetch(`/api/admin/events/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await response.json();
      if (json.ok) {
        setMessage(json.message);
        setIsError(false);
        setEditing(false);
        await load();
        return;
      }
      if (json.blocked_reason === "active_attempts") {
        // Não é um erro definitivo: apresenta a opção de encerramento
        // administrativo em vez de apenas exibir a mensagem de bloqueio.
        setActiveAttemptsBlock({ attempts: json.active_attempts || [], pendingPayload: payload });
        return;
      }
      setMessage(json.message);
      setIsError(true);
    } catch {
      setMessage("Não foi possível atualizar o Evento. Tente novamente.");
      setIsError(true);
    } finally {
      setSaving(false);
    }
  }

  async function terminateActiveAttemptsAndRetry() {
    if (!activeAttemptsBlock) return;
    setTerminating(true);
    setMessage("");
    try {
      const terminateResponse = await adminFetch(`/api/admin/events/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "terminate_active_attempts" }),
      });
      const terminateJson = await terminateResponse.json();
      if (!terminateJson.ok) {
        setMessage(terminateJson.message);
        setIsError(true);
        return;
      }

      // Ordem obrigatória: só troca o Simulado depois que o encerramento das
      // tentativas em andamento foi confirmado pelo backend. Reenvia o mesmo
      // payload original de save() com os dados desejados pelo Admin.
      const retryResponse = await adminFetch(`/api/admin/events/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(activeAttemptsBlock.pendingPayload),
      });
      const retryJson = await retryResponse.json();
      if (retryJson.ok) {
        setMessage(`${terminateJson.terminated_count} tentativa(s) foram encerradas pelo administrador. O Simulado do Evento foi atualizado.`);
        setIsError(false);
        setEditing(false);
      } else {
        // O encerramento ocorreu, mas a segunda tentativa nova (ex.: aluno
        // iniciou outra tentativa nesse meio-tempo) impediu a troca — não
        // mostrar sucesso indevido; Evento permanece com o Simulado anterior.
        setMessage(`${terminateJson.terminated_count} tentativa(s) foram encerradas pelo administrador, mas não foi possível concluir a atualização do Evento: ${retryJson.message}`);
        setIsError(true);
      }
      setConfirmTerminate(false);
      setActiveAttemptsBlock(null);
      await load();
    } finally {
      setTerminating(false);
      setSaving(false);
    }
  }

  async function saveBannerPosition(x: number, y: number) {
    if (!form?.bannerImageId) return;
    const bannerImageId = form.bannerImageId;
    const response = await adminFetch(`/api/admin/events/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ professor_banner_image_id: bannerImageId, professor_banner_position_x: x, professor_banner_position_y: y }) });
    const json = await response.json();
    if (!json.ok) {
      setMessage(json.message || "Não foi possível salvar o enquadramento.");
      setIsError(true);
      return;
    }
    const persistedBannerImageId = json.event?.professor_banner_image_id;
    if (persistedBannerImageId !== bannerImageId) {
      setMessage("O enquadramento foi processado, mas o banner selecionado não foi confirmado. Recarregue os dados e tente novamente.");
      setIsError(true);
      await load();
      return;
    }
    const persistedX = Number(json.event.professor_banner_position_x ?? x);
    const persistedY = Number(json.event.professor_banner_position_y ?? y);
    setForm((current) => current ? { ...current, bannerImageId: persistedBannerImageId, bannerPositionX: persistedX, bannerPositionY: persistedY } : current);
    setEvent((current) => current ? { ...current, professor_banner_image_id: persistedBannerImageId, professor_banner_position_x: persistedX, professor_banner_position_y: persistedY } : current);
    setPositioningBanner(false);
    setMessage("Enquadramento do banner salvo.");
    setIsError(false);
  }

  if (!event || !form) return (
    <main className="et-admin-dark-page et-event-detail relative min-h-full">
      <div className="et-event-backdrop" aria-hidden="true" />
      <div className="et-event-container">
        <Link href="/admin/eventos" className="et-event-back"><ArrowLeft size={16} aria-hidden="true" />Voltar aos Eventos</Link>
        {message
          ? <div role="alert" className="et-event-loading" data-error="true"><AlertTriangle size={26} aria-hidden="true" /><p>{message}</p></div>
          : <div role="status" className="et-event-loading"><Loader2 size={26} className="animate-spin" aria-hidden="true" /><p>Carregando...</p></div>}
      </div>
    </main>
  );
  const pending = event.simulado_event_participants.filter((item) => item.representative_attempt_id && !item.result_released_at).length;

  return (
    <main className="et-admin-dark-page et-event-detail relative min-h-full">
      <div className="et-event-backdrop" aria-hidden="true" />
      <div className="et-event-container">
        <Link href="/admin/eventos" className="et-event-back"><ArrowLeft size={16} aria-hidden="true" />Voltar aos Eventos</Link>
        <section className="et-event-header">
          <div className="et-event-heading">
            <div className="et-event-emblem" aria-hidden="true"><CalendarClock size={46} strokeWidth={1.7} /></div>
            <div className="et-event-identity">
              <p className="et-event-code">{event.code}</p>
              <h1>{event.name}</h1>
              {event.registration_url && (
                <div className="et-event-link">
                  <a href={event.registration_url} target="_blank" rel="noreferrer">Link público: {event.registration_url}</a>
                  <button type="button" onClick={() => void copyRegistrationLink()} data-copied={linkCopied} title={linkCopied ? "Link copiado" : "Copiar link público"} aria-label={linkCopied ? "Link público copiado" : "Copiar link público"}>{linkCopied ? <Check size={15} /> : <Copy size={15} />}</button>
                </div>
              )}
            </div>
            {event.effective_status !== "archived" && <PremiumButton variant="dark-primary" className="et-event-edit" onClick={() => { setEditing(true); setMessage(""); }} icon={<Pencil size={17} />}>Editar dados</PremiumButton>}
          </div>

          <div className="et-event-actions">
            {event.simulado_id && <PremiumButton href={`/professor/eventos/${id}?popup=1`} target="_blank" rel="noopener noreferrer" variant="dark" icon={<LayoutDashboard size={18} />}>Acompanhar Evento</PremiumButton>}
            {event.effective_status === "scheduled" && event.simulado_id && <PremiumButton variant="dark-primary" disabled={saving} onClick={() => void action("start")} icon={<PlayCircle size={19} />}>Iniciar agora</PremiumButton>}
            {event.effective_status === "active" && <PremiumButton variant="dark-danger" disabled={saving} onClick={() => void action("close")} icon={<Square size={18} />}>Encerrar</PremiumButton>}
            {event.effective_status === "closed" && <PremiumButton variant="dark-primary" disabled={saving} onClick={() => { const suggested = new Date(Date.now() + 2 * 60 * 60 * 1000); setReopenEndsAt(toDateTimeLocal(suggested)); setReopening(true); }} icon={<RotateCcw size={18} />}>Reabrir evento</PremiumButton>}
            {pending > 0 && event.result_policy === "blocked" && <PremiumButton variant="dark-success" disabled={saving} onClick={() => void action("release_results")} icon={<Unlock size={18} />}>Liberar {pending} resultados</PremiumButton>}
            <PremiumButton variant="dark" onClick={() => void copyRegistrationLink()} icon={<ClipboardCopy size={18} />}>Copiar link de cadastro</PremiumButton>
            <PremiumButton variant="dark" disabled={saving} onClick={() => void action("duplicate")} icon={<Copy size={18} />}>Duplicar</PremiumButton>
            {event.effective_status !== "archived" && <PremiumButton variant="dark-warning" disabled={saving} onClick={() => void action("archive")} icon={<Archive size={18} />}>Arquivar</PremiumButton>}
          </div>
          {reminder?.can_send && (
            <div className="et-event-reminder">
              <ReminderButton eventId={id} reminder={reminder} participantCount={participantCounts?.registered ?? event.simulado_event_participants.length} history={reminderHistory} onSend={sendReminder} onHistoryChange={loadReminderHistory} />
            </div>
          )}
          {!event.simulado_id && <p className="et-event-note" data-tone="warning">Evento sem Simulado vinculado. Início e aplicação estão bloqueados até a configuração ser concluída.</p>}
          {event.effective_status === "archived" && <p className="et-event-note">Evento arquivado em modo histórico e somente leitura. A duplicação permanece disponível.</p>}
        </section>

        {message && <div role={isError ? "alert" : "status"} className="et-event-message" data-error={isError}>{isError ? <AlertTriangle size={17} aria-hidden="true" /> : <CheckCircle2 size={17} aria-hidden="true" />}{message}</div>}

        {reopening && <form onSubmit={reopenEvent} className="mx-auto mt-6 max-w-6xl rounded-[1.7rem] border border-orange-300/15 bg-[#0b1422]/95 p-5 shadow-[0_0_36px_rgba(249,115,22,0.08)]"><h2 className="text-lg font-black">Reabrir Evento</h2><p className="mt-1 text-sm text-slate-400">Defina o novo término em horário de Brasília. Todo o histórico será preservado.</p><div className="mt-5 grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto]"><PremiumInput variant="jornada" label="Novo término" type="datetime-local" value={reopenEndsAt} onChange={(change: ChangeEvent<HTMLInputElement>) => setReopenEndsAt(change.target.value)} onClick={openDateTimePicker} className="[color-scheme:dark] cursor-pointer" required /><div className="flex items-end gap-2"><PremiumButton type="submit" variant="dark-primary" disabled={saving} icon={<RotateCcw size={16} />}>Confirmar reabertura</PremiumButton><PremiumButton variant="dark" onClick={() => setReopening(false)}>Cancelar</PremiumButton></div></div></form>}

        {editing && (
          <form onSubmit={save} className="mx-auto mt-6 max-w-6xl rounded-[2rem] border border-orange-300/15 bg-[#0b1422]/95 p-5 shadow-[0_24px_80px_rgba(0,0,0,0.42),0_0_42px_rgba(249,115,22,0.08)] sm:p-7">
            <div className="mb-6 flex items-center justify-between border-b border-white/[0.08] pb-5">
              <div><h2 className="text-xl font-black">Editar dados do Evento</h2><p className="mt-1 text-xs text-slate-500">Horários exibidos no fuso de Brasília</p></div>
              <PremiumButton variant="dark" onClick={() => { setEditing(false); setForm(formFromEvent(event)); }} icon={<X size={16} />}>Cancelar</PremiumButton>
            </div>
            <div className="grid gap-5 md:grid-cols-2">
              <PremiumInput variant="jornada" label="Nome do Evento" value={form.name} minLength={3} onChange={(change: ChangeEvent<HTMLInputElement>) => updateForm("name", change.target.value)} required />
              <SearchableSelect dark label="Simulado" value={form.simuladoId} onChange={(value) => updateForm("simuladoId", value)} options={simulados.map((item) => ({ value: item.id, label: item.title }))} placeholder="Selecione um simulado" />
              <PremiumInput variant="jornada" label="Início — horário de Brasília" type="datetime-local" value={form.startsAt} onChange={(change: ChangeEvent<HTMLInputElement>) => handleStartChange(change.target.value)} onClick={openDateTimePicker} className="[color-scheme:dark] cursor-pointer" required />
              <PremiumInput variant="jornada" label="Término — horário de Brasília" type="datetime-local" value={form.endsAt} min={form.startsAt} onChange={(change: ChangeEvent<HTMLInputElement>) => handleEndChange(change.target.value)} onClick={openDateTimePicker} className="[color-scheme:dark] cursor-pointer" required />
              <div className="md:col-span-2"><ContextSettingsFields value={form} onChange={(patch) => setForm({ ...form, ...patch })} /></div>
              <PremiumInput variant="jornada" label="Tentativas permitidas" type="number" min={1} step={1} required value={form.maxAttempts} onChange={(e: ChangeEvent<HTMLInputElement>) => setForm({ ...form, maxAttempts: Number(e.target.value) })} />
              <PremiumInput variant="jornada" label={`Duração em minutos (${formatDurationHours(form.durationMinutes)})`} type="number" min={1} step={1} value={form.durationMinutes} onChange={(change: ChangeEvent<HTMLInputElement>) => handleDurationChange(Number(change.target.value))} premiumStepper onStep={handleDurationChange} required />
              <PremiumSimpleSelect dark label="Resultados" value={form.resultPolicy} onChange={(value) => updateForm("resultPolicy", value as EditForm["resultPolicy"])} options={[["blocked", "Bloqueados até a liberação"], ["released", "Liberados após a conclusão"]]} />
              <fieldset className="md:col-span-2"><legend className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-300"><ImageIcon size={15} className="text-orange-400" />Imagem do card do Evento</legend><p className="mb-3 text-xs text-slate-500">Escolha na biblioteca a imagem exibida no card do Evento para o aluno.</p><ImageLibraryPicker images={cardImages} value={form.cardImageId} onChange={(value) => updateForm("cardImageId", value)} /></fieldset>
              <fieldset className="md:col-span-2"><legend className="mb-2 text-sm font-medium text-slate-300">Banner da área do professor</legend><ImageLibraryPicker images={bannerImages} value={form.bannerImageId} onChange={(value) => setForm((current) => current ? { ...current, bannerImageId: value, bannerPositionX: 50, bannerPositionY: 50 } : current)} allowEmpty />{form.bannerImageId && <div className="mt-3"><PremiumButton type="button" variant="dark" onClick={() => setPositioningBanner(true)} icon={<ImageIcon size={16} />}>Ajustar enquadramento</PremiumButton></div>}</fieldset>
              <fieldset className="md:col-span-2">
                <legend className="mb-2 text-sm font-medium text-slate-300">Professores responsáveis <span className="text-slate-500">(opcional)</span></legend>
                <ProfessorAssignmentPicker
                  professors={professors}
                  selectedIds={form.professorIds}
                  onChange={(ids) => updateForm("professorIds", ids)}
                />
              </fieldset>
            </div>
            <div className="mt-6 flex justify-end"><PremiumButton type="submit" variant="dark-primary" disabled={saving} icon={saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}>{saving ? "Salvando..." : "Salvar alterações"}</PremiumButton></div>
          </form>
        )}

        <div className="et-event-indicators-box">
          <div role="tablist" aria-label="Grupos de participantes" className="et-event-indicators">
            {PARTICIPANT_TABS.map((item) => {
              const Icon = TAB_ICONS[item.key];
              const count = participantCounts ? participantCounts[item.key] : "…";
              return (
                <button key={item.key} type="button" role="tab" data-group={item.key} aria-selected={participantTab === item.key} aria-label={`${item.label} (${count})`} title={item.hint} onClick={() => setParticipantTab(item.key)} className="et-event-indicator">
                  <span className="et-event-indicator-icon"><Icon size={32} aria-hidden="true" /></span>
                  <span className="et-event-indicator-text"><span>{item.label}</span><strong>{count}</strong></span>
                  <svg className="et-event-fiber" viewBox="0 0 320 56" preserveAspectRatio="none" aria-hidden="true">
                    <defs>
                      <linearGradient id={`et-event-fiber-${item.key}`} x1="0" x2="1" y1="0" y2="0">
                        <stop offset="0" stopColor="currentColor" stopOpacity="0" />
                        <stop offset="0.5" stopColor="currentColor" stopOpacity="0.55" />
                        <stop offset="0.72" stopColor="currentColor" stopOpacity="1" />
                        <stop offset="1" stopColor="currentColor" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    {["halo", "line"].map((layer) => <path key={layer} data-layer={layer} d="M88 53 C170 53 236 50 320 14" fill="none" stroke={`url(#et-event-fiber-${item.key})`} vectorEffect="non-scaling-stroke" />)}
                  </svg>
                </button>
              );
            })}
          </div>
        </div>

        <div className="et-event-panels">
          <section className="et-event-panel et-event-panel-participants">
            <div className="et-event-panel-head">
              <h2><Users size={24} aria-hidden="true" />Participantes</h2>
              <span className="et-event-pill">{participantCounts?.registered ?? event.simulado_event_participants.length} inscritos · {pending} resultados pendentes</span>
            </div>
            <EventParticipantContacts
              eventId={id}
              eventName={event.name}
              theme="dark"
              tab={participantTab}
              reloadKey={participantsVersion}
              onCounts={setParticipantCounts}
              renderNote={(contact) => reminderHistory
                ? <ReminderNote name={contact.name} last={reminderRecords.last.get(contact.id)} hasRecords={reminderRecords.byParticipant.has(contact.id)} onOpen={() => setHistoryTarget(contact)} />
                : reminderHistoryFailed && <p className="et-event-last-reminder"><span>Histórico de lembretes indisponível</span></p>}
              renderAction={(contact) => contact.attempts_count > 0 ? (
                <span className="et-event-preserved"><ShieldCheck size={13} aria-hidden="true" />Histórico preservado</span>
              ) : (
                <PremiumButton variant="dark-danger" icon={<Ban size={14} />} className="et-event-remove" onClick={() => setRemoveTarget(contact)}>Remover</PremiumButton>
              )}
            />
          </section>

          <section className="et-event-panel et-event-panel-add">
            <h2><UserPlus size={27} aria-hidden="true" />Adicionar participante</h2>
            <p className="et-event-panel-hint">Somente alunos ativos que ainda não participam deste Evento.</p>
            <div className="et-event-search">
              <Search size={16} aria-hidden="true" />
              <input
                type="text"
                value={participantSearch}
                onChange={(event) => setParticipantSearch(event.target.value)}
                placeholder="Buscar por nome ou e-mail..."
                aria-label="Buscar aluno por nome ou e-mail"
              />
            </div>
            {!eligibleStudents ? <p className="et-event-empty">Carregando...</p> : filteredEligibleStudents.length === 0 ? (
              <p className="et-event-empty">Nenhum aluno disponível encontrado.</p>
            ) : (
              <div className="et-event-list-box">
                <ul className="et-event-list" tabIndex={0} aria-label="Alunos disponíveis">
                  {filteredEligibleStudents.slice(0, 50).map((student) => (
                    <li key={student.id} className="et-event-student">
                      <ParticipantAvatar name={student.name} />
                      <div>
                        <p className="et-event-person-name">{student.name}</p>
                        <p className="et-event-student-email" title={student.email}>{student.email}</p>
                      </div>
                      <PremiumButton variant="dark-primary" icon={<UserPlus size={15} />} className="et-event-add" disabled={addingParticipantId === student.id} onClick={() => void addParticipant(student.id)}>
                        {addingParticipantId === student.id ? "Adicionando..." : "Adicionar"}
                      </PremiumButton>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>
      </div>

      {historyTarget && <ReminderHistoryModal name={historyTarget.name} records={reminderRecords.byParticipant.get(historyTarget.id) || []} onClose={() => setHistoryTarget(null)} />}
      {removeTarget && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-950/75 px-4 backdrop-blur-sm">
          <div className="relative isolate w-full max-w-lg rounded-[2rem] border border-red-500/20 bg-[#0b1422] p-7 shadow-2xl">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-red-500/25 bg-red-500/[0.10] text-red-300">
                <AlertTriangle size={22} />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-red-300">Confirmar remoção</p>
                <h2 className="mt-1 text-xl font-semibold text-white">Remover aluno deste Evento?</h2>
                <p className="mt-2 text-sm leading-6 text-slate-400">
                  {removeTarget.name} perderá o acesso a este Evento. Nenhum histórico pedagógico foi registrado por ele aqui — a remoção é segura.
                </p>
              </div>
            </div>
            <div className="mt-6 flex gap-3">
              <PremiumButton variant="dark" full onClick={() => setRemoveTarget(null)} disabled={removingParticipant}>Voltar</PremiumButton>
              <PremiumButton variant="dark-danger" full icon={<Ban size={15} />} onClick={() => void removeParticipant()} disabled={removingParticipant}>
                {removingParticipant ? "Removendo..." : "Remover do Evento"}
              </PremiumButton>
            </div>
          </div>
        </div>
      )}

      {activeAttemptsBlock && !confirmTerminate && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-950/75 px-4 backdrop-blur-sm">
          <div className="relative isolate w-full max-w-lg rounded-[2rem] border border-amber-500/20 bg-[#0b1422] p-7 shadow-2xl">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-amber-500/25 bg-amber-500/[0.10] text-amber-300">
                <AlertTriangle size={22} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-300">Aviso</p>
                <h2 className="mt-1 text-xl font-semibold text-white">Existem alunos realizando este Simulado</h2>
                <p className="mt-2 text-sm leading-6 text-slate-400">
                  {activeAttemptsBlock.attempts.length} aluno{activeAttemptsBlock.attempts.length === 1 ? "" : "s"} est{activeAttemptsBlock.attempts.length === 1 ? "á" : "ão"} com uma tentativa em andamento neste Evento. A troca do Simulado só pode continuar depois que essas tentativas forem concluídas ou encerradas.
                </p>
              </div>
            </div>
            <ul className="mt-4 max-h-48 space-y-2 overflow-y-auto pr-1">
              {activeAttemptsBlock.attempts.map((row) => (
                <li key={row.attempt_id} className="rounded-xl border border-white/[0.06] bg-white/[0.03] px-3.5 py-2.5 text-sm">
                  <span className="font-bold text-white">{row.student_name}</span>
                  <span className="ml-2 text-xs text-slate-500">iniciou às {new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" }).format(new Date(row.started_at))}</span>
                </li>
              ))}
            </ul>
            <div className="mt-6 flex flex-col gap-2.5">
              <PremiumButton variant="dark-danger" full onClick={() => setConfirmTerminate(true)}>Encerrar tentativas e prosseguir</PremiumButton>
              <PremiumButton variant="dark" full onClick={() => { setActiveAttemptsBlock(null); setEditing(false); }}>Aguardar conclusão</PremiumButton>
              <PremiumButton variant="dark" full onClick={() => setActiveAttemptsBlock(null)}>Cancelar</PremiumButton>
            </div>
          </div>
        </div>
      )}

      {activeAttemptsBlock && confirmTerminate && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-950/75 px-4 backdrop-blur-sm">
          <div className="relative isolate w-full max-w-lg rounded-[2rem] border border-red-500/20 bg-[#0b1422] p-7 shadow-2xl">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-red-500/25 bg-red-500/[0.10] text-red-300">
                <AlertTriangle size={22} />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-red-300">Confirmação necessária</p>
                <h2 className="mt-1 text-xl font-semibold text-white">Encerrar tentativas em andamento?</h2>
                <p className="mt-2 text-sm leading-6 text-slate-400">
                  Existem alunos realizando este Simulado neste momento. Se você continuar, as tentativas em andamento serão encerradas imediatamente pelo administrador. Os alunos serão informados de que o Simulado foi encerrado administrativamente. Esta ação não poderá ser desfeita para essas tentativas.
                </p>
              </div>
            </div>
            <div className="mt-6 flex gap-3">
              <PremiumButton variant="dark" full onClick={() => setConfirmTerminate(false)} disabled={terminating}>Voltar</PremiumButton>
              <PremiumButton variant="dark-danger" full icon={terminating ? <Loader2 size={15} className="animate-spin" /> : <Square size={15} />} onClick={() => void terminateActiveAttemptsAndRetry()} disabled={terminating}>
                {terminating ? "Encerrando..." : "Encerrar tentativas"}
              </PremiumButton>
            </div>
          </div>
        </div>
      )}
      {positioningBanner && form.bannerImageId && <BannerPositionModal imageUrl={bannerImages.find((image) => image.id === form.bannerImageId)?.url || ""} initialX={form.bannerPositionX} initialY={form.bannerPositionY} eventName={form.name} simuladoTitle={simulados.find((item) => item.id === form.simuladoId)?.title || ""} onCancel={() => setPositioningBanner(false)} onSave={saveBannerPosition} />}
    </main>
  );
}
