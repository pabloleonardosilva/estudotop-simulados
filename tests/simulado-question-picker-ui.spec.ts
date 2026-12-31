/* eslint-disable @typescript-eslint/no-explicit-any */
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import ts from "typescript";

// Seleção e criação de questões na tela REAL do Simulado (e Banco, Revisar e
// editor padrão, para comparação), com React no Chromium e o CSS do build.
// Toda a rede é interceptada e os dados são fictícios: nada chega ao Supabase.
// Capturas opcionais: PICKER_SHOTS=<pasta>.

const root = process.cwd();
const ORIGIN = "http://localhost:47397";
const SIM = "20000000-0000-4000-8000-000000000001";

const DISCIPLINES = [{ id: "d-info", name: "Informática" }, { id: "d-dir", name: "Direito Constitucional" }];
const SUBJECTS = [
  { id: "s-google", name: "Google Search", discipline_id: "d-info" },
  { id: "s-hard", name: "Hardware", discipline_id: "d-info" },
  { id: "s-red", name: "Redes de Computadores", discipline_id: "d-info" },
  { id: "s-con", name: "Constitucionalismo", discipline_id: "d-dir" },
];
const BOARDS = [{ id: "b-ceb", name: "Cebraspe" }, { id: "b-fgv", name: "FGV" }, { id: "b-top", name: "Estudo TOP" }];
const TOPICS = [
  { id: "t-site", name: "Operador site", subject_id: "s-google", discipline_id: "d-info", is_active: true },
  { id: "t-ram", name: "Memória RAM", subject_id: "s-hard", discipline_id: "d-info", is_active: true },
  { id: "t-osi", name: "Modelo OSI", subject_id: "s-red", discipline_id: "d-info", is_active: true },
  { id: "t-poder", name: "Poder constituinte", subject_id: "s-con", discipline_id: "d-dir", is_active: true },
];
const code = (n: number) => `ET${String(n).padStart(4, "0")}`;
function bankQuestion(n: number) {
  const subject = SUBJECTS[n % 4];
  const discipline = DISCIPLINES.find((item) => item.id === subject.discipline_id)!;
  const trueFalse = n % 5 === 0;
  return {
    id: `q-${n}`, code: code(n), status: "published", created_at: "2026-01-01T00:00:00Z",
    statement: `<p>Questão <strong>${n}</strong> sobre ${subject.name}: assinale a afirmação correta.</p>`,
    explanation_text: `<p>Explicação original ${n}.</p>`, evaluated_topics: n % 9 === 0 ? [] : [TOPICS[n % 4].name],
    difficulty_level: (n % 5) + 1, year: 2020 + (n % 5), orgao: n % 3 === 0 ? "PC-RR" : null, image_url: n === 4 ? "https://img.test/q4.png" : null,
    question_type: trueFalse ? "true_false" : "multiple_choice", inspiration_board_id: null, exam_boards: BOARDS[n % 3], exam_board_id: BOARDS[n % 3].id,
    discipline_id: discipline.id, discipline, subject_id: subject.id, subjects: { ...subject, disciplines: discipline }, question_subjects: [{ subjects: { ...subject, disciplines: discipline } }],
    question_alternatives: (trueFalse ? ["Certo", "Errado"] : ["Primeira opção", "Segunda opção", "Terceira opção", "Quarta opção"]).map((text, index) => ({
      id: `q-${n}-a${index}`, label: trueFalse ? text[0] : "ABCD"[index], text: trueFalse ? text : `<p>${text} da questão ${n}</p>`, image_url: null, is_correct: index === 1, order_number: index + 1,
    })),
    simulado_questions: [], correct_count: 0, wrong_count: 0, total_answered_count: 0, accuracy_rate: null,
  };
}
const BANK = Array.from({ length: 95 }, (_, index) => bankQuestion(index + 1));
const LINKED = [1, 2, 3];

const SESSION = `export const supabase = { auth: { getSession: async () => ({ data: { session: { access_token: "t", user: {} } } }), getUser: async () => ({ data: { user: null } }) } };`;
const STUBS: Record<string, string> = {
  "next/navigation": `
    const router = { push(href: string) { (window as any).__router.push(href); }, replace() {}, refresh() { (window as any).__router.push("refresh"); }, back() {} };
    (window as any).__router = [];
    export function useRouter() { return router; }
    export function useSearchParams() { return new URLSearchParams(window.location.search); }
    export function useParams() { return {}; }
    export function usePathname() { return window.location.pathname; }`,
  "next/link": `
    import { createElement } from "react";
    export default function Link({ href, children, ...rest }: any) { return createElement("a", { href, ...rest }, children); }`,
  "@/app/lib/supabase/client": SESSION,
  "@/lib/supabase/client": SESSION,
};

function resolveFile(base: string) {
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, `${base}.js`, path.join(base, "index.ts"), path.join(base, "index.tsx"), path.join(base, "index.js")]) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
  }
  throw new Error(`Não resolvido: ${base}`);
}

function buildBundle() {
  const modules = new Map<string, { id: number; code: string; deps: Record<string, number> }>();
  function add(file: string, override?: string): number {
    const existing = modules.get(file);
    if (existing) return existing.id;
    const record = { id: modules.size, code: "", deps: {} as Record<string, number> };
    modules.set(file, record);
    let source = override ?? fs.readFileSync(file, "utf8");
    if (override !== undefined || /\.(tsx?|mjs)$/.test(file)) {
      source = ts.transpileModule(source, {
        fileName: /\.tsx?$/.test(file) ? file : `${file}.tsx`,
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
      }).outputText;
    }
    for (const match of source.matchAll(/require\((["'])([^"']+)\1\)/g)) {
      const specifier = match[2];
      if (specifier in record.deps) continue;
      if (specifier in STUBS) { record.deps[specifier] = add(`__stub__${specifier}.tsx`, STUBS[specifier]); continue; }
      try {
        const resolved = specifier.startsWith("@/") ? resolveFile(path.join(root, specifier.slice(2)))
          : specifier.startsWith(".") ? resolveFile(path.resolve(path.dirname(file), specifier))
          : createRequire(path.isAbsolute(file) ? file : path.join(root, "x.js")).resolve(specifier);
        record.deps[specifier] = add(resolved);
      } catch {
        // require citado só em ramo não executado no navegador.
      }
    }
    record.code = source;
    return record.id;
  }
  const entryId = add(path.join(root, "__simulado_picker_entry__.tsx"), `
    import { createRoot } from "react-dom/client";
    import Simulado from "@/app/simulados/[id]/editar/page-client";
    import Banco from "@/app/questoes/page-client";
    import Revisar from "@/app/questoes/revisar/page-client";
    import Nova from "@/app/questoes/nova/page-client";
    import Editar from "@/app/questoes/[id]/editar/page-client";
    const pages: any = { simulado: Simulado, banco: Banco, revisar: Revisar, editar: Editar, nova: Nova };
    const w = window as any;
    const Page = pages[w.__page === "nova-vazia" ? "nova" : w.__page];
    createRoot(document.getElementById("root")!).render(<Page {...w.__props} />);`);
  const definitions = [...modules.values()].sort((a, b) => a.id - b.id)
    .map((record) => `[function(module, exports, require){\n${record.code}\n}, ${JSON.stringify(record.deps)}]`).join(",\n");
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

const relation = (id: string, order: number, question: any) => ({ id: `link-${id}`, simulado_id: SIM, question_id: id, order_number: order, points: 1, status: "active", questions: question });
const SIMULADO = {
  id: SIM, title: "Simulado PCMG", description: "", discipline_id: "d-info", status: "draft", question_count: 10, time_limit_minutes: 60, navigation_type: "open",
  show_result_on_finish: true, show_answer_key_on_finish: true, instant_feedback_enabled: false, feedback_mode: "final_only", show_teacher_comment: true, shuffle_questions: false, shuffle_alternatives: false,
  allow_blank_answers: true, scoring_model: "traditional", owl_help_enabled: false, owl_help_limit: null, anti_tab_switch_enabled: true, anti_window_blur_enabled: true, created_at: "2026-01-01", updated_at: "2026-01-01",
};
const catalog = { disciplines: DISCIPLINES, subjects: SUBJECTS, boards: BOARDS, topics: TOPICS };
const PAGES: Record<string, { props: any }> = {
  simulado: { props: { simulado: SIMULADO, initialRelations: LINKED.map((n, index) => relation(`q-${n}`, index + 1, BANK[n - 1])), jornadas: [{ id: "j-1", title: "Jornada PCMG" }], ...catalog } },
  banco: { props: { initialQuestions: BANK, ...catalog, initialFilters: { subjectIds: ["s-google", "s-hard"], disciplineId: "d-info" }, initialStatusCounts: { published: 95 } } },
  revisar: { props: { initialQuestions: BANK.slice(0, 12).map((item) => ({ ...item, status: "pending_review" })), ...catalog, initialFilters: { subjectIds: ["s-google", "s-hard"], disciplineId: "d-info" } } },
  nova: { props: { ...catalog, modelQuestions: BANK, bankTemplate: BANK[3], returnTo: "/questoes?assunto=s-google" } },
  "nova-vazia": { props: { ...catalog, modelQuestions: BANK, bankTemplate: null, returnTo: null } },
  editar: { props: { question: BANK[5], ...catalog, navigation: { currentIndex: 0, total: 1, previousQuestionId: null, nextQuestionId: null }, backUrl: null } },
};

type Reply = { status: number; body: any };
let bundleCache: string | null = null;
let context: BrowserContext;
let linked: string[];
let calls: Array<{ method: string; path: string; body: any }>;
let created: number;
let respond: Record<string, (body: any) => Promise<Reply | null> | Reply | null>;

const callsTo = (method: string, pathname: string) => calls.filter((call) => call.method === method && call.path === pathname);
const LINK_PATH = `/api/admin/simulados/${SIM}/questions`;

test.use({ actionTimeout: 10_000 });
test.beforeEach(async ({ browser }, info) => {
  bundleCache ??= buildBundle();
  const dir = path.join(root, ".next/static/chunks");
  const css = fs.existsSync(dir) ? fs.readdirSync(dir).filter((file) => file.endsWith(".css")) : [];
  if (!css.length) throw new Error("Rode `npm run build` antes desta suíte.");
  linked = LINKED.map((n) => `q-${n}`); calls = []; created = 0; respond = {};
  context = await browser.newContext({ viewport: info.title.includes("celular") ? { width: 390, height: 844 } : { width: 1366, height: 860 } });
  await context.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    if (url.origin !== ORIGIN) return route.abort();
    if (url.pathname === "/__bundle.js") return route.fulfill({ contentType: "text/javascript; charset=utf-8", body: bundleCache! });
    if (url.pathname.startsWith("/_next/static/")) { const file = path.join(root, ".next", url.pathname.slice("/_next".length)); if (fs.existsSync(file)) return route.fulfill({ path: file }); }
    if (url.pathname.startsWith("/api/")) {
      const method = request.method();
      const body = method === "GET" ? null : request.postDataJSON();
      calls.push({ method, path: url.pathname, body });
      const custom = await respond[`${method} ${url.pathname}`]?.(body);
      if (custom) return json(custom.body, custom.status);
      if (method === "GET" && url.pathname === "/api/admin/questions") return json({ ok: true, questions: BANK, jornadaQuestionIds: { "j-1": ["q-4", "q-5", "q-6"] } });
      if (url.pathname === "/api/admin/topics") {
        const subject = url.searchParams.get("subject_id");
        return json({ ok: true, topics: subject ? TOPICS.filter((topic) => topic.subject_id === subject) : TOPICS });
      }
      if (method === "POST" && url.pathname === "/api/admin/questions") { created += 1; return json({ ok: true, questionId: `nova-${created}`, questionCode: `ET9${String(created).padStart(3, "0")}` }, 201); }
      if (method === "POST" && url.pathname === LINK_PATH) {
        const fresh = body.question_ids.filter((id: string) => !linked.includes(id));
        linked.push(...fresh);
        return json({ ok: true, message: `${fresh.length} questão(ões) adicionada(s) ao simulado.`, added_count: fresh.length, relations: body.question_ids.map((id: string) => ({ id: `link-${id}`, simulado_id: SIM, question_id: id, order_number: linked.indexOf(id) + 1, points: 1, status: "active" })) });
      }
      return json({ ok: true, message: "ok" });
    }
    const name = url.pathname.slice(1);
    return route.fulfill({ contentType: "text/html", body: `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">${css.map((file) => `<link rel="stylesheet" href="/_next/static/chunks/${file}">`).join("")}</head><body><div class="et-interface-dark min-h-dvh bg-[#03070D]"><div class="et-admin-dark-content"><div id="root"></div></div></div><script>window.__page=${JSON.stringify(name)};window.__props=${JSON.stringify(PAGES[name]?.props ?? {}).replace(/</g, "\\u003c")};</script><script src="/__bundle.js"></script></body></html>` });
  });
});
test.afterEach(async () => { await context.close(); });

async function mount(name: string) {
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`${ORIGIN}/${name}`);
  return { page, errors };
}
const shot = async (page: Page, name: string) => {
  if (!process.env.PICKER_SHOTS) return;
  await page.waitForTimeout(450);
  await page.screenshot({ path: path.join(process.env.PICKER_SHOTS, `${name}.png`) });
};
const YEAR = String(new Date().getFullYear());
const cards = (page: Page) => page.locator("[data-picker-question]");
const card = (page: Page, n: number) => page.locator(`[data-picker-question="q-${n}"]`);
const search = (page: Page) => page.getByPlaceholder("Digite o código, nome ou enunciado...");
const found = (page: Page, total: number) => expect(page.getByText(`${total} questão(ões) encontrada(s) para os filtros atuais.`)).toBeVisible();
const composer = (page: Page) => page.locator('[role="dialog"][aria-labelledby="simulado-question-composer-title"]');
const saveButton = (page: Page) => composer(page).getByRole("button", { name: "Salvar e adicionar ao Simulado" });

async function openOrigin(page: Page, option: string) {
  await page.getByRole("button", { name: "Adicionar questões" }).first().click();
  await page.getByRole("button", { name: new RegExp(option) }).click();
}
async function openPicker() {
  const mounted = await mount("simulado");
  await openOrigin(mounted.page, "Selecionar do banco");
  await expect(cards(mounted.page).first()).toBeVisible();
  return mounted;
}
async function chooseSubjects(page: Page, names: string[]) {
  const trigger = page.getByRole("button", { name: /Assuntos|Todos os assuntos/ }).first();
  await trigger.click();
  for (const name of names) await page.getByRole("listbox").getByRole("button", { name: new RegExp(name) }).click();
  await page.getByRole("button", { name: "Aplicar", exact: true }).click();
}

test("lista sem as vinculadas, com pesquisa por código, paginação e contadores", async () => {
  const { page, errors } = await openPicker();
  await found(page, 92);
  await expect(cards(page)).toHaveCount(40);
  for (const n of LINKED) await expect(card(page, n)).toHaveCount(0);
  await expect(page.getByText("Já vinculada", { exact: true })).toHaveCount(0);
  await shot(page, "simulado-selecao-desktop");
  await page.getByRole("button", { name: "Próxima" }).click();
  await expect(page.getByText("2 / 3")).toBeVisible();
  for (const n of LINKED) await expect(card(page, n)).toHaveCount(0);
  await search(page).fill(code(2));
  await expect(cards(page)).toHaveCount(0);
  await expect(page.getByText("Nenhuma questão encontrada")).toBeVisible();
  await search(page).fill(code(20));
  await expect(cards(page)).toHaveCount(1);
  expect(errors).toEqual([]);
});

test("assuntos selecionados viram tags com remoção individual; filtros combinam e são limpos", async () => {
  const { page } = await openPicker();
  await chooseSubjects(page, ["Google Search", "Hardware"]);
  const google = page.getByRole("button", { name: "Remover Google Search" });
  await expect(google).toBeVisible();
  await expect(page.getByRole("button", { name: "Remover Hardware" })).toBeVisible();
  const expected = (subjects: string[], extra = (_: any) => true) => BANK.filter((item) => !linked.includes(item.id) && subjects.includes(item.subject_id) && extra(item)).length;
  await found(page, expected(["s-google", "s-hard"]));
  await shot(page, "simulado-filtros-tags-desktop");
  await page.getByRole("button", { name: /Sem tópicos/i }).click();
  await found(page, expected(["s-google", "s-hard"], (item) => item.evaluated_topics.length === 0));
  await page.getByRole("button", { name: /Sem tópicos/i }).click();
  await google.click();
  await expect(google).toHaveCount(0);
  await found(page, expected(["s-hard"]));
  await page.getByRole("button", { name: "Limpar filtros" }).click();
  await found(page, 92);
});

test("falha dos tópicos avisa e permite tentar de novo; falha do banco não parece banco vazio", async () => {
  respond["GET /api/admin/topics"] = () => ({ status: 500, body: { ok: false } });
  const { page } = await openPicker();
  await chooseSubjects(page, ["Hardware"]);
  await expect(page.getByRole("button", { name: /Tentar novamente/ })).toBeVisible();
  delete respond["GET /api/admin/topics"];
  await page.getByRole("button", { name: /Tentar novamente/ }).click();
  await expect(page.getByRole("button", { name: /Tentar novamente/ })).toHaveCount(0);
  await page.getByRole("button", { name: /Todos os tópicos/ }).click();
  await page.getByRole("listbox").getByRole("button", { name: /Memória RAM/ }).click();
  await page.getByRole("button", { name: "Aplicar", exact: true }).click();
  await expect(page.getByRole("button", { name: "Remover Memória RAM" })).toBeVisible();

  respond["GET /api/admin/questions"] = () => ({ status: 500, body: { ok: false, message: "Não foi possível carregar o banco de questões." } });
  const second = await mount("simulado");
  await openOrigin(second.page, "Selecionar do banco");
  await expect(second.page.getByText("Não foi possível abrir o banco de questões")).toBeVisible();
  await expect(second.page.getByText(/Nenhuma questão (disponível|encontrada)/)).toHaveCount(0);
});

test("adição individual: um único pedido, espera o servidor, sai da lista e mantém tela, filtro e rolagem", async () => {
  const { page } = await openPicker();
  await search(page).fill("Hardware");
  const total = await cards(page).count();
  await card(page, 5).getByRole("button", { name: "Selecionar", exact: true }).click();
  await card(page, 9).getByRole("button", { name: "Selecionar", exact: true }).click();
  await expect(page.getByText("2 selecionada(s), ainda não adicionada(s)")).toBeVisible();
  await expect(page.getByText("3 vinculada(s)", { exact: true })).toBeVisible();
  await expect(page.getByText("Meta 10 · 30%")).toBeVisible();
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  respond[`POST ${LINK_PATH}`] = async () => { await gate; return null; };
  const add = card(page, 5).getByRole("button", { name: "Adicionar ao Simulado" });
  await add.evaluate((button: HTMLButtonElement) => { button.click(); button.click(); button.click(); });
  await expect(card(page, 5).getByRole("button", { name: "Adicionando..." })).toBeDisabled();
  await expect(card(page, 5)).toBeVisible();
  await expect(page.getByText("3 vinculada(s)", { exact: true })).toBeVisible();
  const scroll = await card(page, 9).evaluate((element) => { let node: any = element; while (node && node.scrollHeight <= node.clientHeight) node = node.parentElement; return node?.scrollTop ?? 0; });
  release();
  await expect(card(page, 5)).toHaveCount(0);
  await expect(page.getByRole("status")).toContainText(`Questão ${code(5)} adicionada ao simulado.`);
  await shot(page, "simulado-adicao-individual-desktop");
  expect(callsTo("POST", LINK_PATH).map((call) => call.body)).toEqual([{ question_ids: ["q-5"] }]);
  await expect(cards(page)).toHaveCount(total - 1);
  await expect(search(page)).toHaveValue("Hardware");
  await expect(page.getByText("4 vinculada(s)", { exact: true })).toBeVisible();
  await expect(page.getByText("Meta 10 · 40%")).toBeVisible();
  await expect(page.getByText("1 selecionada(s), ainda não adicionada(s)")).toBeVisible();
  const after = await card(page, 9).evaluate((element) => { let node: any = element; while (node && node.scrollHeight <= node.clientHeight) node = node.parentElement; return node?.scrollTop ?? 0; });
  expect(Math.abs(after - scroll)).toBeLessThan(400);
  expect(await page.evaluate(() => (window as any).__router)).toEqual([]);

  // Reabrir: a adicionada continua fora.
  await page.getByRole("button", { name: "Fechar", exact: true }).first().click();
  await openOrigin(page, "Selecionar do banco");
  await expect(cards(page).first()).toBeVisible();
  await expect(card(page, 5)).toHaveCount(0);
});

test("adição individual com erro mantém a questão, os totais e permite repetir", async () => {
  const { page } = await openPicker();
  respond[`POST ${LINK_PATH}`] = () => ({ status: 400, body: { ok: false, message: "Falha simulada no vínculo." } });
  await card(page, 4).getByRole("button", { name: "Adicionar ao Simulado" }).click();
  await expect(page.getByText("Falha simulada no vínculo.")).toBeVisible();
  await shot(page, "simulado-adicao-erro-desktop");
  await page.getByRole("button", { name: "Fechar modal" }).click();
  await expect(card(page, 4)).toBeVisible();
  await expect(page.getByText("3 vinculada(s)", { exact: true })).toBeVisible();
  delete respond[`POST ${LINK_PATH}`];
  await card(page, 4).getByRole("button", { name: "Adicionar ao Simulado" }).click();
  await expect(card(page, 4)).toHaveCount(0);
});

test("lote envia só o que ainda não foi adicionado individualmente", async () => {
  const { page } = await openPicker();
  for (const n of [4, 5, 6]) await card(page, n).getByRole("button", { name: "Selecionar", exact: true }).click();
  await card(page, 5).getByRole("button", { name: "Adicionar ao Simulado" }).click();
  await expect(card(page, 5)).toHaveCount(0);
  await page.getByRole("button", { name: "Adicionar 2", exact: true }).click();
  await expect(page.getByText("Questões adicionadas")).toBeVisible();
  expect(callsTo("POST", LINK_PATH).map((call) => call.body.question_ids)).toEqual([["q-5"], ["q-4", "q-6"]]);
  expect(new Set(linked).size).toBe(linked.length);
});

test("usar como modelo: editor padrão preenchido, original intacta, cria, vincula e volta à seleção", async () => {
  const { page, errors } = await openPicker();
  await search(page).fill(code(4));
  await card(page, 4).getByRole("button", { name: "Usar como modelo" }).click();
  const dialog = composer(page);
  await expect(dialog.getByRole("heading", { name: "Criar questão a partir de modelo" })).toBeVisible();
  await expect(dialog.getByText("Crie uma nova questão utilizando a questão selecionada como referência.")).toBeVisible();
  await expect(dialog.locator("[data-question-editor]")).toHaveCount(1);
  await expect(dialog.getByText("Google Search").first()).toBeVisible();
  await expect(dialog.getByText("Operador site").first()).toBeVisible();
  await expect(dialog.getByPlaceholder("Ex.: 2026")).toHaveValue(YEAR);
  await expect(dialog.getByRole("button", { name: /Explicação para o aluno Inserir comentários/ })).toBeVisible();
  await expect(dialog.getByText("Inspirada na banca FGV")).toBeVisible();
  const background = await dialog.evaluate((element) => getComputedStyle(element).backgroundColor + getComputedStyle(element).backgroundImage);
  expect(background).not.toMatch(/rgb\(255, 255, 255\)/);
  await shot(page, "modal-modelo-desktop");
  const statement = dialog.locator('[contenteditable="true"]').first();
  await statement.click();
  await page.keyboard.press("Control+End");
  await page.keyboard.type(" Texto novo da cópia.");
  await saveButton(page).click();
  await expect(dialog).toHaveCount(0);
  const [creation] = callsTo("POST", "/api/admin/questions");
  expect(creation.body).toMatchObject({ discipline_id: "d-info", subject_ids: ["s-google"], exam_board_id: "b-top", inspiration_board_id: "b-fgv", use_as_template: true, source_origin: "bank", year: Number(YEAR), explanation_text: "", difficulty_level: 5, question_type: "multiple_choice", evaluated_topics: ["Operador Site"], image_url: "https://img.test/q4.png", status: "draft", is_in_question_bank: true });
  expect(creation.body.statement).toContain("Texto novo da cópia.");
  expect(creation.body.alternatives.map((item: any) => item.is_correct)).toEqual([false, true, false, false]);
  expect(creation.body).not.toHaveProperty("id");
  expect(calls.filter((call) => call.path.includes("q-4") || ["PATCH", "PUT", "DELETE"].includes(call.method))).toEqual([]);
  expect(callsTo("POST", LINK_PATH).map((call) => call.body)).toEqual([{ question_ids: ["nova-1"] }]);
  await expect(search(page)).toHaveValue(code(4));
  await expect(card(page, 4)).toBeVisible();
  await expect(page.getByText("4 vinculada(s)", { exact: true })).toBeVisible();
  await expect(page.locator('[data-picker-question="nova-1"]')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("falha só no vínculo: tentar de novo não recria a questão", async () => {
  const { page } = await openPicker();
  await card(page, 4).getByRole("button", { name: "Usar como modelo" }).click();
  respond[`POST ${LINK_PATH}`] = () => ({ status: 500, body: { ok: false, message: "Vínculo indisponível." } });
  await saveButton(page).click();
  await expect(composer(page).getByRole("alert")).toContainText("ET9001");
  await expect(composer(page).getByRole("alert")).toContainText("Vínculo indisponível.");
  await shot(page, "modal-modelo-falha-parcial-desktop");
  const retry = composer(page).getByRole("button", { name: "Tentar vincular novamente" });
  await retry.click();
  await expect(composer(page).getByRole("alert")).toBeVisible();
  delete respond[`POST ${LINK_PATH}`];
  await retry.click();
  await expect(composer(page)).toHaveCount(0);
  expect(callsTo("POST", "/api/admin/questions")).toHaveLength(1);
  expect(linked).toContain("nova-1");
});

test("falha ao criar mantém o conteúdo e não vincula nada; validação do editor barra envio", async () => {
  const { page } = await openPicker();
  await card(page, 4).getByRole("button", { name: "Usar como modelo" }).click();
  await composer(page).getByPlaceholder("Ex.: 2026").fill("");
  await saveButton(page).click();
  await expect(composer(page).getByRole("alert")).toContainText("Informe o ano");
  expect(callsTo("POST", "/api/admin/questions")).toHaveLength(0);
  await composer(page).getByPlaceholder("Ex.: 2026").fill("2025");
  respond["POST /api/admin/questions"] = () => ({ status: 409, body: { ok: false, message: "Essa questão já existe no banco para esta mesma banca." } });
  await saveButton(page).click();
  await expect(composer(page).getByRole("alert")).toContainText("já existe no banco");
  await expect(composer(page).getByPlaceholder("Ex.: 2026")).toHaveValue("2025");
  expect(callsTo("POST", LINK_PATH)).toHaveLength(0);
});

test("criação manual: várias questões no editor padrão, com modelo, gravadas e vinculadas juntas", async () => {
  const { page, errors } = await mount("simulado");
  await openOrigin(page, "Criar questões manualmente");
  const dialog = composer(page);
  await expect(dialog.getByRole("heading", { name: "Criar questões manualmente" })).toBeVisible();
  await shot(page, "modal-manual-desktop");
  await saveButton(page).click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await dialog.getByRole("button", { name: "Criar mais uma questão" }).click();
  await expect(dialog.locator("[data-question-editor]")).toHaveCount(2);
  for (const [index, n] of [[0, 6], [1, 7]] as const) {
    await dialog.getByRole("button", { name: "Usar modelo" }).nth(index).click();
    if (index === 0) await shot(page, "seletor-modelo-desktop");
    await page.getByRole("button", { name: new RegExp(code(n)) }).click();
    await page.getByRole("button", { name: "Usar como modelo", exact: true }).click();
    await expect(dialog.locator("[data-question-editor]").nth(index)).toContainText(`Questão ${n}`);
  }
  await saveButton(page).click();
  await expect(dialog).toHaveCount(0);
  expect(callsTo("POST", "/api/admin/questions")).toHaveLength(2);
  expect(callsTo("POST", LINK_PATH).map((call) => call.body.question_ids)).toEqual([["nova-1", "nova-2"]]);
  await expect(page.getByText("2 questão(ões) salva(s) no Banco e vinculada(s) ao simulado.")).toBeVisible();
  expect(errors).toEqual([]);
});

// A tela do Banco (Criador) e a do Simulado gravam a mesma questão a partir do mesmo modelo.
for (const n of [4, 5, 2]) {
  test(`modelo ${code(n)}: Banco e Simulado enviam exatamente a mesma criação`, async () => {
    PAGES.nova.props.bankTemplate = BANK[n - 1];
    // O modelo 2 já é Estudo TOP com inspiração: a cadeia tem de ser mantida.
    const template = n === 2 ? { ...BANK[1], inspiration_board_id: "b-ceb" } : BANK[n - 1];
    if (n === 2) PAGES.nova.props.bankTemplate = { ...BANK[1], inspiration_board: { id: "b-ceb", name: "Cebraspe" } };
    respond["GET /api/admin/questions"] = () => ({ status: 200, body: { ok: true, questions: [template, ...BANK.filter((item) => item.id !== template.id)], jornadaQuestionIds: {} } });
    const original = JSON.stringify(template);
    const bank = await mount("nova");
    if (n === 4) await shot(bank.page, "banco-criador-modelo-desktop");
    await bank.page.getByRole("button", { name: /^(Salvar|Cadastrar)/ }).last().click();
    await expect.poll(() => callsTo("POST", "/api/admin/questions").length).toBe(1);

    linked = [];
    const simulado = PAGES.simulado.props.initialRelations;
    PAGES.simulado.props.initialRelations = [];
    const { page } = await openPicker();
    PAGES.simulado.props.initialRelations = simulado;
    await card(page, n).getByRole("button", { name: "Usar como modelo" }).click();
    await saveButton(page).click();
    await expect(composer(page)).toHaveCount(0);
    const [fromBank, fromSimulado] = callsTo("POST", "/api/admin/questions").map((call) => ({ ...call.body, alternatives: call.body.alternatives.map(({ label, text, image_url, is_correct }: any) => ({ label, text, image_url, is_correct })) }));
    expect(fromSimulado).toEqual(fromBank);
    expect(fromBank).toMatchObject({ exam_board_id: "b-top", year: Number(YEAR), explanation_text: "", status: "draft", source_origin: "bank", use_as_template: true, inspiration_board_id: ({ 4: "b-fgv", 5: null, 2: "b-ceb" } as Record<number, string | null>)[n] });
    expect(callsTo("POST", LINK_PATH).map((call) => call.body)).toEqual([{ question_ids: ["nova-2"] }]);
    expect(JSON.stringify(template)).toBe(original);
  });
}

test("Banco, Revisar e o seletor do Criador abrem o mesmo Criador com a questão-modelo", async () => {
  const routes = (page: Page) => page.evaluate(() => (window as any).__router);
  const bank = await mount("banco");
  await bank.page.getByRole("button", { name: "Usar como modelo" }).nth(1).click();
  const review = await mount("revisar");
  await review.page.locator("[data-question-editor]").first().getByRole("button", { name: "Usar como modelo" }).click();
  await shot(review.page, "revisar-usar-como-modelo-desktop");
  await review.page.getByRole("button", { name: "Usar como modelo" }).last().click();
  const picker = await mount("nova-vazia");
  await picker.page.getByRole("button", { name: "Usar como modelo" }).first().click();
  await picker.page.getByRole("button", { name: new RegExp(code(7)) }).click();
  await picker.page.locator("div.fixed").getByRole("button", { name: "Usar como modelo" }).click();
  for (const [page, back] of [[bank.page, "%2Fquestoes"], [review.page, "%2Fquestoes%2Frevisar"], [picker.page, "%2Fquestoes"]] as const) {
    await expect.poll(async () => (await routes(page)).length).toBeGreaterThan(0);
    const href = (await routes(page)).at(-1);
    expect(href).toMatch(/^\/questoes\/nova\?modelo_id=q-\d+&retorno=/);
    expect(href).toContain(`retorno=${back}`);
  }
  expect(calls.filter((call) => call.method !== "GET")).toEqual([]);
});

test("duplicata apontada pelo verificador bloqueia no Banco e no Simulado, sem criar nem vincular", async () => {
  respond["POST /api/admin/questions/check-duplicate"] = () => ({ status: 200, body: { ok: true, possibleDuplicate: { similarity: 0.95, status: "published", statement: "x" } } });
  PAGES.nova.props.bankTemplate = BANK[3];
  const bank = await mount("nova");
  await expect(bank.page.getByRole("button", { name: "Questão duplicada" })).toBeDisabled();
  const { page } = await openPicker();
  await card(page, 4).getByRole("button", { name: "Usar como modelo" }).click();
  await saveButton(page).click();
  await expect(composer(page).getByRole("alert")).toContainText("Questão duplicada");
  await expect(composer(page).locator("[data-question-editor]")).toHaveCount(1);
  expect(callsTo("POST", "/api/admin/questions")).toHaveLength(0);
  expect(callsTo("POST", LINK_PATH)).toHaveLength(0);
});

test("status do modelo: padrão Rascunho, pode ser publicado; trocar a banca retira a inspiração", async () => {
  const { page } = await openPicker();
  await card(page, 4).getByRole("button", { name: "Usar como modelo" }).click();
  await composer(page).getByRole("button", { name: "Rascunho", exact: true }).click();
  await expect(composer(page).getByRole("button", { name: "Arquivada" })).toHaveCount(0);
  await shot(page, "modal-modelo-status-desktop");
  await composer(page).getByRole("button", { name: "Publicada", exact: true }).click();
  await composer(page).getByRole("button", { name: /Estudo TOP/ }).click();
  await composer(page).getByText("Cebraspe", { exact: true }).last().click();
  await saveButton(page).click();
  await expect(composer(page)).toHaveCount(0);
  expect(callsTo("POST", "/api/admin/questions")[0].body).toMatchObject({ status: "published", exam_board_id: "b-ceb", inspiration_board_id: null, use_as_template: true });
});

test("Banco, Revisar e editor padrão montam com os controles compartilhados", async () => {
  for (const name of ["banco", "revisar", "editar"]) {
    const { page, errors } = await mount(name);
    if (name === "editar") await expect(page.locator("[data-question-editor]")).toBeVisible();
    else {
      // Só as tags do filtro; os cartões da lista têm as próprias.
      const tag = (label: string) => page.getByRole("button", { name: `Remover ${label}` }).and(page.locator(":not(article *)"));
      const google = tag("Google Search");
      await expect(google).toBeVisible();
      await expect(tag("Hardware")).toBeVisible();
      await shot(page, `${name}-filtros-desktop`);
      await google.click();
      await expect(google).toHaveCount(0);
      await expect(tag("Hardware")).toBeVisible();
    }
    if (name === "editar") await shot(page, "editor-padrao-desktop");
    expect(errors).toEqual([]);
  }
});

test("celular: seleção e modais cabem na largura, com as ações acessíveis", async () => {
  const fits = (page: Page) => expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  const { page } = await openPicker();
  await fits(page);
  await shot(page, "simulado-selecao-celular");
  await chooseSubjects(page, ["Hardware"]);
  await page.getByRole("button", { name: "Remover Hardware" }).scrollIntoViewIfNeeded();
  await shot(page, "simulado-filtros-tags-celular");
  await card(page, 5).scrollIntoViewIfNeeded();
  await shot(page, "simulado-cartao-celular");
  await card(page, 5).getByRole("button", { name: "Usar como modelo" }).click();
  await expect(saveButton(page)).toBeInViewport();
  await fits(page);
  await shot(page, "modal-modelo-celular");
  await composer(page).getByRole("button", { name: "Fechar" }).click();
  await expect(composer(page)).toHaveCount(0);
  const manual = await mount("simulado");
  await openOrigin(manual.page, "Criar questões manualmente");
  await expect(saveButton(manual.page)).toBeInViewport();
  await shot(manual.page, "modal-manual-celular");
  for (const name of ["banco", "revisar", "editar"]) { const other = await mount(name); await shot(other.page, `${name}-celular`); }
});
