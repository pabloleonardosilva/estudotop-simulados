"use client";

import { useMemo, useRef, useState } from "react";
import { AlertTriangle, CopyCheck, ListPlus, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import PremiumButton from "@/app/components/ui/PremiumButton";
import QuestionEditor, {
  toEditableQuestion,
  validateQuestionBeforePersist,
  type EditableQuestion,
  type Question as EditorQuestion,
  type Subject as EditorSubject,
} from "@/app/components/questions/QuestionEditor";
import { SimpleSelectDropdown } from "@/app/components/questions/QuestionFilterControls";
import QuestionTemplatePicker, { type TemplateQuestion } from "@/app/components/questions/QuestionTemplatePicker";
import { adminFetch } from "@/app/lib/supabase/adminFetch";
import { normalizeEvaluatedTopics } from "@/lib/questions/evaluated-topics";
import { bankTemplateInitialState, bankTemplatePayload, type BankTemplateInitialState } from "@/lib/questions/question-template";
import type { BankQuestion, Discipline, ExamBoard, Subject } from "../types";

// Criação de questões dentro do Simulado: a partir de um modelo ou manualmente.
// Os campos são o QuestionEditor padrão (o mesmo de Revisar e Editar questão);
// aqui ficam só a janela, a gravação no Banco e o vínculo com o Simulado.

type DraftStatus = "draft" | "pending_review" | "published";
type Draft = { localId: string; version: number; initial: EditorQuestion; status: DraftStatus; template: BankTemplateInitialState | null };

// As opções de status do Criador do Banco, menos "Arquivada": questão arquivada não pode ser vinculada.
const STATUS_OPTIONS = [
  { value: "draft", label: "Rascunho" },
  { value: "pending_review", label: "Pendente revisão" },
  { value: "published", label: "Publicada" },
];
type PersistedQuestion = { id: string; code: string | null; commentSaved: boolean; question: BankQuestion };

function newLocalId() {
  return `novo-${crypto.randomUUID()}`;
}

function blankDraft(disciplines: Discipline[], boards: ExamBoard[]): Draft {
  const localId = newLocalId();
  const initial: EditorQuestion = {
    id: localId,
    status: "published",
    question_type: "multiple_choice",
    year: new Date().getFullYear(),
    difficulty_level: 3,
    discipline_id: disciplines[0]?.id || "",
    exam_boards: boards[0] || null,
    question_alternatives: ["A", "B", "C", "D"].map((label, index) => ({ label, text: "", image_url: "", is_correct: index === 0, order_number: index + 1 })),
  };
  return { localId, version: 0, initial, status: "published", template: null };
}

// Regra do Banco de Questões (lib/questions/question-template.ts), só convertida
// para o formato do editor. Aqui não há regra própria de clonagem.
function draftFromTemplate(question: TemplateQuestion, boards: ExamBoard[], previous?: Draft): Draft {
  const localId = previous?.localId || newLocalId();
  const template = bankTemplateInitialState(question, boards)!;
  return {
    localId,
    version: previous ? previous.version + 1 : 0,
    status: template.status,
    template,
    initial: {
      id: localId,
      status: template.status,
      statement: template.statement,
      question_type: template.questionType,
      year: Number(template.year),
      orgao: template.orgao,
      difficulty_level: template.difficulty,
      evaluated_topics: template.evaluatedTopics,
      image_url: template.imageUrl,
      explanation_text: template.explanation,
      discipline_id: template.disciplineId,
      subjects: question.subjects,
      question_subjects: question.question_subjects as EditorQuestion["question_subjects"],
      exam_boards: boards.find((board) => board.id === template.boardId) || null,
      question_alternatives: template.alternatives.map((alternative, index) => ({ ...alternative, order_number: index + 1 })),
    },
  };
}

function validateNewQuestion(value: EditableQuestion) {
  const error = validateQuestionBeforePersist(value);
  if (error) return error;
  return value.year ? null : "Informe o ano da questão.";
}

export default function SimuladoQuestionComposer({
  template,
  disciplines,
  subjects,
  boards,
  modelQuestions,
  linkQuestions,
  onSavedToBank,
  onLinked,
  onClose,
}: {
  // Presente: criar a partir de modelo (uma questão). Ausente: criação manual.
  template?: TemplateQuestion | null;
  disciplines: Discipline[];
  subjects: Subject[];
  boards: ExamBoard[];
  modelQuestions: TemplateQuestion[];
  // Vincula ao Simulado e só resolve com a confirmação do servidor.
  linkQuestions: (questions: BankQuestion[]) => Promise<void>;
  onSavedToBank: (question: BankQuestion) => void;
  onLinked: (questions: BankQuestion[], warning: string | null) => void;
  onClose: () => void;
}) {
  const isTemplateMode = Boolean(template);
  const [drafts, setDrafts] = useState<Draft[]>(() => [template ? draftFromTemplate(template, boards) : blankDraft(disciplines, boards)]);
  const [persisted, setPersisted] = useState<Record<string, PersistedQuestion>>({});
  const [pickerDraftId, setPickerDraftId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const valuesRef = useRef<Record<string, EditableQuestion>>({});
  const savingRef = useRef(false);
  const bodyRef = useRef<HTMLDivElement>(null);

  // O editor padrão exige disciplina no Assunto; o catálogo permite nulo.
  const editorSubjects = useMemo(
    () => subjects.filter((subject): subject is EditorSubject => Boolean(subject.discipline_id)),
    [subjects],
  );
  const persistedCount = Object.keys(persisted).length;

  function currentValue(draft: Draft) {
    return valuesRef.current[draft.localId] || toEditableQuestion(draft.initial);
  }

  function isEdited(draft: Draft) {
    return !persisted[draft.localId] && JSON.stringify(currentValue(draft)) !== JSON.stringify(toEditableQuestion(draft.initial));
  }

  function showError(message: string) {
    setError(message);
    bodyRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }

  function requestClose() {
    if (savingRef.current) return;
    if (persistedCount > 0) {
      if (!window.confirm("A questão já foi salva no Banco, mas ainda não está neste simulado. Fechar mesmo assim? Ela continuará disponível no Banco de Questões.")) return;
    } else if (drafts.some(isEdited) && !window.confirm("Descartar o conteúdo ainda não salvo?")) {
      return;
    }
    onClose();
  }

  function removeDraft(draft: Draft) {
    if (drafts.length === 1 || persisted[draft.localId]) return;
    if (isEdited(draft) && !window.confirm("Descartar o conteúdo desta questão ainda não salva?")) return;
    delete valuesRef.current[draft.localId];
    setDrafts((current) => current.filter((item) => item.localId !== draft.localId));
  }

  function applyTemplate(question: TemplateQuestion) {
    const target = drafts.find((draft) => draft.localId === pickerDraftId);
    setPickerDraftId(null);
    if (!target) return;
    if (isEdited(target) && !window.confirm("Substituir o conteúdo desta questão pelo modelo escolhido?")) return;
    delete valuesRef.current[target.localId];
    setDrafts((current) => current.map((draft) => draft.localId === target.localId ? draftFromTemplate(question, boards, draft) : draft));
  }

  function toBankQuestion(id: string, code: string | null, value: EditableQuestion, draft: Draft): BankQuestion {
    const discipline = disciplines.find((item) => item.id === value.discipline_id) || null;
    const linkedSubjects = value.subject_ids
      .map((subjectId) => subjects.find((subject) => subject.id === subjectId))
      .filter((subject): subject is Subject => Boolean(subject))
      .map((subject) => ({ ...subject, disciplines: discipline }));
    return {
      id,
      code,
      statement: value.statement,
      explanation_text: value.explanation_text,
      evaluated_topics: normalizeEvaluatedTopics(value.evaluated_topics),
      status: draft.status,
      inspiration_board_id: draft.template ? bankTemplatePayload(draft.template, value.exam_board_id, boards).inspiration_board_id : null,
      difficulty_level: value.difficulty_level,
      year: Number(value.year),
      orgao: value.orgao.trim() || null,
      image_url: value.image_url || null,
      question_type: value.question_type,
      exam_boards: boards.find((board) => board.id === value.exam_board_id) || null,
      discipline_id: value.discipline_id,
      discipline,
      subjects: linkedSubjects[0] || null,
      question_subjects: linkedSubjects.map((subject) => ({ subjects: subject })),
      question_alternatives: value.alternatives.map((alternative, index) => ({
        id: `${id}-${alternative.label}`,
        label: alternative.label || "",
        text: alternative.text || "",
        image_url: alternative.image_url || null,
        is_correct: Boolean(alternative.is_correct),
        order_number: index + 1,
      })),
    };
  }

  // Mesma trava do Criador do Banco: ele consulta o verificador e não deixa
  // salvar enquanto houver duplicata. Se a consulta falhar, vale a regra do POST.
  async function hasBlockingDuplicate(value: EditableQuestion) {
    if (value.statement.trim().length < 40) return false;
    try {
      const response = await adminFetch("/api/admin/questions/check-duplicate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ statement: value.statement, alternatives: value.alternatives, exam_board_id: value.exam_board_id }),
      });
      const result = await response.json();
      return Boolean(result.ok && result.possibleDuplicate);
    } catch {
      return false;
    }
  }

  async function createQuestion(draft: Draft, value: EditableQuestion): Promise<PersistedQuestion> {
    if (draft.template && await hasBlockingDuplicate(value)) {
      throw new Error("Questão duplicada: já existe uma questão muito semelhante nesta banca. Altere o enunciado ou as alternativas antes de salvar.");
    }
    const response = await adminFetch("/api/admin/questions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question_type: value.question_type,
        discipline_id: value.discipline_id,
        subject_id: value.subject_ids[0] || null,
        subject_ids: value.subject_ids,
        exam_board_id: value.exam_board_id,
        statement: value.statement,
        image_url: value.image_url,
        explanation_text: value.explanation_text,
        year: Number(value.year),
        orgao: value.orgao.trim() || null,
        difficulty_level: value.difficulty_level,
        status: draft.status,
        evaluated_topics: normalizeEvaluatedTopics(value.evaluated_topics),
        alternatives: value.alternatives.map(({ label, text, image_url, is_correct }) => ({ label, text, image_url, is_correct })),
        source_origin: "simulado_admin",
        is_in_question_bank: true,
        ...(draft.template ? bankTemplatePayload(draft.template, value.exam_board_id, boards) : {}),
      }),
    });
    const result = await response.json();
    if (!response.ok || !result.ok || !result.questionId) throw new Error(result.message || "Erro ao salvar questão.");
    return { id: result.questionId, code: result.questionCode || null, commentSaved: false, question: toBankQuestion(result.questionId, result.questionCode || null, value, draft) };
  }

  async function saveComment(questionId: string, comment: string) {
    try {
      const response = await adminFetch("/api/admin/questions/review-comment", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: questionId, review_comment: comment }),
      });
      const result = await response.json();
      return Boolean(response.ok && result.ok);
    } catch {
      return false;
    }
  }

  async function saveAndLink() {
    if (savingRef.current) return;
    setError("");
    const prefix = (index: number) => (drafts.length > 1 ? `Questão ${index + 1}: ` : "");

    for (const [index, draft] of drafts.entries()) {
      if (persisted[draft.localId]) continue;
      const invalid = validateNewQuestion(currentValue(draft));
      if (invalid) { showError(`${prefix(index)}${invalid}`); return; }
    }

    savingRef.current = true;
    setSaving(true);
    // O que já foi gravado fica registrado por rascunho: tentar de novo nunca
    // recria uma questão que já está no Banco.
    const saved = { ...persisted };
    let commentFailures = 0;
    try {
      for (const [index, draft] of drafts.entries()) {
        const value = currentValue(draft);
        if (!saved[draft.localId]) {
          try {
            saved[draft.localId] = await createQuestion(draft, value);
          } catch (caught) {
            throw new Error(`${prefix(index)}${caught instanceof Error ? caught.message : "Erro ao salvar questão."}`);
          }
          setPersisted({ ...saved });
          onSavedToBank(saved[draft.localId].question);
        }
        const entry = saved[draft.localId];
        if (!entry.commentSaved) {
          const changed = value.review_comment !== toEditableQuestion(draft.initial).review_comment;
          const commentSaved = !changed || await saveComment(entry.id, value.review_comment);
          if (!commentSaved) commentFailures += 1;
          saved[draft.localId] = { ...entry, commentSaved };
          setPersisted({ ...saved });
        }
      }

      const questions = drafts.map((draft) => saved[draft.localId].question);
      try {
        await linkQuestions(questions);
      } catch (caught) {
        const codes = questions.map((question) => question.code).filter(Boolean).join(", ");
        const reason = caught instanceof Error ? caught.message : "Erro ao vincular.";
        throw new Error(`${questions.length > 1 ? "As questões já foram salvas" : "A questão já foi salva"} no Banco${codes ? ` (${codes})` : ""}, mas o vínculo com o simulado falhou: ${reason} Tente novamente: nada será criado em duplicidade.`);
      }
      onLinked(questions, commentFailures > 0 ? "O comentário interno não foi salvo. Edite a questão para incluí-lo." : null);
    } catch (caught) {
      showError(caught instanceof Error ? caught.message : "Não foi possível adicionar a questão.");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  const allPersisted = drafts.every((draft) => persisted[draft.localId]);
  const title = isTemplateMode ? "Criar questão a partir de modelo" : "Criar questões manualmente";
  const subtitle = isTemplateMode
    ? "Crie uma nova questão utilizando a questão selecionada como referência."
    : "Monte uma ou várias questões. Todas serão salvas no Banco e vinculadas ao simulado.";

  return (
    <>
      <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-950/75 p-2 font-sans backdrop-blur-md sm:p-4">
        <div role="dialog" aria-modal="true" aria-labelledby="simulado-question-composer-title" className="et-admin-dark-panel relative flex max-h-[calc(100dvh-1rem)] w-full max-w-7xl flex-col overflow-hidden text-white sm:max-h-[calc(100dvh-2rem)]">
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-1 bg-gradient-to-r from-orange-600 via-amber-400 to-yellow-300" />
          <header className="flex shrink-0 items-start justify-between gap-4 border-b border-white/[0.07] px-4 py-4 sm:px-6">
            <div className="flex min-w-0 items-start gap-4">
              <div className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-orange-400/25 bg-orange-500/15 text-orange-300 sm:flex">
                {isTemplateMode ? <CopyCheck size={22} /> : <Pencil size={22} />}
              </div>
              <div className="min-w-0">
                <h2 id="simulado-question-composer-title" className="text-xl font-semibold tracking-tight text-white">{title}</h2>
                <p className="mt-1 text-sm text-white/50">{subtitle}</p>
                {template?.code && <p className="mt-1 text-xs font-semibold text-orange-300">Modelo: {template.code} · a questão original não será alterada.</p>}
              </div>
            </div>
            <button type="button" onClick={requestClose} disabled={saving} aria-label="Fechar" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-400 transition hover:bg-white/10 hover:text-white disabled:opacity-40">
              <X size={18} />
            </button>
          </header>

          <div ref={bodyRef} className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-3 py-4 sm:px-6 sm:py-5">
            {error && (
              <div role="alert" className="flex items-start gap-3 rounded-2xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-200">
                <AlertTriangle size={17} className="mt-0.5 shrink-0" /> <span>{error}</span>
              </div>
            )}
            {drafts.map((draft, index) => {
              const entry = persisted[draft.localId];
              const inspiration = boards.find((board) => board.id === draft.template?.inspirationBoardId);
              return (
                <div key={`${draft.localId}-${draft.version}`} className="space-y-3">
                {draft.template && (
                  <div inert={saving || Boolean(entry)} className="relative z-20 flex flex-col gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.03] p-3 sm:flex-row sm:items-end sm:justify-between">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                      {draft.template.estudoTopFound ? (
                        <span className="rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1 text-emerald-200">Banca Estudo TOP e ano atual aplicados</span>
                      ) : (
                        <span className="rounded-full border border-amber-300/25 bg-amber-400/10 px-3 py-1 text-amber-200">Banca Estudo TOP não encontrada: selecione a banca antes de salvar</span>
                      )}
                      {inspiration && <span className="rounded-full border border-violet-500/25 bg-violet-500/10 px-3 py-1 text-violet-300">Inspirada na banca {inspiration.name}</span>}
                    </div>
                    <div className="w-full shrink-0 sm:w-56">
                      <SimpleSelectDropdown
                        label="Status"
                        value={draft.status}
                        options={STATUS_OPTIONS}
                        onChange={(status) => setDrafts((current) => current.map((item) => item.localId === draft.localId ? { ...item, status: status as DraftStatus } : item))}
                      />
                    </div>
                  </div>
                )}
                <QuestionEditor
                  initialQuestion={draft.initial}
                  disciplines={disciplines}
                  subjects={editorSubjects}
                  boards={boards}
                  storageKey="estudotop:draft:simulados:criacao-questao"
                  onError={showError}
                  onSaved={() => setError("")}
                  creation={{
                    label: entry ? `Salva no Banco${entry.code ? ` · ${entry.code}` : ""}` : isTemplateMode ? "Nova questão" : `Questão ${index + 1}`,
                    onChange: (value) => { valuesRef.current[draft.localId] = value; },
                    locked: saving || Boolean(entry),
                    actions: isTemplateMode || entry ? null : (
                      <div className="flex flex-wrap items-center gap-2">
                        <button type="button" onClick={() => setPickerDraftId(draft.localId)} className="inline-flex items-center gap-2 rounded-xl border border-white/[0.09] bg-white/[0.05] px-3 py-2 text-xs font-semibold text-white/60 transition hover:border-orange-400/30 hover:bg-orange-400/[0.08] hover:text-orange-300">
                          <CopyCheck size={14} /> Usar modelo
                        </button>
                        {drafts.length > 1 && (
                          <button type="button" onClick={() => removeDraft(draft)} className="inline-flex items-center gap-2 rounded-xl border border-red-400/25 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-300 transition hover:border-red-400/40 hover:bg-red-500/15">
                            <Trash2 size={14} /> Remover questão
                          </button>
                        )}
                      </div>
                    ),
                  }}
                />
                </div>
              );
            })}
          </div>

          <footer className="flex shrink-0 flex-col gap-3 border-t border-white/[0.07] bg-black/20 px-4 py-4 sm:flex-row sm:items-center sm:justify-end sm:px-6">
            {!isTemplateMode && (
              <PremiumButton
                variant="dark"
                className="sm:mr-auto"
                icon={<Plus size={16} />}
                disabled={saving}
                onClick={() => setDrafts((current) => [...current, blankDraft(disciplines, boards)])}
              >
                Criar mais uma questão
              </PremiumButton>
            )}
            <PremiumButton variant="dark" onClick={requestClose} disabled={saving}>Cancelar</PremiumButton>
            <PremiumButton
              variant="dark-primary"
              icon={saving ? <Loader2 size={17} className="animate-spin" /> : <ListPlus size={17} />}
              onClick={() => { void saveAndLink(); }}
              disabled={saving}
            >
              {saving ? "Salvando..." : allPersisted ? "Tentar vincular novamente" : "Salvar e adicionar ao Simulado"}
            </PremiumButton>
          </footer>
        </div>
      </div>
      <QuestionTemplatePicker
        dark
        open={pickerDraftId !== null}
        questions={modelQuestions}
        disciplines={disciplines}
        subjects={subjects}
        boards={boards}
        onClose={() => setPickerDraftId(null)}
        onSelect={applyTemplate}
      />
    </>
  );
}
