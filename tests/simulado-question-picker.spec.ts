/* eslint-disable @typescript-eslint/no-explicit-any */
import { expect, test } from "@playwright/test";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import vm from "node:vm";
import ts from "typescript";

// Regras puras da seleção do Simulado e rotas de vínculo/carga, com banco
// simulado em memória: nenhuma chamada ao Supabase.

const root = process.cwd();
const nodeRequire = createRequire(path.join(root, "package.json"));

function loadModule(file: string, mocks: Record<string, unknown> = {}, cache = new Map<string, any>()): any {
  if (cache.has(file)) return cache.get(file).exports;
  const loaded = { exports: {} as any };
  cache.set(file, loaded);
  const code = ts.transpileModule(fs.readFileSync(path.join(root, file), "utf8"), {
    fileName: file,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const requireModule = (name: string) => {
    if (name in mocks) return mocks[name];
    if (name === "server-only") return {};
    if (!name.startsWith("@/")) return nodeRequire(name);
    const base = name.slice(2);
    const found = [`${base}.ts`, `${base}.tsx`, base].find((candidate) => fs.existsSync(path.join(root, candidate)) && fs.statSync(path.join(root, candidate)).isFile());
    if (!found) throw new Error(`Não resolvido: ${name}`);
    return loadModule(found, mocks, cache);
  };
  vm.runInNewContext(`(function(module, exports, require){${code}\n})`, { console, process, Response, Request, URL, URLSearchParams, setTimeout, clearTimeout })(loaded, loaded.exports, requireModule);
  return loaded.exports;
}

const cache = new Map<string, any>();
const picker = loadModule("lib/questions/simulado-question-picker.ts", {}, cache);
const filtersLib = loadModule("lib/questions/question-filters.ts", {}, cache);
const plain = (value: unknown) => JSON.parse(JSON.stringify(value));

const TOPICS = [
  { id: "t-site", name: "Operador site", subject_id: "s-google", discipline_id: "d-info" },
  { id: "t-ram", name: "Memória RAM", subject_id: "s-hard", discipline_id: "d-info" },
  { id: "t-adi", name: "ADI", subject_id: null, discipline_id: "d-dir" },
];
function question(n: number, extra: Record<string, unknown> = {}) {
  const google = n % 2 === 0;
  const subject = { id: google ? "s-google" : "s-hard", name: google ? "Google" : "Hardware", discipline_id: "d-info" };
  return {
    id: `q-${n}`, code: `ET${String(n).padStart(4, "0")}`, statement: `<p>Enunciado <b>número</b> ${n}</p>`, status: "published", year: 2020 + (n % 3),
    difficulty_level: (n % 5) + 1, orgao: n % 4 === 0 ? "PC-RR" : null, question_type: n % 3 === 0 ? "true_false" : "multiple_choice",
    evaluated_topics: n % 7 === 0 ? [] : [google ? "operador SITE" : "Memória RAM"], discipline_id: "d-info",
    subjects: subject, question_subjects: [{ subjects: subject }], exam_boards: { id: n % 2 ? "b-1" : "b-top", name: n % 2 ? "Cebraspe" : "Estudo TOP" },
    inspiration_board_id: n % 4 === 0 ? "b-1" : null, question_alternatives: [{ text: `<p>Alternativa ${n}</p>` }], simulado_questions: [], ...extra,
  };
}
const QUESTIONS = Array.from({ length: 100 }, (_, index) => question(index + 1));
const build = (filters: Record<string, unknown> = {}, linked: string[] = [], jornadaQuestionIds: Record<string, string[]> = {}, questions: any[] = QUESTIONS) => picker.buildPickerResults({
  questions, linkedQuestionIds: new Set(linked), topics: TOPICS, filters: { ...picker.EMPTY_PICKER_FILTERS, ...filters }, jornadaQuestionIds,
  isTrueFalse: (item: any) => item.question_type === "true_false",
});
const ids = (items: any[]) => Array.from(items, (item) => item.id);

test.describe("Seleção do Simulado — filtros", () => {
  const bankCases: Array<[string, Record<string, unknown>]> = [
    ["disciplina", { disciplineId: "d-info" }],
    ["assuntos (OU)", { subjectIds: ["s-google", "s-hard"] }],
    ["assunto + tópico", { subjectIds: ["s-google"], topicIds: ["t-site"] }],
    ["bancas", { boardIds: ["b-1"] }],
    ["Estudo TOP + inspiração", { boardIds: ["b-top"], inspirationBoardIds: ["b-1"] }],
    ["órgão", { orgaos: ["PC-RR"] }],
    ["dificuldade + ano", { difficultyLevels: ["2", "3"], yearFilters: ["2021"] }],
    ["sem tópicos", { missingTopics: true }],
    ["código", { search: "et0007" }],
    ["texto da alternativa", { search: "alternativa 42" }],
    ["combinação", { subjectIds: ["s-google"], boardIds: ["b-top"], yearFilters: ["2020", "2022"], difficultyLevels: ["1", "5"] }],
  ];
  for (const [name, filters] of bankCases) {
    test(`mesmo resultado do Banco: ${name}`, () => {
      const { search, ...rest } = filters as any;
      const topicIdsByQuestion = filtersLib.buildTopicIdsByQuestion(QUESTIONS, TOPICS);
      const bank = QUESTIONS.filter((item) => filtersLib.questionMatchesFilters(item, { ...rest, term: search || "", topicIdsByQuestion }));
      expect(bank.length).toBeGreaterThan(0);
      expect(bank.length).toBeLessThanOrEqual(QUESTIONS.length);
      expect(ids(build(filters).filtered)).toEqual(ids(bank));
    });
  }

  test("filtros próprios: tipo de questão e exclusão das questões da Jornada", () => {
    expect(build({ questionType: "true_false" }).filtered).toHaveLength(33);
    const jornada = { "j-1": ["q-1", "q-2", "q-3"] };
    const result = build({ excludeJornadaId: "j-1" }, [], jornada);
    expect(result.filtered).toHaveLength(97);
    expect(result.counts.disciplines["d-info"]).toBe(97);
    expect(build({}, [], jornada).filtered).toHaveLength(100);
  });

  test("cada contador é exatamente o total que a opção produz ao ser escolhida", () => {
    const base = { yearFilters: ["2021"], missingTopics: false, questionType: "multiple_choice" };
    const { counts } = build(base, ["q-1", "q-4"]);
    for (const [id, total] of Object.entries(counts.boards)) expect(build({ ...base, boardIds: [id] }, ["q-1", "q-4"]).filtered).toHaveLength(total as number);
    for (const [id, total] of Object.entries(counts.subjects)) expect(build({ ...base, subjectIds: [id] }, ["q-1", "q-4"]).filtered).toHaveLength(total as number);
    for (const [id, total] of Object.entries(counts.difficulties)) expect(build({ ...base, difficultyLevels: [id] }, ["q-1", "q-4"]).filtered).toHaveLength(total as number);
  });

  test("dependências: trocar a Disciplina limpa Assuntos/Tópicos; tópico fora do escopo sai; Inspiração exige Estudo TOP", () => {
    const context = { topics: TOPICS, estudoTopBoardId: "b-top" };
    const patch = (current: any, change: any) => plain(picker.applyPickerFilterPatch({ ...picker.EMPTY_PICKER_FILTERS, ...current }, change, context));
    expect(patch({ disciplineId: "d-info", subjectIds: ["s-google"], topicIds: ["t-site"], search: "x" }, { disciplineId: "d-dir" })).toMatchObject({ disciplineId: "d-dir", subjectIds: [], topicIds: [], search: "x" });
    expect(patch({ subjectIds: ["s-google", "s-hard"], topicIds: ["t-site", "t-ram"] }, { subjectIds: ["s-hard"] })).toMatchObject({ topicIds: ["t-ram"] });
    expect(patch({ boardIds: ["b-top"], inspirationBoardIds: ["b-1"] }, { boardIds: ["b-1"] }).inspirationBoardIds).toEqual([]);
    expect(patch({ boardIds: ["b-top"], inspirationBoardIds: ["b-1"] }, { search: "a" }).inspirationBoardIds).toEqual(["b-1"]);
  });
});

test.describe("Seleção do Simulado — vinculadas fora da lista", () => {
  test("saem antes da paginação: a primeira página continua cheia e os contadores ignoram as vinculadas", () => {
    const linked = QUESTIONS.slice(0, 40).map((item) => item.id);
    const result = build({}, linked);
    expect(result.availableCount).toBe(60);
    expect(result.counts.disciplines["d-info"]).toBe(60);
    const first = picker.paginatePickerQuestions(result.filtered, 1);
    expect(first).toMatchObject({ totalPages: 2, page: 1, start: 0 });
    expect(first.items).toHaveLength(40);
    expect(first.items[0].id).toBe("q-41");
    const seen = [...ids(first.items), ...ids(picker.paginatePickerQuestions(result.filtered, 2).items)];
    expect(new Set(seen).size).toBe(60);
    expect(seen.some((id) => linked.includes(id))).toBe(false);
  });

  test("pesquisar pelo código de uma vinculada não a traz de volta; página além do fim recua", () => {
    expect(build({ search: "ET0007" }, ["q-7"]).filtered).toHaveLength(0);
    expect(picker.paginatePickerQuestions(build({}, QUESTIONS.slice(0, 60).map((item) => item.id)).filtered, 3).page).toBe(1);
  });

  test("catálogo acima de 1.000 questões não é truncado", () => {
    const many = Array.from({ length: 2300 }, (_, index) => question(index + 1));
    const result = build({}, ["q-1"], {}, many);
    expect(result.filtered).toHaveLength(2299);
    expect(picker.paginatePickerQuestions(result.filtered, 58).items).toHaveLength(19);
  });
});

// ── Rotas ────────────────────────────────────────────────────────────────────

type Row = Record<string, any>;
type Db = { tables: Record<string, Row[]>; inserts: Row[][]; beforeInsert?: (rows: Row[]) => void; failSelect?: string };

function client(db: Db) {
  return {
    from(table: string) {
      const filters: Array<(row: Row) => boolean> = [];
      const orders: Array<[string, boolean]> = [];
      let range: [number, number] | null = null;
      let inserting: Row[] | null = null;
      const run = () => {
        if (inserting) {
          db.beforeInsert?.(inserting);
          const rows = db.tables[table];
          const conflict = table === "simulado_questions" && inserting.some((row) => rows.some((item) => item.simulado_id === row.simulado_id && (item.question_id === row.question_id || item.order_number === row.order_number)));
          if (conflict) return { data: null, error: { code: "23505", message: "duplicate key" } };
          const created = inserting.map((row) => ({ id: `link-${row.question_id}`, ...row }));
          rows.push(...created);
          db.inserts.push(created);
          return { data: created, error: null };
        }
        if (db.failSelect === table) return { data: null, error: { message: "timeout" } };
        let rows = db.tables[table].filter((row) => filters.every((filter) => filter(row)));
        for (const [key, ascending] of [...orders].reverse()) rows = [...rows].sort((a, b) => (a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0) * (ascending ? 1 : -1));
        const count = rows.length;
        // Teto do PostgREST: uma consulta nunca devolve mais de 1.000 linhas.
        const from = range?.[0] ?? 0;
        return { data: rows.slice(from, Math.min(range ? range[1] + 1 : 1000, from + 1000)), error: null, count };
      };
      const query: any = {
        select: () => query,
        eq: (key: string, value: unknown) => { filters.push((row) => row[key] === value); return query; },
        in: (key: string, values: unknown[]) => { filters.push((row) => values.includes(row[key])); return query; },
        order: (key: string, options?: { ascending?: boolean }) => { orders.push([key, options?.ascending !== false]); return query; },
        not: (key: string, _operator: string, value: unknown) => { filters.push((row) => row[key] !== value); return query; },
        range: (from: number, to: number) => { range = [from, to]; return query; },
        insert: (rows: Row[] | Row) => { inserting = Array.isArray(rows) ? rows : [rows]; return query; },
        limit: () => query,
        single: async () => { const result = run(); return { data: (result.data as Row[] | null)?.[0] ?? null, error: result.error }; },
        maybeSingle: async () => { const result = run(); return { data: (result.data as Row[] | null)?.[0] ?? null, error: result.error }; },
        then: (resolve: any, reject: any) => Promise.resolve().then(run).then(resolve, reject),
      };
      return query;
    },
  };
}

const routeMocks = (db: Db, authorized = true) => {
  class MockResponse extends Response {}
  const NextResponse = Object.assign(MockResponse, { json: (body: unknown, init?: ResponseInit) => new MockResponse(JSON.stringify(body), init) });
  return {
    "next/server": { NextResponse },
    "@/lib/server/supabaseAdmin": { createSupabaseAdminClient: () => client(db) },
    "@/lib/server/authGuard": { requireAdmin: async () => (authorized ? { id: "admin" } : NextResponse.json({ ok: false, message: "Não autorizado" }, { status: 401 })) },
    "@/lib/server/simuladoQuestionReprocessing": {},
    "@/app/lib/server/auditLogger": { logAdminAction: async () => {}, logSystemError: async () => {} },
    "@/lib/utils/question-difficulty-ai": {},
  };
};
const linkRow = (question_id: string, order_number: number): Row => ({ id: `link-${question_id}`, simulado_id: "sim", question_id, order_number, points: 1, status: "active" });
const linkDb = (linked: Row[] = []): Db => ({
  inserts: [],
  tables: { simulados: [{ id: "sim", status: "draft" }], questions: [1, 2, 3, 4].map((n) => ({ id: `q-${n}`, code: `ET${n}`, status: n === 4 ? "archived" : "published", evaluated_topics: ["A"] })), simulado_questions: linked },
});
async function link(db: Db, question_ids: unknown, authorized = true) {
  const route = loadModule("app/api/admin/simulados/[id]/questions/route.ts", routeMocks(db, authorized));
  const response = await route.POST(new Request("http://local/api", { method: "POST", body: JSON.stringify({ question_ids }) }), { params: Promise.resolve({ id: "sim" }) });
  return { status: response.status, body: await response.json() };
}

test.describe("POST vínculo com o Simulado", () => {
  test("devolve o vínculo real gravado, na próxima posição", async () => {
    const db = linkDb([linkRow("q-1", 5)]);
    const { status, body } = await link(db, ["q-2"]);
    expect(status).toBe(200);
    expect(body).toMatchObject({ ok: true, added_count: 1, relations: [{ id: "link-q-2", question_id: "q-2", order_number: 6, points: 1, status: "active" }] });
  });

  test("ids repetidos e já vinculados não geram segundo vínculo", async () => {
    const db = linkDb([linkRow("q-1", 1)]);
    const { body } = await link(db, ["q-1", "q-2", "q-2"]);
    expect(body.added_count).toBe(1);
    expect(body.relations.map((item: Row) => item.question_id).sort()).toEqual(["q-1", "q-2"]);
    const again = await link(db, ["q-1", "q-2"]);
    expect(again.body).toMatchObject({ ok: true, added_count: 0 });
    expect(again.body.relations).toHaveLength(2);
    expect(db.tables.simulado_questions).toHaveLength(2);
  });

  test("cinco adições simultâneas: nenhuma duplicata, nenhuma posição repetida", async () => {
    const db = linkDb();
    const results = await Promise.all([link(db, ["q-1"]), link(db, ["q-1"]), link(db, ["q-2"]), link(db, ["q-3"]), link(db, ["q-1", "q-2"])]);
    expect(results.every((result) => result.body.ok)).toBe(true);
    expect(db.tables.simulado_questions.map((item) => item.question_id).sort()).toEqual(["q-1", "q-2", "q-3"]);
    expect(new Set(db.tables.simulado_questions.map((item) => item.order_number)).size).toBe(3);
  });

  test("conflito que não cede vira 409 sem gravar", async () => {
    const db = linkDb();
    let n = 0;
    db.beforeInsert = (rows) => { n += 1; db.tables.simulado_questions.push(linkRow(`outra-${n}`, rows[0].order_number)); };
    const { status, body } = await link(db, ["q-1"]);
    expect(status).toBe(409);
    expect(body.ok).toBe(false);
    expect(db.inserts).toHaveLength(0);
  });

  test("falha ao verificar, questão arquivada, lista vazia e acesso negado não gravam nada", async () => {
    const failing = { ...linkDb(), failSelect: "questions" };
    expect((await link(failing, ["q-1"])).body).toMatchObject({ ok: false, message: "Não foi possível verificar as questões selecionadas." });
    expect((await link(linkDb(), ["q-4"])).status).toBe(400);
    expect((await link(linkDb(), [])).status).toBe(400);
    const denied = linkDb();
    expect((await link(denied, ["q-1"], false)).status).toBe(401);
    expect(denied.tables.simulado_questions).toHaveLength(0);
  });
});

test.describe("POST questão a partir de modelo — duplicidade", () => {
  const alternatives = ["Alfa", "Beta", "Gama", "Delta"].map((text, index) => ({ label: "ABCD"[index], text, image_url: null, is_correct: index === 1 }));
  const statement = "<p>Sobre a memória principal do computador, assinale a alternativa que descreve corretamente a característica volátil da memória RAM moderna</p>";
  const create = async (changes: Row) => {
    const db: Db = { inserts: [], tables: {
      questions: [{ id: "q-1", statement, status: "published", exam_board_id: "b-top" }], question_alternatives: alternatives.map((item) => ({ ...item, question_id: "q-1" })),
    } };
    const route = loadModule("app/api/admin/questions/route.ts", {
      ...routeMocks(db),
      "@/lib/questions/question-subjects": { ...loadModule("lib/questions/question-subjects.ts"), resolveQuestionDiscipline: async () => ({ ok: true, disciplineId: "d-info" }), syncQuestionSubjects: async () => {} },
    });
    const response = await route.POST(new Request("http://local/api/admin/questions", { method: "POST", body: JSON.stringify({
      question_type: "multiple_choice", discipline_id: "d-info", subject_ids: [], exam_board_id: "b-top", inspiration_board_id: "b-fgv", statement, alternatives,
      year: 2026, difficulty_level: 3, status: "draft", evaluated_topics: ["RAM"], source_origin: "bank", ...changes,
    }) }));
    return { status: response.status, body: await response.json(), db };
  };
  const edited = statement.replace("</p>", " atual</p>");

  test("cópia idêntica na mesma banca continua recusada, mesmo a partir de modelo", async () => {
    const { status, body, db } = await create({ use_as_template: true });
    expect(status).toBe(409);
    expect(body.duplicate_blocking).toBe(true);
    expect(db.inserts).toHaveLength(0);
  });
  test("cópia editada é aceita a partir de modelo, com a inspiração gravada; sem modelo, a regra padrão recusa", async () => {
    const accepted = await create({ use_as_template: true, statement: edited });
    expect(accepted.body).toMatchObject({ ok: true });
    expect(accepted.db.inserts[0][0]).toMatchObject({ exam_board_id: "b-top", inspiration_board_id: "b-fgv", status: "draft", source_origin: "bank", explanation_text: null });
    expect(accepted.db.tables.questions[0]).toEqual({ id: "q-1", statement, status: "published", exam_board_id: "b-top" });
    expect((await create({ statement: edited })).status).toBe(409);
  });
});

test("GET da seleção: 2.300 questões e Jornada com mais de 1.000 vínculos chegam completas", async () => {
  const pad = (n: number) => String(n).padStart(5, "0");
  const db: Db = { inserts: [], tables: {
    simulado_answers: [],
    questions: Array.from({ length: 2300 }, (_, n) => ({ id: `q-${pad(n)}`, status: "published", created_at: "2026-01-01" })),
    jornada_simulados: Array.from({ length: 1200 }, (_, n) => ({ id: pad(n), jornada_id: "j-1", simulado_id: `sim-${n}` })),
    simulado_questions: Array.from({ length: 1200 }, (_, n) => ({ id: pad(n), simulado_id: `sim-${n}`, question_id: `q-${pad(n)}` })),
  } };
  const route = loadModule("app/api/admin/questions/route.ts", routeMocks(db));
  const response = await route.GET(new Request("http://local/api/admin/questions?context=simulado-editor"));
  const body = await response.json();
  expect(body.ok).toBe(true);
  expect(new Set(body.questions.map((item: Row) => item.id)).size).toBe(2300);
  expect(new Set(body.jornadaQuestionIds["j-1"]).size).toBe(1200);
  const failed = await loadModule("app/api/admin/questions/route.ts", routeMocks({ ...db, failSelect: "simulado_questions" })).GET(new Request("http://local/api/admin/questions?context=simulado-editor"));
  expect((await failed.json()).ok).toBe(false);
});

test.describe("Unificação — contratos", () => {
  const read = (file: string) => fs.readFileSync(path.join(root, file), "utf8");
  test("Banco, Revisar e Simulado usam os mesmos controles, sem cópias locais", () => {
    for (const file of ["app/questoes/page-client.tsx", "app/questoes/revisar/page-client.tsx", "app/simulados/[id]/editar/page-client.tsx"]) {
      const source = read(file);
      expect(source).toContain('from "@/app/components/questions/QuestionFilterControls"');
      expect(source).not.toMatch(/function (SubjectFilterDropdown|TopicFilterDropdown|BoardFilterDropdown|YearFilterDropdown|OrgaoFilterDropdown|Dark\w+Dropdown)\(/);
    }
  });
  test("a regra de modelo tem uma única fonte", () => {
    for (const file of ["app/questoes/nova/page-client.tsx", "app/questoes/page-client.tsx", "app/questoes/revisar/page-client.tsx", "app/simulados/components/SimuladoQuestionComposer.tsx"]) {
      expect(read(file)).toContain('from "@/lib/questions/question-template"');
      expect(read(file)).not.toMatch(/function (bankTemplateInitialState|templateInspirationBoardId)\(|use_as_template:/);
    }
  });
  test("modelo e criação manual usam o QuestionEditor padrão; vínculo 'Já vinculada' não existe mais na lista", () => {
    const page = read("app/simulados/[id]/editar/page-client.tsx");
    expect(read("app/simulados/components/SimuladoQuestionComposer.tsx")).toContain('from "@/app/components/questions/QuestionEditor"');
    expect(page).toContain("<SimuladoQuestionComposer");
    expect(page).not.toContain("Já vinculada");
  });
});
