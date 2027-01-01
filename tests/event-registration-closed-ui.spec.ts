/* eslint-disable @typescript-eslint/no-explicit-any */
import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import ts from "typescript";

// Página pública, cadastro e login REAIS no Chromium com o CSS do build (exige
// `npm run build`). Rede, sessão e dados são fictícios.
// Capturas opcionais: EVENT_CLOSED_SHOTS=<pasta>.

const root = process.cwd();
const ORIGIN = "http://localhost:47411";
const CLIENT = `
  const w = window as any;
  export const supabase = { auth: {
    getSession: async () => ({ data: { session: w.__session } }),
    signOut: async () => { w.__session = null; w.__signedOut = true; return { error: null }; },
    signInWithPassword: async ({ email }: any) => { w.__session = { access_token: "t", user: { id: "s", email } }; return { data: { user: w.__session.user, session: w.__session }, error: null }; } },
    from: (table: string) => { const row = table === "profiles" ? { role: w.__role || "student", is_active: true, must_change_password: false, full_name: "Aluno" } : { status: "active" };
      const q: any = { select: () => q, eq: () => q, single: async () => ({ data: row, error: null }), maybeSingle: async () => ({ data: row, error: null }) }; return q; } };`;
const STUBS: Record<string, string> = {
  "next/navigation": `const go = (url: string) => { ((window as any).__nav ??= []).push(url); }; const router = { push: go, replace: go }; export function useRouter() { return router; }`,
  "next/link": `import { createElement } from "react"; export default function Link({ href, children, ...rest }: any) { return createElement("a", { href, ...rest }, children); }`,
  "next/image": `import { createElement } from "react"; export default function Image({ src, alt, className }: any) { return createElement("img", { src, alt, className }); }`,
  "next/script": `import { useEffect } from "react"; export default function Script({ onReady }: any) { useEffect(() => { (window as any).grecaptcha = { ready: (cb: any) => cb(), execute: async () => "ficticio" }; onReady?.(); }, []); return null; }`,
  "../lib/supabase/client": CLIENT, "@/app/lib/supabase/client": CLIENT, "@/lib/supabase/client": CLIENT,
};

function resolveFile(base: string) {
  for (const file of [base, `${base}.ts`, `${base}.tsx`, `${base}.js`, path.join(base, "index.ts"), path.join(base, "index.tsx"), path.join(base, "index.js")]) if (fs.existsSync(file) && fs.statSync(file).isFile()) return file;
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
      source = ts.transpileModule(source, { fileName: /\.tsx?$/.test(file) ? file : `${file}.tsx`, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText;
    }
    for (const match of source.matchAll(/require\((["'])([^"']+)\1\)/g)) {
      const name = match[2];
      if (name in record.deps) continue;
      if (name in STUBS) { record.deps[name] = add(`__stub__${name}.tsx`, STUBS[name]); continue; }
      try {
        record.deps[name] = add(name.startsWith("@/") ? resolveFile(path.join(root, name.slice(2))) : name.startsWith(".") ? resolveFile(path.resolve(path.dirname(file), name)) : createRequire(path.isAbsolute(file) ? file : path.join(root, "x.js")).resolve(name));
      } catch { /* require citado só em ramo não executado no navegador */ }
    }
    record.code = source;
    return record.id;
  }
  const entry = add(path.join(root, "__event_closed_entry__.tsx"), `
    import { createRoot } from "react-dom/client";
    import Evento from "@/app/evento/[slug]/page-client";
    import Cadastro from "@/app/cadastro/page";
    import Login from "@/app/login/page";
    const p = window.location.pathname;
    createRoot(document.getElementById("root")!).render(p === "/cadastro" ? <Cadastro /> : p === "/login" ? <Login /> : <Evento slug="evento-x" />);`);
  const definitions = [...modules.values()].sort((a, b) => a.id - b.id).map((record) => `[function(module, exports, require){\n${record.code}\n}, ${JSON.stringify(record.deps)}]`).join(",\n");
  return `(function(){ var process = { env: { NODE_ENV: "production", NEXT_PUBLIC_RECAPTCHA_SITE_KEY: "ficticia" } }; var defs = [${definitions}]; var cache = {};
    function load(id) { if (cache[id]) return cache[id].exports; var module = { exports: {} }; cache[id] = module;
      defs[id][0].call(module.exports, module, module.exports, function (name) { var dep = defs[id][1][name]; if (dep === undefined) throw new Error("Dependência ausente: " + name); return load(dep); }); return module.exports; }
    load(${entry}); })();`;
}

let bundle = "";
let css = "";
type Reply = { status?: number; body: any };
let replies: Record<string, Reply>;
let calls: { key: string; body: any }[];
const CLOSED = { status: 409, body: { ok: false, code: "EVENT_REGISTRATION_CLOSED", message: "O período de inscrições deste Evento foi encerrado." } };
const NOT_FOUND = { status: 403, body: { ok: false, code: "EVENT_PARTICIPATION_NOT_FOUND" } };
const info = (status: string) => ({ body: { ok: true, event: { id: "e", name: "Prefeitura de Exemplo - Simulado Gratuito", status, starts_at: "2026-12-31T12:00:00Z", ends_at: "2027-01-04T12:30:00Z", teachers: [] } } });
const SESSION = { access_token: "t", user: { id: "s", email: "aluno@example.com" } };

test.beforeAll(() => {
  bundle = buildBundle();
  const folder = path.join(root, ".next/static/chunks");
  css = fs.readdirSync(folder).filter((file) => file.endsWith(".css")).map((file) => fs.readFileSync(path.join(folder, file), "utf8")).join("\n");
});
test.beforeEach(() => { calls = []; replies = { "GET /api/events/evento-x": info("closed") }; });

async function open(page: Page, url: string, state: { session?: unknown; role?: string } = {}) {
  await page.route("**/*", async (route) => {
    const request = route.request();
    const { pathname, search } = new URL(request.url());
    if (request.resourceType() === "document") return route.fulfill({ contentType: "text/html", body: '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head><body><div id="root"></div></body></html>' });
    if (!pathname.startsWith("/api/")) { const file = path.join(root, "public", decodeURIComponent(pathname)); return fs.existsSync(file) && fs.statSync(file).isFile() ? route.fulfill({ path: file }) : route.abort(); }
    const key = `${request.method()} ${pathname}${search}`;
    calls.push({ key, body: request.postDataJSON() });
    const { status = 200, body } = replies[key] ?? { status: 404, body: { ok: false, message: "Indisponível." } };
    return route.fulfill({ status, json: body });
  });
  await page.goto(ORIGIN + url);
  await page.evaluate(({ session, role }) => { Object.assign(window, { __session: session ?? null, __role: role, __nav: [] }); }, state);
  await page.addStyleTag({ content: css });
  await page.addScriptTag({ content: bundle });
}
const nav = (page: Page) => page.evaluate(() => (window as any).__nav as string[]);
const shot = async (page: Page, name: string) => { if (process.env.EVENT_CLOSED_SHOTS) await page.screenshot({ path: path.join(process.env.EVENT_CLOSED_SHOTS, `${name}.png`), fullPage: true }); };
const participant = (page: Page) => page.getByRole("button", { name: "Já sou participante" });

for (const status of ["closed", "archived"]) test(`página pública ${status}: sem formulário, com aviso e acesso do participante`, async ({ page }) => {
  replies["GET /api/events/evento-x"] = info(status);
  for (const width of [1280, 360]) {
    await page.setViewportSize({ width, height: 800 });
    await open(page, "/evento/evento-x");
    await expect(page.getByText("Inscrições encerradas")).toBeVisible();
    await expect(page.getByText("O período de inscrições deste Evento foi encerrado.")).toHaveCount(1);
    await expect(page.locator("form, input")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await shot(page, `evento-${status}-${width}`);
  }
  await participant(page).click();
  await expect.poll(() => nav(page)).toEqual(["/login?event=evento-x&participante=1"]);
  expect(calls.every((call) => call.key.startsWith("GET "))).toBe(true);
});

for (const status of ["scheduled", "active"]) test(`página pública ${status} (inclusive reaberto): formulário normal`, async ({ page }) => {
  replies["GET /api/events/evento-x"] = info(status);
  replies["POST /api/events/evento-x"] = { body: { ok: true, state: "confirmation_pending", message: "Recebido." } };
  await open(page, "/evento/evento-x");
  await expect(participant(page)).toHaveCount(0);
  await page.locator("input[type=email]").fill("aluno@example.com");
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByText("Confira seu e-mail")).toBeVisible();
  await page.getByRole("button", { name: "Entrar na plataforma" }).click();
  await expect.poll(() => nav(page)).toEqual(["/login?event=evento-x&participante=1"]);
});

test("Evento encerra com o formulário aberto: a página passa a mostrar o encerramento", async ({ page }) => {
  replies["GET /api/events/evento-x"] = info("active");
  replies["POST /api/events/evento-x"] = CLOSED;
  await open(page, "/evento/evento-x");
  await page.locator("input[type=email]").fill("aluno@example.com");
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(participant(page)).toBeVisible();
  await expect(page.locator("form")).toHaveCount(0);
});

test("participante conectado abre o link original encerrado e vai direto ao Evento", async ({ page }) => {
  replies["PUT /api/events/evento-x"] = { body: { ok: true, event_id: "e" } };
  await open(page, "/evento/evento-x", { session: SESSION });
  await expect.poll(() => nav(page)).toEqual(["/meus-eventos/e"]);
});

test("conta conectada sem inscrição: mensagem neutra e troca de conta", async ({ page }) => {
  replies["PUT /api/events/evento-x"] = CLOSED;
  replies["PUT /api/events/evento-x?participante=1"] = NOT_FOUND;
  await open(page, "/evento/evento-x", { session: SESSION });
  await participant(page).click();
  await expect(page.getByText("Não há inscrição ativa neste Evento para a conta conectada.")).toBeVisible();
  await shot(page, "evento-sem-inscricao");
  await page.getByRole("button", { name: "Entrar com outra conta" }).click();
  await expect.poll(() => nav(page)).toEqual(["/login?event=evento-x&participante=1"]);
  expect(await page.evaluate(() => (window as any).__signedOut)).toBe(true);
});

async function login(page: Page, url: string, role = "student") {
  await open(page, url, { role });
  await page.locator("input[type=email]").fill("aluno@example.com");
  await page.locator("input[type=password]").fill("Ficticia#2026");
  await page.locator("form button[type=submit]").click();
  await expect.poll(async () => (await nav(page)).length).toBe(1);
  return (await nav(page))[0];
}
const keys = () => calls.map((call) => call.key);

test("login pelo 'Já sou participante': só valida o vínculo, sem tentar inscrever", async ({ page }) => {
  replies["PUT /api/events/evento-x?participante=1"] = { body: { ok: true, event_id: "e" } };
  expect(await login(page, "/login?event=evento-x&participante=1")).toBe("/meus-eventos/e");
  expect(keys()).not.toContain("POST /api/events/join");
  replies["PUT /api/events/evento-x?participante=1"] = NOT_FOUND;
  expect(await login(page, "/login?event=evento-x&participante=1")).toBe("/evento/evento-x?participante=1");
  expect(keys()).not.toContain("POST /api/events/join");
});

test("login com link confirmado e Evento já encerrado: volta à página que informa a não inscrição", async ({ page }) => {
  replies["POST /api/events/join"] = { ...CLOSED, body: { ...CLOSED.body, event_slug: "evento-x" } };
  expect(await login(page, "/login?event=evento-x")).toBe("/evento/evento-x?participante=1");
  replies["PUT /api/events/evento-x?participante=1"] = NOT_FOUND;
  await open(page, "/evento/evento-x?participante=1", { session: SESSION });
  await expect(page.getByText("Nenhuma inscrição foi realizada.")).toBeVisible();
});

test("login comum de aluno e professor continua igual", async ({ page }) => {
  replies["POST /api/events/join"] = { status: 400, body: { ok: false, message: "Intenção ausente." } };
  replies["GET /api/student/nav-access"] = { body: { ok: true, has_jornadas: true, has_event_origin: false, has_events: false, event_destination: { type: "none" } } };
  expect(await login(page, "/login")).toBe("/aluno");
  expect(await login(page, "/login", "professor")).toBe("/professor/eventos");
});

async function fillRegistration(page: Page) {
  await page.getByPlaceholder("Nome completo").fill("Aluno Fictício");
  await page.getByPlaceholder("WhatsApp").fill("31999990000");
  if (!await page.getByPlaceholder("Melhor e-mail").inputValue()) await page.getByPlaceholder("Melhor e-mail").fill("aluno@example.com");
  await page.getByPlaceholder("CPF obrigatório").fill("52998224725");
  await page.getByPlaceholder(/Concursos desejados/).fill("Teste");
  await page.getByRole("button", { name: "Enviar código de confirmação" }).click();
}
const registers = () => calls.filter((call) => call.key === "POST /api/auth/register").map((call) => call.body.event ?? null);

for (const stage of ["dados", "código"]) test(`Evento encerra na etapa de ${stage}: só vira cadastro comum por escolha explícita`, async ({ page }) => {
  replies["POST /api/auth/register"] = stage === "dados" ? CLOSED : { body: { ok: true, message: "Enviamos um código." } };
  replies["POST /api/auth/confirm-registration"] = CLOSED;
  await open(page, "/cadastro?event=evento-x&email=aluno%40example.com");
  await fillRegistration(page);
  if (stage === "código") { await page.getByPlaceholder("000000").fill("123456"); await page.getByRole("button", { name: "Confirmar e efetivar cadastro" }).click(); }
  await expect(page.getByRole("heading", { name: "Inscrições encerradas" })).toBeVisible();
  await expect(page.getByText("O período de inscrições deste Evento foi encerrado.")).toBeVisible();
  await expect(page.locator("form")).toHaveCount(0);
  await shot(page, `cadastro-encerrado-${stage === "dados" ? "dados" : "codigo"}`);
  expect(registers()).toEqual(["evento-x"]);
  replies["POST /api/auth/register"] = { body: { ok: true, message: "Enviamos um código." } };
  await page.getByRole("button", { name: "Prosseguir com cadastro comum" }).click();
  await expect(page.getByPlaceholder("Nome completo")).toHaveValue("Aluno Fictício");
  await expect(page).toHaveURL(`${ORIGIN}/cadastro`);
  expect(registers()).toHaveLength(1);
  await page.getByRole("button", { name: "Enviar código de confirmação" }).click();
  await expect(page.getByPlaceholder("000000")).toBeVisible();
  expect(registers()).toEqual(["evento-x", null]);
});

test("conta criada no instante do encerramento: define a senha e é informada de que não foi inscrita", async ({ page }) => {
  replies["POST /api/auth/register"] = { body: { ok: true, message: "Enviamos um código." } };
  replies["POST /api/auth/confirm-registration"] = { body: { ok: true, event_id: "e", event_enrolled: false, password_setup_ready: true, message: "Sua conta foi criada, mas a inscrição no Evento não foi realizada." } };
  replies["POST /api/auth/first-access"] = { body: { ok: true, message: "ok" } };
  await open(page, "/cadastro?event=evento-x&email=aluno%40example.com");
  await fillRegistration(page);
  await page.getByPlaceholder("000000").fill("123456");
  await page.getByRole("button", { name: "Confirmar e efetivar cadastro" }).click();
  await expect(page.getByText("a inscrição no Evento não foi realizada")).toBeVisible();
  await page.getByPlaceholder("Senha", { exact: true }).fill("Xk9#mvTq27Lz");
  await page.getByPlaceholder("Confirmar senha").fill("Xk9#mvTq27Lz");
  await page.getByRole("button", { name: "Criar senha e continuar" }).click();
  await expect(page.getByText("Sua conta foi criada, mas a inscrição no Evento não foi realizada.")).toBeVisible();
  await expect(page.getByText("participação no Evento foi confirmada")).toHaveCount(0);
  expect(await nav(page)).toEqual([]);
});

test("cadastro público comum continua igual, do formulário à análise", async ({ page }) => {
  replies["POST /api/auth/register"] = { body: { ok: true, message: "Enviamos um código." } };
  replies["POST /api/auth/confirm-registration"] = { body: { ok: true, event_id: null, message: "Seu cadastro ficará em análise." } };
  await open(page, "/cadastro");
  await fillRegistration(page);
  await page.getByPlaceholder("000000").fill("123456");
  await page.getByRole("button", { name: "Confirmar e efetivar cadastro" }).click();
  await expect(page.getByText("Seu cadastro foi confirmado e ficará em análise.")).toBeVisible();
  expect(registers()).toEqual([null]);
});
