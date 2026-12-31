// Regras de filtro das listagens de questões do Banco (/questoes) e da seleção
// de questões do Simulado (/simulados/[id]/editar). Funções puras, sem React:
// as duas telas chamam o mesmo predicado, então os mesmos critérios produzem o
// mesmo resultado nas duas.

import { extractQuestionSubjects, getQuestionDisciplineIds } from "@/lib/questions/question-subjects";
import { hasEvaluatedTopics } from "@/lib/questions/evaluated-topics";
import { bankStatusMatches } from "@/lib/questions/status-filter";
import { normalizeTopicComparableName } from "@/lib/utils/text";

export type TopicFilterOption = { id: string; name: string; subject_id: string | null; discipline_id: string };

type SubjectRelation = {
  id?: string;
  name?: string;
  discipline_id?: string | null;
  disciplines?: { id?: string; name?: string } | null;
};

export type FilterableQuestion = {
  id: string;
  code?: string | null;
  question_code?: string | null;
  public_code?: string | null;
  title?: string | null;
  name?: string | null;
  orgao?: string | null;
  statement?: string | null;
  status?: string | null;
  year?: number | null;
  difficulty_level?: number | null;
  evaluated_topics?: string[] | null;
  discipline_id?: string | null;
  subjects?: SubjectRelation | null;
  question_subjects?: Array<{ subjects?: SubjectRelation | null }> | null;
  exam_boards?: { id: string; name?: string | null } | null;
  inspiration_board?: { id: string } | null;
  inspiration_board_id?: string | null;
  question_alternatives?: Array<{ text?: string | null }> | null;
  simulado_questions?: Array<{ id?: string; status?: string | null }> | null;
};

export type MatchFilterOptions = {
  term?: string;
  disciplineId?: string;
  subjectIds?: string[];
  topicIds?: string[];
  boardIds?: string[];
  inspirationBoardIds?: string[];
  orgaos?: string[];
  difficultyLevels?: string[];
  // Filtro de Status (multisseleção, OU); vazio = Todos.
  status?: string[];
  yearFilters?: string[];
  missingTopics?: boolean;
  topicIdsByQuestion?: Map<string, string[]>;
};

// Com Assunto(s): tópicos desses Assuntos. Só com Disciplina: tópicos diretos dela.
export function topicInFilterScope(topic: TopicFilterOption, disciplineId: string, subjectIds: string[]) {
  if (subjectIds.length > 0) return Boolean(topic.subject_id) && subjectIds.includes(topic.subject_id as string);
  return Boolean(disciplineId) && topic.subject_id === null && topic.discipline_id === disciplineId;
}

// "Anuladas em Simulados" não é um valor de questions.status — é derivado de
// simulado_questions.status = "annulled" em pelo menos um vínculo.
export function questionAnnulledInAnySimulado(question: Pick<FilterableQuestion, "simulado_questions">): boolean {
  const relations = Array.isArray(question?.simulado_questions) ? question.simulado_questions : [];
  return relations.some((relation) => relation?.status === "annulled");
}

// Tópicos não têm FK em questions: evaluated_topics guarda o NOME do tópico
// (texto), sincronizado por trigger de banco com a tabela topics por assunto
// + nome normalizado (ver normalizeTopicComparableName). Este mapa traduz,
// uma única vez por render, o texto de cada questão para os IDs reais de
// topics — restrito aos assuntos da própria questão, para não colidir com
// tópicos homônimos de outro assunto.
// Questão sem Assunto usa o catálogo de tópicos diretos da própria Disciplina.
export function buildTopicIdsByQuestion(questions: FilterableQuestion[], topics: TopicFilterOption[]) {
  const topicsBySubject = new Map<string, Map<string, string>>();
  const directTopicsByDiscipline = new Map<string, Map<string, string>>();
  topics.forEach((topic) => {
    const buckets = topic.subject_id ? topicsBySubject : directTopicsByDiscipline;
    const key = topic.subject_id || topic.discipline_id;
    const bucket = buckets.get(key) || new Map<string, string>();
    bucket.set(normalizeTopicComparableName(topic.name), topic.id);
    buckets.set(key, bucket);
  });

  const map = new Map<string, string[]>();
  questions.forEach((question) => {
    const evaluated: string[] = Array.isArray(question.evaluated_topics) ? question.evaluated_topics : [];
    if (evaluated.length === 0) {
      map.set(question.id, []);
      return;
    }
    const qSubjectIds = extractQuestionSubjects(question).map((s) => s.id).filter((id): id is string => Boolean(id));
    const ids = new Set<string>();
    const buckets = qSubjectIds.length > 0
      ? qSubjectIds.map((subjectId) => topicsBySubject.get(subjectId))
      : [question.discipline_id ? directTopicsByDiscipline.get(question.discipline_id) : undefined];
    buckets.forEach((bucket) => {
      if (!bucket) return;
      evaluated.forEach((name) => {
        const topicId = bucket.get(normalizeTopicComparableName(name));
        if (topicId) ids.add(topicId);
      });
    });
    map.set(question.id, Array.from(ids));
  });

  return map;
}

export function stripHtml(html: string) {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function matchesTerm(question: FilterableQuestion, term: string) {
  const questionCode =
    question.code ||
    question.question_code ||
    question.public_code ||
    `Q${String(question.id || "").slice(0, 8).toUpperCase()}`;
  const alternativeTexts = (question.question_alternatives || []).map((alt) => stripHtml(alt?.text || ""));
  return [questionCode, question.title, question.name, question.orgao, stripHtml(question.statement || ""), ...alternativeTexts]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
    .includes(term);
}

export function questionMatchesFilters(question: FilterableQuestion, opts: MatchFilterOptions): boolean {
  const {
    term = "",
    disciplineId: fDiscipline = "",
    subjectIds: fSubjects = [],
    topicIds: fTopics = [],
    boardIds: fBoards = [],
    inspirationBoardIds: fInspirationBoards = [],
    orgaos: fOrgaos = [],
    difficultyLevels: fDifficulty = [],
    status: fStatus = [],
    yearFilters: fYears = [],
    missingTopics: fMissingTopics = false,
    topicIdsByQuestion,
  } = opts;

  const qDisciplineIds = getQuestionDisciplineIds(question);
  const qSubjectIds = extractQuestionSubjects(question).map((s) => s.id).filter((id): id is string => Boolean(id));
  const qBoardId = question.exam_boards?.id || "";
  const qInspirationBoardId = question.inspiration_board?.id || question.inspiration_board_id || "";
  const qStatus = question.status || "draft";
  if (!bankStatusMatches(qStatus, questionAnnulledInAnySimulado(question), fStatus)) return false;

  return (
    (!fDiscipline || qDisciplineIds.includes(fDiscipline)) &&
    (fSubjects.length === 0 || fSubjects.some((id) => qSubjectIds.includes(id))) &&
    (fTopics.length === 0 || (topicIdsByQuestion?.get(question.id) || []).some((id) => fTopics.includes(id))) &&
    (fBoards.length === 0 || fBoards.includes(qBoardId)) &&
    (fInspirationBoards.length === 0 || fInspirationBoards.includes(qInspirationBoardId)) &&
    (fOrgaos.length === 0 || fOrgaos.includes((question.orgao || "").trim())) &&
    (fDifficulty.length === 0 || fDifficulty.includes(String(question.difficulty_level || ""))) &&
    (fYears.length === 0 || fYears.includes(String(question.year || ""))) &&
    (!fMissingTopics || !hasEvaluatedTopics(question.evaluated_topics)) &&
    (!term || matchesTerm(question, term))
  );
}
