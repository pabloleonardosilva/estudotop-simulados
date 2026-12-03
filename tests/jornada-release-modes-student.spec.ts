/* eslint-disable @typescript-eslint/no-explicit-any */
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import vm from "node:vm";
import { createRequire } from "node:module";
import ts from "typescript";

// Instruções de liberação apresentadas ao aluno, por modalidade e pelo estado real dos
// Simulados. Telas REAIS (detalhe da Jornada, lista de Jornadas e modal explicativo) com
// React 19 no Chromium, o CSS do build e o invólucro do AppShell do aluno (student-theme);
// a API é substituída por respostas montadas aqui.
// A mensagem de bloqueio da API do Simulado é testada com a rota real e um banco em memória.

const root = process.cwd();
const ORIGIN = "http://localhost:47395";
const SHOTS = process.env.STUDENT_RELEASE_SHOTS_DIR || path.join(os.tmpdir(), "estudotop-student-release-shots");
const REF = "2026-12-03";

function shift(offset: number) {
  const date = new Date(`${REF}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}
const br = (offset: number) => shift(offset).split("-").reverse().join("/");

// ---------------------------------------------------------------------------
// Cenários (payload no formato de GET /api/student/jornadas/[id])
// ---------------------------------------------------------------------------

type Spec = [order: number, offset: number, status: string];

function simulado([order, offset, status]: Spec) {
  const released = ["available", "in_progress", "completed"].includes(status);
  return {
    id: `sjs-${order}`, simulado_id: `sim-${order}`, order_number: order, title: `Simulado ${String(order).padStart(2, "0")}`,
    discipline: "Informática", time_label: "1h00min", scheduled_release_at: shift(offset), released_at: released ? `${shift(offset)}T07:00:00Z` : null,
    completed_at: status === "completed" ? `${shift(offset + 2)}T12:00:00Z` : null, status, thumbnail_url: "/images/mini_simulados/simulado-mini1.png",
    score_percent: status === "completed" ? 72 : null, correct_count: status === "completed" ? 18 : null, total_questions: 25, progress_percent: null,
    attempt_limit: 3, owl_help_enabled: false, owl_help_limit: null, attempts_used: status === "completed" ? 1 : 0,
    attempts_completed: status === "completed" ? 1 : 0, attempts_incomplete: 0, attempts_remaining: status === "completed" ? 2 : 3, attempts_exhausted: false,
    real_score_percent: status === "completed" ? 72 : null, best_score_percent: status === "completed" ? 72 : null, average_time_seconds: status === "completed" ? 2400 : null,
    result_url: status === "completed" ? `/meus-simulados/sim-${order}/resultado?jornada=sj-1` : null, simulado_url: `/meus-simulados/sim-${order}?jornada=sj-1`,
  };
}

function payload(mode: string, specs: Spec[], extra: Record<string, unknown> = {}) {
  const simulados = specs.map(simulado);
  const last = [...specs].sort((a, b) => b[0] - a[0])[0];
  return {
    ok: true,
    jornada: {
      id: "sj-1", jornada_id: "jor-1", title: "Jornada QA", description: null, exam_name: "Concurso QA", exam_position: null, exam_board: null,
      welcome_title: "Bem-vindo(a) à sua Jornada de Simulados", welcome_message: null, study_strategy: null, important_guidelines: null,
      journey_highlights: ["cronograma_progressivo", "relatorios_desempenho"], duration_months: 3, duration_days: 90, exam_date: null, effective_end_date: null,
      started_at: shift(-40), expires_at: shift(50), status: "active", total_simulados: specs.length,
      completed_simulados: simulados.filter((s) => s.status === "completed").length,
      available_simulados: simulados.filter((s) => s.status === "available" || s.status === "in_progress").length,
      progress_percent: 25, late_simulado: simulados.find((s) => s.status === "locked_late") || null,
      release_mode: mode, final_release_at: shift(last[1]), reference_date: REF, ...extra,
    },
    simulados,
  };
}

const SCENARIOS: Record<string, any> = {
  cronograma: payload("schedule_only", [[1, -30, "completed"], [2, -10, "available"], [3, 0, "locked"], [4, 15, "locked"]]),
  progressiva: payload("schedule_and_previous", [[1, -30, "completed"], [2, -10, "available"], [3, -2, "locked_late"], [4, 15, "locked"]]),
  "integral-antes": payload("schedule_and_previous_full_release", [[1, -30, "completed"], [2, -5, "locked_late"], [3, 5, "locked"], [4, 20, "locked"]]),
  "integral-na-data": payload("schedule_and_previous_full_release", [[1, -30, "completed"], [2, -20, "locked"], [3, -10, "locked"], [4, 0, "locked"]]),
  "integral-parcial": payload("schedule_and_previous_full_release", [[1, -30, "completed"], [2, -20, "available"], [3, -10, "locked"], [4, -1, "available"]]),
  "integral-depois": payload("schedule_and_previous_full_release", [[1, -30, "completed"], [2, -20, "available"], [3, -10, "available"], [4, -1, "available"]]),
  "integral-expirada": payload("schedule_and_previous_full_release", [[1, -60, "completed"], [2, -40, "expired"], [3, -20, "expired"], [4, -5, "expired"]], { status: "expired", expires_at: shift(-2) }),
};

// ---------------------------------------------------------------------------
// Bundle das telas reais
// ---------------------------------------------------------------------------

const STUBS: Record<string, string> = {
  "next/navigation": `
    const router = { push() {}, replace() {}, refresh() {}, back() {} };
    export function useRouter() { return router; }
    export function useSearchParams() { return new URLSearchParams(window.location.search); }
    export function usePathname() { return window.location.pathname; }`,
  "next/link": `
    import { createElement } from "react";
    export default function Link({ href, children, prefetch, ...rest }: any) { return createElement("a", { href, ...rest }, children); }`,
  "next/image": `
    import { createElement } from "react";
    export default function Image({ src, alt, fill, priority, sizes, ...rest }: any) { return createElement("img", { src, alt, ...rest, style: fill ? { position: "absolute", inset: 0, width: "100%", height: "100%" } : undefined }); }`,
  "@/app/lib/supabase/client": `export const supabase = { auth: { getSession: async () => ({ data: { session: { access_token: "token-qa" } } }) } };`,
};

function resolveFile(base: string) {
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, `${base}.js`, path.join(base, "index.ts"), path.join(base, "index.tsx"), path.join(base, "index.js")]) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
  }
  throw new Error(`Não resolvido: ${base}`);
}

function buildBundle() {
  const modules = new Map<string, { id: number; code: string; deps: Record<string, number> }>();
  function add(file: string, sourceOverride?: string): number {
    const existing = modules.get(file);
    if (existing) return existing.id;
    const record = { id: modules.size, code: "", deps: {} as Record<string, number> };
    modules.set(file, record);
    let code = sourceOverride ?? fs.readFileSync(file, "utf8");
    if (sourceOverride !== undefined || /\.tsx?$/.test(file)) {
      code = ts.transpileModule(code, {
        fileName: file.endsWith(".ts") || file.endsWith(".tsx") ? file : `${file}.tsx`,
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
      }).outputText;
    }
    for (const match of code.matchAll(/require\((["'])([^"']+)\1\)/g)) {
      const specifier = match[2];
      if (specifier in record.deps) continue;
      if (specifier in STUBS) { record.deps[specifier] = add(`__stub__${specifier}.tsx`, STUBS[specifier]); continue; }
      try {
        const resolved = specifier.startsWith("@/")
          ? resolveFile(path.join(root, specifier.slice(2)))
          : specifier.startsWith(".")
            ? resolveFile(path.resolve(path.dirname(file), specifier))
            : createRequire(path.isAbsolute(file) ? file : path.join(root, "x.js")).resolve(specifier);
        record.deps[specifier] = add(resolved);
      } catch {
        // require citado só em ramo não executado no navegador.
      }
    }
    record.code = code;
    return record.id;
  }
  const entry = `
    import { createRoot } from "react-dom/client";
    import JornadaAlunoClient from "@/app/minhas-jornadas/[id]/page-client";
    import MinhasJornadasClient from "@/app/minhas-jornadas/page-client";
    import StudentJourneyExplainerModal from "@/app/components/StudentJourneyExplainerModal";
    import MeusSimuladosClient from "@/app/meus-simulados/page-client";
    const w = window as any;
    const sp = new URLSearchParams(window.location.search);
    const p = window.location.pathname;
    const page = p === "/minhas-jornadas"
      ? <MinhasJornadasClient />
      : p === "/meus-simulados"
        ? <MeusSimuladosClient />
      : p === "/explicacao"
        ? <StudentJourneyExplainerModal open onClose={() => {}} />
        : <JornadaAlunoClient id="sj-1" initialTab={(sp.get("tab") as any) || "simulados"} />;
    createRoot(document.getElementById("root")!).render(page);
    w.__mounted = true;
  `;
  const entryId = add(path.join(root, "__student_release_entry__.tsx"), entry);
  const definitions = [...modules.values()]
    .sort((a, b) => a.id - b.id)
    .map((record) => `[function(module, exports, require){\n${record.code}\n}, ${JSON.stringify(record.deps)}]`)
    .join(",\n");
  return `(function(){
    var process = { env: { NODE_ENV: "production" } };
    var defs = [${definitions}];
    var cache = {};
    function load(id) {
      if (cache[id]) return cache[id].exports;
      var module = { exports: {} };
      cache[id] = module;
      defs[id][0].call(module.exports, module, module.exports, function (specifier) {
        var dep = defs[id][1][specifier];
        if (dep === undefined) throw new Error("Dependência ausente: " + specifier);
        return load(dep);
      });
      return module.exports;
    }
    load(${entryId});
  })();`;
}

let bundleCache: string | null = null;
let cssCache: string[] | null = null;

async function installRoutes(context: BrowserContext) {
  bundleCache ??= buildBundle();
  if (!cssCache) {
    const dir = path.join(root, ".next/static/chunks");
    cssCache = fs.existsSync(dir) ? fs.readdirSync(dir).filter((file) => file.endsWith(".css")) : [];
    const css = cssCache.map((file) => fs.readFileSync(path.join(dir, file), "utf8")).join("\n");
    if (!css.includes("student-detail-info")) throw new Error("Rode `npm run build` antes desta suíte.");
  }
  await context.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.protocol === "data:" || url.protocol === "blob:") return route.continue();
    if (url.origin !== ORIGIN) return route.abort();
    if (url.pathname === "/__bundle.js") return route.fulfill({ contentType: "text/javascript", body: bundleCache! });
    if (url.pathname.startsWith("/_next/static/")) {
      const file = path.join(root, ".next", decodeURIComponent(url.pathname.slice("/_next".length)));
      if (fs.existsSync(file)) return route.fulfill({ path: file });
    }
    if (["/minhas-jornadas", "/minhas-jornadas/sj-1", "/explicacao", "/meus-simulados"].includes(url.pathname)) {
      const links = cssCache!.map((file) => `<link rel="stylesheet" href="/_next/static/chunks/${file}">`).join("");
      return route.fulfill({
        contentType: "text/html",
        body: `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${links}</head>
          <body><div class="et-interface-clean student-theme et-student-font student-dark-shell min-h-dvh"><div class="relative flex flex-col">
            <main class="et-laptop-density student-content-frame min-w-0 flex-1"><div id="root"></div></main></div></div>
          <script>window.__api=${JSON.stringify((context as any).__api || {})};
          window.fetch=async function(input){var u=new URL(typeof input==="string"?input:input.url,location.origin);var r=window.__api[u.pathname];
            if(!r)return new Response(JSON.stringify({ok:false,message:"indisponível"}),{status:500,headers:{"Content-Type":"application/json"}});
            return new Response(JSON.stringify(r),{status:200,headers:{"Content-Type":"application/json"}});};</script>
          <script src="/__bundle.js"></script></body></html>`,
      });
    }
    const publicFile = path.join(root, "public", decodeURIComponent(url.pathname));
    if (publicFile.startsWith(path.join(root, "public")) && fs.existsSync(publicFile) && fs.statSync(publicFile).isFile()) return route.fulfill({ path: publicFile });
    return route.fulfill({ status: 404, body: url.pathname });
  });
}

async function openPage(context: BrowserContext, pathname: string, api: Record<string, unknown>, width = 1440) {
  (context as any).__api = api;
  await installRoutes(context);
  const page = await context.newPage();
  await page.setViewportSize({ width, height: width < 600 ? 844 : 1000 });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`${ORIGIN}${pathname}`);
  await page.waitForFunction(() => (window as any).__mounted === true);
  await page.evaluate(() => document.fonts.ready);
  return { page, errors };
}

async function openJourney(context: BrowserContext, scenario: string, tab: "simulados" | "dados", width = 1440, data = SCENARIOS[scenario]) {
  const opened = await openPage(context, `/minhas-jornadas/sj-1?tab=${tab}`, { "/api/student/jornadas/sj-1": data }, width);
  await opened.page.getByRole("button", { name: "Simulados" }).first().waitFor();
  if (data.jornada.late_simulado) {
    const modal = opened.page.getByText("Simulado aguardando progressão");
    await modal.waitFor();
  }
  return opened;
}

async function closeLateModal(page: Page) {
  const title = page.getByText("Simulado aguardando progressão");
  if (await title.isVisible()) {
    await page.getByRole("button", { name: "Entendi", exact: true }).click();
    await title.waitFor({ state: "hidden" });
  }
}

const visibleText = (page: Page) => page.evaluate(() => document.body.innerText);
const noHorizontalScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

const FORBIDDEN_PREVIOUS = [/conclua o (simulado )?anterior/i, /após a conclusão do anterior/i, /\bAtrasado\b/, /depende da conclusão/i, /Progressão inteligente/];
const FORBIDDEN_ANY = [/Progressão inteligente/, /Progressão com acesso integral/, /Será liberado em\s*\d{2}\/\d{2}\/\d{4}\s*(?:Conclua|Liberação automática)/];

function assertNone(text: string, patterns: RegExp[]) {
  for (const pattern of patterns) expect(text, `não deveria conter ${pattern}`).not.toMatch(pattern);
}

test.describe.configure({ mode: "serial" });
test.beforeAll(() => fs.mkdirSync(SHOTS, { recursive: true }));

// ---------------------------------------------------------------------------
// Detalhe da Jornada
// ---------------------------------------------------------------------------

test.describe("Detalhe da Jornada — instruções por modalidade", () => {
  test("Liberação por cronograma: ordem livre, sem exigir o anterior; data atingida aguarda a rotina", async ({ context }) => {
    const { page, errors } = await openJourney(context, "cronograma", "simulados");
    const text = await visibleText(page);
    expect(text).toContain("Liberação por cronograma");
    expect(text).toContain("Os simulados são liberados conforme o cronograma individual da sua Jornada. Você pode realizar os simulados disponíveis na ordem que preferir, sem precisar concluir os anteriores.");
    const card3 = page.locator("article", { hasText: "Simulado 03" }).first();
    await expect(card3).toContainText("Data programada");
    await expect(card3).toContainText("Liberação automática na próxima rotina de processamento");
    await expect(page.locator("article", { hasText: "Simulado 04" }).first()).toContainText(`Será liberado em${br(15)}`);
    assertNone(text, [...FORBIDDEN_PREVIOUS, ...FORBIDDEN_ANY]);
    expect(errors).toEqual([]);
  });

  test("Liberação progressiva: duas condições obrigatórias; Atrasado explica o anterior; data futura avisa da condição", async ({ context }) => {
    const { page, errors } = await openJourney(context, "progressiva", "simulados");
    await expect(page.getByText(`A data programada de Simulado 03 (${br(-2)}) já chegou. Para liberá-lo, conclua o simulado anterior.`)).toBeVisible();
    await page.screenshot({ path: path.join(SHOTS, "progressiva-modal-atrasado-1440.png") });
    await closeLateModal(page);
    const text = await visibleText(page);
    expect(text).toContain("Liberação progressiva");
    expect(text).toContain("O primeiro simulado é disponibilizado no início da sua Jornada. Para a liberação dos próximos, duas condições devem ser atendidas: chegar a data programada e concluir o simulado anterior.");
    const late = page.locator("article", { hasText: "Simulado 03" }).first();
    await expect(late).toContainText(`Data programada${br(-2)}`);
    await expect(late).toContainText("Conclua o anterior para liberar");
    await expect(late).not.toContainText("Será liberado em");
    const future = page.locator("article", { hasText: "Simulado 04" }).first();
    await expect(future).toContainText(`Será liberado em${br(15)}e após a conclusão do anterior`);
    assertNone(text, [/na ordem que preferir/i, /sem precisar concluir/i, /Para avançar com mais consistência/, ...FORBIDDEN_ANY]);
    expect(errors).toEqual([]);
  });

  test("Acesso integral antes da data final: progressão + data da liberação integral em destaque", async ({ context }) => {
    const { page, errors } = await openJourney(context, "integral-antes", "simulados");
    await expect(page.getByText(`Se preferir, aguarde ${br(20)}: nessa data, todos os simulados restantes serão liberados automaticamente.`)).toBeVisible();
    await closeLateModal(page);
    const text = await visibleText(page);
    expect(text).toContain("Liberação progressiva com acesso integral");
    expect(text).toContain("Inicialmente, os simulados são liberados conforme o cronograma e a conclusão do simulado anterior. Na data programada do último simulado, todos os simulados restantes serão liberados automaticamente. A partir desse momento, você poderá realizá-los na ordem que preferir.");
    await expect(page.locator("[data-integral-release-date]")).toHaveText(`Liberação integral prevista: ${br(20)}`);
    await expect(page.locator("article", { hasText: "Simulado 02" }).first()).toContainText(`Conclua o anterior ou aguarde a liberação integral em ${br(20)}`);
    await expect(page.locator("article", { hasText: "Simulado 03" }).first()).toContainText(`Será liberado em${br(5)}e após a conclusão do anterior`);
    // O último Simulado é liberado na data da liberação integral, sem exigir o anterior.
    const last = page.locator("article", { hasText: "Simulado 04" }).first();
    await expect(last).toContainText(`Será liberado em${br(20)}`);
    await expect(last).not.toContainText("após a conclusão do anterior");
    assertNone(text, [/Todos os simulados da sua Jornada estão liberados/, /já chegou\. Os simulados ainda bloqueados/, ...FORBIDDEN_ANY]);
    expect(errors).toEqual([]);
  });

  test("Acesso integral na data programada, antes da rotina: não exige o anterior nem afirma que tudo foi liberado", async ({ context }) => {
    const { page, errors } = await openJourney(context, "integral-na-data", "simulados");
    const text = await visibleText(page);
    expect(text).toContain(`A data da liberação integral (${br(0)}) já chegou. Os simulados ainda bloqueados serão liberados automaticamente na próxima rotina de processamento, sem precisar concluir os anteriores.`);
    await expect(page.locator("[data-integral-release-date]")).toHaveText(`Liberação integral: ${br(0)}`);
    for (const title of ["Simulado 02", "Simulado 03", "Simulado 04"]) {
      await expect(page.locator("article", { hasText: title }).first()).toContainText("Liberação automática na próxima rotina de processamento");
    }
    assertNone(text, [...FORBIDDEN_PREVIOUS, /Todos os simulados da sua Jornada estão liberados/, ...FORBIDDEN_ANY]);
    expect(errors).toEqual([]);
  });

  test("Acesso integral com liberação parcial (falha ou rotina em andamento): reflete os bloqueados restantes", async ({ context }) => {
    const { page } = await openJourney(context, "integral-parcial", "simulados");
    const text = await visibleText(page);
    expect(text).toContain("Os simulados ainda bloqueados serão liberados automaticamente na próxima rotina de processamento");
    await expect(page.locator("article", { hasText: "Simulado 03" }).first()).toContainText("Liberação automática na próxima rotina de processamento");
    assertNone(text, [...FORBIDDEN_PREVIOUS, /Todos os simulados da sua Jornada estão liberados/]);
  });

  test("Acesso integral efetivado: todos liberados, ordem livre, sem data em destaque", async ({ context }) => {
    const { page, errors } = await openJourney(context, "integral-depois", "simulados");
    const text = await visibleText(page);
    expect(text).toContain("Todos os simulados da sua Jornada estão liberados. Você pode realizá-los na ordem que preferir, respeitando o prazo de acesso da sua matrícula.");
    await expect(page.locator("[data-integral-release-date]")).toHaveCount(0);
    assertNone(text, [...FORBIDDEN_PREVIOUS, /serão liberados automaticamente/, ...FORBIDDEN_ANY]);
    expect(errors).toEqual([]);
  });

  test("Matrícula expirada: informa o fim do prazo e não promete liberações", async ({ context }) => {
    const { page } = await openJourney(context, "integral-expirada", "simulados");
    const text = await visibleText(page);
    expect(text).toContain(`O prazo de acesso desta matrícula terminou em ${br(-2)}. Não haverá novas liberações.`);
    assertNone(text, [/Todos os simulados da sua Jornada estão liberados/, /próxima rotina de processamento/, /serão liberados automaticamente/, /Liberação integral prevista/]);
  });

  test("Aba Dados: Como funciona, introdução e resumo seguem a modalidade e o estado", async ({ context }) => {
    // [cenário, textos esperados, padrões proibidos, linhas do resumo [rótulo, valor]]
    const cases: Array<[string, string[], RegExp[], Array<[string, string]>]> = [
      ["cronograma", ["liberados conforme o cronograma durante 90 dias", "Os simulados são liberados conforme o cronograma individual da sua Jornada.", "Você pode realizar os simulados disponíveis na ordem que preferir, sem precisar concluir os anteriores."], FORBIDDEN_PREVIOUS, [["Próxima liberação", "Na próxima rotina automática"]]],
      ["progressiva", ["liberados progressivamente durante 90 dias", "O primeiro simulado é disponibilizado no início da sua Jornada.", "Para liberar cada um dos próximos, duas condições devem ser atendidas: chegar a data programada e concluir o simulado anterior."], [/ordem que preferir/], [["Próxima liberação", "Após concluir o anterior"]]],
      ["integral-antes", ["Inicialmente, cada simulado é liberado quando chega a data programada e o simulado anterior está concluído.", "Na data programada do último simulado, todos os restantes serão liberados automaticamente, e você poderá realizá-los na ordem que preferir."], [/Todos os simulados da sua Jornada estão liberados/], [["Liberação integral prevista", br(20)]]],
      ["integral-na-data", ["A liberação integral já começou: não é mais necessário concluir o simulado anterior."], [/Conclua o simulado anterior/], [["Próxima liberação", "Na próxima rotina automática"], ["Liberação integral", br(0)]]],
      ["integral-depois", ["Todos os simulados da sua Jornada estão liberados.", "Você pode realizá-los na ordem que preferir, respeitando o prazo de acesso da sua matrícula."], [/Conclua o simulado anterior/, /Liberação integral prevista/], []],
    ];
    for (const [scenario, expected, forbidden, summary] of cases) {
      const { page } = await openJourney(context, scenario, "dados");
      await closeLateModal(page);
      const text = await visibleText(page);
      for (const fragment of expected) expect(text, scenario).toContain(fragment);
      assertNone(text, [...forbidden, ...FORBIDDEN_ANY]);
      for (const [label, value] of summary) {
        const row = page.locator(".student-data-summary-row").filter({ has: page.locator("span", { hasText: new RegExp(`^${label}$`) }) });
        await expect(row, `${scenario}: ${label}`).toContainText(value);
      }
      await page.close();
    }
  });

  test("Alteração administrativa da modalidade: os mesmos Simulados passam a exibir as novas instruções", async ({ context }) => {
    const specs: Spec[] = [[1, -30, "completed"], [2, -10, "available"], [3, 10, "locked"]];
    const before = await openJourney(context, "x", "simulados", 1440, payload("schedule_and_previous", specs));
    expect(await visibleText(before.page)).toContain("duas condições devem ser atendidas");
    await expect(before.page.locator("article", { hasText: "Simulado 03" }).first()).toContainText("e após a conclusão do anterior");
    const after = await openJourney(context, "x", "simulados", 1440, payload("schedule_only", specs));
    const text = await visibleText(after.page);
    expect(text).toContain("sem precisar concluir os anteriores");
    assertNone(text, FORBIDDEN_PREVIOUS);
  });

  test("Mensagens personalizadas do administrador são exibidas sem alteração em qualquer modalidade", async ({ context }) => {
    const custom = {
      welcome_title: "Boas-vindas personalizadas",
      welcome_message: "Para acessar cada próximo Simulado, duas condições precisam ser atendidas: chegar a data prevista e ter realizado o anterior.",
      study_strategy: "• Fique de olho nas datas de liberação dos simulados.",
      important_guidelines: "• Leia atentamente todas as informações.",
      journey_highlights: ["cronograma_progressivo"],
    };
    const { page } = await openJourney(context, "x", "dados", 1440, payload("schedule_only", [[1, -30, "completed"], [2, 10, "locked"]], custom));
    const text = await visibleText(page);
    for (const value of [custom.welcome_title, custom.welcome_message, custom.study_strategy, custom.important_guidelines, "Cronograma progressivo"]) expect(text).toContain(value);
  });

  test("Celular (390 px): textos completos e sem rolagem horizontal nas três modalidades", async ({ context }) => {
    for (const scenario of ["cronograma", "progressiva", "integral-antes", "integral-na-data", "integral-depois"]) {
      const { page } = await openJourney(context, scenario, "simulados", 390);
      await closeLateModal(page);
      expect(await noHorizontalScroll(page), scenario).toBeLessThanOrEqual(0);
      await page.close();
    }
  });
});

// ---------------------------------------------------------------------------
// Lista de Jornadas e modal explicativo
// ---------------------------------------------------------------------------

function listItem(mode: string, description: string | null, status = "active", id = "sj-1") {
  return {
    id, jornada_id: `jor-${id}`, started_at: shift(-10), expires_at: shift(80), created_at: shift(-10), status, title: `Jornada ${id}`, description,
    scope_type: "general", category: "administrativo", card_image_url: null, contest_name: null, duration_days: 90, duration_months: 3,
    planned_simulados_count: 4, exam_date: null, effective_end_date: null, release_mode: mode, total_simulados: 4, completed_simulados: 1,
    available_simulados: 1, progress_percent: 25,
  };
}

test.describe("Lista de Jornadas — descrição substituta", () => {
  test("segue a modalidade e preserva a descrição personalizada", async ({ context }) => {
    const { page } = await openPage(context, "/minhas-jornadas", {
      "/api/student/jornadas": {
        ok: true,
        jornadas: [
          listItem("schedule_only", null, "active", "a"),
          listItem("schedule_and_previous", null, "active", "b"),
          listItem("schedule_and_previous_full_release", null, "active", "c"),
          listItem("schedule_only", "Descrição cadastrada pelo administrador.", "active", "d"),
        ],
      },
    });
    await page.getByText("Jornada a").first().waitFor();
    const text = await visibleText(page);
    expect(text).toContain("Jornada de simulados liberados conforme o cronograma individual de cada aluno.");
    expect(text).toContain("Jornada progressiva de simulados, com cronograma individual por aluno.");
    expect(text).toContain("Jornada progressiva de simulados, com acesso integral na data do último simulado.");
    expect(text).toContain("Descrição cadastrada pelo administrador.");
    await page.screenshot({ path: path.join(SHOTS, "lista-jornadas-1440.png"), fullPage: true });
  });
});

async function explainerStep4(context: BrowserContext, jornadas: unknown[] | null, shot?: string, width = 1440) {
  const api = jornadas ? { "/api/student/jornadas": { ok: true, jornadas } } : {};
  const { page } = await openPage(context, "/explicacao", api, width);
  await page.getByRole("button", { name: "Ir para a tela 4" }).click();
  // Transição do modal (saída 150 ms + entrada 360 ms + animação CSS de 500 ms).
  await page.waitForTimeout(1300);
  if (shot) await page.screenshot({ path: path.join(SHOTS, shot) });
  const text = await visibleText(page);
  await page.close();
  return text;
}

test.describe("Modal explicativo — etapa de liberação por modalidade", () => {
  test("uma modalidade: instruções específicas", async ({ context }) => {
    const cases: Array<[string, string, string, RegExp[]]> = [
      ["schedule_only", "Liberação por cronograma", "Você pode realizar os disponíveis na ordem que preferir, sem precisar concluir os anteriores.", FORBIDDEN_PREVIOUS],
      ["schedule_and_previous", "Liberação progressiva", "Para liberar os próximos, duas condições devem ser atendidas: chegar a data programada e concluir o simulado anterior.", [/ordem que preferir/]],
      ["schedule_and_previous_full_release", "Liberação progressiva com acesso integral", "Na data programada do último simulado, todos os restantes são liberados automaticamente, e você pode realizá-los na ordem que preferir.", []],
    ];
    for (const [mode, title, fragment, forbidden] of cases) {
      const text = await explainerStep4(context, [listItem(mode, null)], `explicacao-${mode}-1440.png`);
      expect(text).toContain(title);
      expect(text).toContain(fragment);
      expect(text).toContain("A cada liberação, você recebe um aviso.");
      assertNone(text, forbidden);
    }
    await explainerStep4(context, [listItem("schedule_and_previous_full_release", null)], "explicacao-integral-390.png", 390);
  });

  test("modalidades diferentes: orienta a consultar cada Jornada; sem Jornada ativa ou sem resposta: texto geral", async ({ context }) => {
    const mixed = await explainerStep4(context, [listItem("schedule_only", null, "active", "a"), listItem("schedule_and_previous", null, "active", "b"), listItem("schedule_and_previous_full_release", null, "expired", "c")]);
    expect(mixed).toContain("Os simulados são liberados conforme a regra de cada Jornada");
    expect(mixed).toContain('a seção "Como funciona" explica a regra que vale para ela');
    const onlyExpired = await explainerStep4(context, [listItem("schedule_only", null, "expired")]);
    expect(onlyExpired).toContain("Os simulados são liberados aos poucos");
    const failed = await explainerStep4(context, null);
    expect(failed).toContain("Os simulados são liberados aos poucos");
  });
});

// ---------------------------------------------------------------------------
// Capturas da área do aluno
// ---------------------------------------------------------------------------

test("capturas: três modalidades, antes, na data e depois da liberação integral (desktop e celular)", async ({ context }) => {
  for (const scenario of ["cronograma", "progressiva", "integral-antes", "integral-na-data", "integral-depois"]) {
    for (const width of [1440, 390]) {
      const { page } = await openJourney(context, scenario, "simulados", width);
      await closeLateModal(page);
      await page.screenshot({ path: path.join(SHOTS, `${scenario}-simulados-${width}.png`), fullPage: true });
      await page.locator("section", { has: page.locator("article.student-detail-simulado-card") }).first().screenshot({ path: path.join(SHOTS, `${scenario}-cards-${width}.png`) });
      await page.locator(".student-detail-info").first().screenshot({ path: path.join(SHOTS, `${scenario}-quadro-${width}.png`) });
      await page.close();
    }
    const dados = await openJourney(context, scenario, "dados", 1440);
    await closeLateModal(dados.page);
    await dados.page.locator(".student-data-guidance-grid").first().screenshot({ path: path.join(SHOTS, `${scenario}-como-funciona-1440.png`) });
    await dados.page.locator(".student-data-summary").first().screenshot({ path: path.join(SHOTS, `${scenario}-resumo-1440.png`) });
    await dados.page.close();
  }
});

// ---------------------------------------------------------------------------
// Mensagem de bloqueio da API do Simulado (rota real, banco em memória)
// ---------------------------------------------------------------------------

function memoryDb(tables: Record<string, any[]>) {
  return {
    from(table: string) {
      let rows = [...(tables[table] || [])];
      let columns = "";
      let mode: "many" | "single" | "maybe" = "many";
      const builder: any = {
        select(value: string) { columns = value || ""; return builder; },
        eq(key: string, value: unknown) { rows = rows.filter((row) => row[key] === value); return builder; },
        neq(key: string, value: unknown) { rows = rows.filter((row) => row[key] !== value); return builder; },
        gt(key: string, value: any) { rows = rows.filter((row) => row[key] > value); return builder; },
        in(key: string, values: unknown[]) { rows = rows.filter((row) => values.includes(row[key])); return builder; },
        order(key: string, options: { ascending?: boolean } = {}) {
          const direction = options.ascending === false ? -1 : 1;
          rows.sort((a, b) => (a[key] > b[key] ? 1 : a[key] < b[key] ? -1 : 0) * direction);
          return builder;
        },
        limit(count: number) { rows = rows.slice(0, count); return builder; },
        maybeSingle() { mode = "maybe"; return builder; },
        single() { mode = "single"; return builder; },
        then(resolve: any, reject: any) {
          const out = rows.map((row) => (table === "student_jornadas" && columns.includes("jornadas:jornada_id")
            ? { ...row, jornadas: (tables.jornadas || []).find((item) => item.id === row.jornada_id) || null }
            : table === "simulado_event_participants" && columns.includes("simulado_events:event_id")
              ? { ...row, simulado_events: (tables.simulado_events || []).find((item) => item.id === row.event_id) || null }
              : { ...row }));
          const data = mode === "many" ? out : out[0] ?? null;
          const error = mode === "single" && !data ? { message: "not found" } : null;
          return Promise.resolve({ data, error }).then(resolve, reject);
        },
      };
      return builder;
    },
  };
}

function loadSimuladoRoute(db: any) {
  const utils = loadTs(fs.readFileSync("app/admin/jornadas/utils.ts", "utf8"), {});
  const modules: Record<string, unknown> = {
    "next/server": { NextResponse: Response },
    "@/lib/server/supabaseAdmin": { createSupabaseAdminClient: () => db },
    "@/lib/server/supabaseStudentAuth": { getStudentFromRequest: async () => ({ id: "stu-1" }) },
    "@/lib/server/studentAssertions": { assertStudentCanAccessSimulado: async () => null, getContextualSimuladoAttempts: async () => [] },
    "@/app/lib/server/auditLogger": { logStudentActivity: async () => {}, logSystemError: async () => {} },
    "@/app/admin/jornadas/utils": utils,
  };
  return loadTs(fs.readFileSync("app/api/student/simulados/[id]/route.ts", "utf8"), modules);
}

function loadTs(source: string, modules: Record<string, unknown>) {
  const exports = {};
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  vm.runInNewContext(output, { exports, require: (name: string) => modules[name] || {}, process: { env: {} }, Request, Response, URL, console, Date });
  return exports as any;
}

async function blockMessage(db: any, simuladoId: string) {
  const route = loadSimuladoRoute(db);
  const response = await route.GET(new Request(`http://localhost/api/student/simulados/${simuladoId}`), { params: Promise.resolve({ id: simuladoId }) });
  return { status: response.status, body: await response.json() };
}

test.describe("API do Simulado bloqueado — mensagem com data brasileira e condição real", () => {
  const today = new Date().toISOString().slice(0, 10);
  const real = (offset: number) => {
    const date = new Date(`${today}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + offset);
    return date.toISOString().slice(0, 10);
  };
  const realBr = (offset: number) => real(offset).split("-").reverse().join("/");

  // A rota usa o "hoje" real do servidor, então as datas aqui partem da data atual.
  async function message(mode: string, items: Array<[number, number, string]>, target: number, attempts: any[] = []) {
    const db = memoryDb({
      simulados: items.map(([order]) => ({ id: `sim-${order}`, title: `Simulado ${order}`, status: "published", simulado_questions: [] })),
      jornada_simulados: items.map(([order]) => ({ id: `js-${order}`, simulado_id: `sim-${order}` })),
      jornadas: [{ id: "jor-1", release_mode: mode }],
      student_jornadas: [{ id: "sj-1", student_id: "stu-1", jornada_id: "jor-1" }],
      student_jornada_simulados: items.map(([order, offset, status]) => ({
        id: `sjs-${order}`, student_jornada_id: "sj-1", simulado_id: `sim-${order}`, order_number: order, status, scheduled_release_at: real(offset),
      })),
      simulado_attempts: attempts,
    });
    return blockMessage(db, `sim-${target}`);
  }

  test("data futura: previsão em dd/mm/aaaa, sem data ISO", async () => {
    const result = await message("schedule_and_previous", [[1, -10, "available"], [2, 5, "locked"]], 2);
    expect(result.status).toBe(403);
    expect(result.body).toEqual({ ok: false, message: `Este simulado ainda não foi liberado na sua Jornada. Liberação prevista para ${realBr(5)}.` });
  });

  test("Progressiva, data atingida e anterior pendente: pede a conclusão do anterior", async () => {
    const result = await message("schedule_and_previous", [[1, -10, "available"], [2, -2, "locked"]], 2);
    expect(result.status).toBe(403);
    expect(result.body.message).toBe(`Este simulado ainda não foi liberado na sua Jornada. A data programada (${realBr(-2)}) já chegou. Para liberá-lo, conclua o simulado anterior.`);
  });

  test("Progressiva, anterior concluído por tentativa que conta: aguarda a rotina", async () => {
    const attempts = [{ id: "att-1", student_id: "stu-1", student_jornada_simulado_id: "sjs-1", status: "completed", counts_toward_limit: true }];
    const result = await message("schedule_and_previous", [[1, -10, "available"], [2, -2, "locked"]], 2, attempts);
    expect(result.body.message).toBe(`Este simulado ainda não foi liberado na sua Jornada. A data programada (${realBr(-2)}) já chegou. A liberação automática está prevista para a próxima rotina de processamento.`);
  });

  test("Por cronograma, data atingida: aguarda a rotina, sem exigir o anterior", async () => {
    const result = await message("schedule_only", [[1, -10, "available"], [2, -2, "locked"]], 2);
    expect(result.status).toBe(403);
    expect(result.body.message).toContain("A liberação automática está prevista para a próxima rotina de processamento.");
    expect(result.body.message).not.toMatch(/anterior/);
  });

  test("Acesso integral antes da data final: anterior ou liberação integral; depois dela: rotina", async () => {
    const before = await message("schedule_and_previous_full_release", [[1, -10, "available"], [2, -2, "locked"], [3, 6, "locked"]], 2);
    expect(before.body.message).toBe(`Este simulado ainda não foi liberado na sua Jornada. A data programada (${realBr(-2)}) já chegou. Para liberá-lo, conclua o simulado anterior ou aguarde a liberação integral em ${realBr(6)}.`);
    const after = await message("schedule_and_previous_full_release", [[1, -10, "available"], [2, -2, "locked"], [3, 0, "locked"]], 2);
    expect(after.body.message).toContain("A liberação automática está prevista para a próxima rotina de processamento.");
  });

  test("decisão de acesso inalterada: Simulado liberado segue o mesmo fluxo e nenhuma mensagem usa data ISO", async () => {
    const result = await message("schedule_only", [[1, -10, "locked"]], 1);
    expect(result.status).toBe(403);
    expect(result.body.message).not.toMatch(/\d{4}-\d{2}-\d{2}/);
  });
});

// ---------------------------------------------------------------------------
// /meus-simulados — Simulados de Jornada bloqueados (API real + tela real)
// ---------------------------------------------------------------------------

const todayReal = () => new Date().toISOString().slice(0, 10);
function realShift(offset: number) {
  const date = new Date(`${todayReal()}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

test.describe("lockedReleaseCondition — comunicação do Simulado bloqueado", () => {
  const utils = () => loadTs(fs.readFileSync("app/admin/jornadas/utils.ts", "utf8"), {});
  const T = "2026-12-03";
  const cond = (mode: string, scheduled: string, final: string | null, previousCompleted: boolean) =>
    utils().lockedReleaseCondition({ mode, scheduledReleaseAt: scheduled, finalReleaseAt: final, previousCompleted, today: T });

  test("por modalidade, data futura ou atingida, anterior concluído ou não", () => {
    expect(cond("schedule_only", "2026-12-10", "2026-12-20", false)).toBe("scheduled");
    expect(cond("schedule_only", "2026-12-01", "2026-12-20", false)).toBe("awaiting_routine");
    expect(cond("schedule_and_previous", "2026-12-10", "2026-12-20", false)).toBe("scheduled_after_previous");
    expect(cond("schedule_and_previous", "2026-12-10", "2026-12-20", true)).toBe("scheduled");
    expect(cond("schedule_and_previous", "2026-12-01", "2026-12-20", false)).toBe("awaiting_previous");
    expect(cond("schedule_and_previous", "2026-12-01", "2026-12-20", true)).toBe("awaiting_routine");
    expect(cond("schedule_and_previous", "2026-12-20", "2026-12-20", false)).toBe("scheduled_after_previous");
    expect(cond("schedule_and_previous_full_release", "2026-12-10", "2026-12-20", false)).toBe("scheduled_after_previous");
    expect(cond("schedule_and_previous_full_release", "2026-12-20", "2026-12-20", false)).toBe("scheduled_full_release");
    expect(cond("schedule_and_previous_full_release", "2026-12-01", "2026-12-20", false)).toBe("awaiting_previous_or_full_release");
    expect(cond("schedule_and_previous_full_release", "2026-12-01", "2026-12-03", false)).toBe("awaiting_routine");
    expect(cond("schedule_and_previous_full_release", "2026-12-01", "2026-11-30", false)).toBe("awaiting_routine");
  });
});

type ListItemSpec = [order: number, offset: number, status: string];

function listDb(mode: string, items: ListItemSpec[], options: { attempts?: any[]; enrollment?: Record<string, unknown>; event?: boolean } = {}) {
  const simuladoIds = items.map(([order]) => `sim-${order}`).concat(options.event ? ["sim-ev"] : []);
  return memoryDb({
    simulados: simuladoIds.map((id, index) => ({ id, title: id, description: null, question_count: 10, time_limit_minutes: 60, scoring_model: "traditional", instant_feedback_enabled: false, feedback_mode: "final_only", show_answer_key_on_finish: true, published_at: `2026-01-${String(10 + index).padStart(2, "0")}`, status: "published", simulado_questions: [] })),
    jornadas: [{ id: "jor-1", title: "Jornada QA", max_attempts: 3, release_mode: mode }],
    student_jornadas: [{ id: "sj-1", student_id: "stu-1", jornada_id: "jor-1", status: "active", expires_at: realShift(40), ...options.enrollment }],
    student_jornada_simulados: items.map(([order, offset, status]) => ({ id: `sjs-${order}`, student_jornada_id: "sj-1", simulado_id: `sim-${order}`, order_number: order, status, scheduled_release_at: realShift(offset) })),
    simulado_event_participants: options.event ? [{ id: "part-1", event_id: "ev-1", student_id: "stu-1", access_status: "active", result_released_at: null }] : [],
    simulado_events: options.event ? [{ id: "ev-1", name: "Evento QA", status: "active", starts_at: `${realShift(-1)}T10:00:00Z`, ends_at: `${realShift(5)}T10:00:00Z`, simulado_id: "sim-ev", max_attempts: 2 }] : [],
    simulado_attempts: options.attempts || [],
  });
}

async function listRoute(db: any, version: "current" | "head" = "current") {
  const modules: Record<string, unknown> = {
    "next/server": { NextResponse: Response },
    "@/lib/server/supabaseAdmin": { createSupabaseAdminClient: () => db },
    "@/lib/server/supabaseStudentAuth": { getStudentFromRequest: async () => ({ id: "stu-1" }) },
    "@/lib/server/contextualSimuladoSettings": { resolveContextualSettings: async () => ({}) },
    "@/app/lib/server/auditLogger": { logSystemError: async () => {} },
    "@/lib/server/simuladoEvents": loadTs(fs.readFileSync("lib/server/simuladoEvents.ts", "utf8"), {}),
    "@/app/admin/jornadas/utils": loadTs(fs.readFileSync("app/admin/jornadas/utils.ts", "utf8"), {}),
  };
  const source = version === "head"
    ? (await import("node:child_process")).execFileSync("git", ["show", "HEAD:app/api/student/simulados/route.ts"], { encoding: "utf8" })
    : fs.readFileSync("app/api/student/simulados/route.ts", "utf8");
  const route = loadTs(source, modules);
  const response = await route.GET(new Request("http://localhost/api/student/simulados"));
  return { status: response.status, body: await response.json() };
}

const byId = (body: any) => Object.fromEntries(body.simulados.map((item: any) => [item.id, item]));

test.describe("API /api/student/simulados — condição dos Simulados de Jornada bloqueados", () => {
  test("Por cronograma: data atingida aguarda a rotina; data futura é previsão", async () => {
    const { body } = await listRoute(listDb("schedule_only", [[1, -10, "available"], [2, -1, "locked"], [3, 5, "locked"]]));
    const items = byId(body);
    expect(items["sim-1"]).toMatchObject({ locked: false, release_condition: null, full_release_at: null });
    expect(items["sim-2"]).toMatchObject({ locked: true, release_condition: "awaiting_routine", release_date: realShift(-1), full_release_at: null });
    expect(items["sim-3"]).toMatchObject({ locked: true, release_condition: "scheduled" });
  });

  test("Progressiva: anterior pendente, concluído por tentativa que conta, e data futura dependente do anterior", async () => {
    const pending = byId((await listRoute(listDb("schedule_and_previous", [[1, -10, "available"], [2, -2, "locked"], [3, 5, "locked"]]))).body);
    expect(pending["sim-2"].release_condition).toBe("awaiting_previous");
    expect(pending["sim-3"].release_condition).toBe("scheduled_after_previous");
    const attempts = [{ id: "att-1", student_id: "stu-1", simulado_id: "sim-1", student_jornada_simulado_id: "sjs-1", status: "completed", counts_toward_limit: true, attempt_context: "jornada" }];
    const done = byId((await listRoute(listDb("schedule_and_previous", [[1, -10, "available"], [2, -2, "locked"], [3, 5, "locked"]], { attempts }))).body);
    expect(done["sim-2"].release_condition).toBe("awaiting_routine");
  });

  test("Acesso integral: antes da data, na data (antes da rotina), liberação parcial e após a liberação", async () => {
    const before = byId((await listRoute(listDb("schedule_and_previous_full_release", [[1, -10, "available"], [2, -2, "locked"], [3, 10, "locked"]]))).body);
    expect(before["sim-2"]).toMatchObject({ release_condition: "awaiting_previous_or_full_release", full_release_at: realShift(10) });
    expect(before["sim-3"]).toMatchObject({ release_condition: "scheduled_full_release", full_release_at: realShift(10) });
    const onDate = byId((await listRoute(listDb("schedule_and_previous_full_release", [[1, -10, "available"], [2, -5, "locked"], [3, 0, "locked"]]))).body);
    expect(onDate["sim-2"].release_condition).toBe("awaiting_routine");
    expect(onDate["sim-3"].release_condition).toBe("awaiting_routine");
    const partial = byId((await listRoute(listDb("schedule_and_previous_full_release", [[1, -10, "available"], [2, -5, "available"], [3, -1, "locked"]]))).body);
    expect(partial["sim-2"]).toMatchObject({ locked: false, release_condition: null });
    expect(partial["sim-3"].release_condition).toBe("awaiting_routine");
    const after = byId((await listRoute(listDb("schedule_and_previous_full_release", [[1, -10, "available"], [2, -5, "available"], [3, -1, "available"]]))).body);
    expect(Object.values(after).every((item: any) => item.locked === false && item.release_condition === null)).toBe(true);
  });

  test("matrícula expirada ou pausada não aparece (nenhuma promessa de liberação)", async () => {
    for (const enrollment of [{ expires_at: realShift(-1) }, { expires_at: todayReal() }, { status: "paused" }]) {
      const { body } = await listRoute(listDb("schedule_and_previous_full_release", [[1, -10, "available"], [2, -2, "locked"], [3, 5, "locked"]], { enrollment }));
      expect(body.simulados).toEqual([]);
    }
  });

  test("Eventos e todos os demais campos: idênticos ao HEAD (só release_condition e full_release_at são novos)", async () => {
    for (const mode of ["schedule_only", "schedule_and_previous", "schedule_and_previous_full_release"]) {
      const items: ListItemSpec[] = [[1, -10, "completed"], [2, -2, "locked"], [3, 5, "locked"]];
      const current = await listRoute(listDb(mode, items, { event: true }));
      const head = await listRoute(listDb(mode, items, { event: true }), "head");
      expect(current.status).toBe(head.status);
      const strip = (body: any) => body.simulados.map(({ release_condition, full_release_at, ...rest }: any) => rest);
      expect(strip(current.body)).toEqual(strip(head.body));
      const event = byId(current.body)["sim-ev"];
      expect(event).toMatchObject({ locked: false, release_date: null, release_condition: null, full_release_at: null, event_name: "Evento QA" });
    }
  });
});

function pageItem(id: string, overrides: Record<string, unknown>) {
  return {
    id, title: `Simulado ${id}`, description: null, question_count: 25, time_limit_minutes: 60, attempt_limit: 3, scoring_model: "traditional",
    instant_feedback_enabled: false, feedback_mode: "final_only", published_at: "2026-10-01T10:00:00Z", student_status: "not_started",
    attempts_used: 0, attempts_completed: 0, attempts_incomplete: 0, attempts_remaining: 3, in_progress_attempt: null, last_completed_attempt: null,
    disqualified_count: 0, locked: true, release_date: null, release_condition: null, full_release_at: null, jornada_id: "sj-1",
    jornada_title: "Jornada QA", event_id: null, event_name: null, event_result_released: null, ...overrides,
  };
}

const PAGE_ITEMS = [
  pageItem("liberado", { locked: false, release_date: null, published_at: `${realShift(-12)}T10:00:00Z` }),
  pageItem("futuro", { release_date: realShift(6), release_condition: "scheduled" }),
  pageItem("futuro-anterior", { release_date: realShift(8), release_condition: "scheduled_after_previous" }),
  pageItem("integral-data", { release_date: realShift(20), release_condition: "scheduled_full_release", full_release_at: realShift(20) }),
  pageItem("atrasado", { release_date: realShift(-2), release_condition: "awaiting_previous" }),
  pageItem("atrasado-integral", { release_date: realShift(-3), release_condition: "awaiting_previous_or_full_release", full_release_at: realShift(20) }),
  pageItem("rotina", { release_date: realShift(0), release_condition: "awaiting_routine" }),
  pageItem("evento", { locked: false, jornada_id: null, jornada_title: null, event_id: "ev-1", event_name: "Evento QA", release_date: null, published_at: `${realShift(-1)}T10:00:00Z` }),
];
const realBrDate = (offset: number) => realShift(offset).split("-").reverse().join("/");

test.describe("/meus-simulados — tela real", () => {
  async function openList(context: BrowserContext, width = 1440) {
    const opened = await openPage(context, "/meus-simulados", { "/api/student/simulados": { ok: true, simulados: PAGE_ITEMS } }, width);
    await opened.page.getByText("Simulado futuro", { exact: true }).first().waitFor();
    return opened;
  }
  const card = (page: Page, id: string) => page.locator("article", { has: page.getByText(`Simulado ${id}`, { exact: true }) }).first();

  test("datas futuras como previsão, datas passadas com a condição real; Evento e liberado sem mudança", async ({ context }) => {
    const { page, errors } = await openList(context);
    await expect(card(page, "futuro")).toContainText(`Será liberado em${realBrDate(6)}`);
    await expect(card(page, "futuro").locator("[data-release-condition]")).toHaveCount(0);
    await expect(card(page, "futuro-anterior")).toContainText(`Será liberado em${realBrDate(8)}e após a conclusão do anterior`);
    await expect(card(page, "integral-data")).toContainText(`Será liberado em${realBrDate(20)}Data da liberação integral`);
    await expect(card(page, "atrasado")).toContainText(`Data programada${realBrDate(-2)}Conclua o anterior para liberar`);
    await expect(card(page, "atrasado-integral")).toContainText(`Data programada${realBrDate(-3)}Conclua o anterior ou aguarde a liberação integral em ${realBrDate(20)}`);
    await expect(card(page, "rotina")).toContainText(`Data programada${realBrDate(0)}Liberação automática na próxima rotina de processamento`);
    for (const id of ["atrasado", "atrasado-integral", "rotina"]) await expect(card(page, id)).not.toContainText("Será liberado em");
    await expect(card(page, "liberado")).toContainText(`Liberado em${realBrDate(-12)}`);
    await expect(card(page, "evento")).toContainText("Liberado em");
    await expect(card(page, "evento").locator("[data-release-condition]")).toHaveCount(0);
    expect(errors).toEqual([]);
    await page.screenshot({ path: path.join(SHOTS, "meus-simulados-1440.png"), fullPage: true });
  });

  test("sem condição informada (falha de leitura): data passada não vira previsão", async ({ context }) => {
    const items = [pageItem("sem-condicao", { release_date: realShift(-4), release_condition: null }), pageItem("sem-condicao-futura", { release_date: realShift(4), release_condition: null })];
    const { page } = await openPage(context, "/meus-simulados", { "/api/student/simulados": { ok: true, simulados: items } });
    await page.getByText("Simulado sem-condicao", { exact: true }).first().waitFor();
    await expect(card(page, "sem-condicao")).toContainText(`Data programada${realBrDate(-4)}`);
    await expect(card(page, "sem-condicao-futura")).toContainText(`Será liberado em${realBrDate(4)}`);
  });

  test("celular (390 px): sem rolagem horizontal", async ({ context }) => {
    const { page } = await openList(context, 390);
    expect(await noHorizontalScroll(page)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: path.join(SHOTS, "meus-simulados-390.png"), fullPage: true });
  });
});
