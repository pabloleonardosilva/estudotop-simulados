/* eslint-disable @typescript-eslint/no-explicit-any */
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import ts from "typescript";
import { countEventsByStatus, EVENT_SORT_OPTIONS, selectEvents, type EventRow, type EventSort } from "../app/admin/eventos/listing";

// Central administrativa de Eventos: regras puras da listagem e tela REAL
// (AppShell + página) no Chromium com o CSS do build (exige `npm run build`).
// Toda a rede é interceptada e os dados são fictícios: nada chega ao Supabase.
// Capturas opcionais: EVENTS_CENTRAL_SHOTS=<pasta>. Dados alternativos para as
// capturas: EVENTS_CENTRAL_DATA=<arquivo.json>.

const root = process.cwd();
const ORIGIN = "http://localhost:47398";
const NOW = Date.parse("2026-12-30T15:00:00Z");
const LONG = "Simulado Preparatório Nacional para o Concurso da Polícia Civil do Estado de Minas Gerais — Investigador e Escrivão — Edição Especial de Ano-Novo";

const row = (id: string, name: string, effective_status: string, starts_at: string, ends_at: string, created_at: string, participant_count: number, simulado: string | null, duration_minutes = 120): EventRow => ({
  id, name, effective_status, starts_at, ends_at, created_at, participant_count, duration_minutes, public_slug: `slug-${id}`, registration_url: `https://exemplo.test/evento/slug-${id}`, result_policy: "blocked", simulados: simulado ? { title: simulado } : null,
});
const EVENTS: EventRow[] = [
  row("e-goiania", "Câmara de Goiânia", "scheduled", "2027-01-20T12:00:00Z", "2027-01-20T14:00:00Z", "2026-12-20T10:00:00Z", 12, "Simulado 02 - Goiânia"),
  row("e-contagem", "Prefeitura de Contagem", "scheduled", "2026-12-31T12:00:00Z", "2027-01-01T01:30:00Z", "2026-12-10T10:00:00Z", 5, "Simulado 00 - Contagem", 810),
  row("e-incompleto", "Evento sem simulado", "scheduled", "2026-12-29T12:00:00Z", "2027-01-29T12:00:00Z", "2026-12-28T10:00:00Z", 1, null),
  row("e-inss", LONG, "active", "2026-12-30T12:00:00Z", "2026-12-30T20:00:00Z", "2026-12-01T10:00:00Z", 48, "Informática avançada para carreiras policiais"),
  row("e-civil", "3º Simulado de Processo Civil", "closed", "2026-09-05T10:00:00Z", "2026-09-30T14:54:00Z", "2026-09-01T10:00:00Z", 1229, "Processo Civil", 36294),
  row("e-zero", "Águas Lindas", "closed", "2026-08-21T23:00:00Z", "2026-08-22T01:10:00Z", "2026-08-20T10:00:00Z", 0, "Hardware", 130),
  // Início mais próximo que o de Contagem, mas arquivado/encerrado: nunca é o próximo evento.
  row("e-arquivado", "Homologação", "archived", "2026-12-30T18:00:00Z", "2026-12-30T19:00:00Z", "2026-08-10T10:00:00Z", 2, "Hardware", 60),
  row("e-fechado", "Encerrado antes do início", "closed", "2026-12-30T17:00:00Z", "2026-12-30T19:00:00Z", "2026-08-05T10:00:00Z", 3, "Hardware", 60),
];
const ids = (events: EventRow[]) => events.map((event) => event.id.slice(2));
const select = (query: Partial<{ search: string; status: any; sort: EventSort }>, events = EVENTS) => selectEvents(events, { search: "", status: "all", sort: "newest", ...query }, NOW);

test("regras: contadores usam todos os eventos e somente os status oficiais", () => {
  expect(countEventsByStatus(EVENTS)).toEqual({ scheduled: 3, active: 1, closed: 3, archived: 1 });
  expect(countEventsByStatus([])).toEqual({ scheduled: 0, active: 0, closed: 0, archived: 0 });
});

test("regras: próximo evento é o agendado futuro mais próximo e não se repete", () => {
  const all = select({});
  expect(all.next?.id).toBe("e-contagem");
  expect(all.filtered).toHaveLength(8);
  expect(ids(all.others)).not.toContain("contagem");
  for (const [sort] of EVENT_SORT_OPTIONS) expect(select({ sort }).next?.id).toBe("e-contagem");
  expect(select({ search: "goiania" }).next?.id).toBe("e-goiania");
  for (const status of ["active", "closed", "archived"]) expect(select({ status }).next).toBeNull();
  expect(select({}, EVENTS.filter((event) => event.id === "e-incompleto")).next).toBeNull();
  // Passado o início, o evento deixa de ser candidato.
  expect(selectEvents(EVENTS, { search: "contagem", status: "all", sort: "newest" }, Date.parse("2026-12-31T12:00:00Z")).next).toBeNull();
});

test("regras: pesquisa por evento ou simulado ignora caixa, acentos e espaços", () => {
  expect(ids(select({ search: "  AGUAS  lindas " }).filtered)).toEqual(["zero"]);
  expect(ids(select({ search: "INFORMATICA" }).filtered)).toEqual(["inss"]);
  expect(ids(select({ search: "hardware", status: "closed" }).filtered)).toEqual(["zero", "fechado"]);
  expect(select({ search: "inexistente" }).filtered).toEqual([]);
});

test("regras: todas as ordenações são corretas, estáveis e não alteram a origem", () => {
  const order = (sort: EventSort) => ids(select({ sort }).filtered);
  expect(order("newest")).toEqual(["incompleto", "goiania", "contagem", "inss", "civil", "zero", "arquivado", "fechado"]);
  expect(order("oldest")).toEqual([...order("newest")].reverse());
  expect(order("upcoming")).toEqual(["contagem", "goiania", "inss", "arquivado", "fechado", "incompleto", "civil", "zero"]);
  expect(order("most_participants")).toEqual(["civil", "inss", "goiania", "contagem", "fechado", "arquivado", "incompleto", "zero"]);
  expect(order("fewest_participants")).toEqual([...order("most_participants")].reverse());
  expect(order("name_asc")).toEqual(["civil", "zero", "goiania", "fechado", "incompleto", "arquivado", "contagem", "inss"]);
  expect(order("name_desc")).toEqual([...order("name_asc")].reverse());
  const ties = ["b", "a", "c"].map((id) => row(id, "Mesmo nome", "closed", "2026-01-01T00:00:00Z", "2026-01-02T00:00:00Z", "2026-01-01T00:00:00Z", 1, null));
  for (const [sort] of EVENT_SORT_OPTIONS) expect(select({ sort }, ties).filtered.map((event) => event.id)).toEqual(["a", "b", "c"]);
  expect(EVENTS[0].id).toBe("e-goiania");
});

const CLIENT = `
  const channel: any = { on: () => channel, subscribe: () => channel, unsubscribe() {} };
  export const supabase = { channel: () => channel, removeChannel() {}, auth: { getSession: async () => ({ data: { session: { access_token: "t", user: {} } } }) },
    from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: null }), maybeSingle: async () => ({ data: null }) }) }) }) };`;
const AUTH = "export function useAuth() { return (window as any).__auth; }";
const STUBS: Record<string, string> = {
  "next/navigation": `
    const router = { push() {}, replace() {}, refresh() {}, back() {} };
    export function useRouter() { return router; }
    export function useSearchParams() { return new URLSearchParams(window.location.search); }
    export function usePathname() { return window.location.pathname; }`,
  "next/link": `
    import { createElement } from "react";
    export default function Link({ href, children, ...rest }: any) { return createElement("a", { href, ...rest }, children); }`,
  "next/image": `
    import { createElement } from "react";
    export default function Image({ src, alt, className }: any) { return createElement("img", { src: typeof src === "string" ? src : "", alt, className }); }`,
  "next/script": "export default function Script() { return null; }",
  "../contexts/AuthContext": AUTH,
  "@/app/contexts/AuthContext": AUTH,
  "../lib/supabase/client": CLIENT,
  "@/app/lib/supabase/client": CLIENT,
  "@/lib/supabase/client": CLIENT,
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
    if (override !== undefined || /\.(tsx?|mjs)$/.test(file) || /^(import|export)[ {*]/m.test(source)) {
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
  const entryId = add(path.join(root, "__events_central_entry__.tsx"), `
    import { createRoot } from "react-dom/client";
    import AppShell from "@/app/components/AppShell";
    import Eventos from "@/app/admin/eventos/page-client";
    createRoot(document.getElementById("root")!).render(<AppShell><Eventos /></AppShell>);`);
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

let context: BrowserContext;
let bundle = "";
let css = "";
let eventsReply: () => { status?: number; body: any; delay?: number };
const mounts: { requests: string[]; writes: string[] }[] = [];
const ok = (events = EVENTS) => () => ({ body: { ok: true, events } });

test.beforeAll(() => {
  bundle = buildBundle();
  const folder = path.join(root, ".next/static/chunks");
  css = fs.readdirSync(folder).filter((file) => file.endsWith(".css")).map((file) => fs.readFileSync(path.join(folder, file), "utf8")).join("\n").replaceAll("../media/", "/_next/static/media/");
});
test.beforeEach(async ({ browser }) => {
  context = await browser.newContext({ permissions: ["clipboard-read", "clipboard-write"], viewport: { width: 1440, height: 900 } });
  eventsReply = ok();
  mounts.length = 0;
});
test.afterEach(async () => {
  for (const mount of mounts) expect(mount.writes).toEqual([]);
  await context.close();
});

async function mount(size?: { width: number; height: number }) {
  const page = await context.newPage();
  if (size) await page.setViewportSize(size);
  const errors: string[] = [];
  const log = { requests: [] as string[], writes: [] as string[] };
  mounts.push(log);
  page.on("pageerror", (error) => errors.push(error.message));
  await page.clock.setFixedTime(NOW);
  await page.route("**/*", async (route) => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    if (request.resourceType() === "document") return route.fulfill({ contentType: "text/html", body: '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head><body><div id="root"></div></body></html>' });
    const file = pathname.startsWith("/_next/static/media/") ? path.join(root, ".next/static/media", path.basename(pathname)) : path.join(root, "public", decodeURIComponent(pathname));
    if (!pathname.startsWith("/api/") && fs.existsSync(file)) return route.fulfill({ path: file });
    if (!pathname.startsWith("/api/")) return route.abort();
    log.requests.push(`${request.method()} ${pathname}`);
    // Telemetria já existente do AppShell, alheia à página.
    if (pathname === "/api/system/security-event") return route.fulfill({ json: { ok: true } });
    if (request.method() !== "GET") { log.writes.push(`${request.method()} ${pathname}`); return route.fulfill({ status: 500, json: { ok: false } }); }
    if (pathname === "/api/admin/events") {
      const { status = 200, body, delay = 0 } = eventsReply();
      if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
      return route.fulfill({ status, json: body }).catch(() => undefined);
    }
    return route.fulfill({ json: { ok: true, simulados: [], professors: [], images: [], tickets: [] } });
  });
  await page.goto(`${ORIGIN}/admin/eventos`);
  await page.addStyleTag({ content: css });
  await page.evaluate((fonts) => {
    (window as any).__auth = { user: { id: "u", email: "admin@example.com" }, profile: { role: "admin", full_name: "Admin Teste", must_change_password: false }, loading: false, studentNavAccess: null };
    if (fonts) document.body.className = fonts;
  }, [...new Set(css.match(/inter_[\w-]+__(?:className|variable)/g) || [])].join(" "));
  await page.addScriptTag({ content: bundle });
  await expect(page.getByRole("heading", { level: 1, name: "Eventos de Simulado" })).toBeVisible();
  return { page, errors, log };
}
async function ready(size?: { width: number; height: number }) {
  const mounted = await mount(size);
  await expect(mounted.page.locator(".et-events-indicator").first()).toBeVisible();
  return mounted;
}
const indicator = (page: Page, status: string) => page.locator(`.et-events-indicator[data-status="${status}"]`);
const names = (page: Page) => page.locator(".et-events-card h3, .et-events-row h3").allTextContents();
const nextName = (page: Page) => page.locator(".et-events-next h3");
const dropdown = (page: Page, label: string) => page.getByRole("group", { name: label });
async function choose(page: Page, label: string, option: string) {
  await dropdown(page, label).getByRole("button").first().click();
  await dropdown(page, label).getByRole("option", { name: option, exact: true }).click();
}
async function shot(page: Page, name: string, locator?: string) {
  const folder = process.env.EVENTS_CENTRAL_SHOTS;
  if (!folder) return;
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(250);
  const target = path.join(folder, `${name}.png`);
  if (locator !== "main") return void await (locator ? page.locator(locator).first() : page).screenshot({ path: target });
  // O shell rola por dentro: a página inteira só cabe com a janela mais alta.
  const size = page.viewportSize()!;
  await page.setViewportSize({ width: size.width, height: await page.locator("main").first().evaluate((main) => main.scrollHeight + 260) });
  await page.mouse.move(0, 0);
  await page.waitForTimeout(200);
  await page.screenshot({ path: target });
  await page.setViewportSize(size);
}

test("tela: contadores, próximo evento, dados e links reais", async () => {
  const { page, errors, log } = await ready();
  for (const [status, value, label] of [["scheduled", "03", "Agendados"], ["active", "01", "Em andamento"], ["closed", "03", "Encerrados"], ["archived", "01", "Arquivados"]]) {
    await expect(indicator(page, status)).toContainText(value + label);
    await expect(indicator(page, status)).toHaveAttribute("aria-pressed", "false");
  }
  await expect(nextName(page)).toHaveText("Prefeitura de Contagem");
  const next = page.locator(".et-events-next");
  // 12h UTC = 09h em Brasília; o término cai no dia anterior ao da data em UTC.
  await expect(next).toContainText("Início31/12/2026às 09:00");
  await expect(next).toContainText("Encerramento31/12/2026às 22:30");
  await expect(next).toContainText("Participantes5Inscritos");
  await expect(next).toContainText("Duração:13h 30min");
  await expect(next.getByRole("link", { name: /Gerenciar evento/ })).toHaveAttribute("href", "/admin/eventos/e-contagem");
  await expect(page.getByRole("heading", { name: "Demais eventos" })).toBeVisible();
  await expect(page.getByText("7 eventos", { exact: true })).toBeVisible();
  expect(await names(page)).not.toContain("Prefeitura de Contagem");
  await expect(page.locator(".et-events-card")).toHaveCount(7);
  const incomplete = page.locator(".et-events-card", { hasText: "Evento sem simulado" });
  await expect(incomplete).toContainText("Configuração incompleta: vincule um Simulado antes de iniciar.");
  await expect(incomplete).toContainText("1Participante");
  await expect(page.locator(".et-events-card", { hasText: "Águas Lindas" })).toContainText("0Participantes");
  await expect(page.locator(".et-events-card", { hasText: LONG })).toContainText("Em andamento");
  expect(await page.locator(".et-events-card").getByRole("link").evaluateAll((links) => links.map((link) => link.getAttribute("href")))).toEqual(["incompleto", "goiania", "inss", "civil", "zero", "arquivado", "fechado"].map((id) => `/admin/eventos/e-${id}`));
  expect(log.requests.filter((item) => item === "GET /api/admin/events")).toHaveLength(1);
  expect(errors).toEqual([]);
});

test("tela: indicador e seletor de status ficam sincronizados e um novo clique remove o filtro", async () => {
  const { page } = await ready();
  await indicator(page, "closed").click();
  await expect(indicator(page, "closed")).toHaveAttribute("aria-pressed", "true");
  await expect(dropdown(page, "Filtrar por status").getByRole("button").first()).toHaveText("Encerrado");
  await expect(page.locator(".et-events-next")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Eventos", exact: true })).toBeVisible();
  expect(await names(page)).toEqual(["3º Simulado de Processo Civil", "Águas Lindas", "Encerrado antes do início"]);
  await expect(indicator(page, "scheduled")).toContainText("03");
  await indicator(page, "closed").click();
  await expect(indicator(page, "closed")).toHaveAttribute("aria-pressed", "false");
  await expect(dropdown(page, "Filtrar por status").getByRole("button").first()).toHaveText("Todos os status");
  await choose(page, "Filtrar por status", "Em andamento");
  await expect(indicator(page, "active")).toHaveAttribute("aria-pressed", "true");
  expect(await names(page)).toEqual([LONG]);
  await choose(page, "Filtrar por status", "Arquivado");
  await expect(indicator(page, "active")).toHaveAttribute("aria-pressed", "false");
  await expect(indicator(page, "archived")).toHaveAttribute("aria-pressed", "true");
  expect(await names(page)).toEqual(["Homologação"]);
  await indicator(page, "archived").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".et-events-next")).toBeVisible();
});

test("tela: pesquisa, status, ordenação e visualização combinam sem nova requisição", async () => {
  const { page, log } = await ready();
  const before = log.requests.length;
  const search = page.getByPlaceholder("Buscar evento...");
  await search.fill("HARDWARE");
  expect(await names(page)).toEqual(["Águas Lindas", "Homologação", "Encerrado antes do início"]);
  await indicator(page, "closed").click();
  await choose(page, "Ordenar eventos", "Maior número de participantes");
  expect(await names(page)).toEqual(["Encerrado antes do início", "Águas Lindas"]);
  await page.getByRole("button", { name: "Exibir em lista" }).click();
  await expect(page.getByRole("button", { name: "Exibir em lista" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".et-events-card")).toHaveCount(0);
  await expect(page.locator(".et-events-row")).toHaveCount(2);
  expect(await names(page)).toEqual(["Encerrado antes do início", "Águas Lindas"]);
  await expect(search).toHaveValue("HARDWARE");
  await expect(page.locator(".et-events-row").first()).toContainText("30/12/2026 às 14:00");
  await page.getByRole("button", { name: "Limpar pesquisa" }).click();
  await expect(search).toHaveValue("");
  await expect(search).toBeFocused();
  expect(await names(page)).toEqual(["3º Simulado de Processo Civil", "Encerrado antes do início", "Águas Lindas"]);
  await indicator(page, "closed").click();
  await expect(nextName(page)).toHaveText("Prefeitura de Contagem");
  const expected = { "Mais recentes": "newest", "Mais antigos": "oldest", "Próximas aplicações": "upcoming", "Menor número de participantes": "fewest_participants", "Nome: A–Z": "name_asc", "Nome: Z–A": "name_desc" };
  for (const [label, sort] of Object.entries(expected)) {
    await choose(page, "Ordenar eventos", label);
    expect(await names(page)).toEqual(select({ sort: sort as EventSort }).others.map((event) => event.name));
  }
  await page.getByRole("button", { name: "Exibir em cards" }).click();
  await expect(page.locator(".et-events-card")).toHaveCount(7);
  await search.fill("nada disso");
  await expect(page.getByText("Nenhum evento encontrado.")).toBeVisible();
  await expect(page.getByText("Experimente alterar os filtros ou pesquisar outro termo.")).toBeVisible();
  await page.getByRole("button", { name: "Limpar filtros" }).click();
  await expect(page.locator(".et-events-card")).toHaveCount(7);
  await search.fill("contagem");
  await expect(nextName(page)).toHaveText("Prefeitura de Contagem");
  await expect(page.getByRole("heading", { name: "Demais eventos" })).toHaveCount(0);
  expect(log.requests.length).toBe(before);
});

test("tela: copiar link mantém o comportamento e confirma no próprio botão", async () => {
  eventsReply = ok(EVENTS.map((event) => (event.id === "e-zero" ? { ...event, registration_url: null } : event)));
  const { page } = await ready();
  await page.getByRole("button", { name: "Copiar link", exact: true }).click();
  await expect(page.getByRole("button", { name: "Link copiado" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("https://exemplo.test/evento/slug-e-contagem");
  const button = page.getByRole("button", { name: "Copiar link de cadastro: Câmara de Goiânia" });
  await button.click();
  await expect(button).toHaveAttribute("data-copied", "true");
  await expect(page.getByRole("button", { name: "Copiar link", exact: true })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("https://exemplo.test/evento/slug-e-goiania");
  await page.getByRole("button", { name: "Copiar link de cadastro: Águas Lindas" }).click();
  await expect(page.getByRole("alert")).toContainText("Configure NEXT_PUBLIC_APP_URL");
  await expect(page.getByRole("alert")).toBeInViewport();
});

test("tela: Novo evento continua abrindo e fechando o formulário existente", async () => {
  const { page } = await ready();
  const button = page.getByRole("button", { name: "Novo evento" });
  await button.click();
  await expect(page.getByRole("heading", { name: "Configuração do Evento" })).toBeVisible();
  for (const label of ["Nome do Evento", "Tentativas permitidas", "Duração em minutos"]) await expect(page.getByText(label).first()).toBeVisible();
  await shot(page, "formulario-novo-evento");
  await button.click();
  await expect(page.getByRole("heading", { name: "Configuração do Evento" })).toHaveCount(0);
});

test("tela: carregamento, vazio, sem agendados e erro com nova tentativa", async () => {
  eventsReply = () => ({ body: { ok: true, events: EVENTS }, delay: 1500 });
  const loading = await mount();
  await expect(loading.page.getByText("Carregando eventos")).toBeAttached();
  await expect(loading.page.locator(".et-events-skeleton").first()).toBeVisible();
  await expect(loading.page.getByText("Nenhum evento cadastrado")).toHaveCount(0);
  await shot(loading.page, "estado-carregando");
  const top = await loading.page.locator(".et-events-indicators").boundingBox();
  await expect(loading.page.locator(".et-events-card")).toHaveCount(7);
  const loaded = await loading.page.locator(".et-events-indicators").boundingBox();
  expect(Math.abs(loaded!.y - top!.y) + Math.abs(loaded!.height - top!.height)).toBeLessThan(2);

  eventsReply = ok([]);
  const empty = await ready();
  await expect(empty.page.getByText("Nenhum evento cadastrado")).toBeVisible();
  await expect(indicator(empty.page, "scheduled")).toContainText("00");
  await shot(empty.page, "estado-vazio");
  await empty.page.locator(".et-events-state").getByRole("button", { name: "Novo evento" }).click();
  await expect(empty.page.getByRole("heading", { name: "Configuração do Evento" })).toBeVisible();

  eventsReply = ok(EVENTS.filter((event) => event.effective_status !== "scheduled"));
  const past = await ready();
  await expect(past.page.locator(".et-events-next")).toHaveCount(0);
  await expect(past.page.getByRole("heading", { name: "Eventos", exact: true })).toBeVisible();

  eventsReply = () => ({ status: 500, body: { ok: false, message: "Não foi possível carregar os Eventos." } });
  const failure = await mount();
  await expect(failure.page.getByText("Não foi possível carregar os Eventos.")).toBeVisible();
  await expect(failure.page.getByText("Nenhum evento cadastrado")).toHaveCount(0);
  await expect(failure.page.locator(".et-events-indicator")).toHaveCount(0);
  await shot(failure.page, "estado-erro");
  eventsReply = ok();
  await failure.page.getByRole("button", { name: "Tentar novamente" }).click();
  await expect(failure.page.locator(".et-events-card")).toHaveCount(7);
});

const SIZES = [[1920, 1080], [1440, 900], [1366, 768], [1024, 768], [768, 1024], [430, 932], [390, 844], [360, 800], [320, 568]] as const;
for (const [width, height] of SIZES) {
  test(`layout ${width}x${height}: sem corte, sobreposição ou rolagem horizontal até o fim da página`, async () => {
    const data = process.env.EVENTS_CENTRAL_DATA;
    const { page, errors } = await ready({ width, height });
    const check = async () => {
      const problems = await page.evaluate(() => {
        const found: string[] = [];
        if (document.documentElement.scrollWidth > window.innerWidth) found.push("rolagem horizontal da página");
        for (const element of document.querySelectorAll<HTMLElement>(".et-events-hub *")) {
          if (element.closest(".sr-only, [aria-hidden=true]") || !element.getClientRects().length || getComputedStyle(element).clipPath !== "none") continue;
          const box = element.getBoundingClientRect();
          const area = element.closest(".et-events-card, .et-events-next, .et-events-row, .et-events-indicator, .et-events-container")!.getBoundingClientRect();
          if (box.left < area.left - 1 || box.right > area.right + 1) found.push(`fora da área: ${element.className || element.tagName} ${element.textContent?.slice(0, 30)}`);
          if (!element.childElementCount && element.scrollWidth > element.clientWidth + 1 && getComputedStyle(element).display !== "inline") found.push(`texto cortado: ${element.textContent?.slice(0, 40)}`);
        }
        for (const icon of document.querySelectorAll(".et-events-hub svg")) {
          const box = icon.getBoundingClientRect();
          if (box.width && Math.abs(box.width - Number(icon.getAttribute("width"))) > 1) found.push(`ícone deformado em ${icon.parentElement!.className}`);
        }
        for (const area of document.querySelectorAll(".et-events-card, .et-events-next, .et-events-row")) {
          const parts = [...area.querySelectorAll("h3, p, dl > div, .et-events-badge, a, button")].filter((part) => getComputedStyle(part).display !== "contents").map((part) => part.getBoundingClientRect());
          for (let i = 0; i < parts.length; i += 1) for (let j = i + 1; j < parts.length; j += 1) {
            const x = Math.min(parts[i].right, parts[j].right) - Math.max(parts[i].left, parts[j].left);
            const y = Math.min(parts[i].bottom, parts[j].bottom) - Math.max(parts[i].top, parts[j].top);
            if (x > 1 && y > 1) found.push(`sobreposição em ${area.className}`);
          }
        }
        return [...new Set(found)];
      });
      expect(problems).toEqual([]);
    };
    await check();
    const columns = (selector: string) => page.locator(selector).evaluate((element) => getComputedStyle(element).gridTemplateColumns.split(" ").length);
    expect(await columns(".et-events-grid")).toBe(width >= 768 ? 2 : 1);
    expect(await columns(".et-events-indicators")).toBe(width >= 768 ? 4 : 2);
    if (width >= 768) expect(await columns(".et-events-next-data")).toBe(3);
    if (width >= 1366) expect(await columns(".et-events-toolbar")).toBe(3);
    // Linhas uniformes: cards da mesma linha têm a mesma altura e ações alinhadas na base.
    if (width >= 768) {
      const [a, b] = await page.locator(".et-events-card").evaluateAll((cards) => cards.slice(0, 2).map((card) => [card.getBoundingClientRect().height, card.querySelector("a")!.getBoundingClientRect().bottom]));
      expect(Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1])).toBeLessThan(1);
    }
    // Dropdowns: a última opção precisa estar visível e clicável, acima dos cards.
    for (const label of ["Filtrar por status", "Ordenar eventos"]) {
      await dropdown(page, label).getByRole("button").first().click();
      const last = dropdown(page, label).getByRole("option").last();
      await last.scrollIntoViewIfNeeded();
      expect(await last.evaluate((element) => { const box = element.getBoundingClientRect(); return element.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)); })).toBe(true);
      const box = (await dropdown(page, label).getByRole("listbox").boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      if (label === "Ordenar eventos") await shot(page, `${width}-ordenacao-aberta`);
      await page.keyboard.press("Escape");
    }
    if (data) { eventsReply = ok(JSON.parse(fs.readFileSync(data, "utf8"))); }
    const visual = data ? (await ready({ width, height })).page : page;
    await shot(visual, `${width}-topo`);
    await shot(visual, `${width}-destaque`, ".et-events-next");
    await shot(visual, `${width}-pagina-cards`, "main");
    await visual.getByRole("button", { name: "Exibir em lista" }).click();
    await shot(visual, `${width}-pagina-lista`, "main");
    await page.bringToFront();
    if (!data) await page.getByRole("button", { name: "Exibir em cards" }).click();
    await page.getByRole("button", { name: "Exibir em lista" }).click();
    await check();
    expect(await page.locator(".et-events-list-head").isVisible()).toBe(width >= 1366);
    for (const text of ["Início", "Encerramento", "Duração", "Participantes"]) await expect(page.locator(".et-events-row").first()).toContainText(text);
    await page.getByRole("button", { name: "Exibir em lista" }).focus();
    await page.locator("footer").first().scrollIntoViewIfNeeded();
    await expect(page.locator("footer").first()).toBeInViewport();
    expect(errors).toEqual([]);
  });
}

test("filtro sem resultado em tela baixa mantém o dropdown inteiro acessível", async () => {
  const { page } = await ready({ width: 320, height: 568 });
  await page.getByPlaceholder("Buscar evento...").fill("nada disso");
  await dropdown(page, "Ordenar eventos").getByRole("button").first().click();
  const last = dropdown(page, "Ordenar eventos").getByRole("option").last();
  await last.click();
  await expect(dropdown(page, "Ordenar eventos").getByRole("button").first()).toHaveText("Nome: Z–A");
});

test("contraste AA dos textos, foco visível e movimento reduzido", async () => {
  const { page } = await ready();
  const low = await page.evaluate(() => {
    const canvas = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    const rgb = (color: string) => { canvas.clearRect(0, 0, 1, 1); canvas.fillStyle = color; canvas.fillRect(0, 0, 1, 1); return [...canvas.getImageData(0, 0, 1, 1).data]; };
    const luminance = (color: number[]) => { const [r, g, b] = color.map((value) => value / 255).map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    // Fundo mais claro de cada superfície (pior caso para texto claro).
    const surface = (element: Element) => {
      for (let current: Element | null = element; current; current = current.parentElement) {
        const style = getComputedStyle(current);
        const color = rgb(style.backgroundColor);
        if (color[3] === 255) return color;
        const stops = (style.backgroundImage.match(/rgb\([^)]+\)/g) || []).map(rgb);
        if (stops.length) return stops.sort((a, b) => luminance(b) - luminance(a))[0];
      }
      return [8, 13, 22, 255];
    };
    const failures: string[] = [];
    for (const element of document.querySelectorAll(".et-events-container *")) {
      const text = [...element.childNodes].filter((node) => node.nodeType === 3).map((node) => node.textContent!.trim()).join("");
      if (!text || element.closest(".sr-only")) continue;
      const [a, b] = [luminance(rgb(getComputedStyle(element).color)), luminance(surface(element))].sort((x, y) => y - x);
      const ratio = (a + 0.05) / (b + 0.05);
      if (ratio < 4.5) failures.push(`${text.slice(0, 30)}: ${ratio.toFixed(2)}`);
    }
    return [...new Set(failures)];
  });
  expect(low).toEqual([]);
  await page.getByPlaceholder("Buscar evento...").focus();
  await page.keyboard.press("Shift+Tab");
  expect(await page.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle)).toBe("solid");
  expect(await page.locator(".et-events-hub").evaluate((hub) => [...hub.querySelectorAll("*")].filter((element) => getComputedStyle(element).position === "fixed").length)).toBe(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.locator(".et-events-card").first().hover();
  expect(await page.locator(".et-events-card").first().evaluate((card) => getComputedStyle(card).transform)).toBe("none");
});

test("captura: indicador selecionado com filtros", async () => {
  test.skip(!process.env.EVENTS_CENTRAL_SHOTS, "Somente para gerar evidências.");
  if (process.env.EVENTS_CENTRAL_DATA) eventsReply = ok(JSON.parse(fs.readFileSync(process.env.EVENTS_CENTRAL_DATA, "utf8")));
  const { page } = await ready({ width: 1440, height: 900 });
  await indicator(page, "closed").click();
  await page.getByPlaceholder("Buscar evento...").fill("simulado");
  await choose(page, "Ordenar eventos", "Maior número de participantes");
  await shot(page, "1440-indicador-e-filtros");
});
