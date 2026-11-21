import QuestoesClient from "./page-client";
import { createSupabaseAdminClient } from "@/lib/server/supabaseAdmin";
import { requireAdminPage } from "@/lib/server/authGuard";
import { fetchAllTopics } from "@/lib/server/topicCatalog";
import { bankStatusLoadPlan, parseStatusParams } from "@/lib/questions/status-filter";

type InitialFilters = {
  search: string;
  disciplineId: string;
  subjectIds: string[];
  topicIds: string[];
  boardIds: string[];
  inspirationBoardIds: string[];
  orgaos: string[];
  difficultyLevels: string[];
  // Filtro de Status (multisseleção): vazio = Todos.
  statuses: string[];
  yearFilters: string[];
  missingTopics?: boolean;
};

// pending_review is managed in /questoes/revisar — not shown by default
// ready_to_publish is accessible via ?status=ready_to_publish URL param (sidebar link) but hidden from dropdown
// "annulled" é um status real de questions (edição/badge/toggle Anular-Reativar
// já existentes) — incluído aqui para permitir o filtro dedicado "Anulada no
// Banco" carregar server-side de forma direcionada (.eq("status","annulled")).
const QUESTION_STATUSES = ["draft", "published", "active", "archived", "ready_to_publish", "annulled"];
const QUESTION_DASHBOARD_STATUSES = [...QUESTION_STATUSES, "pending_review"];
// "Anuladas em Simulados" NÃO é um valor de questions.status — é derivado de
// simulado_questions.status="annulled" (ver app/questoes/page-client.tsx).
// Preservado aqui só para o filtro client-side não ser resetado para "Todos"
// ao entrar direto por um link com essa opção selecionada; o carregamento
// server-side cai no branch padrão (abrangente), nunca tenta um
// .eq("status", ...) com esse valor.
const SIMULADO_ANNULLED_FILTER_VALUE = "annulled_in_simulados";

async function getData(initialFilters: InitialFilters) {
  const supabase = createSupabaseAdminClient();

  let questionsQuery = supabase
    .from("questions")
    .select(
      `
      id,
      code,
      statement,
      status,
      question_type,
      year,
      difficulty_level,
      evaluated_topics,
      orgao,
      image_url,
      explanation_text,
      created_at,
      discipline_id,
      question_subjects (
        subjects (
          id,
          name,
          discipline_id,
          disciplines:discipline_id (
            id,
            name
          )
        )
      ),
      subjects:subject_id (
        id,
        name,
        disciplines:discipline_id (
          id,
          name
        )
      ),
      exam_boards:exam_board_id (
        id,
        name
      ),
      inspiration_board:inspiration_board_id (
        id,
        name
      ),
      question_alternatives (
        id,
        label,
        text,
        is_correct,
        order_number
      ),
      simulado_questions (
        id,
        status,
        order_number,
        simulados:simulado_id (
          id,
          title,
          status
        )
      )
    `,
    )
    .order("created_at", { ascending: false });

  // Carrega o conjunto exato dos status selecionados (um status = mesma consulta
  // de antes; "published" inclui "active"). Sem status, ou com "Anuladas em
  // Simulados" (derivado), usa a carga abrangente de "Todos".
  const loadPlan = bankStatusLoadPlan(initialFilters.statuses);
  if (loadPlan.mode === "in") {
    questionsQuery = questionsQuery.in("status", loadPlan.statuses);
  } else {
    questionsQuery = questionsQuery.neq("status", "pending_review");
    if (!loadPlan.includeReadyToPublish) questionsQuery = questionsQuery.neq("status", "ready_to_publish");
  }

  // A busca textual fica 100% no client para evitar carregar apenas um subconjunto
  // quando o usuario troca o termo sem dar refresh. Os demais filtros continuam
  // trabalhando sobre a lista completa carregada abaixo.

  async function fetchAllQuestionPages() {
    const PAGE_SIZE = 1000;
    const allQuestions: any[] = [];
    let from = 0;

    for (;;) {
      const { data, error } = await questionsQuery.range(
        from,
        from + PAGE_SIZE - 1,
      );

      if (error) throw new Error(error.message);

      const rows = data || [];
      allQuestions.push(...rows);

      if (rows.length < PAGE_SIZE) break;
      from += PAGE_SIZE;
    }

    return allQuestions;
  }

  const questions = await fetchAllQuestionPages();

  const { data: disciplines } = await supabase
    .from("disciplines")
    .select("id, name")
    .order("name");

  const { data: subjects } = await supabase
    .from("subjects")
    .select("id, name, discipline_id")
    .order("name");

  // Catálogo global paginado (uma consulta única parava em 1.000 tópicos). Tudo
  // ou nada: em falha não há lista parcial e o restante do Banco continua
  // carregando; topicsLoadError avisa o client para não tratar a falha como
  // catálogo vazio.
  let topicsLoadError = false;
  const topics = await fetchAllTopics(supabase, "id, name, subject_id, discipline_id").catch(() => {
    topicsLoadError = true;
    return null;
  });

  const { data: boards } = await supabase
    .from("exam_boards")
    .select("id, name")
    .order("name");

  const statusCounts: Record<string, number> = {};

  const { count: allVisibleStatusCount } = await supabase
    .from("questions")
    .select("id", { count: "exact", head: true })
    .neq("status", "pending_review")
    .neq("status", "ready_to_publish");

  statusCounts.all = allVisibleStatusCount || 0;

  for (const itemStatus of QUESTION_DASHBOARD_STATUSES) {
    const { count } = await supabase
      .from("questions")
      .select("id", { count: "exact", head: true })
      .eq("status", itemStatus);

    statusCounts[itemStatus] = count || 0;
  }

  statusCounts.published =
    (statusCounts.published || 0) + (statusCounts.active || 0);

  return {
    questions,
    disciplines: disciplines || [],
    subjects: subjects || [],
    topics: topics || [],
    topicsLoadError,
    boards: boards || [],
    statusCounts,
  };
}

export default async function QuestoesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPage();
  const sp = await searchParams;

  function str(key: string) {
    const v = sp[key];
    return typeof v === "string" ? v : "";
  }
  function arr(key: string) {
    const v = sp[key];
    if (Array.isArray(v)) return v;
    if (typeof v === "string") return [v];
    return [];
  }

  const initialFilters = {
    search: str("q"),
    disciplineId: str("disciplina"),
    subjectIds: arr("assunto"),
    topicIds: arr("topico"),
    boardIds: arr("banca"),
    inspirationBoardIds: arr("inspirada"),
    orgaos: arr("orgao"),
    difficultyLevels: arr("dificuldade"),
    // ?status= aceita um (URLs antigas, inclusive ready_to_publish) ou vários valores.
    statuses: parseStatusParams(arr("status"), [...QUESTION_STATUSES, SIMULADO_ANNULLED_FILTER_VALUE]),
    yearFilters: arr("ano"),
    missingTopics: str("topicos") === "sem",
  };

  const data = await getData(initialFilters);

  return (
    <QuestoesClient
      initialQuestions={data.questions}
      disciplines={data.disciplines}
      subjects={data.subjects}
      topics={data.topics}
      topicsLoadError={data.topicsLoadError}
      boards={data.boards}
      initialFilters={initialFilters}
      initialStatusCounts={data.statusCounts}
    />
  );
}
