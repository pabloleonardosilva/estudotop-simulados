/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import ts from "typescript";
import * as jsxRuntime from "react/jsx-runtime";

// Paginação do catálogo global de Tópicos (auditoria de 21/11/2026).
// Executa o código real (transpilado) contra um Supabase em memória que imita o
// PostgREST: toda resposta é cortada em MAX_ROWS linhas, `.range()` e `.order()`
// são respeitados e `count: "exact"` informa o total real. Nenhum banco é tocado.

type Row = Record<string, any>;

const MAX_ROWS = 1000;
const REAL_MODULE_PREFIXES = [
  "@/lib/utils/",
  "@/lib/questions/",
  "@/app/lib/utils/",
  "@/lib/server/topicCatalog",
  "@/lib/server/supabasePagination",
];

function loadModule(file: string, overrides: Record<string, unknown>, cache = new Map<string, any>()): any {
  const source = fs.readFileSync(file, "utf8");
  const code = ts.transpileModule(source, {
    fileName: file,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const moduleRecord = { exports: {} as any };
  const context: any = {
    module: moduleRecord,
    exports: moduleRecord.exports,
    Request, Response, URL, console,
    require: (name: string) => {
      if (name in overrides) return overrides[name];
      if (name === "server-only") return {};
      if (name === "react/jsx-runtime") return jsxRuntime;
      if (REAL_MODULE_PREFIXES.some((prefix) => name.startsWith(prefix))) {
        const base = name.slice(2);
        const resolved = [`${base}.ts`, `${base}.tsx`].find((candidate) => fs.existsSync(candidate));
        if (!resolved) throw new Error(`módulo não encontrado: ${name}`);
        if (!cache.has(resolved)) cache.set(resolved, loadModule(resolved, overrides, cache));
        return cache.get(resolved);
      }
      throw new Error(`import inesperado em ${file}: ${name}`);
    },
  };
  vm.runInNewContext(code, context, { filename: path.basename(file) });
  return moduleRecord.exports;
}

type Call = { table: string; range: [number, number] | null; orders: string[]; filters: string[]; count: boolean; head: boolean };
type FailRule = (call: Call, index: number) => { message: string } | null;

function database(tables: Record<string, Row[]>, options: { failTopics?: FailRule; topicsPage?: (call: Call, rows: Row[]) => Row[]; topicsCount?: (real: number, index: number) => number | null } = {}) {
  const calls: Call[] = [];
  return {
    calls,
    topicCalls: () => calls.filter((call) => call.table === "topics"),
    from(table: string) {
      const filters: Array<[string, string, unknown]> = [];
      const call: Call = { table, range: null, orders: [], filters: [], count: false, head: false };
      const run = () => {
        calls.push(call);
        const index = calls.filter((item) => item.table === table).length - 1;
        if (table === "topics" && options.failTopics) {
          const error = options.failTopics(call, index);
          if (error) return { data: null, error, count: null };
        }
        let rows = (tables[table] || []).filter((row) => filters.every(([kind, key, value]) => {
          if (kind === "eq") return row[key] === value;
          if (kind === "neq") return row[key] !== value;
          if (kind === "is") return (row[key] ?? null) === value;
          if (kind === "in") return (value as unknown[]).includes(row[key]);
          return true;
        }));
        const total = rows.length;
        if (call.orders.length) {
          rows = [...rows].sort((left, right) => {
            for (const column of call.orders) {
              const [name, direction] = column.split(":");
              if (left[name] === right[name]) continue;
              const result = left[name] < right[name] ? -1 : 1;
              return direction === "desc" ? -result : result;
            }
            return 0;
          });
        }
        let page = call.range ? rows.slice(call.range[0], call.range[1] + 1) : rows;
        page = page.slice(0, MAX_ROWS);
        if (table === "topics" && options.topicsPage) page = options.topicsPage(call, page);
        let count: number | null = call.count ? total : null;
        if (table === "topics" && options.topicsCount) count = options.topicsCount(total, index);
        return { data: call.head ? null : page, error: null, count };
      };
      const q: any = {
        select(_columns?: string, opts?: { count?: string; head?: boolean }) {
          call.count = opts?.count === "exact";
          call.head = Boolean(opts?.head);
          return q;
        },
        eq(key: string, value: unknown) { filters.push(["eq", key, value]); call.filters.push(`eq:${key}=${String(value)}`); return q; },
        neq(key: string, value: unknown) { filters.push(["neq", key, value]); call.filters.push(`neq:${key}=${String(value)}`); return q; },
        is(key: string, value: unknown) { filters.push(["is", key, value]); call.filters.push(`is:${key}=${String(value)}`); return q; },
        in(key: string, value: unknown[]) { filters.push(["in", key, value]); call.filters.push(`in:${key}`); return q; },
        order(column: string, opts?: { ascending?: boolean }) { call.orders.push(`${column}:${opts?.ascending === false ? "desc" : "asc"}`); return q; },
        range(from: number, to: number) { call.range = [from, to]; return q; },
        then: (resolve: (value: unknown) => void, reject?: (reason: unknown) => void) => Promise.resolve().then(run).then(resolve, reject),
      };
      return q;
    },
  };
}

const INFO = "disc-informatica";
const PORT = "disc-portugues";
const GOOGLE = "80e873cd-36a9-4b67-a7e2-10e964fba00f";
const WINDOWS = "subj-windows";
const REDES = "subj-redes";
const GOOGLE_VISIBLE_BEFORE = [
  "Chrome: Navegação Anônima", "Como Pesquisar no Google", "Conhecimentos sobre Google Search", "Conhecimentos sobre Seo",
  "Google Lens", "Internet: Protocolo HTTPS", "Modos de Pesquisa", "Pesquisas Avançadas", "Procedimentos de Pesquisa na Web", "Recursos de Navegação",
];
const GOOGLE_HIDDEN_BEFORE = [
  "Uso do Operador \"\"", "Uso do Operador Allintitle", "Uso do Operador And", "Uso do Operador de Exclusão", "Uso do Operador Site",
  "Utilização de Múltiplos Operadores",
];

function topicRow(id: string, name: string, subjectId: string | null, disciplineId: string, isActive = true): Row {
  return {
    id, name, normalized_name: name.toLowerCase(), subject_id: subjectId, discipline_id: disciplineId, is_active: isActive,
    created_at: "2026-11-21T00:00:00Z", updated_at: "2026-11-21T00:00:00Z",
  };
}

// Espelha o banco real: 1.081 tópicos, Google Search com 16, e 6 deles depois da posição 1.000 por nome.
function productionLikeTopics(): Row[] {
  const google = [...GOOGLE_VISIBLE_BEFORE, ...GOOGLE_HIDDEN_BEFORE].map((name, index) => topicRow(`gs-${String(index).padStart(2, "0")}`, name, GOOGLE, INFO));
  const filler = Array.from({ length: 1081 - google.length }, (_, index) => {
    const n = String(index).padStart(4, "0");
    const subject = index % 3 === 0 ? REDES : index % 3 === 1 ? WINDOWS : null;
    return topicRow(`f-${n}`, `Tópico ${n}`, subject, subject ? INFO : PORT, index % 50 !== 0);
  });
  return [...google, ...filler];
}

function syntheticTopics(total: number): Row[] {
  return Array.from({ length: total }, (_, index) => topicRow(`t-${String(index).padStart(5, "0")}`, `Nome ${String(index).padStart(5, "0")}`, WINDOWS, INFO, index % 7 !== 0));
}

function catalog() {
  return loadModule("lib/server/topicCatalog.ts", {}).fetchAllTopics as (supabase: any, columns: string, options?: { activeOnly?: boolean }) => Promise<Row[]>;
}

async function rejection(promise: Promise<unknown>) {
  return promise.then(() => null, (error) => error as { message?: string });
}

function expectIntact(rows: Row[], expected: Row[]) {
  const ids = rows.map((row) => row.id);
  expect(new Set(ids).size).toBe(ids.length);
  expect(ids.sort()).toEqual(expected.map((row) => row.id).sort());
}

function sortedByNameThenId(rows: Row[]) {
  return rows.every((row, index) => index === 0
    || rows[index - 1].name < row.name
    || (rows[index - 1].name === row.name && rows[index - 1].id < row.id));
}

test.describe("Mock fiel ao PostgREST", () => {
  test("consulta sem paginação é cortada em 1.000 linhas (reproduz o defeito)", async () => {
    const db = database({ topics: productionLikeTopics() });
    const { data } = await db.from("topics").select("id, name").order("name", { ascending: true });
    expect(data).toHaveLength(1000);
    const google = (data as Row[]).filter((row) => GOOGLE_VISIBLE_BEFORE.includes(row.name) || GOOGLE_HIDDEN_BEFORE.includes(row.name));
    expect(google.map((row) => row.name).sort()).toEqual([...GOOGLE_VISIBLE_BEFORE].sort());
  });
});

test.describe("fetchAllTopics — tamanhos e limites de paginação", () => {
  for (const total of [0, 1, 500, 999, 1000, 1001, 1081, 2000, 2001]) {
    test(`${total} registro(s): carrega todos, sem perda, sem duplicidade e em ordem`, async () => {
      const rows = syntheticTopics(total);
      const db = database({ topics: [...rows].reverse() });
      const result = await catalog()(db, "id, name");
      expect(result).toHaveLength(total);
      expectIntact([...result], rows);
      expect(sortedByNameThenId(result)).toBe(true);
      // Página cheia não encerra: sempre há uma leitura a mais até vir um lote incompleto.
      expect(db.topicCalls()).toHaveLength(Math.floor(total / MAX_ROWS) + 1);
      db.topicCalls().forEach((call, index) => {
        expect(call.range).toEqual([index * MAX_ROWS, index * MAX_ROWS + MAX_ROWS - 1]);
        expect(call.orders).toEqual(["name:asc", "id:asc"]);
        expect(call.count).toBe(true);
      });
    });
  }
});

test.describe("fetchAllTopics — integridade", () => {
  test("cenário real: 1.081 tópicos e os 16 de Google Search, incluindo os 6 que sumiam", async () => {
    const rows = productionLikeTopics();
    const db = database({ topics: rows });
    const result = await catalog()(db, "id, name, subject_id, discipline_id, is_active");
    expect(result).toHaveLength(1081);
    expectIntact([...result], rows);
    const google = result.filter((row) => row.subject_id === GOOGLE).map((row) => row.name);
    expect(google).toHaveLength(16);
    for (const name of GOOGLE_HIDDEN_BEFORE) expect(google).toContain(name);
    expect(result.findIndex((row) => row.name === "Uso do Operador Site")).toBeGreaterThanOrEqual(1000);
  });

  test("homônimos com ids diferentes atravessando a fronteira dos lotes", async () => {
    const rows = Array.from({ length: 2500 }, (_, index) => topicRow(`h-${String(index).padStart(5, "0")}`, index < 2200 ? "Atalhos" : "Barra de Tarefas", index % 2 ? WINDOWS : REDES, INFO));
    const db = database({ topics: [...rows].reverse() });
    const result = await catalog()(db, "id, name");
    expect(result).toHaveLength(2500);
    expectIntact([...result], rows);
    expect(sortedByNameThenId(result)).toBe(true);
  });

  test("ativos e inativos: padrão traz todos; activeOnly traz só ativos com total conferido", async () => {
    const rows = productionLikeTopics();
    const db = database({ topics: rows });
    const all = await catalog()(db, "id, is_active");
    expect(all).toHaveLength(1081);
    expect(all.some((row) => !row.is_active)).toBe(true);
    const activeDb = database({ topics: rows });
    const active = await catalog()(activeDb, "id, is_active", { activeOnly: true });
    expect(active).toHaveLength(rows.filter((row) => row.is_active).length);
    expect(active.every((row) => row.is_active)).toBe(true);
  });

  test("assuntos, disciplinas e tópicos diretos preservam seus campos", async () => {
    const rows = productionLikeTopics();
    const db = database({ topics: rows });
    const result = await catalog()(db, "*");
    const byId = new Map(rows.map((row) => [row.id, row]));
    for (const row of result) expect(row).toEqual(byId.get(row.id));
    expect(result.some((row) => row.subject_id === null && row.discipline_id === PORT)).toBe(true);
    expect(new Set(result.map((row) => row.discipline_id))).toEqual(new Set([INFO, PORT]));
  });
});

test.describe("fetchAllTopics — falhas (tudo ou nada)", () => {
  test("erro no primeiro lote lança erro", async () => {
    const db = database({ topics: productionLikeTopics() }, { failTopics: (_call, index) => index === 0 ? { message: "timeout lote 1" } : null });
    const error = await rejection(catalog()(db, "id"));
    expect(error?.message).toContain("timeout lote 1");
  });

  test("erro em lote posterior lança erro e não devolve os 1.000 já lidos", async () => {
    const db = database({ topics: productionLikeTopics() }, { failTopics: (_call, index) => index === 1 ? { message: "falha lote 2" } : null });
    const error = await rejection(catalog()(db, "id"));
    expect(error?.message).toContain("falha lote 2");
    expect(db.topicCalls()).toHaveLength(2);
  });

  test("resposta incompleta (lote curto antes do total) é recusada", async () => {
    const db = database({ topics: productionLikeTopics() }, { topicsPage: (call, rows) => call.range?.[0] === 1000 ? rows.slice(0, 40) : rows });
    const error = await rejection(catalog()(db, "id"));
    expect(error?.message).toContain("Catálogo de tópicos incompleto");
    expect(error?.message).toContain("esperava 1081");
  });

  test("ausência do total no banco é recusada (sem como provar completude)", async () => {
    const db = database({ topics: syntheticTopics(10) }, { topicsCount: () => null });
    const error = await rejection(catalog()(db, "id"));
    expect(error?.message).toContain("não informou o total");
  });

  test("servidor que devolve lotes cheios para sempre não gera laço infinito", async () => {
    const filler = syntheticTopics(MAX_ROWS);
    const db = database({ topics: syntheticTopics(1500) }, { topicsPage: () => filler });
    const error = await rejection(catalog()(db, "id"));
    expect(error?.message).toContain("Catálogo de tópicos incompleto");
    expect(db.topicCalls().length).toBeLessThanOrEqual(3);
  });

  test("total que muda entre lotes (cadastro concorrente) é recusado em vez de aceito parcialmente", async () => {
    const db = database({ topics: productionLikeTopics() }, { topicsCount: (real, index) => index === 0 ? real + 5 : real });
    const error = await rejection(catalog()(db, "id"));
    expect(error?.message).toContain("Catálogo de tópicos incompleto");
  });
});

function routeModule(db: any) {
  return loadModule("app/api/admin/topics/route.ts", {
    "next/server": { NextResponse: Response },
    "@/lib/server/supabaseAdmin": { createSupabaseAdminClient: () => db },
    "@/lib/server/authGuard": { requireAdmin: async () => ({ id: "admin-1" }) },
  });
}

test.describe("Regressão — API GET /api/admin/topics", () => {
  test("GET global (modal do Banco no editor de Simulados) devolve os 1.081 no mesmo contrato", async () => {
    const db = database({ topics: productionLikeTopics() });
    const response = await routeModule(db).GET(new Request("http://x/api/admin/topics"));
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(Object.keys(body).sort()).toEqual(["message", "ok", "topics"]);
    expect(body).toMatchObject({ ok: true, message: "Tópicos carregados com sucesso." });
    expect(body.topics).toHaveLength(1081);
    expect(body.topics.filter((row: Row) => row.subject_id === GOOGLE)).toHaveLength(16);
    expect(db.topicCalls().length).toBe(2);
  });

  test("GET global com active=true continua filtrando ativos", async () => {
    const rows = productionLikeTopics();
    const db = database({ topics: rows });
    const body = await (await routeModule(db).GET(new Request("http://x/api/admin/topics?active=true"))).json();
    expect(body.topics).toHaveLength(rows.filter((row) => row.is_active).length);
  });

  test("GET global com falha responde 500 com a mesma mensagem de antes, sem lista parcial", async () => {
    const db = database({ topics: productionLikeTopics() }, { failTopics: (_call, index) => index === 1 ? { message: "x" } : null });
    const response = await routeModule(db).GET(new Request("http://x/api/admin/topics"));
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ ok: false, message: "Não foi possível carregar os tópicos." });
  });

  test("GET por assunto (EvaluatedTopicsInput) devolve os 16 de Google Search, paginado dentro do escopo", async () => {
    const db = database({ topics: productionLikeTopics() });
    const body = await (await routeModule(db).GET(new Request(`http://x/api/admin/topics?subject_id=${GOOGLE}&active=true`))).json();
    expect(body.topics).toHaveLength(16);
    expect(body.topics.map((row: Row) => row.name)).toEqual(expect.arrayContaining(GOOGLE_HIDDEN_BEFORE));
    expect(db.topicCalls()).toEqual([{
      table: "topics", range: [0, 999], orders: ["name:asc", "id:asc"],
      filters: [`eq:subject_id=${GOOGLE}`, "eq:is_active=true"], count: true, head: false,
    }]);
  });

  test("GET por disciplina com direct=true (EvaluatedTopicsInput sem Assunto) mantém a semântica", async () => {
    const db = database({ topics: productionLikeTopics() });
    const body = await (await routeModule(db).GET(new Request(`http://x/api/admin/topics?discipline_id=${PORT}&direct=true&active=true`))).json();
    expect(body.topics.length).toBeGreaterThan(0);
    expect(body.topics.every((row: Row) => row.subject_id === null && row.discipline_id === PORT && row.is_active)).toBe(true);
    expect(db.topicCalls()[0].filters).toEqual([`eq:discipline_id=${PORT}`, "is:subject_id=null", "eq:is_active=true"]);
  });

  test("GET só com direct=true mantém a semântica (todos os tópicos diretos, de qualquer disciplina)", async () => {
    const rows = productionLikeTopics();
    const db = database({ topics: rows });
    const body = await (await routeModule(db).GET(new Request("http://x/api/admin/topics?direct=true"))).json();
    expect(body.topics).toHaveLength(rows.filter((row) => row.subject_id === null).length);
    expect(body.topics.every((row: Row) => row.subject_id === null)).toBe(true);
  });
});

// Informática com N tópicos (assuntos + diretos, ativos e inativos) e outra disciplina com
// nomes intercalados e homônimos, para provar que nada vaza de um escopo para outro.
function disciplineCatalog(infoTotal: number, otherTotal = 300): Row[] {
  const info = Array.from({ length: infoTotal }, (_, index) => {
    const n = String(index).padStart(5, "0");
    const subject = index % 5 === 4 ? null : index % 2 ? WINDOWS : REDES;
    return topicRow(`info-${n}`, index % 10 === 0 ? "Atalhos" : `Tópico ${n}`, subject, INFO, index % 9 !== 0);
  });
  const other = Array.from({ length: otherTotal }, (_, index) => {
    const n = String(index).padStart(5, "0");
    return topicRow(`port-${n}`, index % 10 === 0 ? "Atalhos" : `Tópico ${n}`, index % 2 ? null : "subj-gramatica", PORT, true);
  });
  return [...info, ...other].reverse();
}

async function getTopics(db: any, query: string) {
  const response = await routeModule(db).GET(new Request(`http://x/api/admin/topics${query}`));
  return { status: response.status, body: await response.json() };
}

test.describe("Problema 1 — GET ?discipline_id= sem direct=true devolve o catálogo completo da disciplina", () => {
  for (const total of [0, 999, 1000, 1001, 1053, 1500, 2001]) {
    test(`Informática com ${total} tópico(s): todos, só da disciplina, sem duplicidade e em ordem`, async () => {
      const rows = disciplineCatalog(total);
      const expected = rows.filter((row) => row.discipline_id === INFO);
      const db = database({ topics: rows });
      const { status, body } = await getTopics(db, `?discipline_id=${INFO}`);
      expect(status).toBe(200);
      expect(Object.keys(body).sort()).toEqual(["message", "ok", "topics"]);
      expect(body.topics).toHaveLength(total);
      expect(body.topics.every((row: Row) => row.discipline_id === INFO)).toBe(true);
      expectIntact([...body.topics], expected);
      expect(sortedByNameThenId(body.topics)).toBe(true);
      // Inclui tópicos de Assunto e diretos, ativos e inativos (sem active=true).
      if (total >= 10) {
        expect(body.topics.some((row: Row) => row.subject_id === null)).toBe(true);
        expect(body.topics.some((row: Row) => !row.is_active)).toBe(true);
      }
      // O filtro da disciplina vai ao banco em todos os lotes, antes do range.
      expect(db.topicCalls()).toHaveLength(Math.floor(total / MAX_ROWS) + 1);
      db.topicCalls().forEach((call, index) => {
        expect(call.filters).toEqual([`eq:discipline_id=${INFO}`]);
        expect(call.range).toEqual([index * MAX_ROWS, index * MAX_ROWS + MAX_ROWS - 1]);
      });
    });
  }

  test("antes da correção, a mesma consulta única seria cortada em 1.000 (mock fiel)", async () => {
    const db = database({ topics: disciplineCatalog(1053) });
    const { data } = await db.from("topics").select("*").eq("discipline_id", INFO).order("name", { ascending: true });
    expect(data).toHaveLength(1000);
  });

  test("homônimos de outra disciplina ('Atalhos') não vazam e os da própria disciplina não se perdem", async () => {
    const rows = disciplineCatalog(1053);
    const db = database({ topics: rows });
    const { body } = await getTopics(db, `?discipline_id=${INFO}`);
    const atalhos = body.topics.filter((row: Row) => row.name === "Atalhos");
    expect(atalhos).toHaveLength(rows.filter((row) => row.discipline_id === INFO && row.name === "Atalhos").length);
    expect(new Set(atalhos.map((row: Row) => row.id)).size).toBe(atalhos.length);
    expect(atalhos.every((row: Row) => row.discipline_id === INFO)).toBe(true);
  });

  test("active=true: só ativos da disciplina, completo acima de 1.000", async () => {
    const rows = disciplineCatalog(2001);
    const db = database({ topics: rows });
    const { body } = await getTopics(db, `?discipline_id=${INFO}&active=true`);
    const expected = rows.filter((row) => row.discipline_id === INFO && row.is_active);
    expect(expected.length).toBeGreaterThan(1000);
    expectIntact([...body.topics], expected);
    expect(db.topicCalls()[0].filters).toEqual([`eq:discipline_id=${INFO}`, "eq:is_active=true"]);
  });

  test("direct=true: só os tópicos diretos da disciplina, completo acima de 1.000", async () => {
    const rows = disciplineCatalog(6000);
    const db = database({ topics: rows });
    const { body } = await getTopics(db, `?discipline_id=${INFO}&direct=true`);
    const expected = rows.filter((row) => row.discipline_id === INFO && row.subject_id === null);
    expect(expected.length).toBeGreaterThan(1000);
    expectIntact([...body.topics], expected);
  });

  test("combinações permitidas mantêm a semântica de antes (AND dos filtros)", async () => {
    const rows = disciplineCatalog(1053);
    const cases: Array<[string, (row: Row) => boolean]> = [
      [`?subject_id=${WINDOWS}`, (row) => row.subject_id === WINDOWS],
      [`?subject_id=${WINDOWS}&active=true`, (row) => row.subject_id === WINDOWS && row.is_active],
      [`?subject_id=${WINDOWS}&discipline_id=${INFO}`, (row) => row.subject_id === WINDOWS && row.discipline_id === INFO],
      [`?subject_id=${WINDOWS}&discipline_id=${PORT}`, () => false],
      [`?discipline_id=${INFO}&direct=true&active=true`, (row) => row.discipline_id === INFO && row.subject_id === null && row.is_active],
      [`?subject_id=${WINDOWS}&direct=true`, () => false],
      ["?active=true", (row) => row.is_active],
      ["", () => true],
    ];
    for (const [query, predicate] of cases) {
      const db = database({ topics: rows });
      const { status, body } = await getTopics(db, query);
      expect(status, query).toBe(200);
      expectIntact([...body.topics], rows.filter(predicate));
    }
  });

  test("disciplina sem tópicos devolve lista vazia com sucesso (não é erro)", async () => {
    const db = database({ topics: disciplineCatalog(0) });
    const { status, body } = await getTopics(db, `?discipline_id=${INFO}`);
    expect(status).toBe(200);
    expect(body).toEqual({ ok: true, message: "Tópicos carregados com sucesso.", topics: [] });
  });

  test("erro no primeiro lote: 500, sem lista", async () => {
    const db = database({ topics: disciplineCatalog(1053) }, { failTopics: (_call, index) => index === 0 ? { message: "x" } : null });
    const { status, body } = await getTopics(db, `?discipline_id=${INFO}`);
    expect(status).toBe(500);
    expect(body).toEqual({ ok: false, message: "Não foi possível carregar os tópicos." });
  });

  test("erro em lote posterior: 500, nunca os 1.000 primeiros como sucesso", async () => {
    const db = database({ topics: disciplineCatalog(1053) }, { failTopics: (_call, index) => index === 1 ? { message: "x" } : null });
    const { status, body } = await getTopics(db, `?discipline_id=${INFO}`);
    expect(status).toBe(500);
    expect(body.topics).toBeUndefined();
  });

  test("divergência na contagem: 500, sem lista parcial", async () => {
    const db = database({ topics: disciplineCatalog(1053) }, { topicsPage: (call, rows) => call.range?.[0] === 1000 ? rows.slice(0, 10) : rows });
    const { status, body } = await getTopics(db, `?discipline_id=${INFO}`);
    expect(status).toBe(500);
    expect(body.ok).toBe(false);
  });
});

function questionRows(): Row[] {
  return [
    { id: "q-1", code: "ET1", status: "published", subject_id: GOOGLE, discipline_id: INFO, evaluated_topics: ["Uso do Operador Site", "Pesquisas Avançadas"], created_at: "2026-01-01" },
    { id: "q-2", code: "ET2", status: "pending_review", subject_id: GOOGLE, discipline_id: INFO, evaluated_topics: ["uso do operador site"], created_at: "2026-01-02" },
    { id: "q-3", code: "ET3", status: "draft", subject_id: WINDOWS, discipline_id: INFO, evaluated_topics: ["Uso do Operador Site"], created_at: "2026-01-03" },
  ];
}

function pageTables(): Record<string, Row[]> {
  return {
    topics: productionLikeTopics(),
    questions: questionRows(),
    disciplines: [{ id: INFO, name: "Informática", is_active: true }, { id: PORT, name: "Português", is_active: true }],
    subjects: [{ id: GOOGLE, name: "Google Search", discipline_id: INFO, is_active: true }],
    exam_boards: [],
  };
}

function pageModule(file: string, db: any) {
  return loadModule(file, {
    "./page-client": function PageClientStub() { return null; },
    "@/lib/server/supabaseAdmin": { createSupabaseAdminClient: () => db },
    "@/lib/server/authGuard": { requireAdminPage: async () => ({ id: "admin-1" }) },
  });
}

test.describe("Regressão — Gerenciamento de Tópicos (/topicos)", () => {
  test("recebe os 1.081 tópicos; Google Search mostra 16, com uso contado como antes", async () => {
    const db = database(pageTables());
    const element = await pageModule("app/topicos/page.tsx", db).default();
    const topics = element.props.initialTopics as Row[];
    expect(topics).toHaveLength(1081);
    const google = topics.filter((topic) => topic.subject_id === GOOGLE);
    expect(google).toHaveLength(16);
    expect(google.map((topic) => topic.name)).toEqual(expect.arrayContaining(GOOGLE_HIDDEN_BEFORE));
    const site = google.find((topic) => topic.name === "Uso do Operador Site")!;
    expect(site.usage_count).toBe(2); // q-1 e q-2 (mesmo assunto); q-3 é de outro assunto
    expect(site.questions.map((question: Row) => question.code)).toEqual(["ET1", "ET2"]);
    expect(google.find((topic) => topic.name === "Pesquisas Avançadas")!.usage_count).toBe(1);
    expect(element.props.initialDisciplines).toHaveLength(2);
    expect(element.props.initialSubjects).toHaveLength(1);
  });

  test("falha no catálogo continua derrubando a página (comportamento anterior), sem lista parcial", async () => {
    const db = database(pageTables(), { failTopics: (_call, index) => index === 1 ? { message: "falha lote 2" } : null });
    const error = await rejection(pageModule("app/topicos/page.tsx", db).default());
    expect(error?.message).toContain("falha lote 2");
  });
});

test.describe("Regressão — Banco de Questões (/questoes)", () => {
  test("filtro de Tópicos recebe os 1.081 tópicos; questões e contagens inalteradas", async () => {
    const db = database(pageTables());
    const element = await pageModule("app/questoes/page.tsx", db).default({ searchParams: Promise.resolve({}) });
    expect(element.props.topics).toHaveLength(1081);
    expect(element.props.topics.filter((topic: Row) => topic.subject_id === GOOGLE)).toHaveLength(16);
    expect(element.props.initialQuestions.map((question: Row) => question.id).sort()).toEqual(["q-1", "q-3"]);
    expect(element.props.initialStatusCounts.all).toBe(2);
    expect(element.props.topicsLoadError).toBe(false);
  });
});

test.describe("Problema 2 — Banco de Questões distingue falha de catálogo vazio (servidor)", () => {
  const load = async (db: any) => pageModule("app/questoes/page.tsx", db).default({ searchParams: Promise.resolve({}) });

  test("catálogo vazio legítimo: topics [] e topicsLoadError false", async () => {
    const element = await load(database({ ...pageTables(), topics: [] }));
    expect(element.props.topics).toEqual([]);
    expect(element.props.topicsLoadError).toBe(false);
  });

  test("catálogo com tópicos: entregue e sem erro", async () => {
    const element = await load(database({ ...pageTables(), topics: syntheticTopics(12) }));
    expect(element.props.topics).toHaveLength(12);
    expect(element.props.topicsLoadError).toBe(false);
  });

  test("catálogo com mais de 1.000 tópicos: completo e sem erro", async () => {
    const element = await load(database({ ...pageTables(), topics: syntheticTopics(2001) }));
    expect(element.props.topics).toHaveLength(2001);
    expect(element.props.topicsLoadError).toBe(false);
  });

  const failures: Array<[string, Parameters<typeof database>[1]]> = [
    ["erro no primeiro lote", { failTopics: (_call, index) => index === 0 ? { message: "falha lote 1" } : null }],
    ["erro em lote posterior", { failTopics: (_call, index) => index === 1 ? { message: "falha lote 2" } : null }],
    ["catálogo incompleto", { topicsPage: (call, rows) => call.range?.[0] === 1000 ? rows.slice(0, 5) : rows }],
  ];
  for (const [label, options] of failures) {
    test(`${label}: topicsLoadError true, nenhum tópico parcial, restante do Banco preservado`, async () => {
      const db = database(pageTables(), options);
      const element = await load(db);
      expect(element.props.topicsLoadError).toBe(true);
      expect(element.props.topics).toEqual([]);
      expect(element.props.initialQuestions.map((question: Row) => question.id).sort()).toEqual(["q-1", "q-3"]);
      expect(element.props.initialStatusCounts.all).toBe(2);
      expect(element.props.disciplines).toHaveLength(2);
      expect(element.props.subjects).toHaveLength(1);
      expect(element.props.initialFilters).toMatchObject({ disciplineId: "", subjectIds: [], topicIds: [] });
    });
  }

  test("filtros da URL continuam chegando ao client mesmo com falha no catálogo", async () => {
    const db = database(pageTables(), { failTopics: () => ({ message: "x" }) });
    const element = await pageModule("app/questoes/page.tsx", db).default({
      searchParams: Promise.resolve({ disciplina: INFO, assunto: GOOGLE, topico: "gs-15", q: "operador" }),
    });
    expect(element.props.topicsLoadError).toBe(true);
    expect(element.props.initialFilters).toMatchObject({ search: "operador", disciplineId: INFO, subjectIds: [GOOGLE], topicIds: ["gs-15"] });
  });
});

test.describe("Regressão — Revisão de Questões (/questoes/revisar)", () => {
  test("filtro de Tópicos recebe os 1.081 tópicos; fila inalterada", async () => {
    const db = database(pageTables());
    const element = await pageModule("app/questoes/revisar/page.tsx", db).default({ searchParams: Promise.resolve({}) });
    expect(element.props.topics).toHaveLength(1081);
    expect(element.props.topics.filter((topic: Row) => topic.subject_id === GOOGLE)).toHaveLength(16);
    expect(element.props.initialQuestions.map((question: Row) => question.id)).toEqual(["q-2"]);
  });

  test("falha no catálogo continua derrubando a página (comportamento anterior)", async () => {
    const db = database(pageTables(), { failTopics: () => ({ message: "falha lote 1" }) });
    const error = await rejection(pageModule("app/questoes/revisar/page.tsx", db).default({ searchParams: Promise.resolve({}) }));
    expect(error?.message).toContain("falha lote 1");
  });
});

test.describe("Regressão — contratos estáticos dos consumidores", () => {
  const read = (file: string) => fs.readFileSync(file, "utf8");

  test("modal do Banco no editor de Simulados continua chamando o GET global sem parâmetros", () => {
    expect(read("app/simulados/[id]/editar/page-client.tsx")).toContain('adminFetch("/api/admin/topics");');
  });

  test("EvaluatedTopicsInput continua consultando o catálogo filtrado por assunto ou disciplina", () => {
    const source = read("app/components/questions/EvaluatedTopicsInput.tsx");
    expect(source).toContain("`/api/admin/topics?subject_id=${encodeURIComponent(id)}&active=true`");
    expect(source).toContain("`/api/admin/topics?discipline_id=${encodeURIComponent(id)}&direct=true&active=true`");
  });

  test("os quatro pontos usam fetchAllTopics e não restou leitura global de topics sem paginação", () => {
    for (const file of ["app/topicos/page.tsx", "app/questoes/page.tsx", "app/questoes/revisar/page.tsx", "app/api/admin/topics/route.ts"]) {
      const source = read(file);
      expect(source).toContain('import { fetchAllTopics } from "@/lib/server/topicCatalog";');
    }
    for (const file of ["app/topicos/page.tsx", "app/questoes/page.tsx", "app/questoes/revisar/page.tsx"]) {
      expect(read(file)).not.toMatch(/from\("topics"\)/);
    }
  });

  test("fetchAllTopics reaproveita fetchAllPages (sem segunda implementação de paginação)", () => {
    const source = read("lib/server/topicCatalog.ts");
    expect(source).toContain('import { fetchAllPages } from "@/lib/server/supabasePagination";');
    expect(source).not.toMatch(/for \(;;\)|while \(/);
  });
});

// Problema 2 no navegador: o QuestoesClient real (Banco inteiro) com React 19 real no
// Chromium. Componentes importados viram stubs que renderizam só os children; o filtro
// de Tópico (TopicFilterDropdown, compartilhado) e toda a lógica de filtros são o código real.
test.describe("Problema 2 — Banco de Questões no navegador: erro ≠ catálogo vazio", () => {
  const transpile = (code: string, fileName: string) => ts.transpileModule(code, {
    fileName,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;

  function browserModules() {
    const read = (file: string) => fs.readFileSync(file, "utf8");
    const modules: Record<string, string> = {
      react: read("node_modules/react/cjs/react.development.js"),
      "react/jsx-runtime": read("node_modules/react/cjs/react-jsx-runtime.development.js"),
      "react-dom": read("node_modules/react-dom/cjs/react-dom.development.js"),
      "react-dom/client": read("node_modules/react-dom/cjs/react-dom-client.development.js"),
      scheduler: read("node_modules/scheduler/cjs/scheduler.development.js"),
      target: transpile(read("app/questoes/page-client.tsx"), "page-client.tsx"),
    };
    const pureImport = /require\("(@\/(?:(?:lib|app\/lib\/utils)\/[^"]+|app\/components\/questions\/QuestionFilterControls))"\)/g;
    const addPure = (name: string) => {
      if (modules[name]) return;
      const file = [`${name.slice(2)}.ts`, `${name.slice(2)}.tsx`].find((candidate) => fs.existsSync(candidate));
      if (!file) return;
      modules[name] = transpile(read(file), file);
      for (const match of modules[name].matchAll(pureImport)) addPure(match[1]);
    };
    for (const match of modules.target.matchAll(pureImport)) addPure(match[1]);
    return modules;
  }

  type Scenario = {
    topics: Row[];
    loadError: boolean;
    initialFilters: Row;
    recoverWith?: Row[];
    openTopicFilter?: boolean;
    chooseTopicName?: string;
  };

  async function mount(page: any, scenario: Scenario) {
    // Origem HTTP interceptada (sem servidor): o Banco usa history.replaceState, indisponível em about:blank.
    await page.route("http://banco.test/**", (route: any) => route.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><div></div>" }));
    await page.goto("http://banco.test/questoes");
    return page.evaluate(async ({ modules, scenario }: any) => {
      const w = window as any;
      w.process = { env: { NODE_ENV: "development" } };
      const calls = { refresh: 0, replace: 0, fetches: [] as string[] };
      const router = { refresh: () => { calls.refresh += 1; }, replace: () => { calls.replace += 1; }, push: () => {} };
      const cache: Record<string, { exports: any }> = {};
      const Stub = (props: any) => (props && props.children !== undefined ? React.createElement(React.Fragment, null, props.children) : null);
      const stub = new Proxy({}, { get: (_target, key) => (key === "__esModule" ? true : key === "motion" ? new Proxy({}, { get: () => Stub }) : Stub) });
      const req = (name: string): any => {
        if (cache[name]) return cache[name].exports;
        if (name === "next/navigation") return { useRouter: () => router, usePathname: () => "/questoes", useSearchParams: () => new URLSearchParams() };
        if (name === "@/app/lib/supabase/adminFetch") {
          return { adminFetch: async (url: string) => { calls.fetches.push(url); return { ok: true, json: async () => ({ ok: true }) }; } };
        }
        if (!(name in modules)) return stub;
        const record = { exports: {} };
        cache[name] = record;
        new Function("module", "exports", "require", "process", modules[name])(record, record.exports, req, w.process);
        return record.exports;
      };
      const React = req("react");
      const { createRoot } = req("react-dom/client");
      const { act } = React;
      w.IS_REACT_ACT_ENVIRONMENT = true;
      const QuestoesClient = req("target").default;
      const discipline = { id: "d-info", name: "Informática" };
      const subject = { id: "s-google", name: "Google Search", discipline_id: "d-info" };
      const question = (id: string, code: string, topics: string[]) => ({
        id, code, statement: `<p>${code}</p>`, question_type: "multiple_choice", status: "published", created_at: "2026-01-01",
        discipline_id: "d-info", subject_id: "s-google", exam_board_id: null, year: 2025, difficulty_level: 3, evaluated_topics: topics,
        subjects: subject, question_subjects: [{ subjects: subject }], question_alternatives: [],
      });
      const questions = [question("q-1", "ET1", ["Uso do Operador Site"]), question("q-2", "ET2", ["Pesquisas Avançadas"]), question("q-3", "ET3", [])];
      const props = (topics: any[], loadError: boolean) => ({
        initialQuestions: questions, disciplines: [discipline], subjects: [subject], topics, topicsLoadError: loadError, boards: [],
        initialFilters: { search: "", disciplineId: "", subjectIds: [], topicIds: [], boardIds: [], inspirationBoardIds: [], orgaos: [], difficultyLevels: [], statuses: [], yearFilters: [], ...scenario.initialFilters },
        initialStatusCounts: { all: 3 },
      });
      const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
      const host = document.body.firstElementChild as HTMLElement;
      const root = createRoot(host);
      await act(async () => { root.render(React.createElement(QuestoesClient, props(scenario.topics, scenario.loadError))); });
      await wait(300);

      const topicButton = () => {
        const label = Array.from(host.querySelectorAll("label")).find((item) => item.textContent?.trim() === "Tópico");
        return label?.parentElement?.querySelector("button") as HTMLButtonElement | undefined;
      };
      const snapshot = () => {
        const button = topicButton();
        const alert = host.querySelector('[role="alert"]');
        return {
          buttonText: button?.textContent?.trim() || null,
          buttonDisabled: Boolean(button?.disabled),
          describedBy: button?.getAttribute("aria-describedby") || null,
          alertText: alert?.textContent?.trim() || null,
          alertLinked: Boolean(alert && button && alert.id === button.getAttribute("aria-describedby")),
          found: (host.textContent || "").match(/(\d+) questão\(ões\) encontrada\(s\)/)?.[1] ?? null,
          text: host.textContent || "",
          url: window.location.search,
        };
      };

      const initial = snapshot();
      let opened: any = null;
      if (scenario.openTopicFilter) {
        await act(async () => { topicButton()?.click(); });
        opened = { emptyNotice: (host.textContent || "").includes("Nenhum tópico disponível para os assuntos selecionados."), optionCount: host.querySelectorAll('[role="listbox"] button').length };
        if (scenario.chooseTopicName) {
          const option = Array.from(host.querySelectorAll('[role="listbox"] button')).find((item) => item.textContent?.includes(scenario.chooseTopicName)) as HTMLButtonElement | undefined;
          await act(async () => { option?.click(); });
          const apply = Array.from(host.querySelectorAll("button")).find((item) => item.textContent?.trim() === "Aplicar") as HTMLButtonElement | undefined;
          await act(async () => { apply?.click(); });
          opened.afterChoose = snapshot();
        }
      }

      await wait(500);
      const refreshBeforeClick = calls.refresh;
      let afterRetry: any = null;
      let recovered: any = null;
      const retry = Array.from(host.querySelectorAll("button")).find((item) => item.textContent?.trim() === "Tentar novamente") as HTMLButtonElement | undefined;
      if (retry) {
        await act(async () => { retry.click(); });
        afterRetry = { refresh: calls.refresh };
        if (scenario.recoverWith) {
          // router.refresh() reexecuta o Server Component e entrega props novas ao mesmo client.
          await act(async () => { root.render(React.createElement(QuestoesClient, props(scenario.recoverWith, false))); });
          await wait(200);
          recovered = snapshot();
        }
      }
      await act(async () => { root.unmount(); });
      return { initial, opened, refreshBeforeClick, hasRetry: Boolean(retry), afterRetry, recovered, calls };
    }, { modules: browserModules(), scenario });
  }

  const googleTopics = [
    { id: "t-site", name: "Uso do Operador Site", subject_id: "s-google", discipline_id: "d-info" },
    { id: "t-avancadas", name: "Pesquisas Avançadas", subject_id: "s-google", discipline_id: "d-info" },
  ];
  const withDiscipline = { disciplineId: "d-info" };

  test("falha no catálogo: filtro indisponível com mensagem visível, sem aparência de catálogo vazio", async ({ page }) => {
    const result = await mount(page, { topics: [], loadError: true, initialFilters: withDiscipline });
    expect(result.initial.buttonText).toContain("Tópicos indisponíveis");
    expect(result.initial.buttonDisabled).toBe(true);
    expect(result.initial.alertText).toContain("Não foi possível carregar os tópicos.");
    expect(result.initial.alertText).toContain("O filtro por tópico não está sendo aplicado.");
    expect(result.initial.alertLinked).toBe(true);
    expect(result.initial.text).not.toContain("Nenhum tópico disponível");
    expect(result.initial.text).not.toContain("Todos os tópicos");
    // Restante do Banco preservado: listagem completa, sem zerar por causa do filtro.
    expect(result.initial.found).toBe("3");
    expect(result.initial.text).toContain("Informática");
  });

  test("falha com ?topico= na URL: o filtro de tópico não é aplicado às cegas (lista não zera) e Disciplina/Assunto permanecem", async ({ page }) => {
    const result = await mount(page, { topics: [], loadError: true, initialFilters: { disciplineId: "d-info", subjectIds: ["s-google"], topicIds: ["t-site"] } });
    expect(result.initial.found).toBe("3");
    expect(result.initial.alertText).toContain("O filtro por tópico não está sendo aplicado.");
    expect(result.initial.url).toContain("disciplina=d-info");
    expect(result.initial.url).toContain("assunto=s-google");
  });

  test("Tentar novamente: só por clique (nenhuma recarga automática), chama router.refresh uma vez e recupera o filtro", async ({ page }) => {
    const result = await mount(page, { topics: [], loadError: true, initialFilters: withDiscipline, recoverWith: googleTopics });
    expect(result.refreshBeforeClick).toBe(0);
    expect(result.hasRetry).toBe(true);
    expect(result.afterRetry).toEqual({ refresh: 1 });
    expect(result.recovered.alertText).toBeNull();
    expect(result.recovered.buttonText).toContain("Todos os tópicos");
    expect(result.recovered.buttonDisabled).toBe(false);
    expect(result.recovered.found).toBe("3");
  });

  test("catálogo vazio legítimo: estado vazio normal, sem mensagem de erro", async ({ page }) => {
    const result = await mount(page, { topics: [], loadError: false, initialFilters: withDiscipline, openTopicFilter: true });
    expect(result.initial.alertText).toBeNull();
    expect(result.initial.describedBy).toBeNull();
    expect(result.initial.buttonText).toContain("Todos os tópicos");
    expect(result.initial.buttonDisabled).toBe(false);
    expect(result.opened.emptyNotice).toBe(true);
    expect(result.hasRetry).toBe(false);
    expect(result.initial.found).toBe("3");
  });

  test("catálogo carregado: filtro de Tópico filtra a listagem como antes (combinado com Disciplina e Assunto)", async ({ page }) => {
    const result = await mount(page, {
      topics: googleTopics, loadError: false, initialFilters: { disciplineId: "d-info", subjectIds: ["s-google"] },
      openTopicFilter: true, chooseTopicName: "Uso do Operador Site",
    });
    expect(result.initial.alertText).toBeNull();
    expect(result.initial.found).toBe("3");
    expect(result.opened.emptyNotice).toBe(false);
    expect(result.opened.optionCount).toBe(2);
    expect(result.opened.afterChoose.found).toBe("1");
    expect(result.opened.afterChoose.buttonText).toContain("Uso do Operador Site");
    expect(result.opened.afterChoose.url).toContain("topico=t-site");
  });

  test("catálogo carregado vindo da URL: ?topico= continua aplicado (comportamento anterior)", async ({ page }) => {
    const result = await mount(page, { topics: googleTopics, loadError: false, initialFilters: { disciplineId: "d-info", subjectIds: ["s-google"], topicIds: ["t-avancadas"] } });
    expect(result.initial.found).toBe("1");
    expect(result.initial.alertText).toBeNull();
  });

  test("sem Disciplina e sem Assunto: filtro continua desabilitado com o rótulo de antes", async ({ page }) => {
    const result = await mount(page, { topics: googleTopics, loadError: false, initialFilters: {} });
    expect(result.initial.buttonText).toContain("Selecione disciplina ou assunto");
    expect(result.initial.buttonDisabled).toBe(true);
    expect(result.initial.alertText).toBeNull();
  });
});
