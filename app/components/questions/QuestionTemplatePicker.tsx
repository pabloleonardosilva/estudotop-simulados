"use client";

import { useMemo, useState, type ChangeEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, FileQuestion, Search, X } from "lucide-react";
import PremiumButton from "../ui/PremiumButton";
import PremiumInput from "../ui/PremiumInput";
import SearchableSelect from "../ui/SearchableSelect";
import PremiumSimpleSelect from "../ui/PremiumSimpleSelect";
import { richTextToPlainText } from "@/lib/utils/rich-text";
import { getTemplateDisciplineId, getTemplateSubjectIds } from "@/lib/questions/question-template";
import { difficultyStars } from "@/lib/utils/difficulty-stars";
import PremiumDifficultyStars from "@/app/components/questions/PremiumDifficultyStars";

export type TemplateAlternative = {
  id?: string;
  label?: string | null;
  text?: string | null;
  image_url?: string | null;
  is_correct?: boolean | null;
  order_number?: number | null;
};

export type TemplateQuestion = {
  id: string;
  code?: string | null;
  statement?: string | null;
  status?: string | null;
  question_type?: string | null;
  year?: number | null;
  difficulty_level?: number | null;
  image_url?: string | null;
  orgao?: string | null;
  inspiration_board_id?: string | null;
  explanation_text?: string | null;
  subject_id?: string | null;
  discipline_id?: string | null;
  evaluated_topics?: string[] | null;
  exam_board_id?: string | null;
  subjects?: {
    id: string;
    name: string;
    discipline_id?: string | null;
    disciplines?: { id: string; name: string } | null;
  } | null;
  question_subjects?: {
    subjects?: {
      id: string;
      name: string;
      discipline_id?: string | null;
      disciplines?: { id: string; name: string } | null;
    } | null;
  }[];
  exam_boards?: { id: string; name: string } | null;
  question_alternatives?: TemplateAlternative[];
};

type Option = { id: string; name: string; discipline_id?: string | null };

export default function QuestionTemplatePicker({
  open,
  questions,
  disciplines,
  subjects,
  boards,
  dark = false,
  onClose,
  onSelect,
}: {
  open: boolean;
  questions: TemplateQuestion[];
  disciplines: Option[];
  subjects: Option[];
  boards: Option[];
  dark?: boolean;
  onClose: () => void;
  onSelect: (question: TemplateQuestion) => void;
}) {
  const [search, setSearch] = useState("");
  const [disciplineId, setDisciplineId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [boardId, setBoardId] = useState("");
  const [year, setYear] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [selectedId, setSelectedId] = useState("");

  const filteredSubjects = useMemo(
    () => (disciplineId ? subjects.filter((subject) => subject.discipline_id === disciplineId) : subjects),
    [subjects, disciplineId],
  );

  const filteredQuestions = useMemo(() => {
    const term = normalize(search);

    return questions
      .filter((question) => {
        const subjectIds = getSubjectIds(question);
        const questionDisciplineIds = getDisciplineIds(question);
        const text = normalize([
          question.code,
          question.statement,
          question.exam_boards?.name,
          question.subjects?.name,
          ...(question.question_subjects || []).map((item) => item.subjects?.name),
        ].filter(Boolean).join(" "));

        return (
          question.status === "published" &&
          (!term || text.includes(term)) &&
          (!disciplineId || questionDisciplineIds.includes(disciplineId)) &&
          (!subjectId || subjectIds.includes(subjectId)) &&
          (!boardId || question.exam_boards?.id === boardId || question.exam_board_id === boardId) &&
          (!year || String(question.year || "") === year) &&
          (!difficulty || String(question.difficulty_level || "") === difficulty)
        );
      })
      .slice(0, 120);
  }, [questions, search, disciplineId, subjectId, boardId, year, difficulty]);

  const selectedQuestion = filteredQuestions.find((question) => question.id === selectedId) || null;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className={dark ? "fixed inset-0 z-[10001] flex items-center justify-center bg-slate-950/75 px-4 backdrop-blur-md" : "fixed inset-0 z-[10000] flex items-center justify-center bg-slate-950/60 px-4 backdrop-blur-sm"}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className={dark ? "et-admin-dark-panel flex max-h-[92vh] w-full max-w-6xl flex-col p-6 text-white" : "flex max-h-[92vh] w-full max-w-6xl flex-col rounded-[2rem] border border-white/60 bg-white p-6 shadow-2xl shadow-slate-950/25"}
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-5 flex items-start justify-between gap-4">
              <div className="flex items-start gap-4">
                <div className={dark ? "flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-orange-400/25 bg-orange-500/15 text-orange-300" : "flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-950 text-amber-300"}>
                  <FileQuestion size={22} />
                </div>
                <div>
                  <h2 className={dark ? "text-2xl font-semibold text-white" : "text-2xl font-semibold text-slate-950"}>Usar questão como modelo</h2>
                  <p className={dark ? "mt-1 text-sm text-white/50" : "mt-1 text-sm text-slate-500"}>Escolha uma questão publicada para criar uma nova, sem alterar a original.</p>
                </div>
              </div>
              <button type="button" onClick={onClose} className={dark ? "rounded-xl p-2 text-slate-400 transition hover:bg-white/10 hover:text-white" : "rounded-xl p-2 text-slate-400 hover:bg-slate-100"}>
                <X size={18} />
              </button>
            </div>

            <div className={dark ? "grid gap-3 border-y border-white/[0.07] py-4 sm:grid-cols-2 lg:grid-cols-6" : "grid gap-3 border-y border-slate-100 py-4 lg:grid-cols-6"}>
              <PremiumInput variant={dark ? "jornada" : "light"} label="Texto" value={search} icon={<Search size={15} />} onChange={(event: ChangeEvent<HTMLInputElement>) => setSearch(event.target.value)} placeholder="Codigo ou enunciado" />
              <SearchableSelect
                dark={dark}
                label="Disciplina"
                value={disciplineId}
                onChange={(value) => { setDisciplineId(value); setSubjectId(""); }}
                options={disciplines.map((discipline) => ({ value: discipline.id, label: discipline.name }))}
                placeholder="Todas"
              />
              <SearchableSelect
                dark={dark}
                label="Assunto"
                value={subjectId}
                onChange={setSubjectId}
                options={filteredSubjects.map((subject) => ({ value: subject.id, label: subject.name }))}
                placeholder="Todos"
              />
              <SearchableSelect
                dark={dark}
                label="Banca"
                value={boardId}
                onChange={setBoardId}
                options={boards.map((board) => ({ value: board.id, label: board.name }))}
                placeholder="Todas"
              />
              <PremiumInput variant={dark ? "jornada" : "light"} label="Ano" value={year} inputMode="numeric" onChange={(event: ChangeEvent<HTMLInputElement>) => setYear(event.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="Ex.: 2023" />
              <PremiumSimpleSelect
                dark={dark}
                label="Dificuldade"
                value={difficulty}
                onChange={setDifficulty}
                options={[["", "Todas"], ...[1, 2, 3, 4, 5].map((level) => [String(level), difficultyStars(level)] as [string, string])]}
              />
            </div>

            <div className="mt-4 min-h-0 flex-1 overflow-y-auto pr-1">
              <div className="grid gap-3">
                {filteredQuestions.length === 0 && (
                  <div className={dark ? "rounded-2xl border border-dashed border-white/[0.12] bg-white/[0.035] p-8 text-center" : "rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center"}>
                    <FileQuestion className={dark ? "mx-auto mb-3 text-white/35" : "mx-auto mb-3 text-slate-400"} size={34} />
                    <p className={dark ? "font-semibold text-white" : "font-semibold text-slate-900"}>Nenhuma questão publicada encontrada</p>
                    <p className={dark ? "mt-1 text-sm text-white/50" : "mt-1 text-sm text-slate-500"}>Ajuste os filtros para buscar outro modelo.</p>
                  </div>
                )}

                {filteredQuestions.map((question) => {
                  const selected = selectedId === question.id;
                  return (
                    <button
                      type="button"
                      key={question.id}
                      onClick={() => setSelectedId(question.id)}
                      className={`rounded-2xl border p-4 text-left transition ${dark ? (selected ? "border-orange-400/45 bg-orange-500/[0.09] ring-1 ring-orange-300/25" : "border-white/[0.07] bg-white/[0.03] hover:border-white/[0.14]") : selected ? "border-orange-300 bg-orange-50 ring-4 ring-orange-100" : "border-slate-200 bg-white hover:border-orange-200"}`}
                    >
                      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs font-semibold">
                        <span className={dark ? "rounded-full bg-white px-3 py-1 text-slate-950" : "rounded-full bg-slate-950 px-3 py-1 text-white"}>{question.code || "Sem codigo"}</span>
                        <span className={dark ? "rounded-full border border-white/[0.08] bg-white/[0.04] px-3 py-1 text-white/60" : "rounded-full border border-slate-200 bg-white px-3 py-1 text-slate-600"}>{question.exam_boards?.name || "Sem banca"}</span>
                        <span className={dark ? "rounded-full border border-white/[0.08] bg-white/[0.04] px-3 py-1 text-white/60" : "rounded-full border border-slate-200 bg-white px-3 py-1 text-slate-600"}>{[disciplines.find((discipline) => discipline.id === getTemplateDisciplineId(question))?.name || question.subjects?.disciplines?.name || "Sem disciplina", question.subjects?.name].filter(Boolean).join(" / ")}</span>
                        <PremiumDifficultyStars value={question.difficulty_level} compact />
                        <span className={dark ? "rounded-full border border-white/[0.08] bg-white/[0.04] px-3 py-1 text-white/60" : "rounded-full border border-slate-200 bg-white px-3 py-1 text-slate-600"}>{question.year || "Sem ano"}</span>
                      </div>
                      <p className={dark ? "line-clamp-3 text-sm leading-6 text-white/75" : "line-clamp-3 text-sm leading-6 text-slate-700"}>{richTextToPlainText(question.statement || "")}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className={dark ? "mt-5 flex flex-col-reverse gap-3 border-t border-white/[0.07] pt-5 sm:flex-row sm:justify-end" : "mt-5 flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end"}>
              <PremiumButton variant={dark ? "dark" : "secondary"} onClick={onClose}>Cancelar</PremiumButton>
              <PremiumButton
                variant={dark ? "dark-primary" : "primary"}
                disabled={!selectedQuestion}
                icon={<CheckCircle2 size={18} />}
                onClick={() => {
                  if (selectedQuestion) onSelect(selectedQuestion);
                }}
              >
                Usar como modelo
              </PremiumButton>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function getSubjectIds(question: TemplateQuestion) {
  return getTemplateSubjectIds(question);
}

function getDisciplineIds(question: TemplateQuestion) {
  return Array.from(new Set([
    getTemplateDisciplineId(question),
    question.subjects?.discipline_id || "",
    ...(question.question_subjects || []).map((item) => item.subjects?.discipline_id || item.subjects?.disciplines?.id || ""),
  ].filter(Boolean)));
}

function normalize(value: string) {
  return (value || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}
