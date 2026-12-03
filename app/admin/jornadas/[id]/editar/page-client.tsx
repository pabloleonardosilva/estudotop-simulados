"use client";
import ContextSettingsFields, { JornadaSettingsPanel, jornadaPanelGrid } from "@/app/simulados/components/ContextSettingsFields";

import { sortByPtBrLabel } from "@/app/lib/utils/sort";

/* eslint-disable @typescript-eslint/no-explicit-any */

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Reorder } from "framer-motion";
import {
  ArrowLeft,
  CalendarDays,
  CalendarRange,
  FileText,
  Globe2,
  CheckCircle2,
  Clock3,
  GripVertical,
  Hash,
  Info,
  ListChecks,
  Plus,
  Save,
  Search,
  Settings2,
  Trash2,
  Trophy,
  X,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import PageBackground from "../../../../components/ui/PageBackground";
import PageHeader from "../../../../components/ui/PageHeader";
import PremiumButton from "../../../../components/ui/PremiumButton";
import PremiumCard from "../../../../components/ui/PremiumCard";
import PremiumSimpleSelect from "@/app/components/ui/PremiumSimpleSelect";
import PremiumInput from "../../../../components/ui/PremiumInput";
import PremiumLoadingOverlay from "../../../../components/ui/PremiumLoadingOverlay";
import PremiumModal from "../../../../components/ui/PremiumModal";
import type { AvailableSimulado, Jornada, JornadaCategory, JornadaSimulado } from "../../types";
import { JORNADA_CATEGORIES, RELEASE_MODE_LABELS, resolveReleaseMode, type JornadaReleaseMode } from "../../utils";
import ReleaseModeCards from "../../ReleaseModeCards";
import { adminFetch } from "@/lib/supabase/adminFetch";
import ImageLibraryPicker, { loadSystemImages } from "@/app/admin/configuracoes/imagens-do-sistema/ImageLibraryPicker";
import type { SystemImage } from "@/lib/system-images";

type Feedback = { tone: "success" | "error" | "warning"; title: string; message: string } | null;
type Tab = "info" | "simulados";
type ReleaseModeChange = {
  from: JornadaReleaseMode;
  to: JornadaReleaseMode;
  enrollments: number;
  active_enrollments: number;
  newly_eligible_simulados: number;
  notifications: number;
};

const HIGHLIGHTS = [
  { value: "simulados_ineditos", label: "Simulados inéditos" },
  { value: "correcao_comentada", label: "Correção comentada" },
  { value: "relatorios_desempenho", label: "Relatórios de desempenho" },
  { value: "comparacao_tentativas", label: "Comparação entre tentativas" },
  { value: "cronograma_progressivo", label: "Cronograma progressivo" },
  { value: "estatisticas_assunto", label: "Estatísticas por assunto" },
];

export default function EditarJornadaClient({
  jornada,
  initialSimulados,
  allSimulados,
}: {
  jornada: Jornada;
  initialSimulados: JornadaSimulado[];
  allSimulados: AvailableSimulado[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab: Tab = searchParams.get("tab") === "simulados" ? "simulados" : "info";
  const [tab, setTab] = useState<Tab>(initialTab);

  const [feedback, setFeedback] = useState<Feedback>(null);
  const [saving, setSaving] = useState(false);

  // Info form
  const [form, setForm] = useState({
    title: jornada.title,
    description: jornada.description || "",
    scope_type: jornada.scope_type || "general",
    contest_name: jornada.contest_name || "",
    exam_name: jornada.exam_name || "",
    exam_position: jornada.exam_position || "",
    exam_board: jornada.exam_board || "",
    welcome_title: jornada.welcome_title || "Bem-vindo(a) à sua Jornada de Simulados",
    welcome_message: jornada.welcome_message || "",
    study_strategy: jornada.study_strategy || "",
    important_guidelines: jornada.important_guidelines || "",
    journey_highlights: Array.isArray(jornada.journey_highlights) ? jornada.journey_highlights : [],
    category: (jornada.category || "administrativo") as JornadaCategory,
    card_image_id: jornada.card_image_id || null,
    max_attempts: jornada.max_attempts,
    feedback_mode: jornada.feedback_mode, navigation_override: jornada.navigation_override, owl_help_enabled: jornada.owl_help_enabled, owl_help_limit: jornada.owl_help_limit, result_policy: jornada.result_policy,
    duration_days: jornada.duration_days || jornada.duration_months * 30,
    planned_simulados_count: jornada.planned_simulados_count || Math.max(1, initialSimulados.length),
    release_mode: resolveReleaseMode(jornada.release_mode),
    exam_date: jornada.exam_date || "",
  });
  const [releaseModeChange, setReleaseModeChange] = useState<ReleaseModeChange | null>(null);
  const [cardImages, setCardImages] = useState<SystemImage[]>([]);
  useEffect(() => { void loadSystemImages("journey_card").then(setCardImages); }, []);

  // Simulados state (mutable list for DnD)
  const [simulados, setSimulados] = useState<JornadaSimulado[]>(initialSimulados);
  const [orderDirty, setOrderDirty] = useState(false);
  const [simuladoSearch, setSimuladoSearch] = useState("");
  const [addingSimuladoId, setAddingSimuladoId] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const linkedIds = useMemo(() => new Set(simulados.map((s) => s.simulado_id)), [simulados]);

  const filteredBank = sortByPtBrLabel(useMemo(() => {
    const term = simuladoSearch.toLowerCase().trim();
    return allSimulados.filter(
      (s) => !term || s.title.toLowerCase().includes(term),
    );
  }, [allSimulados, simuladoSearch]), (item) => item.title);

  async function saveInfo(confirmReleaseModeChange = false) {
    if (!form.title.trim()) {
      setFeedback({ tone: "error", title: "Nome obrigatório", message: "Informe o nome da jornada." });
      return;
    }
    if (form.scope_type === "contest" && !form.contest_name.trim()) {
      setFeedback({ tone: "error", title: "Concurso obrigatório", message: "Informe o concurso ou marque a Jornada como Geral." });
      return;
    }
    if (!form.category) {
      setFeedback({ tone: "error", title: "Categoria obrigatória", message: "Selecione a categoria da Jornada." });
      return;
    }
    if (!form.duration_days || form.duration_days <= 0) {
      setFeedback({ tone: "error", title: "Duração inválida", message: "Informe uma duração em dias maior que zero." });
      return;
    }
    if (!form.planned_simulados_count || form.planned_simulados_count <= 0) {
      setFeedback({ tone: "error", title: "Quantidade inválida", message: "Informe quantos simulados esta Jornada terá." });
      return;
    }
    if (form.planned_simulados_count < simulados.length) {
      setFeedback({ tone: "error", title: "Quantidade incompatível", message: `A Jornada já possui ${simulados.length} simulado(s) vinculado(s). A quantidade planejada não pode ser menor que isso.` });
      return;
    }
    setSaving(true);
    try {
      const res = await adminFetch(`/api/admin/jornadas/${jornada.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: form.title.trim(),
          description: form.description.trim() || null,
          scope_type: form.scope_type,
          contest_name: form.scope_type === "contest" ? form.contest_name.trim() : null,
          exam_name: form.exam_name.trim() || null,
          exam_position: form.exam_position.trim() || null,
          exam_board: form.exam_board.trim() || null,
          welcome_title: form.welcome_title.trim() || null,
          welcome_message: form.welcome_message.trim() || null,
          study_strategy: form.study_strategy.trim() || null,
          important_guidelines: form.important_guidelines.trim() || null,
          journey_highlights: form.journey_highlights,
          category: form.category,
          card_image_id: form.card_image_id,
          max_attempts: Number(form.max_attempts),
          feedback_mode: form.feedback_mode, navigation_override: form.navigation_override, owl_help_enabled: form.owl_help_enabled, owl_help_limit: form.owl_help_limit, result_policy: form.result_policy,
          duration_days: Number(form.duration_days),
          planned_simulados_count: Number(form.planned_simulados_count),
          release_mode: form.release_mode,
          ...(confirmReleaseModeChange ? { confirm_release_mode_change: true } : {}),
          exam_date: form.exam_date || null,
        }),
      });
      const result = await res.json();
      if (result.requires_confirmation && result.release_mode_change) {
        setReleaseModeChange(result.release_mode_change as ReleaseModeChange);
        return;
      }
      if (!result.ok) throw new Error(result.message);
      setReleaseModeChange(null);
      router.push(`/admin/jornadas/${jornada.id}`);
      router.refresh();
    } catch (err) {
      setFeedback({ tone: "error", title: "Erro ao salvar", message: err instanceof Error ? err.message : "Erro inesperado." });
    } finally {
      setSaving(false);
    }
  }

  // A herança usa o padrão já salvo da Jornada, que é o que o servidor aplica ao aluno.
  const jornadaOwlLabel = jornada.owl_help_enabled && jornada.owl_help_limit
    ? `${jornada.owl_help_limit} ${jornada.owl_help_limit === 1 ? "ajuda" : "ajudas"}`
    : "desabilitada";

  async function saveOwlOverride(js: JornadaSimulado, enabled: boolean | null, limit: number | null) {
    setSaving(true);
    try {
      const response = await adminFetch(`/api/admin/jornadas/${jornada.id}/simulados`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jornada_simulado_id: js.id, owl_help_enabled_override: enabled, owl_help_limit_override: limit }) });
      const json = await response.json();
      if (!response.ok || !json.ok) throw new Error(json.message);
      setSimulados((rows) => rows.map((row) => row.id === js.id ? { ...row, ...json.jornada_simulado } : row));
    } catch (error) { setFeedback({ tone: "error", title: "Falha ao salvar Coruja", message: error instanceof Error ? error.message : "Falha ao salvar." }); }
    finally { setSaving(false); }
  }

  async function saveOrder() {
    setSaving(true);
    try {
      const orderedIds = simulados.map((s) => s.id);
      const res = await adminFetch(`/api/admin/jornadas/${jornada.id}/simulados/reorder`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ordered_ids: orderedIds }),
      });
      const result = await res.json();
      if (!result.ok) throw new Error(result.message);
      setOrderDirty(false);
      router.push(`/admin/jornadas/${jornada.id}`);
      router.refresh();
    } catch (err) {
      setFeedback({ tone: "error", title: "Erro ao salvar ordem", message: err instanceof Error ? err.message : "Erro inesperado." });
    } finally {
      setSaving(false);
    }
  }

  async function addSimulado(simuladoId: string) {
    setAddingSimuladoId(simuladoId);
    try {
      const res = await adminFetch(`/api/admin/jornadas/${jornada.id}/simulados`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ simulado_id: simuladoId }),
      });
      const result = await res.json();
      if (!result.ok) throw new Error(result.message);
      // Optimistically add to list
      if (result.jornada_simulado) {
        const bank = allSimulados.find((s) => s.id === simuladoId);
        const newEntry: JornadaSimulado = {
          ...result.jornada_simulado,
          jornada_id: jornada.id,
          created_at: new Date().toISOString(),
          simulados: bank ? { id: bank.id, title: bank.title, status: bank.status, question_count: bank.question_count } : null,
        };
        setSimulados((prev) => [...prev, newEntry]);
      }
      router.refresh();
    } catch (err) {
      setFeedback({ tone: "error", title: "Erro ao adicionar", message: err instanceof Error ? err.message : "Erro inesperado." });
    } finally {
      setAddingSimuladoId(null);
    }
  }

  async function removeSimulado(js: JornadaSimulado) {
    setRemovingId(js.id);
    try {
      const res = await adminFetch(`/api/admin/jornadas/${jornada.id}/simulados`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jornada_simulado_id: js.id }),
      });
      const result = await res.json();
      if (!result.ok) throw new Error(result.message);
      setSimulados((prev) => prev.filter((s) => s.id !== js.id));
      router.refresh();
    } catch (err) {
      setFeedback({ tone: "error", title: "Erro ao remover", message: err instanceof Error ? err.message : "Erro inesperado." });
    } finally {
      setRemovingId(null);
    }
  }

  function handleReorder(newOrder: JornadaSimulado[]) {
    setSimulados(newOrder);
    setOrderDirty(true);
  }

  const plannedCount = Number(jornada.planned_simulados_count || 0);
  const linkedCount = simulados.length;
  const hasSimuladosOverflow = plannedCount > 0 && linkedCount > plannedCount;

  return (
    <PageBackground variant="jornada">
      <PremiumLoadingOverlay show={saving} title="Salvando…" message="Aguarde um momento." />

      <PremiumModal
        open={Boolean(feedback)}
        tone={feedback?.tone || "info"}
        title={feedback?.title || ""}
        message={feedback?.message}
        onClose={() => setFeedback(null)}
      />

      <PremiumModal
        open={Boolean(releaseModeChange)}
        tone="warning"
        title="Confirmar nova modalidade de liberação"
        onClose={() => setReleaseModeChange(null)}
        actions={
          <>
            <PremiumButton variant="dark" onClick={() => setReleaseModeChange(null)} disabled={saving}>
              Cancelar
            </PremiumButton>
            <PremiumButton variant="dark-primary" icon={<CheckCircle2 size={18} />} onClick={() => saveInfo(true)} disabled={saving}>
              Confirmar alteração
            </PremiumButton>
          </>
        }
      >
        {releaseModeChange && (
          <div className="space-y-3 text-left text-sm leading-6 text-slate-300" data-release-mode-confirmation>
            <dl className="grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-2.5"><dt className="text-xs text-slate-400">Modalidade atual</dt><dd className="font-bold text-white">{RELEASE_MODE_LABELS[releaseModeChange.from]}</dd></div>
              <div className="rounded-xl border border-orange-400/30 bg-orange-500/[0.07] p-2.5"><dt className="text-xs text-slate-400">Nova modalidade</dt><dd className="font-bold text-orange-200">{RELEASE_MODE_LABELS[releaseModeChange.to]}</dd></div>
              <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-2.5"><dt className="text-xs text-slate-400">Matrículas ativas afetadas</dt><dd className="font-bold text-white">{releaseModeChange.active_enrollments}</dd></div>
              <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-2.5"><dt className="text-xs text-slate-400">Simulados que se tornam elegíveis</dt><dd className="font-bold text-white">{releaseModeChange.newly_eligible_simulados}</dd></div>
            </dl>
            <p>
              {releaseModeChange.notifications > 0
                ? `Até ${releaseModeChange.notifications} e-mail(s) "Novo simulado liberado" poderão ser enviados.`
                : "Nenhum novo e-mail de liberação é esperado com esta mudança."}
            </p>
            <p className="text-xs leading-5 text-slate-400">
              As liberações ocorrem na próxima rotina automática diária (04h, horário de Brasília), só para matrículas ativas e válidas. Nada já liberado volta a ser bloqueado; tentativas, resultados e datas programadas não mudam.
            </p>
          </div>
        )}
      </PremiumModal>

      <PageHeader
        variant="jornada"
        eyebrow="Jornadas"
        title={`Editar: ${jornada.title}`}
        action={
          <Link href={`/admin/jornadas/${jornada.id}`}>
            <PremiumButton variant="dark" icon={<ArrowLeft size={18} />}>
              Voltar
            </PremiumButton>
          </Link>
        }
      />

      {/* Tabs */}
      <div className="mb-6 flex gap-2 border-b border-white/[0.08]">
        {(["info", "simulados"] as Tab[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`flex items-center gap-2 border-b-2 px-5 py-3 text-sm font-semibold transition ${
              tab === t
                ? "border-orange-400 text-orange-300"
                : "border-transparent text-slate-500 hover:text-slate-200"
            }`}
          >
            {t === "info" ? <Settings2 size={15} /> : <Plus size={15} />}
            {t === "info" ? "Informações" : "Simulados"}
          </button>
        ))}
      </div>

      {hasSimuladosOverflow && (
        <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-red-500/30 bg-red-500/[0.08] p-4 text-red-200 sm:flex-row sm:items-start sm:gap-4">
          <Info size={20} className="mt-0.5 shrink-0 text-red-300" />
          <p className="text-sm leading-6">
            <strong>Quantidade de simulados acima do planejado:</strong> esta jornada tem {linkedCount} simulado(s) vinculado(s), mas está configurada para {plannedCount}.
            Aumente a &ldquo;Quantidade de simulados&rdquo; para {linkedCount} na aba Informações, ou remova {linkedCount - plannedCount} simulado(s) excedente(s) na aba Simulados.
          </p>
        </div>
      )}

      {/* Tab: Informações */}
      {tab === "info" && (
        <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
          <PremiumCard variant="jornada" title="Dados da Jornada" icon={<Settings2 size={18} />}>
            <div className="grid gap-5">
              <PremiumInput
                variant="jornada"
                label="Nome da jornada"
                value={form.title}
                onChange={(e: any) => setForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="Nome da jornada"
              />

              <PremiumInput
                variant="jornada"
                label="Descrição (opcional)"
                textarea
                value={form.description}
                onChange={(e: any) => setForm((p) => ({ ...p, description: e.target.value }))}
                placeholder="Descreva o objetivo da jornada…"
              />

              <div className="grid gap-3 md:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, scope_type: "general", contest_name: "" }))}
                  className={`rounded-2xl border p-4 text-left transition ${form.scope_type === "general" ? "border-blue-400/45 bg-blue-500/[0.10] text-white ring-1 ring-blue-400/20" : "border-white/[0.09] bg-white/[0.04] text-slate-300 hover:border-white/[0.16] hover:bg-white/[0.07]"}`}
                >
                  <Globe2 size={18} />
                  <p className="mt-2 font-semibold">Jornada Geral</p>
                  <p className={`mt-1 text-xs ${form.scope_type === "general" ? "text-slate-500" : "text-slate-500"}`}>Não vinculada a um concurso específico.</p>
                </button>
                <button
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, scope_type: "contest" }))}
                  className={`rounded-2xl border p-4 text-left transition ${form.scope_type === "contest" ? "border-orange-400/55 bg-orange-500/[0.12] text-orange-200 ring-1 ring-orange-400/20" : "border-white/[0.09] bg-white/[0.04] text-slate-300 hover:border-white/[0.16] hover:bg-white/[0.07]"}`}
                >
                  <Trophy size={18} />
                  <p className="mt-2 font-semibold">Concurso específico</p>
                  <p className="mt-1 text-xs text-slate-500">Vinculada a um concurso definido.</p>
                </button>
              </div>

              {form.scope_type === "contest" && (
                <PremiumInput
                  variant="jornada"
                  label="Nome do concurso"
                  icon={<Trophy size={15} />}
                  value={form.contest_name}
                  onChange={(e: any) => setForm((p) => ({ ...p, contest_name: e.target.value }))}
                  placeholder="Ex.: TJMG, GCM SP, Polícia Penal MG"
                />
              )}

              <div className="grid gap-5 md:grid-cols-3">
                <PremiumInput
                  variant="jornada"
                  label="Concurso exibido ao aluno"
                  icon={<Trophy size={15} />}
                  value={form.exam_name}
                  onChange={(e: any) => setForm((p) => ({ ...p, exam_name: e.target.value }))}
                  placeholder="Ex.: Polícia Civil de Minas Gerais"
                />
                <PremiumInput
                  variant="jornada"
                  label="Cargo exibido ao aluno"
                  icon={<Trophy size={15} />}
                  value={form.exam_position}
                  onChange={(e: any) => setForm((p) => ({ ...p, exam_position: e.target.value }))}
                  placeholder="Ex.: Investigador"
                />
                <PremiumInput
                  variant="jornada"
                  label="Banca exibida ao aluno"
                  icon={<FileText size={15} />}
                  value={form.exam_board}
                  onChange={(e: any) => setForm((p) => ({ ...p, exam_board: e.target.value }))}
                  placeholder="Ex.: FGV"
                />
              </div>

              <PremiumInput
                variant="jornada"
                label="Título da aba Dados da Jornada"
                icon={<Info size={15} />}
                value={form.welcome_title}
                onChange={(e: any) => setForm((p) => ({ ...p, welcome_title: e.target.value }))}
                placeholder="Ex.: Bem-vindo(a) à Jornada PCMG"
              />

              <PremiumInput
                variant="jornada"
                label="Mensagem de apresentação para o aluno"
                textarea
                value={form.welcome_message}
                onChange={(e: any) => setForm((p) => ({ ...p, welcome_message: e.target.value }))}
                placeholder="Explique o objetivo da Jornada, para quem ela foi criada e como o aluno deve usar esta trilha."
              />

              <div>
                <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-300"><ListChecks size={15} /> O que o aluno encontrará</p>
                <HighlightChecklist
                  values={form.journey_highlights}
                  onChange={(values) => setForm((p) => ({ ...p, journey_highlights: values }))}
                />
                <p className="mt-2 text-xs text-slate-500">Os itens selecionados aparecem automaticamente como cards na aba Dados da Jornada.</p>
              </div>

              <div className="grid gap-5 md:grid-cols-2">
                <PremiumInput
                  variant="jornada"
                  label="Estratégia recomendada"
                  textarea
                  value={form.study_strategy}
                  onChange={(e: any) => setForm((p) => ({ ...p, study_strategy: e.target.value }))}
                  placeholder="Ex.: Faça um simulado por semana, revise os comentários e acompanhe sua evolução por assunto."
                />
                <PremiumInput
                  variant="jornada"
                  label="Orientações importantes"
                  textarea
                  value={form.important_guidelines}
                  onChange={(e: any) => setForm((p) => ({ ...p, important_guidelines: e.target.value }))}
                  placeholder="Ex.: Respeite o tempo de prova, evite consultas e revise os erros após finalizar."
                />
              </div>

              <div>
                <p className="mb-3 text-sm font-semibold text-slate-300">Categoria da Jornada</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {JORNADA_CATEGORIES.map((category) => {
                    const active = form.category === category.value;
                    return (
                      <button
                        key={category.value}
                        type="button"
                        onClick={() => setForm((prev) => ({ ...prev, category: category.value }))}
                        className={`overflow-hidden rounded-2xl border text-left transition ${
                          active ? "border-orange-500 ring-2 ring-orange-400/25" : "border-white/[0.09] hover:border-white/[0.16]"
                        }`}
                      >
                        <div className="relative h-28 bg-cover bg-center" style={{ backgroundImage: `url(${category.image})` }}>
                          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/35 to-transparent" />
                          {active ? <CheckCircle2 className="absolute right-3 top-3 text-orange-400" size={22} /> : null}
                          <div className="absolute inset-x-0 bottom-0 p-3">
                            <p className="text-sm font-bold text-white">{category.label}</p>
                            <p className="mt-0.5 line-clamp-1 text-xs text-white/65">{category.description}</p>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 text-xs text-slate-500">A categoria define a imagem exibida no card da Jornada.</p>
              </div>

              <div>
                <p className="mb-3 text-sm font-semibold text-slate-300">Imagem do card</p>
                <ImageLibraryPicker images={cardImages} value={form.card_image_id} onChange={(value) => setForm((prev) => ({ ...prev, card_image_id: value }))} />
                <p className="mt-2 text-xs text-slate-500">Sem seleção, permanece o fallback visual da categoria.</p>
              </div>

              <div className="space-y-5">
                <ContextSettingsFields jornada value={form} onChange={(patch) => setForm((previous) => ({ ...previous, ...patch }))} attemptsControl={<PremiumInput variant="jornada" type="number" min={1} step={1} required value={form.max_attempts} onChange={(event: React.ChangeEvent<HTMLInputElement>) => setForm((previous) => ({ ...previous, max_attempts: Number(event.target.value) }))} />} />
                <JornadaSettingsPanel
                  icon={<CalendarRange size={17} />}
                  title="Planejamento da Jornada"
                  footer="A duração é o período total em que o aluno poderá acessar e realizar os simulados desta Jornada. O cronograma de cada aluno é calculado automaticamente a partir da entrada dele: o último simulado é liberado 7 dias antes do fim do acesso ou da data da prova, o que vier primeiro."
                >
                <div className={jornadaPanelGrid}>
                <PremiumInput
                  variant="jornada"
                  label="Duração (dias)"
                  type="number"
                  min={1}
                  step={1}
                  icon={<Clock3 size={15} />}
                  value={form.duration_days}
                  onChange={(e: any) => setForm((p) => ({ ...p, duration_days: Number(e.target.value) }))}
                />

                <PremiumInput
                  variant="jornada"
                  label="Quantidade de simulados"
                  type="number"
                  min={simulados.length || 1}
                  step={1}
                  icon={<Hash size={15} />}
                  value={form.planned_simulados_count}
                  onChange={(e: any) => setForm((p) => ({ ...p, planned_simulados_count: Number(e.target.value) }))}
                />

                <PremiumInput
                  variant="jornada"
                  label="Data da prova (opcional)"
                  type="date"
                  icon={<CalendarDays size={15} />}
                  value={form.exam_date}
                  onChange={(e: any) => setForm((p) => ({ ...p, exam_date: e.target.value }))}
                />
                </div>
                <ReleaseModeCards value={form.release_mode} onChange={(mode) => setForm((p) => ({ ...p, release_mode: mode }))} />

              {form.exam_date && (
                <div className="mt-5 rounded-2xl border border-orange-400/25 bg-orange-500/[0.08] p-4 text-sm text-orange-200">
                  <p className="font-semibold">Data efetiva de liberação</p>
                  <p className="mt-1">
                    Simulados liberados até{" "}
                    <strong>
                      {new Intl.DateTimeFormat("pt-BR").format(
                        new Date(new Date(form.exam_date + "T00:00:00").getTime() - 7 * 24 * 60 * 60 * 1000),
                      )}
                    </strong>{" "}
                    (7 dias antes da prova), ou antes, para alunos cujo acesso termina primeiro.
                  </p>
                </div>
              )}
                </JornadaSettingsPanel>
              </div>
            </div>
          </PremiumCard>

          <aside>
            <PremiumCard variant="jornada" title="Salvar" icon={<Save size={18} />}>
              <p className="mb-5 text-sm text-slate-500">
                Status atual:{" "}
                <strong className="text-white">
                  {jornada.status === "published" ? "Publicada" : jornada.status === "archived" ? "Arquivada" : "Rascunho"}
                </strong>
              </p>
              <PremiumButton full variant="dark-primary" icon={<CheckCircle2 size={18} />} onClick={() => saveInfo()} disabled={saving}>
                Salvar informações
              </PremiumButton>
            </PremiumCard>
          </aside>
        </div>
      )}

      {/* Tab: Simulados */}
      {tab === "simulados" && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_400px]">
          {/* Left: Simulados na Jornada */}
          <PremiumCard
            variant="jornada"
            title={`Simulados na Jornada (${simulados.length})`}
            description="Arraste para reordenar. Salve após reorganizar."
            icon={<Settings2 size={18} />}
            action={
              orderDirty ? (
                <PremiumButton variant="dark-primary" icon={<Save size={15} />} onClick={saveOrder} disabled={saving}>
                  Salvar ordem
                </PremiumButton>
              ) : undefined
            }
          >
            {simulados.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/[0.12] bg-white/[0.035] p-10 text-center text-sm text-slate-400">
                Nenhum simulado vinculado. Use o painel à direita para incluir.
              </div>
            ) : (
              <Reorder.Group
                axis="y"
                values={simulados}
                onReorder={handleReorder}
                className="space-y-2"
              >
                {simulados.map((js, i) => (
                  <Reorder.Item key={js.id} value={js} className="cursor-grab active:cursor-grabbing">
                    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/[0.09] bg-white/[0.035] px-4 py-3 shadow-lg shadow-black/20 hover:border-orange-400/35 hover:bg-white/[0.055]">
                      <GripVertical size={16} className="shrink-0 text-slate-500" />
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-950 text-xs font-bold text-white">
                        {i + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-white">
                          {(js.simulados as any)?.title || "Simulado sem nome"}
                        </p>
                        <p className="text-xs text-slate-500">
                          {(js.simulados as any)?.question_count ?? 0} questões
                        </p>
                      </div>
                      <div className="order-last w-full sm:order-none sm:w-[22rem] sm:shrink-0 [&_button[aria-haspopup=listbox]]:h-auto [&_button[aria-haspopup=listbox]]:min-h-12 [&_button[aria-haspopup=listbox]]:py-2.5 [&_button[aria-haspopup=listbox]>span]:whitespace-normal [&_button[aria-haspopup=listbox]>span]:text-left" onPointerDown={(event) => event.stopPropagation()}>
                        <PremiumSimpleSelect dark label="Ajuda da Coruja neste Simulado" disabled={saving} value={js.owl_help_enabled_override === null ? "inherit" : js.owl_help_enabled_override ? "enabled" : "disabled"} options={[["inherit", `Usar configuração da Jornada (${jornadaOwlLabel})`], ["enabled", "Personalizar neste Simulado"], ["disabled", "Desabilitar neste Simulado"]]} onChange={(mode) => { void saveOwlOverride(js, mode === "inherit" ? null : mode === "enabled", mode === "enabled" ? js.owl_help_limit_override ?? (jornada.owl_help_enabled ? jornada.owl_help_limit : null) ?? 1 : null); }} />
                        {js.owl_help_enabled_override === true && (
                          <div className="mt-3">
                            <label htmlFor={`owl-limit-${js.id}`} className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.16em] text-white/40">Quantidade de ajudas por tentativa</label>
                            <PremiumInput id={`owl-limit-${js.id}`} variant="jornada" type="number" min={1} step={1} disabled={saving} defaultValue={js.owl_help_limit_override ?? 1} key={js.id + ":" + js.owl_help_limit_override} onBlur={(event: React.FocusEvent<HTMLInputElement>) => { const limit = Number(event.target.value); if (limit !== js.owl_help_limit_override) void saveOwlOverride(js, true, limit); }} />
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => removeSimulado(js)}
                        disabled={removingId === js.id}
                        className="shrink-0 rounded-xl p-1.5 text-slate-500 transition hover:bg-red-500/[0.10] hover:text-red-300 disabled:opacity-50"
                        title="Remover"
                      >
                        {removingId === js.id ? (
                          <span className="text-xs">…</span>
                        ) : (
                          <Trash2 size={14} />
                        )}
                      </button>
                    </div>
                  </Reorder.Item>
                ))}
              </Reorder.Group>
            )}
          </PremiumCard>

          {/* Right: Search and add */}
          <aside>
            <PremiumCard variant="jornada" title="Incluir simulado existente" icon={<Search size={18} />}>
              <PremiumInput
                variant="jornada"
                placeholder="Buscar simulado…"
                icon={<Search size={15} />}
                value={simuladoSearch}
                onChange={(e: any) => setSimuladoSearch(e.target.value)}
                className="mb-4"
              />

              <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
                {filteredBank.length === 0 && (
                  <p className="py-6 text-center text-sm text-slate-500">Nenhum simulado encontrado.</p>
                )}
                {filteredBank.map((s) => {
                  const linked = linkedIds.has(s.id);
                  return (
                    <div
                      key={s.id}
                      className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm transition ${
                        linked
                          ? "border-emerald-400/25 bg-emerald-500/[0.08]"
                          : "border-white/[0.09] bg-white/[0.035] hover:border-orange-400/35 hover:bg-white/[0.055]"
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <p className={`truncate font-semibold ${linked ? "text-emerald-300" : "text-white"}`}>
                          {s.title}
                        </p>
                        <p className="text-xs text-slate-500">{s.question_count ?? 0} questões · {s.status}</p>
                      </div>
                      {linked ? (
                        <span className="flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/[0.12] px-3 py-1 text-xs font-semibold text-emerald-300">
                          <CheckCircle2 size={12} /> Incluído
                        </span>
                      ) : (
                        <PremiumButton
                          variant="dark"
                          icon={<Plus size={13} />}
                          disabled={addingSimuladoId === s.id}
                          onClick={() => addSimulado(s.id)}
                        >
                          {addingSimuladoId === s.id ? "…" : "Incluir"}
                        </PremiumButton>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="mt-5 border-t border-white/[0.08] pt-4">
                <Link href={`/simulados/novo`}>
                  <PremiumButton full variant="dark" icon={<Plus size={15} />}>
                    Criar novo simulado
                  </PremiumButton>
                </Link>
                <p className="mt-2 text-center text-xs text-slate-500">
                  Após criar, volte aqui para incluir na jornada.
                </p>
              </div>
            </PremiumCard>
          </aside>
        </div>
      )}
    </PageBackground>
  );
}


function HighlightChecklist({ values, onChange }: { values: string[]; onChange: (values: string[]) => void }) {
  function toggle(value: string) {
    onChange(values.includes(value) ? values.filter((item) => item !== value) : [...values, value]);
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {HIGHLIGHTS.map((item) => {
        const active = values.includes(item.value);
        return (
          <button
            key={item.value}
            type="button"
            onClick={() => toggle(item.value)}
            className={`flex items-center gap-3 rounded-2xl border px-4 py-3 text-left text-sm font-semibold transition ${
              active
                ? "border-orange-400/45 bg-orange-500/[0.12] text-orange-200"
                : "border-white/[0.09] bg-white/[0.04] text-slate-300 hover:border-white/[0.16] hover:bg-white/[0.07]"
            }`}
          >
            <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${active ? "border-orange-500 bg-orange-500 text-white" : "border-slate-600 text-slate-500"}`}>
              {active ? <CheckCircle2 size={14} /> : null}
            </span>
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
