// Seleção de questões do Simulado (/simulados/[id]/editar): regras puras, sem
// React. O casamento dos filtros é o mesmo do Banco (questionMatchesFilters);
// aqui ficam só os filtros próprios desta tela e a exclusão das já vinculadas.

import {
  buildTopicIdsByQuestion,
  questionMatchesFilters,
  topicInFilterScope,
  type FilterableQuestion,
  type MatchFilterOptions,
  type TopicFilterOption,
} from "@/lib/questions/question-filters";
import { extractQuestionSubjects, getQuestionDisciplineIds } from "@/lib/questions/question-subjects";

export const PICKER_QUESTIONS_PER_PAGE = 40;

export type SimuladoPickerFilters = {
  search: string;
  disciplineId: string;
  subjectIds: string[];
  topicIds: string[];
  boardIds: string[];
  inspirationBoardIds: string[];
  orgaos: string[];
  difficultyLevels: string[];
  yearFilters: string[];
  questionType: string;
  missingTopics: boolean;
  excludeJornadaId: string;
};

export const EMPTY_PICKER_FILTERS: SimuladoPickerFilters = {
  search: "",
  disciplineId: "",
  subjectIds: [],
  topicIds: [],
  boardIds: [],
  inspirationBoardIds: [],
  orgaos: [],
  difficultyLevels: [],
  yearFilters: [],
  questionType: "",
  missingTopics: false,
  excludeJornadaId: "",
};

export function hasActivePickerFilters(filters: SimuladoPickerFilters) {
  return Object.values(filters).some((value) =>
    typeof value === "string" ? value.trim() !== "" : Array.isArray(value) ? value.length > 0 : value,
  );
}

export function findEstudoTopBoardId(boards: { id: string; name: string }[]) {
  return boards.find((board) => /estudo\s*top/i.test(board.name || ""))?.id || "";
}

// Mesmas dependências entre filtros do Banco: trocar a Disciplina limpa Assuntos
// e Tópicos; tópico fora do escopo atual sai da seleção; Inspiração só vale com
// a banca Estudo TOP selecionada.
export function applyPickerFilterPatch(
  current: SimuladoPickerFilters,
  patch: Partial<SimuladoPickerFilters>,
  context: { topics: TopicFilterOption[]; estudoTopBoardId: string },
): SimuladoPickerFilters {
  const next = { ...current, ...patch };
  if (patch.disciplineId !== undefined && patch.disciplineId !== current.disciplineId) {
    next.subjectIds = [];
    next.topicIds = [];
  }
  if (next.topicIds.length > 0) {
    const validIds = new Set(
      context.topics.filter((topic) => topicInFilterScope(topic, next.disciplineId, next.subjectIds)).map((topic) => topic.id),
    );
    next.topicIds = next.topicIds.filter((id) => validIds.has(id));
  }
  if (!context.estudoTopBoardId || !next.boardIds.includes(context.estudoTopBoardId)) next.inspirationBoardIds = [];
  return next;
}

export type PickerQuestion = FilterableQuestion & { question_type?: string | null };

export type PickerCounts = {
  disciplines: Record<string, number>;
  subjects: Record<string, number>;
  topics: Record<string, number>;
  boards: Record<string, number>;
  inspirationBoards: Record<string, number>;
  orgaos: Record<string, number>;
  years: Record<string, number>;
  difficulties: Record<string, number>;
};

// As já vinculadas saem antes de tudo: não entram na lista, nos contadores nem
// na paginação. Cada contador considera todos os filtros, menos o próprio.
export function buildPickerResults<T extends PickerQuestion>({
  questions,
  linkedQuestionIds,
  topics,
  filters,
  jornadaQuestionIds,
  isTrueFalse,
}: {
  questions: T[];
  linkedQuestionIds: Set<string>;
  topics: TopicFilterOption[];
  filters: SimuladoPickerFilters;
  jornadaQuestionIds: Record<string, string[]>;
  isTrueFalse: (question: T) => boolean;
}) {
  const topicIdsByQuestion = buildTopicIdsByQuestion(questions, topics);
  const excluded = new Set(filters.excludeJornadaId ? jornadaQuestionIds[filters.excludeJornadaId] || [] : []);
  const term = filters.search.toLowerCase().trim();
  const available = questions.filter((question) => !linkedQuestionIds.has(question.id));

  // Critérios que nenhum contador ignora, avaliados uma única vez.
  const base = available.filter((question) =>
    !excluded.has(question.id) &&
    (!filters.questionType || (isTrueFalse(question) ? "true_false" : "multiple_choice") === filters.questionType) &&
    questionMatchesFilters(question, { term, missingTopics: filters.missingTopics }),
  );

  const criteria: MatchFilterOptions = {
    disciplineId: filters.disciplineId,
    subjectIds: filters.subjectIds,
    topicIds: filters.topicIds,
    topicIdsByQuestion,
    boardIds: filters.boardIds,
    inspirationBoardIds: filters.inspirationBoardIds,
    orgaos: filters.orgaos,
    difficultyLevels: filters.difficultyLevels,
    yearFilters: filters.yearFilters,
  };

  function count(ignored: keyof MatchFilterOptions, idsOf: (question: T) => string[]) {
    const options = { ...criteria, [ignored]: undefined };
    const counts: Record<string, number> = {};
    base.forEach((question) => {
      if (!questionMatchesFilters(question, options)) return;
      idsOf(question).filter(Boolean).forEach((id) => { counts[id] = (counts[id] || 0) + 1; });
    });
    return counts;
  }

  const counts: PickerCounts = {
    disciplines: count("disciplineId", (question) => getQuestionDisciplineIds(question)),
    subjects: count("subjectIds", (question) => extractQuestionSubjects(question).map((subject) => subject.id || "")),
    topics: count("topicIds", (question) => topicIdsByQuestion.get(question.id) || []),
    boards: count("boardIds", (question) => [question.exam_boards?.id || ""]),
    inspirationBoards: count("inspirationBoardIds", (question) => [question.inspiration_board?.id || question.inspiration_board_id || ""]),
    orgaos: count("orgaos", (question) => [(question.orgao || "").trim()]),
    years: count("yearFilters", (question) => [String(question.year || "")]),
    difficulties: count("difficultyLevels", (question) => [String(question.difficulty_level || "")]),
  };

  return {
    availableCount: available.length,
    filtered: base.filter((question) => questionMatchesFilters(question, criteria)),
    counts,
  };
}

export function paginatePickerQuestions<T>(questions: T[], page: number) {
  const totalPages = Math.max(1, Math.ceil(questions.length / PICKER_QUESTIONS_PER_PAGE));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * PICKER_QUESTIONS_PER_PAGE;
  return { totalPages, page: safePage, start, items: questions.slice(start, start + PICKER_QUESTIONS_PER_PAGE) };
}
