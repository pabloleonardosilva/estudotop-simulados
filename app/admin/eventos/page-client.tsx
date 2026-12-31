"use client";
import ContextSettingsFields, { defaultContextSettings, type ContextSettingsForm } from "@/app/simulados/components/ContextSettingsFields";

import { sortByPtBrLabel } from "@/app/lib/utils/sort";

import { FormEvent, MouseEvent, useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, Clock3, ImageIcon, Loader2, Plus, Sparkles } from "lucide-react";
import { adminFetch } from "@/app/lib/supabase/adminFetch";
import PremiumButton from "@/app/components/ui/PremiumButton";
import PremiumInput from "@/app/components/ui/PremiumInput";
import PremiumSimpleSelect from "@/app/components/ui/PremiumSimpleSelect";
import SearchableSelect from "@/app/components/ui/SearchableSelect";
import ImageLibraryPicker, { loadSystemImages } from "@/app/admin/configuracoes/imagens-do-sistema/ImageLibraryPicker";
import type { SystemImage } from "@/lib/system-images";
import BannerPositionModal from "./BannerPositionModal";
import EventsCentral from "./EventsCentral";
import type { EventRow } from "./listing";

type Simulado = { id: string; title: string };
type Professor = { id: string; name: string; email: string; status: string };

const DEFAULT_DURATION_MINUTES = 120;

function toDateTimeLocal(date: Date) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function initialSchedule() {
  const startsAt = new Date(Math.ceil(Date.now() / 1_800_000) * 1_800_000 + 3_600_000);
  return {
    startsAt: toDateTimeLocal(startsAt),
    endsAt: toDateTimeLocal(new Date(startsAt.getTime() + DEFAULT_DURATION_MINUTES * 60_000)),
  };
}

function openDateTimePicker(event: MouseEvent<HTMLInputElement>) {
  event.currentTarget.showPicker?.();
}

export default function EventosAdminClient() {
  const schedule = initialSchedule();
  const [listing, setListing] = useState<{ events: EventRow[] | null; loadedAt: number; failed: boolean }>({ events: null, loadedAt: 0, failed: false });
  const messageRef = useRef<HTMLDivElement>(null);
  const [simulados, setSimulados] = useState<Simulado[]>([]);
  const [professors, setProfessors] = useState<Professor[]>([]);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [name, setName] = useState("");
  const [simuladoId, setSimuladoId] = useState("");
  const [startsAt, setStartsAt] = useState(schedule.startsAt);
  const [endsAt, setEndsAt] = useState(schedule.endsAt);
  const [durationMinutes, setDurationMinutes] = useState(DEFAULT_DURATION_MINUTES);
  const [contextSettings, setContextSettings] = useState<ContextSettingsForm>(defaultContextSettings);
  const [maxAttempts, setMaxAttempts] = useState(3);
  const [resultPolicy, setResultPolicy] = useState("blocked");
  const [professorIds, setProfessorIds] = useState<string[]>([]);
  const [cardImageId, setCardImageId] = useState<string | null>(null);
  const [bannerImageId, setBannerImageId] = useState<string | null>(null);
  const [bannerPosition, setBannerPosition] = useState({ x: 50, y: 50 });
  const [positioningBanner, setPositioningBanner] = useState(false);
  const [cardImages, setCardImages] = useState<SystemImage[]>([]);
  const [bannerImages, setBannerImages] = useState<SystemImage[]>([]);
  useEffect(() => { void Promise.all([loadSystemImages("event_card"), loadSystemImages("professor_event_banner")]).then(([cards, banners]) => { setCardImages(cards); setCardImageId((current) => current || cards[0]?.id || null); setBannerImages(banners); }); }, []);

  const loadEvents = useCallback(async () => {
    try {
      const json = await (await adminFetch("/api/admin/events")).json();
      if (!json.ok) throw new Error(json.message);
      setListing({ events: json.events, loadedAt: Date.now(), failed: false });
    } catch {
      setListing((current) => ({ ...current, failed: true }));
    }
  }, []);

  const loadFormOptions = useCallback(async () => {
    const [simuladoResponse, professorResponse] = await Promise.all([
      adminFetch("/api/admin/simulados"),
      adminFetch("/api/admin/professors"),
    ]);
    const simuladoJson = await simuladoResponse.json();
    const professorJson = await professorResponse.json();
    if (simuladoJson.ok) setSimulados(simuladoJson.simulados || simuladoJson.data || []);
    if (professorJson.ok) setProfessors((professorJson.professors || []).filter((item: Professor) => item.status === "active"));
  }, []);

  const load = useCallback(() => Promise.all([loadEvents(), loadFormOptions()]), [loadEvents, loadFormOptions]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  function resetForm() {
    setContextSettings(defaultContextSettings);
    setMaxAttempts(3);
    const nextSchedule = initialSchedule();
    setName("");
    setSimuladoId("");
    setStartsAt(nextSchedule.startsAt);
    setEndsAt(nextSchedule.endsAt);
    setDurationMinutes(DEFAULT_DURATION_MINUTES);
    setResultPolicy("blocked");
    setProfessorIds([]);
    setCardImageId(cardImages[0]?.id || null); setBannerImageId(null); setBannerPosition({ x: 50, y: 50 });
  }

  function handleStartChange(value: string) {
    setStartsAt(value);
    const startTime = new Date(value).getTime();
    if (Number.isFinite(startTime) && durationMinutes > 0) {
      setEndsAt(toDateTimeLocal(new Date(startTime + durationMinutes * 60_000)));
    }
  }

  function handleEndChange(value: string) {
    setEndsAt(value);
    const nextDuration = Math.round((new Date(value).getTime() - new Date(startsAt).getTime()) / 60_000);
    if (Number.isFinite(nextDuration) && nextDuration > 0) setDurationMinutes(nextDuration);
  }

  function handleDurationChange(value: number) {
    setDurationMinutes(value);
    const startTime = new Date(startsAt).getTime();
    if (Number.isFinite(startTime) && Number.isInteger(value) && value > 0) {
      setEndsAt(toDateTimeLocal(new Date(startTime + value * 60_000)));
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setIsError(false);
    const startDate = new Date(startsAt);
    const endDate = new Date(endsAt);

    if (!name.trim() || !startsAt || !endsAt || !Number.isInteger(durationMinutes) || durationMinutes <= 0 || endDate <= startDate || !cardImageId) {
      setMessage("Preencha os dados do Evento e selecione a imagem do card.");
      setIsError(true);
      return;
    }

    setSaving(true);
    try {
      const response = await adminFetch("/api/admin/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(), simulado_id: simuladoId || null,
          starts_at: startDate.toISOString(), ends_at: endDate.toISOString(),
          ...contextSettings, max_attempts: maxAttempts, duration_minutes: durationMinutes, result_policy: resultPolicy,
          professor_ids: professorIds, card_image_id: cardImageId, professor_banner_image_id: bannerImageId, professor_banner_position_x: bannerPosition.x, professor_banner_position_y: bannerPosition.y,
        }),
      });
      const json = await response.json();
      setMessage(json.message);
      setIsError(!json.ok);
      if (json.ok) { setOpen(false); resetForm(); await load(); }
    } catch {
      setMessage("Não foi possível criar o Evento. Tente novamente.");
      setIsError(true);
    } finally {
      setSaving(false);
    }
  }

  function reportCopyError(text: string) {
    setMessage(text);
    setIsError(true);
    window.requestAnimationFrame(() => messageRef.current?.scrollIntoView({ block: "center" }));
    return false;
  }

  async function copyRegistrationLink(registrationUrl: string | null) {
    if (!registrationUrl) return reportCopyError("Configure NEXT_PUBLIC_APP_URL com a URL pública do sistema antes de copiar o link.");
    try {
      await navigator.clipboard.writeText(registrationUrl);
      setMessage("");
      return true;
    } catch {
      return reportCopyError("Não foi possível copiar o link de cadastro.");
    }
  }

  function toggleForm() {
    setMessage("");
    setOpen((value) => !value);
  }

  return (
    <main className="et-admin-dark-page et-events-hub relative min-h-full">
      <div className="et-events-backdrop" aria-hidden="true" />
      <div className="et-events-container">
        <header className="et-events-header">
          <div>
            <p>EstudoTOP / Gestão</p>
            <h1>Eventos de Simulado</h1>
            <span>Gerencie suas aplicações e acompanhe seus participantes.</span>
          </div>
          <PremiumButton variant="dark-primary" onClick={toggleForm} icon={<Plus size={17} />} className="et-events-button-primary">Novo evento</PremiumButton>
        </header>

        {message && <div ref={messageRef} role={isError ? "alert" : "status"} className={`mt-5 flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm ${isError ? "border-red-400/20 bg-red-500/10 text-red-200" : "border-emerald-400/20 bg-emerald-500/10 text-emerald-200"}`}><CheckCircle2 size={17} />{message}</div>}

        {open && (
          <form onSubmit={submit} className="relative mt-7 overflow-hidden rounded-[2rem] border border-orange-300/15 bg-[#0b1422]/95 p-5 shadow-[0_24px_80px_rgba(0,0,0,0.42),0_0_42px_rgba(249,115,22,0.08)] sm:p-7">
            <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-orange-500/10 blur-3xl" />
            <div className="relative mb-6 flex items-center gap-3 border-b border-white/[0.08] pb-5">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-orange-400/20 bg-orange-500/10 text-orange-300 shadow-[0_0_24px_rgba(249,115,22,0.12)]"><Sparkles size={20} /></div>
              <div><h2 className="font-black text-white">Configuração do Evento</h2><p className="mt-0.5 text-xs text-slate-500">Horários exibidos no fuso de Brasília</p></div>
            </div>

            <div className="relative grid gap-5 md:grid-cols-2">
              <PremiumInput variant="jornada" label="Nome do Evento" value={name} minLength={3} onChange={(event: React.ChangeEvent<HTMLInputElement>) => setName(event.target.value)} required />
              <SearchableSelect dark label="Simulado" value={simuladoId} onChange={setSimuladoId} options={simulados.map((item) => ({ value: item.id, label: item.title }))} placeholder="Selecione um simulado" />
              <PremiumInput variant="jornada" label="Início — horário de Brasília" type="datetime-local" value={startsAt} onChange={(event: React.ChangeEvent<HTMLInputElement>) => handleStartChange(event.target.value)} onClick={openDateTimePicker} required className="[color-scheme:dark] cursor-pointer" />
              <PremiumInput variant="jornada" label="Término — horário de Brasília" type="datetime-local" value={endsAt} min={startsAt} onChange={(event: React.ChangeEvent<HTMLInputElement>) => handleEndChange(event.target.value)} onClick={openDateTimePicker} required className="[color-scheme:dark] cursor-pointer" />
              <div className="md:col-span-2"><ContextSettingsFields value={contextSettings} onChange={(patch) => setContextSettings((previous) => ({ ...previous, ...patch }))} /></div>
              <PremiumInput variant="jornada" label="Tentativas permitidas" type="number" min={1} step={1} required value={maxAttempts} onChange={(event: React.ChangeEvent<HTMLInputElement>) => setMaxAttempts(Number(event.target.value))} />
              <PremiumInput variant="jornada" label="Duração em minutos" type="number" min={1} step={1} value={durationMinutes} onChange={(event: React.ChangeEvent<HTMLInputElement>) => handleDurationChange(Number(event.target.value))} premiumStepper onStep={handleDurationChange} required />
              <PremiumSimpleSelect dark label="Resultados" value={resultPolicy} onChange={setResultPolicy} options={[["blocked", "Bloqueados até a liberação"], ["released", "Liberados após a conclusão"]]} />
              <fieldset className="md:col-span-2"><legend className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-300"><ImageIcon size={15} className="text-orange-400" />Imagem do card do Evento</legend><p className="mb-3 text-xs text-slate-500">Escolha na biblioteca a imagem exibida no card do Evento para o aluno.</p><ImageLibraryPicker images={cardImages} value={cardImageId} onChange={setCardImageId} /></fieldset>
              <fieldset className="md:col-span-2"><legend className="mb-2 text-sm font-medium text-slate-300">Banner da área do professor</legend><ImageLibraryPicker images={bannerImages} value={bannerImageId} onChange={(value) => { setBannerImageId(value); setBannerPosition({ x: 50, y: 50 }); }} allowEmpty />{bannerImageId && <div className="mt-3"><PremiumButton type="button" variant="dark" onClick={() => setPositioningBanner(true)} icon={<ImageIcon size={16} />}>Ajustar enquadramento</PremiumButton></div>}</fieldset>
              <fieldset className="md:col-span-2">
                <legend className="mb-2 text-sm font-medium text-slate-300">Professores responsáveis <span className="text-slate-500">(opcional)</span></legend>
                <div className="grid gap-2 rounded-2xl border border-white/10 bg-black/20 p-3 sm:grid-cols-2 lg:grid-cols-3">
                  {professors.length ? sortByPtBrLabel(professors, (item) => item.name).map((professor) => { const selected = professorIds.includes(professor.id); return <label key={professor.id} className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-3 transition ${selected ? "border-orange-400/40 bg-orange-500/10 text-orange-100" : "border-white/[0.07] bg-white/[0.03] text-slate-300 hover:border-white/15"}`}><input type="checkbox" checked={selected} onChange={() => setProfessorIds((current) => selected ? current.filter((id) => id !== professor.id) : [...current, professor.id])} className="h-4 w-4 accent-orange-500" /><span className="min-w-0"><span className="block truncate text-sm font-bold">{professor.name}</span><span className="block truncate text-xs text-slate-500">{professor.email}</span></span></label>; }) : <p className="p-2 text-sm text-slate-500">Nenhum professor ativo cadastrado.</p>}
                </div>
              </fieldset>
            </div>

            <div className="relative mt-6 flex flex-col gap-4 rounded-2xl border border-white/[0.07] bg-black/20 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3 text-sm text-slate-400"><Clock3 size={18} className="text-orange-300" />Alterar o término recalcula a duração; alterar a duração recalcula o término.</div>
              <PremiumButton type="submit" variant="dark-primary" disabled={saving} icon={saving ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />} className="shrink-0 shadow-lg shadow-orange-500/20">{saving ? "Criando..." : "Criar Evento"}</PremiumButton>
            </div>
          </form>
        )}

        {listing.events && listing.failed && <div role="alert" className="mt-5 rounded-2xl border border-red-400/20 bg-red-500/10 px-4 py-3 text-sm text-red-200">Não foi possível atualizar a lista de Eventos. Os dados abaixo podem estar desatualizados.</div>}

        <EventsCentral
          events={listing.events}
          loadedAt={listing.loadedAt}
          failed={listing.failed}
          onRetry={() => { setListing({ events: null, loadedAt: 0, failed: false }); void loadEvents(); }}
          onCopyLink={copyRegistrationLink}
          onNewEvent={toggleForm}
        />
      </div>
      {positioningBanner && bannerImageId && <BannerPositionModal imageUrl={bannerImages.find((image) => image.id === bannerImageId)?.url || ""} initialX={bannerPosition.x} initialY={bannerPosition.y} eventName={name} simuladoTitle={simulados.find((item) => item.id === simuladoId)?.title || ""} onCancel={() => setPositioningBanner(false)} onSave={(x, y) => { setBannerPosition({ x, y }); setPositioningBanner(false); setMessage("Enquadramento definido. Salve o Evento para persistir."); setIsError(false); }} />}
    </main>
  );
}
