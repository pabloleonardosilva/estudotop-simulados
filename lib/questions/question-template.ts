// "Usar como modelo": regra única de criação de questão a partir de outra.
// Referência canônica: Banco de Questões. Banco, Questões a Revisar, Criador
// Manual e Simulado chamam estas funções; nenhuma tela tem regra própria.
// Só leitura: a questão-modelo nunca é alterada.

import type { TemplateQuestion } from "@/app/components/questions/QuestionTemplatePicker";
import { normalizeEvaluatedTopics } from "@/lib/questions/evaluated-topics";
import { normalizeBoardComparableName } from "@/lib/utils/text";

export type TemplateFormAlternative = {
  label: string;
  text: string;
  image_url: string;
  is_correct: boolean;
  showImage: boolean;
};

export type BankTemplateQuestion = TemplateQuestion & {
  inspiration_board?: { id: string; name: string } | null;
  inspiration_board_id?: string | null;
};

type Board = { id: string; name: string };

export const defaultAlternatives: TemplateFormAlternative[] = ["A", "B", "C", "D"].map((label) => (
  { label, text: "", image_url: "", is_correct: false, showImage: false }
));

export const trueFalseAlternatives: TemplateFormAlternative[] = [
  { label: "C", text: "Certo", image_url: "", is_correct: false, showImage: false },
  { label: "E", text: "Errado", image_url: "", is_correct: false, showImage: false },
];

export function getTemplateSubjectIds(question: TemplateQuestion) {
  const ids = new Set<string>();
  if (question.subjects?.id) ids.add(question.subjects.id);
  (question.question_subjects || []).forEach((item) => {
    if (item.subjects?.id) ids.add(item.subjects.id);
  });
  return Array.from(ids);
}

export function getTemplateDisciplineId(question: TemplateQuestion) {
  return (
    question.discipline_id ||
    question.question_subjects?.[0]?.subjects?.discipline_id ||
    question.question_subjects?.[0]?.subjects?.disciplines?.id ||
    question.subjects?.discipline_id ||
    question.subjects?.disciplines?.id ||
    ""
  );
}

function getTemplateAlternatives(question: TemplateQuestion): TemplateFormAlternative[] {
  return [...(question.question_alternatives || [])]
    .sort((a, b) => Number(a.order_number || 0) - Number(b.order_number || 0))
    .map((alternative, index) => ({
      label: alternative.label || String.fromCharCode(65 + index),
      text: alternative.text || "",
      image_url: alternative.image_url || "",
      is_correct: Boolean(alternative.is_correct),
      showImage: Boolean(alternative.image_url),
    }));
}

export function findEstudoTopBoard<T extends Board>(boards: T[]): T | null {
  return boards.find((board) => {
    const normalized = normalizeBoardComparableName(board.name);
    return normalized === "estudo top" || normalized === "estudotop" || normalized.includes("estudo top");
  }) || null;
}

// Inspiração já existente da questão-modelo ou, se ela não for Estudo TOP, a própria banca dela.
export function templateInspirationBoardId(template: BankTemplateQuestion) {
  const originalBoardId = template.exam_boards?.id || template.exam_board_id || null;
  return template.inspiration_board?.id || template.inspiration_board_id
    || (/estudo\s*top/i.test(template.exam_boards?.name || "") ? null : originalBoardId);
}

export function bankTemplateInitialState(template: BankTemplateQuestion | null | undefined, boards: Board[]) {
  if (!template) return null;
  const questionType: "multiple_choice" | "true_false" = template.question_type === "true_false" ? "true_false" : "multiple_choice";
  const alternatives = getTemplateAlternatives(template);
  const estudoTopBoard = findEstudoTopBoard(boards);
  return {
    questionType,
    disciplineId: getTemplateDisciplineId(template),
    subjectIds: getTemplateSubjectIds(template),
    boardId: estudoTopBoard?.id || "",
    year: String(new Date().getFullYear()),
    status: "draft" as const,
    explanation: "",
    statement: template.statement || "",
    evaluatedTopics: normalizeEvaluatedTopics(template.evaluated_topics),
    imageUrl: template.image_url || "",
    difficulty: template.difficulty_level || null,
    alternatives: alternatives.length ? alternatives : questionType === "true_false" ? trueFalseAlternatives : defaultAlternatives,
    inspirationBoardId: templateInspirationBoardId(template),
    orgao: template.orgao || null,
    estudoTopFound: Boolean(estudoTopBoard),
  };
}

export type BankTemplateInitialState = NonNullable<ReturnType<typeof bankTemplateInitialState>>;

// Campos que só a criação por modelo envia. A inspiração só vale com a banca
// Estudo TOP; use_as_template aplica a regra de duplicidade do modelo no servidor.
export function bankTemplatePayload(initial: Pick<BankTemplateInitialState, "inspirationBoardId">, boardId: string, boards: Board[]) {
  const estudoTopBoard = findEstudoTopBoard(boards);
  return {
    source_origin: "bank",
    inspiration_board_id: estudoTopBoard && boardId === estudoTopBoard.id ? initial.inspirationBoardId : null,
    use_as_template: true,
  };
}

export function bankTemplateHref(questionId: string, returnTo: string) {
  return `/questoes/nova?modelo_id=${questionId}&retorno=${encodeURIComponent(returnTo)}`;
}
