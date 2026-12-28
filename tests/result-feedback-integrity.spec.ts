/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect, type Page } from "@playwright/test";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import * as jsxRuntime from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";

// Integridade do feedback: disponibilidade da Ajuda da Coruja por tentativa e
// contagem de saídas da tela. Executa o código real; nenhum banco é tocado.

type Row = Record<string, any>;

const STUDENT = "stu-1";
const SIM = "sim-1";

function transpile(file: string) {
  return ts.transpileModule(fs.readFileSync(file, "utf8"), {
    fileName: file,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
}

function load(file: string, modules: Record<string, unknown>) {
  const moduleRecord = { exports: {} as any };
  const context: any = {
    module: moduleRecord, exports: moduleRecord.exports, Request, Response, URL, console,
    require: (name: string) => modules[name] || {},
  };
  vm.runInNewContext(transpile(file), context);
  return { exports: moduleRecord.exports, context };
}

function database(tables: Record<string, Row[]>) {
  return {
    from(table: string) {
      let rows = [...(tables[table] || [])];
      const q: any = {
        // Projeta as colunas simples, como o PostgREST: coluna não pedida não chega ao handler.
        select(columns: string) {
          if (!columns.includes("(") && columns !== "*") {
            const names = columns.split(",").map((name) => name.trim());
            rows = rows.map((row) => new Proxy(row, { get: (t, key: string) => (typeof key !== "string" || names.includes(key) ? t[key] : undefined) }));
            const source = tables[table] || [];
            const filters: Array<(row: Row) => boolean> = [];
            q.eq = (key: string, value: unknown) => { filters.push((row) => row[key] === value); return q; };
            q.is = (key: string, value: unknown) => { filters.push((row) => (row[key] ?? null) === value); return q; };
            q.run = () => rows.filter((_row, index) => filters.every((filter) => filter(source[index])));
          }
          return q;
        },
        eq(key: string, value: unknown) { rows = rows.filter((row) => row[key] === value); return q; },
        is(key: string, value: unknown) { rows = rows.filter((row) => (row[key] ?? null) === value); return q; },
        order() { return q; },
        limit() { return q; },
        run: () => rows,
        single: async () => ({ data: q.run()[0] || null, error: null }),
        maybeSingle: async () => ({ data: q.run()[0] || null, error: null }),
        then: (resolve: any, reject: any) => Promise.resolve({ data: q.run(), error: null }).then(resolve, reject),
      };
      return q;
    },
  };
}

function attempt(id: string, overrides: Row = {}): Row {
  return {
    id, simulado_id: SIM, student_id: STUDENT, status: "completed", counts_toward_limit: true, attempt_context: "standalone",
    event_participant_id: null, student_jornada_simulado_id: null, submitted_at: "2026-12-01T20:00:00Z", time_spent_seconds: 300,
    tab_switch_count: 0, focus_violation_count: 0, inactivity_event_count: 0, scissors_used_question_ids: [], owl_help_used_count: 0,
    settings_snapshot: {}, ...overrides,
  };
}

const jornada = { attempt_context: "jornada", student_jornada_simulado_id: "sjs-1", result_released_at: "2026-12-01T21:00:00Z" };
const evento = { attempt_context: "event", event_participant_id: "part-1", simulado_event_participants: { result_released_at: "2026-12-01T21:00:00Z" } };

async function getResult(attempts: Row[], simuladoOwl: boolean | null, query: string) {
  const db = database({
    students: [{ id: STUDENT, name: "Aluno", email: "aluno@example.com", cpf: null }],
    simulados: [{ id: SIM, title: "Simulado", scoring_model: "traditional", show_teacher_comment: true, owl_help_enabled: simuladoOwl }],
    simulado_attempts: attempts,
    simulado_results: attempts.map((row) => ({ id: `res-${row.id}`, attempt_id: row.id, simulado_id: SIM, total_questions: 10, blank_count: 0, display_percentage: 80, result_snapshot: { entries: [] } })),
    simulado_event_participants: [{ id: "part-1", event_id: "ev-1", student_id: STUDENT, representative_attempt_id: null, result_released_at: "2026-12-01T21:00:00Z", access_status: "active" }],
    student_jornada_simulados: [{ id: "sjs-1", student_jornada_id: "sj-1", simulado_id: SIM, student_jornadas: { student_id: STUDENT, status: "active", expires_at: null } }],
  });
  const { exports } = load("app/api/student/simulados/[id]/resultado/route.ts", {
    "next/server": { NextResponse: { json: (body: unknown, init?: ResponseInit) => new Response(JSON.stringify(body), init) } },
    "@/lib/server/supabaseAdmin": { createSupabaseAdminClient: () => db },
    "@/lib/server/contextualSimuladoSettings": load("lib/server/contextualSimuladoSettings.ts", {}).exports,
    "@/lib/server/supabaseStudentAuth": { getStudentFromRequest: async () => ({ id: STUDENT, email: "aluno@example.com", user_metadata: {} }) },
    "@/app/lib/server/auditLogger": { logStudentActivity: async () => {}, logSystemError: async () => {} },
    "@/lib/topicDifficulty": { canonicalizeTopicLabel: (label: string) => label },
  });
  const response = await exports.GET(new Request(`http://localhost/r${query}`), { params: Promise.resolve({ id: SIM }) });
  const body = await response.json();
  expect(response.status, JSON.stringify(body)).toBe(200);
  return body;
}

const resultPage = load("app/meus-simulados/[id]/resultado/page-client.tsx", {
  "react/jsx-runtime": jsxRuntime,
  "lucide-react": new Proxy({}, { get: () => () => null }),
}).context;
const RESULT = { total_questions: 10, blank_count: 0, display_percentage: 80 };

function behaviorHtml(metrics: Row) {
  return renderToStaticMarkup(resultPage.ResultBehavior({ result: RESULT, metrics, timeSpent: 300, avgTime: 30 }));
}

const UNAVAILABLE = "A ajuda da Coruja não estava disponível neste simulado.";
const UNUSED = "A ajuda da Coruja estava disponível neste simulado, mas não foi utilizada nesta tentativa.";
const usedText = (count: number) => `A ajuda da Coruja foi utilizada ${count} vez(es)`;

test.describe("Ajuda da Coruja — feedback usa a disponibilidade da tentativa", () => {
  const on = { owl_help_enabled: true, owl_help_limit: 2 };
  const off = { owl_help_enabled: false, owl_help_limit: null };
  const cases: Array<[string, Row, boolean | null, string, string]> = [
    ["avulso habilitado", { settings_snapshot: on }, true, "", UNUSED],
    ["avulso desabilitado", { settings_snapshot: off }, false, "", UNAVAILABLE],
    ["Jornada habilitada, Simulado desabilitado, sem uso", { ...jornada, settings_snapshot: on }, false, "&jornada=sj-1", UNUSED],
    ["Jornada habilitada, Simulado desabilitado, com uso", { ...jornada, settings_snapshot: on, owl_help_used_count: 1 }, false, "&jornada=sj-1", usedText(1)],
    ["Jornada desabilitada, Simulado habilitado", { ...jornada, settings_snapshot: off }, true, "&jornada=sj-1", UNAVAILABLE],
    ["Evento habilitado, Simulado desabilitado", { ...evento, settings_snapshot: on }, false, "&event=ev-1", UNUSED],
    ["Evento desabilitado, Simulado habilitado", { ...evento, settings_snapshot: off }, true, "&event=ev-1", UNAVAILABLE],
    ["limite atingido", { settings_snapshot: on, owl_help_used_count: 2 }, false, "", usedText(2)],
    ["histórica sem o campo no snapshot, com uso", { settings_snapshot: {}, owl_help_used_count: 1 }, false, "", usedText(1)],
    ["histórica sem o campo, sem uso: mesma regra da execução (Simulado)", { settings_snapshot: {} }, true, "", UNUSED],
    ["histórica sem snapshot", { settings_snapshot: null }, true, "", UNUSED],
    ["uso registrado prevalece sobre snapshot desabilitado", { settings_snapshot: off, owl_help_used_count: 1 }, false, "", usedText(1)],
  ];
  for (const [name, overrides, simuladoOwl, query, text] of cases) {
    test(name, async () => {
      const body = await getResult([attempt("a1", overrides)], simuladoOwl, `?attemptId=a1${query}`);
      expect(behaviorHtml(body.behavior_metrics)).toContain(text);
      expect(body.simulado.owl_help_enabled).toBe(body.behavior_metrics.owl_help_enabled);
      expect(JSON.stringify(body)).not.toContain("settings_snapshot");
    });
  }

  test("cada tentativa mostra a própria configuração; sem attemptId (Meus Resultados) vale a oficial", async () => {
    const attempts = [
      attempt("a1", { settings_snapshot: on, owl_help_used_count: 2 }),
      attempt("a2", { settings_snapshot: off }),
      attempt("a3", { settings_snapshot: on }),
    ];
    const texts = [];
    for (const query of ["?attemptId=a1", "?attemptId=a2", "?attemptId=a3", ""]) {
      const body = await getResult(attempts, false, query);
      texts.push([body.attempt.id, behaviorHtml(body.behavior_metrics)]);
    }
    expect(texts.map(([id]) => id)).toEqual(["a1", "a2", "a3", "a1"]);
    expect(texts[0][1]).toContain(usedText(2));
    expect(texts[1][1]).toContain(UNAVAILABLE);
    expect(texts[2][1]).toContain(UNUSED);
  });
});

test.describe("saídas da tela — feedback mostra a contagem persistida", () => {
  for (const [exits, inactivity, label, parecerCompromised] of [
    [0, 0, "Foco excelente", false],
    [1, 0, "Foco aceitável", false],
    [2, 0, "Foco comprometido", true],
    [1, 1, "Foco aceitável", false],
    [0, 2, "Foco aceitável", false],
    [0, 3, "Foco comprometido", true],
  ] as const) {
    test(`${exits} saída(s) e ${inactivity} inatividade(s): ${label}`, async () => {
      const body = await getResult([attempt("a1", { tab_switch_count: exits, focus_violation_count: exits, inactivity_event_count: inactivity })], false, "?attemptId=a1");
      const html = behaviorHtml(body.behavior_metrics);
      expect(html).toContain(`Saídas: ${exits}<`);
      if (exits + inactivity) expect(html).toContain(`Foram observadas ${exits} saída(s) de tela e ${inactivity} período(s)`);
      expect(html).toContain(label);
      // Aba Comportamento e Parecer da Coruja não se contradizem.
      const { alerts } = resultPage.buildBehaviorSignals(RESULT, body.behavior_metrics);
      expect(alerts.includes("foco comprometido")).toBe(parecerCompromised);
    });
  }
});

// Tela de execução real no Chromium, com relógio controlado e servidor em memória
// que aplica a mesma regra de record_student_attempt_focus. Os eventos de foco são
// sintéticos: não substituem ALT+TAB físico.
test.describe("saídas da tela — captura e envio", () => {
  async function open(page: Page, { strict = true, persisted = 0 } = {}) {
    await page.clock.install({ time: new Date("2026-12-28T12:00:00Z") });
    await page.goto("about:blank");
    await page.setContent("<div id='root'></div>");
    const read = (file: string) => fs.readFileSync(file, "utf8");
    const modules = {
      react: read("node_modules/react/cjs/react.development.js"),
      "react/jsx-runtime": read("node_modules/react/cjs/react-jsx-runtime.development.js"),
      "react-dom": read("node_modules/react-dom/cjs/react-dom.development.js"),
      "react-dom/client": read("node_modules/react-dom/cjs/react-dom-client.development.js"),
      scheduler: read("node_modules/scheduler/cjs/scheduler.development.js"),
      target: transpile("app/meus-simulados/[id]/page-client.tsx"),
    };
    await page.evaluate(({ modules, strict, persisted }: any) => {
      const w = window as any;
      const server = { focus: persisted, tab: persisted, status: "in_progress", sent: [] as number[] };
      w.server = server;
      w.view = { hidden: false, focused: true };
      Object.defineProperty(document, "hidden", { configurable: true, get: () => w.view.hidden });
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (w.view.hidden ? "hidden" : "visible") });
      document.hasFocus = () => w.view.focused;
      w.act = {
        blur() { w.view.focused = false; window.dispatchEvent(new Event("blur")); },
        focus() { w.view.focused = true; window.dispatchEvent(new Event("focus")); },
        hide() { w.view.hidden = true; document.dispatchEvent(new Event("visibilitychange")); },
        show() { w.view.hidden = false; document.dispatchEvent(new Event("visibilitychange")); },
      };
      const simulado = { id: "sim-1", title: "S", question_count: 1, time_limit_minutes: null, attempt_limit: 3, allow_blank_answers: true, scoring_model: "traditional", navigation_type: "open", owl_help_enabled: false, anti_tab_switch_enabled: true, anti_window_blur_enabled: true };
      window.fetch = (async (url: string, init?: RequestInit) => {
        let body: any = { ok: true };
        let status = 200;
        if (url.includes("/focus-violation")) {
          const number = JSON.parse(String(init?.body)).violation_number;
          server.sent.push(number);
          if (server.status !== "in_progress" || number > server.focus + 1) { status = 409; body = { ok: false, violation_count: server.focus, disqualified: server.status === "disqualified" }; }
          else {
            if (number > server.focus) { server.focus = number; server.tab += 1; if (number >= 3) server.status = "disqualified"; }
            body = { ok: true, violation_count: server.focus, disqualified: server.focus >= 3 };
          }
        } else if (url.includes("/attempts") && init?.method === "POST") {
          body = {
            ok: true, simulado, answers: [],
            attempt: { id: "att-1", simulado_id: "sim-1", status: "in_progress", started_at: new Date().toISOString(), expires_at: null, focus_violation_count: server.focus, owl_help_used_count: 0 },
            questions: [{ simulado_question_id: "sq-1", question_id: "q-1", order_number: 1, points: 1, status: "active", statement: "Enunciado", question_type: "multiple_choice", alternatives: [{ id: "a", label: "A", text: "A" }, { id: "b", label: "B", text: "B" }] }],
          };
        } else if (url.includes("/api/student/simulados/sim-1") && !url.includes("/notes")) body = { ok: true, simulado, attempts: { used: 0, remaining: 3, total: 3, in_progress: true } };
        return { ok: status === 200, status, json: async () => body };
      }) as any;

      w.process = { env: { NODE_ENV: "development" } };
      const cache: Record<string, { exports: any }> = {};
      const router = { replace() {}, push() {}, refresh() {} };
      const params = new URLSearchParams();
      const Null = () => null;
      const stub = new Proxy({}, { get: (_t, key) => (key === "__esModule" ? true : Null) });
      const req = (name: string): any => {
        if (cache[name]) return cache[name].exports;
        if (name === "next/navigation") return { useRouter: () => router, useSearchParams: () => params };
        if (name === "@/app/lib/supabase/client") return { supabase: { auth: { getSession: async () => ({ data: { session: { access_token: "t" } } }) } } };
        if (name.endsWith("/PremiumModal")) return { __esModule: true, default: (p: any) => req("react").createElement("div", null, p.title, p.actions) };
        if (!(name in modules)) return stub;
        const record = { exports: {} };
        cache[name] = record;
        new Function("module", "exports", "require", "process", modules[name])(record, record.exports, req, w.process);
        return record.exports;
      };
      const React = req("react");
      const tree = React.createElement(req("target").default, { simuladoId: "sim-1", initialSimulado: simulado });
      w.mount = () => { w.root = req("react-dom/client").createRoot(document.getElementById("root")); w.root.render(strict ? React.createElement(React.StrictMode, null, tree) : tree); };
      w.mount();
    }, { modules, strict, persisted });
    await page.clock.runFor(500);
    await expect(page.getByText("Enunciado").first()).toBeAttached();
  }

  const act = async (page: Page, ...steps: Array<string | number>) => {
    for (const step of steps) {
      if (typeof step === "number") await page.clock.runFor(step);
      else await page.evaluate((name) => (window as any).act[name](), step);
    }
    await page.clock.runFor(100);
  };
  const server = (page: Page) => page.evaluate(() => (window as any).server);
  const resume = async (page: Page) => {
    await page.getByRole("button", { name: "Entendi, continuar simulado" }).click();
    await page.clock.runFor(1500);
  };

  for (const strict of [true, false]) {
    const mode = strict ? "StrictMode" : "sem StrictMode";
    for (const [name, steps, expected] of [
      ["troca de guia ou minimização: blur + visibilitychange", ["blur", "hide", 3000, "show", "focus"], 1],
      ["visibilitychange antes do blur", ["hide", "blur", 3000, "show", "focus"], 1],
      ["Alt + Tab: blur e ocultação posterior dentro da tolerância", ["blur", 5000, "hide", 20000, "show", "focus"], 1],
      ["perda de foco abaixo de 10 s", ["blur", 9000, "focus", 5000], 0],
      ["perda de foco acima de 10 s", ["blur", 10500, "focus"], 1],
      ["permanência prolongada fora", ["blur", 10500, 60000, "hide", 60000, "show", "focus"], 1],
    ] as Array<[string, Array<string | number>, number]>) {
      test(`${name}: ${expected} ocorrência(s) (${mode})`, async ({ page }) => {
        await open(page, { strict });
        await act(page, ...steps);
        const state = await server(page);
        expect(state.sent).toHaveLength(expected);
        expect(state).toMatchObject({ focus: expected, tab: expected, status: "in_progress" });
        expect(behaviorHtml({ tab_switch_count: state.tab, focus_violation_count: state.focus })).toContain(`Saídas: ${expected}<`);
      });
    }

    test(`saídas independentes somam uma a uma e só a terceira encerra (${mode})`, async ({ page }) => {
      await open(page, { strict });
      for (const expected of [1, 2]) {
        await act(page, "blur", "hide", 2000, "show", "focus");
        expect(await server(page)).toMatchObject({ focus: expected, tab: expected, status: "in_progress" });
        await resume(page);
      }
      await act(page, "blur", "hide", 2000, "show", "focus");
      expect(await server(page)).toMatchObject({ focus: 3, tab: 3, status: "disqualified", sent: [1, 2, 3] });
    });
  }

  test("retomada continua a partir da contagem persistida", async ({ page }) => {
    await open(page, { persisted: 1 });
    await act(page, "blur", "hide", 2000, "show", "focus");
    expect(await server(page)).toMatchObject({ focus: 2, sent: [2] });
  });

  test("remontagem não registra ocorrência nem deixa listener antigo", async ({ page }) => {
    await open(page);
    await page.evaluate(() => { (window as any).root.unmount(); (window as any).mount(); });
    await page.clock.runFor(500);
    expect((await server(page)).sent).toEqual([]);
    await act(page, "blur", "hide", 2000, "show", "focus");
    expect((await server(page)).sent).toEqual([1]);
  });
});
