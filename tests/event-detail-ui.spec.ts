/* eslint-disable @typescript-eslint/no-explicit-any */
import { expect, test, type BrowserContext, type Locator, type Page } from "@playwright/test";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import ts from "typescript";
import type { ReminderRecord } from "../lib/eventReminderHistory";
import { buildEventContacts, countEventContacts, type EventContact } from "../lib/eventParticipantContacts";

// Gerenciamento individual do Evento: tela REAL (AppShell + página) no Chromium
// com o CSS do build (exige `npm run build`). Toda a rede é interceptada e os
// dados são fictícios: nenhum Evento, aluno ou lembrete real é tocado.
// Capturas opcionais: EVENT_DETAIL_SHOTS=<pasta>.

const root = process.cwd();
const ORIGIN = "http://localhost:47399";
const EVENT = "10000000-0000-4000-8000-000000000001";
const URL_PUBLIC = "https://simulados.exemplo.test/evento/prefeitura-de-contagem-simulado-gratuito";
const LONG_NAME = "Maria Aparecida Fernandes de Albuquerque Cavalcanti Vasconcelos dos Santos Oliveira";
const LONG_EMAIL = "maria.aparecida.fernandes.de.albuquerque.cavalcanti.vasconcelos.dos.santos@provedor-institucional.example.com";
const LONG_TITLE = "Simulado Preparatório Nacional para o Concurso da Prefeitura Municipal de Contagem — Todos os Cargos de Nível Médio e Superior — Edição Especial";

const person = (n: number, name: string, extra: Partial<{ phone: string | null; email: string; source: string }> = {}) => ({
  id: `p-${n}`, student_id: `s-${n}`, joined_at: `2026-12-${String(10 + (n % 15)).padStart(2, "0")}T14:3${n % 10}:00Z`, source: extra.source ?? "public_link", representative_attempt_id: `a-${n}`,
  student: { name, email: extra.email ?? `aluno${n}@example.com`, phone: extra.phone === undefined ? "(31) 99999-8888" : extra.phone, status: "active" },
});
const attempt = (n: number, status: string, reason: string | null = null) => ({ id: `a-${n}`, student_id: `s-${n}`, event_participant_id: `p-${n}`, status, attempt_number: 1, started_at: "2026-12-20T12:00:00Z", submitted_at: status === "completed" ? "2026-12-20T13:00:00Z" : null, disqualification_reason: reason, is_preview: false });
const SIX = buildEventContacts(["Amanda Ribeiro", "Bruno Carvalho", "Camila Duarte", "Diego Souza", "Fernanda Lima", "Gustavo Rocha"].map((name, i) => person(i + 1, name)), [], []);
const MIXED = buildEventContacts([
  person(1, "Ana Beatriz Moura"), person(2, "Bruno Carvalho", { source: "admin" }), person(3, "Carla Dias", { phone: null }), person(4, "Diego Souza", { email: "invalido" }),
  person(5, LONG_NAME, { email: LONG_EMAIL }), person(6, "Érica"), ...Array.from({ length: 28 }, (_, i) => person(i + 7, `Participante ${String(i + 7).padStart(2, "0")}`)),
], [attempt(1, "completed"), attempt(2, "completed"), attempt(3, "abandoned"), attempt(5, "disqualified", "admin_terminated")], [
  { attempt_id: "a-1", display_score: 72.5, display_percentage: 72.5, percentage: 72.5 }, { attempt_id: "a-2", display_score: 91, display_percentage: 91, percentage: 91 }]);
const student = (n: number, name: string, email = `disponivel${n}@example.com`) => ({ id: `e-${n}`, name, email, status: "active" });
const ELIGIBLE = [student(1, "Adriana Campos"), student(2, "Alexandre Nunes"), student(3, "Beatriz Farias"), student(4, "Caio Martins"), student(5, "Daniela Prado"), student(6, "Eduardo Teles"), student(7, "Fabiana Rios"), student(8, "Helena Castro"), student(9, "Igor Mendes"), student(10, "Juliana Peixoto"), student(11, LONG_NAME, LONG_EMAIL)];
const ROW = {
  id: EVENT, name: "Prefeitura de Contagem – Simulado Gratuito", code: "ES-9297", public_slug: "contagem", registration_url: URL_PUBLIC as string | null, effective_status: "scheduled", result_policy: "blocked", simulado_id: "sim-1" as string | null, max_attempts: 3,
  starts_at: "2026-12-31T12:00:00Z", ends_at: "2027-01-04T12:30:00Z", duration_minutes: 5790, card_image_id: "img-1", professor_banner_image_id: null, professor_banner_position_x: 50, professor_banner_position_y: 50,
  feedback_mode: "final_only", navigation_override: null, owl_help_enabled: false, owl_help_limit: 1, simulados: { title: "Simulado 00" }, simulado_event_professors: [], simulado_event_participants: [] as any[],
};
const READY_REMINDER = { can_send: true, state: "available", last_sent_at: null as string | null, next_available_at: null as string | null };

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
  const entryId = add(path.join(root, "__event_detail_entry__.tsx"), `
    import { createRoot } from "react-dom/client";
    import AppShell from "@/app/components/AppShell";
    import Evento from "@/app/admin/eventos/[id]/page-client";
    createRoot(document.getElementById("root")!).render(<AppShell><Evento id="${EVENT}" /></AppShell>);`);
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
let server: { records: ReminderRecord[]; historyFails: boolean; whatsapp: { status?: number; body: any }; event: typeof ROW; reminder: typeof READY_REMINDER | null; contacts: EventContact[]; eligible: any[]; delay: number; eventFails: boolean; contactsFail: boolean; reply: (request: { method: string; path: string; body: any }) => { status?: number; body: any } };
let calls: { method: string; path: string; body: any }[] = [];
let gets: string[] = [];

test.beforeAll(() => {
  bundle = buildBundle();
  const folder = path.join(root, ".next/static/chunks");
  css = fs.readdirSync(folder).filter((file) => file.endsWith(".css")).map((file) => fs.readFileSync(path.join(folder, file), "utf8")).join("\n").replaceAll("../media/", "/_next/static/media/");
});
test.beforeEach(async ({ browser }) => {
  context = await browser.newContext({ permissions: ["clipboard-read", "clipboard-write"], viewport: { width: 1440, height: 900 } });
  calls = []; gets = [];
  server = { records: [], historyFails: false, whatsapp: { body: { ok: false, message: "Sem dados." } }, event: { ...ROW }, reminder: READY_REMINDER, contacts: MIXED, eligible: ELIGIBLE, delay: 0, eventFails: false, contactsFail: false, reply: () => ({ body: { ok: true, message: "Operação concluída." } }) };
});
test.afterEach(async () => { await context.close(); });

async function mount(size?: { width: number; height: number }) {
  const page = await context.newPage();
  if (size) await page.setViewportSize(size);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error" && !message.text().startsWith("Failed to load resource")) errors.push(message.text()); });
  await page.route("**/*", async (route) => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    if (request.resourceType() === "document") return route.fulfill({ contentType: "text/html", body: '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head><body><div id="root"></div></body></html>' });
    const file = pathname.startsWith("/_next/static/media/") ? path.join(root, ".next/static/media", path.basename(pathname)) : path.join(root, "public", decodeURIComponent(pathname));
    if (!pathname.startsWith("/api/")) return fs.existsSync(file) ? route.fulfill({ path: file }) : route.abort();
    // Telemetria já existente do AppShell, alheia à página.
    if (pathname === "/api/system/security-event") return route.fulfill({ json: { ok: true } });
    const base = `/api/admin/events/${EVENT}`;
    if (request.method() !== "GET") {
      const call = { method: request.method(), path: pathname.replace(base, "") || "/", body: request.postDataJSON() };
      calls.push(call);
      const { status = 200, body } = server.reply(call);
      return route.fulfill({ status, json: body });
    }
    gets.push(pathname);
    if (server.delay) await new Promise((resolve) => setTimeout(resolve, server.delay));
    const answer = (json: any, status = 200) => route.fulfill({ status, json }).catch(() => undefined);
    if (pathname === base) return server.eventFails ? answer({ ok: false, message: "Evento não encontrado." }, 404) : answer({ ok: true, event: server.event, reminder: server.reminder });
    if (pathname === `${base}/reminder-history`) return server.historyFails ? answer({ ok: false, message: "Falha." }, 500) : answer({ ok: true, registered_count: server.contacts.length, email_eligible_ids: server.contacts.map((contact) => contact.id), records: server.records, generated_at: new Date().toISOString() });
    if (pathname === `${base}/whatsapp-reminder`) return answer(server.whatsapp.body, server.whatsapp.status);
    if (pathname === `${base}/participants`) return answer({ ok: true, eligible_students: server.eligible });
    if (pathname.endsWith("/contacts")) return server.contactsFail ? answer({ ok: false, message: "Não foi possível carregar os participantes." }, 500) : answer({ ok: true, contacts: server.contacts, counts: countEventContacts(server.contacts) });
    return answer({ ok: true, simulados: [{ id: "sim-1", title: "Simulado 00" }], professors: [], images: [{ id: "img-1", name: "Card", url: "/x.png", category: "event_card" }], tickets: [] });
  });
  await page.goto(`${ORIGIN}/admin/eventos/${EVENT}`);
  await page.addStyleTag({ content: css });
  await page.evaluate((fonts) => {
    (window as any).__auth = { user: { id: "u", email: "admin@example.com" }, profile: { role: "admin", full_name: "Admin Teste", must_change_password: false }, loading: false, studentNavAccess: null };
    if (fonts) document.body.className = fonts;
  }, [...new Set(css.match(/inter_[\w-]+__(?:className|variable)/g) || [])].join(" "));
  await page.addScriptTag({ content: bundle });
  return { page, errors };
}
async function ready(size?: { width: number; height: number }) {
  const mounted = await mount(size);
  await expect(mounted.page.locator("[data-contact]").first()).toBeVisible();
  return mounted;
}
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" });
const tab = (page: Page, name: RegExp) => page.getByRole("tab", { name });
const people = (page: Page) => page.locator("[data-contact]");
const row = (page: Page, id: string) => page.locator(`[data-contact="${id}"]`);
const notice = (page: Page) => page.locator(".et-event-message");
async function shot(page: Page, name: string, full = false) {
  if (!process.env.EVENT_DETAIL_SHOTS) return;
  const size = page.viewportSize()!;
  if (full) {
    // O shell rola por dentro: a página inteira só cabe com a janela mais alta.
    await page.setViewportSize({ width: size.width, height: await page.locator("main.et-event-detail").evaluate((main) => Math.ceil(main.querySelector(".et-event-container")!.getBoundingClientRect().height) + 90) });
  }
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(process.env.EVENT_DETAIL_SHOTS, `${name}.png`) });
  if (full) await page.setViewportSize(size);
}

test("indicadores: contadores e filtro existentes, estado ativo e paginação reiniciada", async () => {
  const { page, errors } = await ready();
  for (const name of ["Inscritos (34)", "Concluintes (2)", "Não realizaram (30)", "Não concluíram (2)"]) await expect(page.getByRole("tab", { name, exact: true })).toBeVisible();
  await expect(tab(page, /Inscritos/)).toHaveAttribute("aria-selected", "true");
  await expect(page.getByText("34 inscritos · 0 resultados pendentes")).toBeVisible();
  await expect(people(page)).toHaveCount(25);
  await button(page, "Próxima página").click();
  await expect(people(page)).toHaveCount(9);
  const before = gets.length;
  const size = await tab(page, /Não realizaram/).evaluate((item: HTMLElement) => [item.offsetWidth, item.offsetHeight]);
  await tab(page, /Não realizaram/).click();
  await expect(tab(page, /Não realizaram/)).toHaveAttribute("aria-selected", "true");
  await expect(tab(page, /Inscritos/)).toHaveAttribute("aria-selected", "false");
  expect(await tab(page, /Não realizaram/).evaluate((item: HTMLElement) => [item.offsetWidth, item.offsetHeight])).toEqual(size);
  await expect(page.getByText("30 participantes · página 1 de 2")).toBeVisible();
  await tab(page, /Concluintes/).focus();
  await page.keyboard.press("Enter");
  await expect(people(page)).toHaveCount(2);
  await expect(row(page, "p-1")).toContainText("Nota: 72,5");
  await expect(row(page, "p-1")).toContainText("Aproveitamento: 72,5%");
  await expect(row(page, "p-1")).toContainText("Concluiu em 20/12/2026");
  await expect(row(page, "p-2")).toContainText("adicionado pelo Admin");
  await tab(page, /Não concluíram/).click();
  await expect(row(page, "p-3")).toContainText("Não concluiu · abandonado");
  await expect(row(page, "p-5")).toContainText("Não concluiu · encerrada pelo administrador");
  await shot(page, "filtro-nao-concluiram");
  expect(gets.length).toBe(before);
  expect(errors).toEqual([]);
});

test("participantes: busca, ordenação, atualização, avatar, contato e modais", async () => {
  const { page } = await ready();
  await page.getByLabel("Buscar participante por nome ou e-mail").fill("erica");
  await expect(people(page)).toHaveCount(1);
  await expect(row(page, "p-6").locator(".et-event-avatar")).toHaveText("É");
  await page.getByLabel("Buscar participante por nome ou e-mail").fill("ninguém");
  await expect(page.getByText("Nenhum participante encontrado para esta busca.")).toBeVisible();
  await page.getByLabel("Buscar participante por nome ou e-mail").fill("");
  await expect(row(page, "p-1").locator(".et-event-avatar")).toHaveText("AM");
  await button(page, "Nome (A–Z)").click();
  await page.getByRole("option", { name: "Maior nota" }).click();
  await expect(people(page).first()).toContainText("Bruno Carvalho");
  const reload = gets.filter((item) => item.endsWith("/contacts")).length;
  await button(page, "Atualizar lista").click();
  await expect.poll(() => gets.filter((item) => item.endsWith("/contacts")).length).toBe(reload + 1);
  await expect(button(page, /Enviar WhatsApp para Carla Dias/)).toBeDisabled();
  await expect(row(page, "p-3")).toContainText("Sem telefone cadastrado");
  for (const [name, title] of [["Enviar WhatsApp para Bruno Carvalho", "Mensagem por WhatsApp"], ["Enviar e-mail para Bruno Carvalho", "Enviar e-mail"]]) {
    await button(page, name).click();
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
    // O fundo do modal cobre a janela inteira: nenhum ancestral pode prendê-lo.
    expect(await page.getByRole("heading", { name: title }).evaluate((heading) => { const box = heading.closest(".fixed")!.getBoundingClientRect(); return [box.x, box.y, box.width, box.height]; })).toEqual([0, 0, 1440, 900]);
    for (const [x, y] of [[4, 4], [1436, 4], [4, 896], [1436, 896]]) expect(await page.evaluate(([px, py]) => Boolean(document.elementFromPoint(px, py)?.closest(".fixed")?.querySelector("h2")), [x, y])).toBe(true);
    await button(page, "Cancelar").click();
  }
  expect(calls).toEqual([]);
});

test("remover: confirmação, erro que mantém o modal e sucesso que atualiza listas", async () => {
  const { page } = await ready();
  await expect(row(page, "p-1")).toContainText("Histórico preservado");
  await expect(row(page, "p-1").getByRole("button", { name: "Remover" })).toHaveCount(0);
  const remove = row(page, "p-4").getByRole("button", { name: "Remover" });
  await remove.click();
  await expect(page.getByText("Diego Souza perderá o acesso a este Evento.")).toBeVisible();
  await shot(page, "modal-remover");
  await button(page, "Voltar").click();
  expect(calls).toEqual([]);
  await remove.click();
  server.reply = () => ({ status: 409, body: { ok: false, message: "Este aluno possui histórico." } });
  await button(page, "Remover do Evento").click();
  await expect(notice(page)).toHaveText("Este aluno possui histórico.");
  await expect(notice(page)).toHaveAttribute("role", "alert");
  await expect(button(page, "Remover do Evento")).toBeVisible();
  server.reply = () => ({ body: { ok: true, message: "Aluno removido." } });
  server.contacts = MIXED.filter((item) => item.id !== "p-4");
  await button(page, "Remover do Evento").click();
  await expect(row(page, "p-4")).toHaveCount(0);
  await expect(page.getByRole("tab", { name: "Inscritos (33)", exact: true })).toBeVisible();
  expect(calls).toEqual(Array(2).fill({ method: "DELETE", path: "/participants/s-4", body: null }));
});

test("adicionar: busca, erro, carregamento e atualização dos contadores", async () => {
  const { page } = await ready();
  const panel = page.locator(".et-event-panel-add");
  await panel.getByRole("textbox").fill("caio");
  await expect(panel.locator("li")).toHaveCount(1);
  server.reply = () => ({ status: 409, body: { ok: false, message: "O aluno já participa deste Evento." } });
  await panel.getByRole("button", { name: "Adicionar" }).click();
  await expect(notice(page)).toHaveText("O aluno já participa deste Evento.");
  await expect(panel.locator("li")).toHaveCount(1);
  server.reply = () => ({ body: { ok: true, message: "Aluno adicionado." } });
  server.eligible = ELIGIBLE.filter((item) => item.id !== "e-4");
  server.contacts = [...MIXED, ...buildEventContacts([{ ...person(99, "Caio Martins"), id: "p-99" }], [], [])];
  server.delay = 1200;
  await panel.getByRole("button", { name: "Adicionar" }).click();
  await expect(panel.getByRole("button", { name: "Adicionando..." })).toBeDisabled();
  await expect(notice(page)).toHaveText("Aluno adicionado.");
  await expect(page.getByRole("tab", { name: "Inscritos (35)", exact: true })).toBeVisible();
  await expect(panel.getByRole("textbox")).toHaveValue("");
  await expect(panel.locator("li")).toHaveCount(10);
  expect(calls).toEqual(Array(2).fill({ method: "POST", path: "/participants", body: { student_id: "e-4" } }));
  await panel.getByRole("textbox").fill("zzz");
  await expect(panel.getByText("Nenhum aluno disponível encontrado.")).toBeVisible();
});

const ACTIONS = ["Acompanhar Evento", "Iniciar agora", "Encerrar", "Reabrir evento", "Liberar 2 resultados", "Copiar link de cadastro", "Duplicar", "Arquivar", "Enviar lembrete", "Editar dados"];
const pendingResults = [1, 2].map((n) => ({ id: `p-${n}`, representative_attempt_id: `a-${n}`, result_released_at: null }));
for (const [label, patch, reminder, expected] of [
  ["agendado", {}, READY_REMINDER, [0, 1, 5, 6, 7, 8, 9]],
  ["agendado sem Simulado", { simulado_id: null }, null, [5, 6, 7, 9]],
  ["em andamento", { effective_status: "active", simulado_event_participants: pendingResults }, null, [0, 2, 4, 5, 6, 7, 9]],
  ["encerrado", { effective_status: "closed", result_policy: "released", simulado_event_participants: pendingResults }, null, [0, 3, 5, 6, 7, 9]],
  ["arquivado", { effective_status: "archived" }, null, [0, 5, 6]],
] as const) {
  test(`ações do Evento ${label}: mesma disponibilidade e mesmas requisições`, async () => {
    server.event = { ...ROW, ...(patch as any) };
    server.reminder = reminder;
    const { page, errors } = await ready();
    const header = page.locator(".et-event-header");
    const visible = await header.locator(".et-clean-button").allInnerTexts();
    expect([...visible].sort()).toEqual(expected.map((index) => ACTIONS[index]).sort());
    await expect(page.getByText("Evento sem Simulado vinculado.")).toHaveCount(server.event.simulado_id ? 0 : 1);
    await expect(page.getByText("Evento arquivado em modo histórico")).toHaveCount(label === "arquivado" ? 1 : 0);
    await shot(page, `estado-${label.replaceAll(" ", "-")}`);
    if (server.event.simulado_id) {
      const link = header.getByRole("link", { name: "Acompanhar Evento" });
      await expect(link).toHaveAttribute("href", `/professor/eventos/${EVENT}?popup=1`);
      await expect(link).toHaveAttribute("target", "_blank");
    }
    await expect(page.getByRole("link", { name: "Voltar aos Eventos" })).toHaveAttribute("href", "/admin/eventos");
    const bodies: string[] = [];
    for (const [name, value] of [["Iniciar agora", "start"], ["Encerrar", "close"], ["Liberar 2 resultados", "release_results"], ["Duplicar", "duplicate"], ["Arquivar", "archive"]]) {
      if (!visible.includes(name)) continue;
      await expect(button(page, name)).toBeEnabled();
      await button(page, name).click();
      bodies.push(value);
      await expect.poll(() => calls.length).toBe(bodies.length);
      await expect(notice(page)).toHaveText("Operação concluída.");
    }
    expect(calls).toEqual(bodies.map((value) => ({ method: "PATCH", path: "/", body: { action: value } })));
    if (label === "encerrado") {
      await button(page, "Reabrir evento").click();
      await expect(page.getByRole("heading", { name: "Reabrir Evento" })).toBeVisible();
      await button(page, "Confirmar reabertura").click();
      await expect.poll(() => calls.at(-1)?.body.action).toBe("reopen");
      expect(new Date(calls.at(-1)!.body.ends_at).getTime()).toBeGreaterThan(Date.now());
    }
    expect(errors).toEqual([]);
  });
}

test("link público e link de cadastro usam a mesma cópia, com confirmação e aviso sem URL", async () => {
  const { page } = await ready();
  await expect(page.getByRole("link", { name: `Link público: ${URL_PUBLIC}` })).toHaveAttribute("href", URL_PUBLIC);
  await button(page, "Copiar link público").click();
  await expect(button(page, "Link público copiado")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(URL_PUBLIC);
  await expect(notice(page)).toHaveText("Link de cadastro copiado.");
  await expect(button(page, "Copiar link público")).toBeVisible();
  await page.evaluate(() => navigator.clipboard.writeText(""));
  await button(page, "Copiar link de cadastro").click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(URL_PUBLIC);
  server.event = { ...ROW, registration_url: null };
  const other = await ready();
  await expect(other.page.getByText("Link público:")).toHaveCount(0);
  await button(other.page, "Copiar link de cadastro").click();
  await expect(notice(other.page)).toContainText("Configure NEXT_PUBLIC_APP_URL");
});

test("lembrete por e-mail: mesma confirmação, erro no modal, envio e bloqueio por intervalo", async () => {
  const { page } = await ready();
  const email = page.getByRole("button", { name: /^E-mail/ });
  await button(page, "Enviar lembrete").click();
  await email.click();
  await expect(page.getByRole("heading", { name: "Enviar lembrete agora?" })).toBeVisible();
  await expect(page.getByText("Aproximadamente 34 participante(s) elegível(is)")).toBeVisible();
  expect(calls).toEqual([]);
  server.reply = () => ({ status: 429, body: { ok: false, message: "Aguarde o intervalo." } });
  await button(page, "Enviar lembrete").last().click();
  await expect(page.getByRole("alert")).toHaveText("Aguarde o intervalo.");
  server.reply = () => ({ body: { ok: true, message: "Lembrete enviado." } });
  server.reminder = { can_send: true, state: "cooldown", last_sent_at: "2026-12-30T12:00:00Z", next_available_at: new Date(Date.now() + 3_600_000).toISOString() };
  await button(page, "Enviar lembrete").last().click();
  await expect(page.getByRole("heading", { name: "Enviar lembrete agora?" })).toHaveCount(0);
  await expect(page.getByText("Novo lembrete por e-mail disponível em")).toBeVisible();
  await expect(page.getByText("Último lembrete por e-mail: 30/12/2026")).toBeVisible();
  // O intervalo de 6 horas vale só para o e-mail.
  await button(page, "Enviar lembrete").click();
  await expect(email).toBeDisabled();
  await expect(page.getByRole("button", { name: /^WhatsApp/ })).toBeEnabled();
  expect(calls).toEqual(Array(2).fill({ method: "PATCH", path: "/", body: { action: "send_reminder", recent_window: "24h" } }));
  await shot(page, "lembrete-em-intervalo");
});

test("editar dados: formulário existente abre, cancela, salva e trata tentativas em andamento", async () => {
  const { page } = await ready();
  await button(page, "Editar dados").click();
  await expect(page.getByRole("heading", { name: "Editar dados do Evento" })).toBeVisible();
  await shot(page, "editar-dados");
  await button(page, "Cancelar").click();
  await expect(page.getByRole("heading", { name: "Editar dados do Evento" })).toHaveCount(0);
  await button(page, "Editar dados").click();
  server.reply = ({ body }) => body.action === "terminate_active_attempts" ? { body: { ok: true, terminated_count: 1 } } : calls.length === 1 ? { status: 409, body: { ok: false, blocked_reason: "active_attempts", active_attempts: [{ attempt_id: "a", student_name: "Ana", started_at: "2026-12-30T12:00:00Z" }] } } : { body: { ok: true, message: "Evento atualizado." } };
  await button(page, "Salvar alterações").click();
  await expect(page.getByRole("heading", { name: "Existem alunos realizando este Simulado" })).toBeVisible();
  await button(page, "Encerrar tentativas e prosseguir").click();
  await button(page, "Encerrar tentativas").click();
  await expect(notice(page)).toContainText("1 tentativa(s) foram encerradas pelo administrador.");
  expect(calls[0].body).toMatchObject({ name: ROW.name, simulado_id: "sim-1", duration_minutes: 5790, max_attempts: 3, result_policy: "blocked", card_image_id: "img-1" });
  expect(calls[2].body).toEqual(calls[0].body);
});

test("estados: carregamento, erro, listas vazias e falha ao carregar participantes", async () => {
  server.delay = 700;
  const loading = await mount();
  await expect(loading.page.locator(".et-event-loading")).toContainText("Carregando...");
  await shot(loading.page, "estado-carregando");
  await expect(loading.page.getByRole("heading", { level: 1, name: ROW.name })).toBeVisible();
  server.delay = 0; server.eventFails = true;
  const failure = await mount();
  await expect(failure.page.getByText("Evento não encontrado.")).toBeVisible();
  await expect(failure.page.getByRole("link", { name: "Voltar aos Eventos" })).toBeVisible();
  await shot(failure.page, "estado-erro");
  server.eventFails = false; server.contacts = []; server.eligible = [];
  const empty = await mount();
  await expect(empty.page.getByText("Nenhum aluno participa deste Evento ainda.")).toBeVisible();
  await expect(empty.page.getByText("Nenhum aluno disponível encontrado.")).toBeVisible();
  await expect(empty.page.getByRole("tab", { name: "Inscritos (0)", exact: true })).toBeVisible();
  await tab(empty.page, /Concluintes/).click();
  await expect(empty.page.getByText("Nenhum participante neste grupo.")).toBeVisible();
  await shot(empty.page, "estado-vazio");
  server.contactsFail = true;
  const broken = await mount();
  await expect(broken.page.getByText("Não foi possível carregar os participantes.")).toBeVisible();
});

function contrastFailures(page: Page) {
  return page.evaluate(() => {
    const canvas = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    const rgba = (color: string) => { canvas.clearRect(0, 0, 1, 1); canvas.fillStyle = color; canvas.fillRect(0, 0, 1, 1); const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data; return [r, g, b, a / 255]; };
    const over = (top: number[], base: number[]) => [0, 1, 2].map((i) => top[i] * top[3] + base[i] * (1 - top[3])).concat(1);
    const luminance = (color: number[]) => { const [r, g, b] = color.map((value) => value / 255).map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const contrast = (a: number[], b: number[]) => { const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
    // Todas as cores possíveis atrás do texto, com cada camada translúcida composta.
    const surfaces = (element: Element | null): number[][] => {
      if (!element) return [[3, 7, 15, 1]];
      const style = getComputedStyle(element);
      let bases: number[][] | null = null;
      const parent = () => (bases ??= surfaces(element.parentElement));
      const color = rgba(style.backgroundColor);
      let result = color[3] === 1 ? [color] : color[3] ? parent().map((base) => over(color, base)) : null;
      const linear = style.backgroundImage.match(/linear-gradient\((?:[^()]|\([^()]*\))*\)/)?.[0].match(/rgba?\([^)]+\)/g)?.map(rgba);
      if (linear) result = linear.flatMap((stop) => stop[3] === 1 ? [stop] : parent().map((base) => over(stop, base)));
      const radial = [...style.backgroundImage.matchAll(/radial-gradient\((?:[^()]|\([^()]*\))*\)/g)].map((match) => rgba(match[0].match(/rgba?\([^)]+\)/g)![0]));
      if (radial.length) { const base = result || parent(); result = [...base, ...radial.flatMap((glow) => base.map((item) => over(glow, item)))]; }
      return result || parent();
    };
    const failures: string[] = [];
    for (const element of document.querySelectorAll(".et-event-container *")) {
      const text = [...element.childNodes].filter((node) => node.nodeType === 3).map((node) => node.textContent!.trim()).join("");
      if (!text || element.closest(":disabled")) continue;
      const ratio = Math.min(...surfaces(element).map((surface) => contrast(over(rgba(getComputedStyle(element).color), surface), surface)));
      if (ratio < 4.5) failures.push(`${text.slice(0, 30)}: ${ratio.toFixed(2)}`);
    }
    return [...new Set(failures)];
  });
}

// ---- Envio de lembretes: canal, e-mail preservado e WhatsApp assistido ----
const TEMPLATE = `🦉 *ESTUDOTOP SIMULADOS*\n\nOlá, {primeiro_nome}! Tudo bem?\n\nPassando para lembrar que você está inscrito(a) no nosso evento:\n\n🎯 *Prefeitura de Contagem – Simulado Gratuito*\n\n📅 *Início:* 31 de dezembro de 2026 às 09:00\n⏰ *Término:* 4 de janeiro de 2027 às 09:30\n_Horário de Brasília_\n🎓 *Professor:* Professor Exemplo\n\nRecomendamos entrar com alguns minutos de antecedência para evitar imprevistos de última hora.\n\n🔗 *Acesse o seu simulado:*\nhttps://simulados.exemplo.test/meus-eventos/${EVENT}\n\nBons estudos e sucesso! 🚀\n\n*Equipe EstudoTOP*`;
const PLAN = {
  ok: true, event_name: ROW.name, template: TEMPLATE, registered_count: 9, eligible_count: 7, generated_at: "2026-12-31T12:00:00Z", unconfirmed: [] as any[],
  recipients: [{ participant_id: "p-1", name: "Ana Beatriz Moura", phone: "(31) 99999-0001" }, { participant_id: "p-2", name: "Bruno Carvalho", phone: "(31) 99999-0002" }, { participant_id: "p-6", name: "Érica", phone: "(31) 99999-0006" }, { participant_id: "p-5", name: LONG_NAME, phone: "(31) 99999-0005" }].map((item) => ({ ...item, last_reminder_at: null as string | null })),
  invalid: [{ participant_id: "p-3", name: "Carla Dias", reason: "O aluno não possui telefone cadastrado." }],
  shared: [{ participant_id: "p-7", name: "Participante 07", reason: "Telefone compartilhado com outro participante deste Evento." }, { participant_id: "p-8", name: "Participante 08", reason: "Telefone compartilhado com outro participante deste Evento." }],
};
// window.open simulado: nenhuma conversa real é aberta.
async function reminderPage(size?: { width: number; height: number }) {
  server.whatsapp = { body: PLAN };
  await context.addInitScript(() => {
    (window as any).__opened = [];
    (window as any).__blocked = false;
    window.open = ((url: string, target: string, features?: string) => {
      if ((window as any).__blocked) return null;
      const view = { closed: false, opener: window };
      (window as any).__opened.push({ url, target, features, view });
      return view;
    }) as any;
  });
  const mounted = await ready(size);
  await button(mounted.page, "Enviar lembrete").click();
  return { ...mounted, dialog: mounted.page.getByRole("dialog", { name: /Enviar lembrete|Lembretes pelo WhatsApp|Resumo dos lembretes/ }) };
}
async function whatsappPage(size?: { width: number; height: number }) {
  const mounted = await reminderPage(size);
  await mounted.page.getByRole("button", { name: /^WhatsApp/ }).click();
  await expect(mounted.page.getByRole("heading", { name: "Prévia da mensagem" })).toBeVisible();
  return mounted;
}
const opened = (page: Page) => page.evaluate(() => (window as any).__opened.map((item: any) => { const url = new URL(item.url); return { to: `${url.origin}${url.pathname}?phone=${url.searchParams.get("phone")}`, text: url.searchParams.get("text"), target: item.target, features: item.features ?? null, opener: item.view.opener }; }));
const steps = (action?: string) => calls.filter((call) => call.path === "/whatsapp-reminder" && (!action || call.body.action === action)).map((call) => call.body.participant_id);
// A tela já RECEBEU a resposta da gravação (o contador só soma depois dela). Com o relógio
// congelado, avançá-lo antes disso deixaria a trava pós-gravação armada para sempre.
const savedInView = (dialog: Locator, total: number) => expect(dialog.locator(".et-event-counters > div").filter({ hasText: "Envios confirmados" }).locator("dd")).toHaveText(String(total));
const block = (page: Page, value: boolean) => page.evaluate((next) => { (window as any).__blocked = next; }, value);
// Congela o relógio da página; o teste avança o tempo.
async function automatic(page: Page, seconds = 10) { await page.getByText("Avanço automático", { exact: true }).click(); await page.getByText(`${seconds} segundos`, { exact: true }).click(); }
async function freeze(page: Page) { await page.clock.install(); await page.clock.pauseAt(Date.now() + 60_000); }

test("canal: abrir e cancelar não têm efeito, o foco fica preso e volta ao botão", async () => {
  const { page, dialog, errors } = await reminderPage();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: /^WhatsApp/ })).toContainText("Avanço manual ou automático.");
  await expect(dialog.getByRole("button", { name: /^E-mail/ })).toContainText("Envio pelo sistema de e-mails.");
  await shot(page, "canal-1440");
  for (let step = 0; step < 8; step += 1) {
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => document.activeElement === document.body || Boolean(document.activeElement!.closest("dialog")))).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(button(page, "Enviar lembrete")).toBeFocused();
  for (const name of ["Cancelar", "Fechar"]) {
    await button(page, "Enviar lembrete").click();
    await dialog.getByRole("button", { name }).click();
    await expect(dialog).toHaveCount(0);
  }
  expect(calls).toEqual([]);
  expect(gets.filter((item) => item.includes("whatsapp"))).toEqual([]);
  expect(await opened(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test("WhatsApp: prévia, quem ficou fora, edição temporária e restauração sem enviar nada", async () => {
  const { page, dialog, errors } = await whatsappPage();
  const counters = dialog.locator(".et-event-counters > div");
  expect(await counters.evaluateAll((items) => items.map((item) => [item.querySelector("dt")!.textContent, item.querySelector("dd")!.textContent]))).toEqual([["Inscritos", "9"], ["Participantes elegíveis", "7"], ["Sem telefone válido", "1"], ["Telefone compartilhado", "2"], ["Excluídos por lembrete recente", "0"], ["Destinatários selecionados", "4"]]);
  const chat = dialog.locator(".et-event-chat p");
  await expect(chat).toContainText("Olá, Ana! Tudo bem?");
  await expect(chat.locator("strong").first()).toHaveText("ESTUDOTOP SIMULADOS");
  await expect(chat).not.toContainText("*");
  await expect(dialog.getByText("você precisa pressionar “Enviar”")).toBeVisible();
  await shot(page, "whatsapp-previa-1440");
  await dialog.getByText("Ver quem ficou fora do envio (3)").click();
  await expect(dialog.getByRole("listitem").filter({ hasText: "Carla Dias" })).toContainText("não possui telefone");
  await button(page, "Editar mensagem").click();
  const field = dialog.getByRole("textbox", { name: "Mensagem do lembrete" });
  await expect(field).toHaveValue(TEMPLATE);
  await field.fill("Oi! <img src=x onerror=alert(1)>");
  await expect(dialog.getByText("a mensagem não terá o nome do participante")).toBeVisible();
  await button(page, "Ver prévia").click();
  await expect(chat).toHaveText("Oi! <img src=x onerror=alert(1)>");
  await expect(chat.locator("img")).toHaveCount(0);
  await button(page, "Editar mensagem").click();
  await field.fill("   ");
  await expect(button(page, "Iniciar envio assistido")).toBeDisabled();
  await button(page, "Restaurar original").click();
  await expect(field).toHaveValue(TEMPLATE);
  await expect(button(page, "Restaurar original")).toHaveCount(0);
  await field.fill("Mudança descartada");
  await dialog.getByRole("button", { name: "Cancelar" }).click();
  await button(page, "Enviar lembrete").click();
  await page.getByRole("button", { name: /^WhatsApp/ }).click();
  await expect(chat).toContainText("Olá, Ana! Tudo bem?");
  expect(calls).toEqual([]);
  expect(await opened(page)).toEqual([]);
  expect(await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]))).not.toMatch(/99999|Olá|Ana/);
  expect(errors).toEqual([]);
});

test("WhatsApp: abertura a cada 10 segundos, conclusão, relatório e auditoria sem dados pessoais", async () => {
  const { page, dialog, errors } = await whatsappPage();
  await automatic(page);
  await freeze(page);
  await button(page, "Iniciar envio assistido").dblclick();
  expect(await opened(page)).toHaveLength(1);
  await expect(dialog.getByText("Em andamento", { exact: true })).toBeVisible();
  await expect(dialog.locator(".et-event-next-person")).toContainText("Bruno Carvalho");
  await expect(dialog.locator(".et-event-countdown")).toHaveText("Próxima abertura em 10 segundos.");
  await page.clock.runFor(4_000);
  await expect(dialog.locator(".et-event-countdown")).toHaveText("Próxima abertura em 6 segundos.");
  await shot(page, "whatsapp-em-andamento-1440");
  await page.clock.runFor(5_500);
  expect(await opened(page)).toHaveLength(1);
  await page.clock.runFor(1_000);
  expect(await opened(page)).toHaveLength(2);
  await expect(dialog.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "2");
  await page.clock.runFor(21_000);
  await expect(dialog.getByRole("heading", { name: "Resumo dos lembretes" })).toBeVisible();
  const list = await opened(page);
  expect(list.map((item: any) => item.to)).toEqual(["0001", "0002", "0006", "0005"].map((end) => `https://web.whatsapp.com/send/?phone=553199999${end}`));
  expect(list.map((item: any) => item.text)).toEqual(["Ana", "Bruno", "Érica", "Maria"].map((name) => TEMPLATE.replace("{primeiro_nome}", name)));
  expect(list.every((item: any) => item.target === "_blank" && item.features === null && item.opener === null)).toBe(true);
  expect(await dialog.locator(".et-event-report dd").allInnerTexts()).toEqual(["7", "0", "4", "0", "4", "0", "1", "2", "0", "0"]);
  await expect(dialog.getByText("Conversa aberta não significa mensagem enviada.")).toBeVisible();
  await expect(dialog.getByText(/mensage(m|ns) enviadas?:|entregues|lidas/i)).toHaveCount(0);
  await shot(page, "whatsapp-relatorio-1440");
  // Só ids e a ação; o avanço automático nunca confirma envio.
  const operation = calls[0].body.operation_id;
  expect(operation).toMatch(/^[0-9a-f-]{36}$/);
  expect(calls).toEqual(["p-1", "p-2", "p-6", "p-5"].map((id) => ({ method: "POST", path: "/whatsapp-reminder", body: { participant_id: id, operation_id: operation, action: "opened" } })));
  await button(page, "Concluir").click();
  await page.clock.runFor(60_000);
  expect(await opened(page)).toHaveLength(4);
  expect(errors).toEqual([]);
});

for (const [label, userAgent, touch, host] of [
  ["Android", "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36", 5, "api"],
  ["iPhone", "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1", 5, "api"],
  ["iPad", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15", 5, "api"],
  ["Mac", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15", 0, "web"],
] as const) {
  test(`WhatsApp: destino certo no ${label}, com a mesma mensagem`, async ({ browser }) => {
    await context.close();
    context = await browser.newContext({ userAgent, viewport: { width: 390, height: 844 } });
    await context.addInitScript((points) => Object.defineProperty(navigator, "maxTouchPoints", { get: () => points }), touch);
    const { page } = await whatsappPage();
    await button(page, "Iniciar envio assistido").click();
    expect(await opened(page)).toMatchObject([{ to: `https://${host}.whatsapp.com/send/?phone=5531999990001`, text: TEMPLATE.replace("{primeiro_nome}", "Ana") }]);
  });
}

test("WhatsApp: pausar, retomar, abrir agora, pular e encerrar", async () => {
  const { page, dialog } = await whatsappPage();
  await automatic(page);
  await freeze(page);
  await button(page, "Iniciar envio assistido").click();
  await button(page, "Pausar").click();
  await expect(dialog.getByText("Pausado", { exact: true })).toBeVisible();
  await page.clock.runFor(60_000);
  expect(await opened(page)).toHaveLength(1);
  await button(page, "Retomar").click();
  await expect(dialog.locator(".et-event-countdown")).toContainText("10 segundos");
  await button(page, "Abrir próximo agora").dblclick();
  expect(await opened(page)).toHaveLength(2);
  await page.clock.runFor(1_000);
  await button(page, "Pular próximo").click();
  await expect(dialog.locator(".et-event-next-person")).toContainText(LONG_NAME);
  await expect(dialog.locator(".et-event-counters")).toContainText("Pulados");
  await button(page, "Encerrar").last().click();
  expect(await dialog.locator(".et-event-report dd").allInnerTexts()).toEqual(["7", "0", "2", "0", "2", "1", "1", "2", "0", "1"]);
  expect(steps("skipped")).toEqual(["p-6"]);
  await page.clock.runFor(60_000);
  expect(await opened(page)).toHaveLength(2);
});

test("WhatsApp: fechar com envio ativo pede confirmação e sair da página interrompe as aberturas", async () => {
  const { page, dialog } = await whatsappPage();
  await automatic(page);
  await freeze(page);
  await button(page, "Iniciar envio assistido").click();
  for (let press = 0; press < 3; press += 1) await page.keyboard.press("Escape");
  const question = page.getByRole("alertdialog", { name: "Encerrar envio assistido?" });
  await expect(question).toBeVisible();
  await expect(question).toContainText("As conversas já abertas não serão fechadas.");
  await shot(page, "whatsapp-confirmar-saida-1440");
  await page.clock.runFor(30_000);
  expect(await opened(page)).toHaveLength(1);
  await button(page, "Continuar envio").click();
  await page.clock.runFor(10_500);
  expect(await opened(page)).toHaveLength(2);
  await button(page, "Pausar").click();
  await button(page, "Fechar").click();
  await button(page, "Continuar envio").click();
  await expect(dialog.getByText("Pausado", { exact: true })).toBeVisible();
  await button(page, "Retomar").click();
  await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  await expect(dialog.getByRole("heading", { name: "Resumo dos lembretes" })).toBeVisible();
  await page.clock.runFor(60_000);
  expect(await opened(page)).toHaveLength(2);
});

test("WhatsApp: abertura bloqueada não conta, não é auditada e segue por ação direta", async () => {
  const { page, dialog } = await whatsappPage();
  await automatic(page);
  await freeze(page);
  await button(page, "Iniciar envio assistido").click();
  await block(page, true);
  await page.clock.runFor(10_500);
  await expect(dialog.locator(".et-event-counters")).toContainText("Falhas de abertura");
  await expect(dialog.getByRole("alert")).toContainText("O navegador bloqueou a abertura desta conversa.");
  await expect(dialog.getByText("Aguardando você", { exact: true })).toBeVisible();
  await expect(dialog.locator(".et-event-next-person")).toContainText("Bruno Carvalho");
  await expect(dialog.getByText("1 de 4 processados")).toBeVisible();
  await shot(page, "whatsapp-bloqueado-1440");
  await page.clock.runFor(60_000);
  expect(steps("opened")).toEqual(["p-1"]);
  expect(steps("open_failed")).toEqual(["p-2"]);
  await block(page, false);
  await button(page, "Abrir próxima conversa").click();
  expect((await opened(page)).map((item: any) => item.to.slice(-4))).toEqual(["0001", "0002"]);
  await expect(dialog.getByRole("alert")).toHaveCount(0);
  await expect(dialog.locator(".et-event-countdown")).toContainText("10 segundos");
  await button(page, "Encerrar").last().click();
  expect(await dialog.locator(".et-event-report dd").allInnerTexts()).toEqual(["7", "0", "2", "0", "2", "0", "1", "2", "1", "2"]);
});

test("WhatsApp: sem participantes, sem telefones e falha ao preparar", async () => {
  const { page, dialog } = await reminderPage();
  const choose = () => page.getByRole("button", { name: /^WhatsApp/ }).click();
  server.whatsapp = { status: 500, body: { ok: false, message: "Não foi possível preparar os lembretes." } };
  await choose();
  await expect(dialog.getByRole("alert")).toHaveText("Não foi possível preparar os lembretes.");
  server.whatsapp = { body: { ...PLAN, eligible_count: 0, recipients: [], invalid: [], shared: [] } };
  await button(page, "Tentar novamente").click();
  await expect(dialog.getByText("Este Evento não possui participantes elegíveis para o lembrete.")).toBeVisible();
  await expect(button(page, "Iniciar envio assistido")).toBeDisabled();
  await button(page, "Cancelar").click();
  server.whatsapp = { body: { ...PLAN, eligible_count: 1, recipients: [], shared: [] } };
  await button(page, "Enviar lembrete").click();
  await choose();
  await expect(dialog.getByText("Nenhum participante elegível possui um telefone que possa ser usado neste envio.")).toBeVisible();
  await expect(button(page, "Iniciar envio assistido")).toBeDisabled();
  expect(await opened(page)).toEqual([]);
});

test("confirmação: registra a pessoa certa, avança no mesmo clique e ignora clique duplo ou atrasado", async () => {
  const { page, dialog, errors } = await whatsappPage();
  await automatic(page);
  await freeze(page);
  await button(page, "Iniciar envio assistido").click();
  const confirm = button(page, "Confirmar envio e avançar");
  await expect(confirm).toBeDisabled();
  await page.clock.runFor(1_600);
  await confirm.dblclick();
  expect(await opened(page)).toHaveLength(2);
  await expect(dialog.getByRole("region", { name: "Participante atual" })).toContainText("Bruno Carvalho");
  await expect.poll(() => steps("confirmed")).toEqual(["p-1"]);
  await savedInView(dialog, 1);
  // Avanço automático: Bruno fica aguardando, sem confirmação falsa.
  await page.clock.runFor(10_500);
  expect(await opened(page)).toHaveLength(3);
  expect(steps("confirmed")).toEqual(["p-1"]);
  await expect(confirm).toBeDisabled();
  await page.clock.runFor(1_600);
  await shot(page, "historico-confirmacao-1440");
  await button(page, "Confirmar envio para Bruno Carvalho").dblclick();
  await expect.poll(() => steps("confirmed")).toEqual(["p-1", "p-2"]);
  await savedInView(dialog, 2);
  expect(await opened(page)).toHaveLength(3);
  await expect(dialog.getByRole("region", { name: "Aguardando confirmação" })).toHaveCount(0);
  await page.clock.runFor(1_600);
  // Falha ao gravar: avisa e permite tentar de novo.
  server.reply = () => ({ status: 500, body: { ok: false, message: "Falha." } });
  await button(page, "Pausar").click();
  await confirm.click();
  await expect(dialog.getByText("Não foi possível registrar. Tente novamente.")).toBeVisible();
  await page.clock.runFor(1_600);
  await expect(dialog.getByRole("heading", { name: "Resumo dos lembretes" })).toBeVisible();
  await expect(dialog.getByText("Não foi possível registrar. Tente novamente.")).toBeVisible();
  server.reply = () => ({ body: { ok: true, message: "ok" } });
  await button(page, "Confirmar envio para Érica").click();
  await expect(dialog.locator(".et-event-awaiting li")).toHaveCount(1);
  expect(await dialog.locator(".et-event-report dd").allInnerTexts()).toEqual(["7", "0", "4", "3", "1", "0", "1", "2", "0", "0"]);
  await shot(page, "historico-resumo-1440");
  const before = gets.filter((item) => item.endsWith("reminder-history")).length;
  await button(page, "Concluir").click();
  await expect.poll(() => gets.filter((item) => item.endsWith("reminder-history")).length).toBe(before + 1);
  expect(errors).toEqual([]);
});

test("avanço manual: é o padrão, nada abre sozinho, e cada participante tem a sua situação", async () => {
  const { page, dialog, errors } = await whatsappPage();
  await expect(dialog.getByRole("radio", { name: "Avanço manual" })).toBeChecked();
  await expect(dialog.getByRole("radiogroup", { name: "Intervalo entre as conversas" })).toHaveCount(0);
  await freeze(page);
  await button(page, "Iniciar envio assistido").click();
  await page.clock.runFor(600_000);
  expect(await opened(page)).toHaveLength(1);
  await expect(dialog.locator(".et-event-countdown")).toHaveText("Só abre quando você avançar.");
  await expect(button(page, "Pausar")).toHaveCount(0);
  await button(page, "Confirmar envio e avançar").dblclick();
  expect(await opened(page)).toHaveLength(2);
  await expect.poll(() => steps("confirmed")).toEqual(["p-1"]);
  await savedInView(dialog, 1);
  await page.clock.runFor(600_000);
  expect(await opened(page)).toHaveLength(2);
  // Pular o atual registra a pessoa aberta e não abre a próxima.
  await button(page, "Pular participante").dblclick();
  expect(steps("skipped")).toEqual(["p-2"]);
  await expect(dialog.getByText("Participante pulado", { exact: true })).toBeVisible();
  await page.clock.runFor(600_000);
  expect(await opened(page)).toHaveLength(2);
  await block(page, true);
  await button(page, "Abrir próxima conversa").click();
  await dialog.getByText("Acompanhar participantes (4)").click();
  const list = dialog.locator("details li");
  expect(await list.allInnerTexts().then((items) => items.map((item) => item.replace(/\s+/g, " ").trim()))).toEqual(["Ana Beatriz Moura Envio confirmado", "Bruno Carvalho Atual · Pulado", "Érica Próximo · Falha de abertura", `${LONG_NAME} Pendente`]);
  await shot(page, "manual-acompanhamento-1440");
  await block(page, false);
  await page.clock.runFor(1_000);
  await button(page, "Abrir próxima conversa").click();
  await page.clock.runFor(1_600);
  await expect(list.nth(2)).toContainText("Atual · Conversa aberta, aguardando confirmação");
  await shot(page, "manual-andamento-1440");
  await page.keyboard.press("Escape");
  await button(page, "Continuar envio").click();
  await page.clock.runFor(600_000);
  expect(await opened(page)).toHaveLength(3);
  await button(page, "Abrir próxima conversa").click();
  await page.clock.runFor(1_600);
  await button(page, `Pular ${LONG_NAME}`).click();
  expect(await dialog.locator(".et-event-report dd").allInnerTexts()).toEqual(["7", "0", "4", "1", "1", "2", "1", "2", "1", "0"]);
  expect(steps("skipped")).toEqual(["p-2", "p-5"]);
  expect(steps("confirmed")).toEqual(["p-1"]);
  await shot(page, "manual-resumo-1440");
  expect(errors).toEqual([]);
});

for (const seconds of [15, 20, 30]) {
  test(`avanço automático de ${seconds} segundos: respeita o intervalo e nunca confirma`, async () => {
    const { page, dialog } = await whatsappPage();
    await automatic(page, seconds);
    if (seconds === 30) await shot(page, "modalidade-automatica-1440");
    await freeze(page);
    await button(page, "Iniciar envio assistido").click();
    await expect(dialog.locator(".et-event-countdown")).toHaveText(`Próxima abertura em ${seconds} segundos.`);
    await page.clock.runFor(seconds * 1000 - 500);
    expect(await opened(page)).toHaveLength(1);
    await page.clock.runFor(1_000);
    expect(await opened(page)).toHaveLength(2);
    expect(steps("confirmed")).toEqual([]);
  });
}

test("confirmação durante bloqueio de pop-up: o mesmo clique registra e abre a próxima conversa", async () => {
  const { page, dialog } = await whatsappPage();
  await automatic(page);
  await freeze(page);
  await button(page, "Iniciar envio assistido").click();
  await block(page, true);
  await page.clock.runFor(10_500);
  await expect(dialog.getByText("Aguardando você", { exact: true })).toBeVisible();
  await block(page, false);
  await button(page, "Confirmar envio e avançar").click();
  expect((await opened(page)).map((item: any) => item.to.slice(-4))).toEqual(["0001", "0002"]);
  await expect.poll(() => steps("confirmed")).toEqual(["p-1"]);
});

test("lembrete recente: opção marcada em 24 horas, períodos, reinclusão explícita e envio anterior sem confirmação", async () => {
  const { page, dialog } = await reminderPage();
  const at = (hours: number) => new Date(Date.parse(PLAN.generated_at) - hours * 3_600_000).toISOString();
  const last = [at(2), at(20), at(40), null];
  server.whatsapp = { body: { ...PLAN, recipients: PLAN.recipients.map((item, index) => ({ ...item, last_reminder_at: last[index] })), unconfirmed: [{ participant_id: "p-5", name: LONG_NAME, operation_id: "op-anterior", opened_at: at(1) }] } };
  await page.getByRole("button", { name: /^WhatsApp/ }).click();
  const option = dialog.getByRole("checkbox", { name: "Não incluir participantes com lembrete recente" });
  await expect(option).toBeChecked();
  await expect(dialog.getByRole("radio", { name: "Últimas 24 horas" })).toBeChecked();
  const totals = async () => (await dialog.locator(".et-event-counters dd").allInnerTexts()).slice(-2);
  expect(await totals()).toEqual(["2", "2"]);
  await shot(page, "historico-filtro-1440");
  for (const [name, expected] of [["Últimas 6 horas", ["1", "3"]], ["Últimas 48 horas", ["3", "1"]], ["Desde o primeiro lembrete deste Evento", ["3", "1"]]] as const) {
    await dialog.getByText(name, { exact: true }).click();
    expect(await totals()).toEqual(expected);
  }
  // Confirmar o envio interrompido usa a operação original e retira a pessoa da lista.
  await button(page, `Confirmar envio para ${LONG_NAME}`).click();
  await expect.poll(totals).toEqual(["4", "0"]);
  expect(calls.map((call) => call.body)).toEqual([{ participant_id: "p-5", operation_id: "op-anterior", action: "confirmed" }]);
  await expect(dialog.getByText("Todos já receberam lembrete pelo WhatsApp neste período.")).toBeVisible();
  await expect(button(page, "Iniciar envio assistido")).toBeDisabled();
  await option.uncheck();
  expect(await totals()).toEqual(["0", "4"]);
  await option.check();
  await dialog.getByText("Últimas 6 horas", { exact: true }).click();
  await button(page, "Iniciar envio assistido").click();
  expect((await opened(page)).map((item: any) => item.to.slice(-4))).toEqual(["0002"]);
  await expect(dialog.locator(".et-event-counters dd").first()).toHaveText("1");
});

const reminderRecord = (id: string, participant_id: string, channel: ReminderRecord["channel"], status: ReminderRecord["status"], at: string): ReminderRecord => ({ id, participant_id, channel, status, at, operator: "Operador Fictício", operation_id: channel === "whatsapp" ? "op" : null });
const HISTORY = [
  reminderRecord("1", "p-1", "whatsapp", "confirmed", "2026-12-31T12:05:00Z"), reminderRecord("2", "p-1", "whatsapp", "opened", "2026-12-31T12:04:00Z"), reminderRecord("3", "p-1", "email", "sent", "2026-12-30T15:30:00Z"),
  reminderRecord("4", "p-2", "email", "sent", "2026-12-29T12:00:00Z"), reminderRecord("5", "p-3", "whatsapp", "opened", "2026-12-31T12:00:00Z"), reminderRecord("6", "p-3", "whatsapp", "skipped", "2026-12-31T11:00:00Z"), reminderRecord("7", "p-3", "whatsapp", "open_failed", "2026-12-31T10:00:00Z"),
];
for (const [width, height] of [[1440, 900], [360, 640]] as const) {
  test(`histórico ${width}: último lembrete na lista e registros separados por canal`, async () => {
    server.records = HISTORY;
    const { page, errors } = await ready({ width, height });
    await expect(row(page, "p-1")).toContainText(/Último lembrete: WhatsApp · 31\/12\/2026,? 09:05/);
    await expect(row(page, "p-2")).toContainText("Último lembrete: E-mail · 29/12/2026");
    await expect(row(page, "p-3")).toContainText("Nenhum lembrete realizado · ver registros");
    await expect(row(page, "p-6")).toContainText("Nenhum lembrete realizado");
    await expect(row(page, "p-6").getByRole("button", { name: /Ver lembretes/ })).toHaveCount(0);
    await row(page, "p-1").scrollIntoViewIfNeeded();
    await shot(page, `historico-lista-${width}`);
    expect(await contrastFailures(page)).toEqual([]);
    await button(page, "Ver lembretes de Ana Beatriz Moura").click();
    const items = page.locator(".et-event-history li");
    await expect(items).toHaveCount(2);
    await expect(items.first()).toContainText("Envio confirmado pelo operador");
    await expect(items.first()).toContainText("Operador Fictício");
    await shot(page, `historico-registros-${width}`);
    await expect(button(page, "Fechar")).toBeInViewport();
    await tab(page, /^E-mail/).click();
    await expect(items).toHaveCount(1);
    await expect(items.first()).toContainText("Aceito pelo provedor");
    await expect(page.getByText(/entregue nem lido/)).toBeVisible();
    await button(page, "Fechar").click();
    // E-mail: totais, exclusão e reinclusão, com a decisão final no servidor.
    server.records = MIXED.slice(0, 5).map((contact, index) => reminderRecord(`m${index}`, contact.id, "email", "sent", new Date(Date.now() - (index ? 10 : 30) * 3_600_000).toISOString()));
    await button(page, "Enviar lembrete").click();
    await page.getByRole("button", { name: /^E-mail/ }).click();
    await expect(page.locator(".et-event-counters dd")).toHaveText(["34", "34", "4", "30"]);
    await shot(page, `historico-email-${width}`);
    await expect(button(page, "Enviar lembrete").last()).toBeInViewport();
    await page.getByText("Desde o primeiro lembrete deste Evento").click();
    await expect(page.getByText("Aproximadamente 29 participante(s)")).toBeAttached();
    await page.getByRole("checkbox", { name: "Não incluir participantes com lembrete recente" }).uncheck();
    await expect(page.locator(".et-event-counters dd").last()).toHaveText("34");
    await button(page, "Enviar lembrete").last().click();
    await expect.poll(() => calls.map((call) => call.body)).toEqual([{ action: "send_reminder", recent_window: null }]);
    expect(errors).toEqual([]);
  });
}

test("histórico indisponível é avisado, sem afirmar que ninguém recebeu lembrete", async () => {
  server.historyFails = true;
  const { page } = await ready();
  await expect(row(page, "p-1")).toContainText("Histórico de lembretes indisponível");
  await expect(page.getByText("Nenhum lembrete realizado")).toHaveCount(0);
});

for (const [width, height] of [[1920, 1080], [1440, 900], [1024, 768], [768, 1024], [430, 932], [390, 844], [360, 640]] as const) {
  test(`lembrete ${width}: modais sem corte, sobreposição ou rolagem horizontal e com contraste AA`, async () => {
    const { page, dialog, errors } = await reminderPage({ width, height });
    const check = async (name: string) => {
      await shot(page, `lembrete-${width}-${name}`);
      expect(await dialog.evaluate((element) => {
        const found: string[] = [];
        const box = element.getBoundingClientRect();
        if (box.left < 0 || box.top < 0 || box.right > window.innerWidth || box.bottom > window.innerHeight) found.push("modal fora da tela");
        for (const area of [element, element.querySelector(".et-event-dialog-body")!]) if (area.scrollWidth > area.clientWidth) found.push(`rolagem horizontal em ${area.className}`);
        for (const item of element.querySelectorAll<HTMLElement>("*")) {
          if (!item.getClientRects().length || item.closest(".sr-only")) continue;
          const part = item.getBoundingClientRect();
          if (part.left < box.left - 1 || part.right > box.right + 1) found.push(`fora do modal: ${item.className || item.tagName}`);
          if (!item.childElementCount && item.scrollWidth > item.clientWidth + 1 && getComputedStyle(item).display !== "inline") found.push(`texto cortado: ${item.textContent?.slice(0, 30)}`);
        }
        for (const item of element.querySelectorAll<HTMLElement>(".et-event-dialog-foot button, .et-event-dialog-close, .et-event-channel, .et-event-confirm button, .et-event-awaiting button")) if (item.offsetHeight < 44) found.push(`alvo baixo: ${item.textContent}`);
        const foot = element.querySelector(".et-event-dialog-foot")!.getBoundingClientRect();
        if (element.querySelector(".et-event-dialog-body")!.getBoundingClientRect().bottom > foot.top + 1) found.push("conteúdo sobre o rodapé");
        return found;
      }), name).toEqual([]);
      expect(await contrastFailures(page), name).toEqual([]);
    };
    await check("canal");
    await page.getByRole("button", { name: /^WhatsApp/ }).click();
    await expect(dialog.getByRole("heading", { name: "Prévia da mensagem" })).toBeVisible();
    await dialog.getByText("Ver quem ficou fora do envio (3)").click();
    await automatic(page, 30);
    await check("previa");
    await button(page, "Editar mensagem").click();
    await check("edicao");
    await button(page, "Iniciar envio assistido").click();
    await button(page, "Pular próximo").click();
    await button(page, "Pausar").click();
    await dialog.getByText("Acompanhar participantes (4)").click();
    await check("pausado");
    await button(page, "Retomar").click();
    await block(page, true);
    await page.waitForTimeout(700);
    await button(page, "Abrir próximo agora").click();
    await check("bloqueado");
    await button(page, "Fechar").click();
    await check("confirmacao");
    await button(page, "Encerrar operação").click();
    await check("relatorio");
    expect(errors).toEqual([]);
  });
}

const SIZES = [[1920, 1080], [1440, 900], [1280, 800], [1024, 768], [768, 1024], [430, 932], [390, 844], [360, 800], [320, 568]] as const;
for (const [width, height] of SIZES) {
  test(`layout ${width}: sem corte, sobreposição ou rolagem horizontal, inclusive com textos longos`, async () => {
    if (process.env.EVENT_DETAIL_SHOTS) {
      server.contacts = SIX;
      const visual = (await ready({ width, height })).page;
      await shot(visual, `${width}-topo`);
      await shot(visual, `${width}-pagina`, true);
      await visual.close();
      server.contacts = MIXED;
    }
    server.event = { ...ROW, name: LONG_TITLE };
    const { page, errors } = await ready({ width, height });
    const check = async () => expect(await page.evaluate(() => {
      const found: string[] = [];
      if (document.documentElement.scrollWidth > window.innerWidth) found.push("rolagem horizontal da página");
      for (const list of document.querySelectorAll(".et-event-list")) if (list.scrollWidth > list.clientWidth) found.push("rolagem horizontal da lista");
      for (const element of document.querySelectorAll<HTMLElement>(".et-event-container *")) {
        if (element.closest(".et-event-fiber") || !element.getClientRects().length) continue;
        const box = element.getBoundingClientRect();
        const area = (element.parentElement!.closest(".et-event-person, .et-event-student, .et-event-indicator, .et-event-header, .et-event-panel") || element.closest(".et-event-container")!).getBoundingClientRect();
        if (box.left < area.left - 1 || box.right > area.right + 1) found.push(`fora da área: ${element.className || element.tagName} ${element.textContent?.slice(0, 30)}`);
        // O e-mail do aluno disponível é truncado de propósito, com o endereço completo no title.
        if (element.matches(".et-event-student-email") && element.title === element.textContent) continue;
        if (!element.childElementCount && element.tagName !== "INPUT" && element.scrollWidth > element.clientWidth + 1 && getComputedStyle(element).display !== "inline") found.push(`texto cortado: ${element.textContent?.slice(0, 40)}`);
      }
      for (const icon of document.querySelectorAll(".et-event-container svg:not(.et-event-fiber)")) { const box = icon.getBoundingClientRect(); if (Math.abs(box.width - box.height) > 1 || box.width < 11) found.push(`ícone deformado em ${icon.parentElement!.className}`); }
      for (const area of document.querySelectorAll(".et-event-person, .et-event-student, .et-event-heading, .et-event-actions, .et-event-indicators, .et-event-panels, .et-event-toolbar, .et-event-panel-head")) {
        const parts = [...area.children].filter((part) => part.getClientRects().length).map((part) => part.getBoundingClientRect());
        for (let i = 0; i < parts.length; i += 1) for (let j = i + 1; j < parts.length; j += 1) {
          const x = Math.min(parts[i].right, parts[j].right) - Math.max(parts[i].left, parts[j].left);
          const y = Math.min(parts[i].bottom, parts[j].bottom) - Math.max(parts[i].top, parts[j].top);
          if (x > 1 && y > 1) found.push(`sobreposição em ${area.className} (${i},${j})`);
        }
      }
      return [...new Set(found)];
    })).toEqual([]);
    await check();
    for (const search of await page.locator(".et-event-search").all()) expect(await search.evaluate((box) => { const [icon, field] = [box.querySelector("svg")!, box.querySelector("input")!].map((item) => item.getBoundingClientRect()); return Math.abs(icon.top + icon.height / 2 - field.top - field.height / 2); })).toBeLessThan(1.5);
    const columns = await page.locator(".et-event-indicators").evaluate((element) => getComputedStyle(element).gridTemplateColumns.split(" ").length);
    expect(columns).toBe(width >= 1280 ? 4 : width >= 360 ? 2 : columns);
    const [main, side] = await page.locator(".et-event-panel").evaluateAll((panels) => panels.map((panel) => { const box = panel.getBoundingClientRect(); return { top: box.top, width: box.width }; }));
    if (width >= 1280) {
      expect(main.top).toBe(side.top);
      expect(main.width / (main.width + side.width)).toBeGreaterThan(0.61);
      expect(main.width / (main.width + side.width)).toBeLessThan(0.68);
    }
    if (width < 1024) expect(side.top).toBeGreaterThan(main.top);
    if (width < 768) for (const box of await page.locator(".et-event-contact, .et-event-remove").evaluateAll((items) => items.map((item) => item.getBoundingClientRect().height))) expect(box).toBeGreaterThanOrEqual(44);
    await button(page, "Nome (A–Z)").click();
    const last = page.getByRole("option").last();
    await last.scrollIntoViewIfNeeded();
    expect(await last.evaluate((element) => { const box = element.getBoundingClientRect(); return box.left >= 0 && box.right <= window.innerWidth && element.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)); })).toBe(true);
    await page.keyboard.press("Escape");
    await tab(page, /Concluintes/).click();
    await check();
    await page.locator("footer").first().scrollIntoViewIfNeeded();
    await expect(page.locator("footer").first()).toBeInViewport();
    expect(errors).toEqual([]);
  });
}

test("acabamento: contraste AA, foco visível, scrollbar escura, sem camada fixa e movimento reduzido", async () => {
  server.event = { ...ROW, effective_status: "active", simulado_event_participants: pendingResults };
  const { page } = await ready();
  expect(await contrastFailures(page)).toEqual([]);
  await page.getByRole("link", { name: "Voltar aos Eventos" }).focus();
  for (let step = 0; step < 12; step += 1) {
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => { const style = getComputedStyle(document.activeElement!); return `${document.activeElement!.className}: ${style.outlineStyle !== "none" && style.outlineWidth !== "0px"}`; })).toMatch(/true$/);
  }
  expect(await page.locator("main.et-event-detail").evaluate((main) => [...main.querySelectorAll("*")].filter((element) => getComputedStyle(element).position === "fixed").length)).toBe(0);
  for (const list of await page.locator(".et-event-list").all()) {
    expect(await list.evaluate((element) => getComputedStyle(element, "::-webkit-scrollbar-thumb").backgroundColor)).toBe("rgb(52, 72, 95)");
    expect(await list.evaluate((element) => getComputedStyle(element, "::-webkit-scrollbar").width)).toBe("8px");
  }
  // Nenhum botão da página mantém o fundo branco/rosa-claro antigo.
  expect(await page.locator("main .et-clean-button-danger").count()).toBe(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await tab(page, /Inscritos/).evaluate((element) => getComputedStyle(element).transitionDuration)).toBe("0s");
});
