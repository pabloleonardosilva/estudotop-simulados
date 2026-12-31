/* eslint-disable @typescript-eslint/no-explicit-any */
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";
import { buildEventContacts, countEventContacts } from "../lib/eventParticipantContacts";

// Contato com participantes nas telas REAIS do Evento (Admin e professor), com
// React no Chromium e o CSS do build. Rede e WhatsApp são interceptados e os
// dados são fictícios: nenhum e-mail ou mensagem real é enviado.
// Capturas opcionais: EVENT_CONTACTS_SHOTS=<pasta>.

const root = process.cwd();
const ORIGIN = "http://localhost:47396";
const EVENT = "10000000-0000-4000-8000-000000000001";

const sources = Array.from({ length: 30 }, (_, i) => {
  const n = i + 1;
  const name = n === 1 ? "Ana Beatriz Moura" : n === 2 ? "Bruno Carvalho" : n === 3 ? "Carla Dias" : n === 4 ? "Diego Souza" : `Participante ${String(n).padStart(2, "0")}`;
  return { id: `p-${n}`, student_id: `s-${n}`, joined_at: "2026-12-01T12:00:00Z", source: n % 2 ? "public_link" : "admin", representative_attempt_id: n <= 2 ? `a-${n}` : null,
    student: { name, email: n === 4 ? "invalido" : `aluno${n}@example.com`, phone: n === 3 ? null : "(31) 99999-8888", status: "active" } };
});
const attempts = [1, 2, 3].map((n) => ({ id: `a-${n}`, student_id: `s-${n}`, event_participant_id: `p-${n}`, status: n === 3 ? "abandoned" : "completed", attempt_number: 1, started_at: "2026-12-02T12:00:00Z", submitted_at: n === 3 ? null : `2026-12-0${n + 1}T13:00:00Z`, disqualification_reason: null, is_preview: false }));
const contacts = buildEventContacts(sources, attempts, [{ attempt_id: "a-1", display_score: 72.5, display_percentage: 72.5, percentage: 72.5 }, { attempt_id: "a-2", display_score: 91, display_percentage: 91, percentage: 91 }]);

const SESSION = `export const supabase = { auth: { getSession: async () => ({ data: { session: { access_token: "t", user: { user_metadata: { full_name: "Professor Teste" } } } } }) } };`;
const STUBS: Record<string, string> = {
  "next/navigation": `
    export function useRouter() { return { push() {}, refresh() {}, back() {} }; }
    export function useSearchParams() { return new URLSearchParams(window.location.search); }
    export function usePathname() { return window.location.pathname; }`,
  "next/link": `
    import { createElement } from "react";
    export default function Link({ href, children, ...rest }: any) { return createElement("a", { href, ...rest }, children); }`,
  "@/app/lib/supabase/client": SESSION,
  "@/lib/supabase/client": SESSION,
  "@/app/lib/pdf/simulado-result-pdf": "export {};",
  "@/app/lib/pdf/event-ranking-pdf": "export {};",
};

const EVENT_ROW = {
  id: EVENT, name: "Evento PCMG", code: "EVT-01", public_slug: "evento-pcmg", registration_url: null, effective_status: "active", result_policy: "blocked", simulado_id: "sim-1", max_attempts: 3,
  starts_at: "2026-12-01T12:00:00Z", ends_at: "2027-01-30T12:00:00Z", duration_minutes: 120, card_image_id: null, professor_banner_image_id: null, professor_banner_position_x: 50, professor_banner_position_y: 50,
  feedback_mode: "final_only", navigation_override: null, owl_help_enabled: false, owl_help_limit: 1, simulados: { title: "Simulado 1" }, simulado_event_professors: [], simulado_event_participants: [],
};
const DASHBOARD = {
  ok: true, event: EVENT_ROW, questions: [], insights: { validQuestionCount: 0, topics: [], hardestQuestions: [], globalDifficulty: null, teachingReviewSummary: "" },
  summary: { registered: 30, online: 0, not_started: 27, taking: 0, completed: 2, pending_results: 0, accuracy_percent: null, error_percent: null, blank_answers: 0, average_time_seconds: 0, highest_score: null, lowest_score: null, average_score: null },
  participants: [{ id: "p-1", name: "Ana Beatriz Moura", email: "aluno1@example.com", joined_at: "2026-12-01T12:00:00Z", status: "not_started", attempt_count: 0, representative_attempt_id: null, representative_attempt_number: null, attempt: null, result: null, result_status: "not_available", result_released_at: null, is_online: false }],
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
    import AdminPage from "@/app/admin/eventos/[id]/page-client";
    import ProfessorPage from "@/app/professor/eventos/[id]/page-client";
    const w = window as any;
    const Page = window.location.pathname.startsWith("/admin") ? AdminPage : ProfessorPage;
    createRoot(document.getElementById("root")!).render(<Page id="${EVENT}" />);
    w.__mounted = true;
  `;
  const entryId = add(path.join(root, "__event_contacts_entry__.tsx"), entry);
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
let context: BrowserContext;
let posts: Array<{ url: string; body: any }> = [];
let whatsapp: string[] = [];
let mailResponse: () => Promise<{ status: number; body: unknown }>;

test.use({ viewport: { width: 1280, height: 720 } });
test.beforeEach(async ({ browser }) => {
  bundleCache ??= buildBundle();
  const dir = path.join(root, ".next/static/chunks");
  const css = fs.existsSync(dir) ? fs.readdirSync(dir).filter((file) => file.endsWith(".css")) : [];
  if (!css.length) throw new Error("Rode `npm run build` antes desta suíte.");
  posts = []; whatsapp = [];
  mailResponse = async () => ({ status: 200, body: { ok: true, message: "E-mail aceito pelo provedor para envio." } });
  context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await context.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    if (url.hostname.endsWith("whatsapp.com")) { whatsapp.push(request.url()); return route.fulfill({ contentType: "text/html", body: "whatsapp" }); }
    if (url.origin !== ORIGIN) return route.abort();
    if (url.pathname === "/__bundle.js") return route.fulfill({ contentType: "text/javascript", body: bundleCache! });
    if (url.pathname.startsWith("/_next/static/")) { const file = path.join(root, ".next", url.pathname.slice("/_next".length)); if (fs.existsSync(file)) return route.fulfill({ path: file }); }
    if (request.method() === "POST" && url.pathname.includes("/contacts/")) {
      posts.push({ url: url.pathname, body: request.postDataJSON() });
      if (request.postDataJSON().channel === "whatsapp") return json({ ok: true, message: "ok" });
      const response = await mailResponse();
      return json(response.body, response.status);
    }
    if (url.pathname.endsWith("/contacts")) return json({ ok: true, contacts, counts: countEventContacts(contacts) });
    if (url.pathname === `/api/professor/events/${EVENT}`) return json(DASHBOARD);
    if (url.pathname.endsWith("/participants")) return json({ ok: true, participants: [], eligible_students: [{ id: "e1", name: "Aluno Elegível", email: "elegivel@example.com", status: "active" }] });
    if (url.pathname === `/api/admin/events/${EVENT}`) return json({ ok: true, event: EVENT_ROW });
    if (url.pathname.startsWith("/api/")) return json({ ok: true, simulados: [], professors: [], images: [] });
    const dark = url.pathname.startsWith("/admin");
    return route.fulfill({ contentType: "text/html", body: `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">${css.map((file) => `<link rel="stylesheet" href="/_next/static/chunks/${file}">`).join("")}</head><body><div class="${dark ? "et-interface-dark min-h-dvh bg-[#03070D]" : ""}"><div class="${dark ? "et-admin-dark-content" : ""}"><div id="root"></div></div></div><script src="/__bundle.js"></script></body></html>` });
  });
});
test.afterEach(async () => { await context.close(); });

async function open(area: "admin" | "professor") {
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`${ORIGIN}/${area}/eventos/${EVENT}`);
  if (area === "professor") {
    await page.getByRole("button", { name: "Participantes", exact: true }).click();
    await expect(page.getByRole("table")).toBeVisible();
    await page.getByRole("button", { name: "Contato com alunos" }).click();
  }
  await expect(page.locator("[data-contact]").first()).toBeVisible();
  return { page, errors };
}
const shot = async (page: Page, name: string) => { if (process.env.EVENT_CONTACTS_SHOTS) { await page.waitForTimeout(400); await page.screenshot({ path: path.join(process.env.EVENT_CONTACTS_SHOTS, `${name}.png`) }); } };
const row = (page: Page, id: string) => page.locator(`[data-contact="${id}"]`);

for (const area of ["admin", "professor"] as const) {
  test(`${area}: quatro abas com contadores, busca, ordenação e paginação`, async () => {
    const { page, errors } = await open(area);
    for (const name of ["Inscritos (30)", "Concluintes (2)", "Não realizaram (27)", "Não concluíram (1)"]) await expect(page.getByRole("tab", { name })).toBeVisible();
    await expect(page.locator("[data-contact]")).toHaveCount(25);
    await page.getByRole("button", { name: "Próxima página" }).last().click();
    await expect(page.locator("[data-contact]")).toHaveCount(5);
    await page.getByRole("tablist").scrollIntoViewIfNeeded();
    await page.getByRole("tab", { name: /Concluintes/ }).click();
    await expect(page.locator("[data-contact]")).toHaveCount(2);
    await expect(row(page, "p-1")).toContainText("Nota: 72,5");
    await expect(row(page, "p-1")).toContainText("Aproveitamento: 72,5%");
    await expect(row(page, "p-1")).toContainText("Concluiu em 02/12/2026");
    await expect(page.locator("[data-contact]").first()).toContainText("Ana");
    await page.getByRole("button", { name: "Nome (A–Z)" }).click();
    await page.getByRole("option", { name: "Maior nota" }).click();
    await expect(page.locator("[data-contact]").first()).toContainText("Bruno");
    await shot(page, `${area}-lista`);
    await page.getByRole("tab", { name: /Não concluíram/ }).click();
    await expect(row(page, "p-3")).toContainText("Não concluiu · abandonado");
    await page.getByRole("tab", { name: /Inscritos/ }).click();
    await page.getByLabel("Buscar participante por nome ou e-mail").fill("aluno17@");
    await expect(page.locator("[data-contact]")).toHaveCount(1);
    expect(errors).toEqual([]);
  });

  test(`${area}: WhatsApp abre a conversa com a mensagem editada e registra só a abertura`, async () => {
    const { page } = await open(area);
    await page.getByRole("button", { name: "Enviar WhatsApp para Ana Beatriz Moura" }).click();
    await expect(page.getByRole("heading", { name: "Mensagem por WhatsApp" })).toBeVisible();
    await expect(page.getByLabel("Mensagem")).toHaveValue("Olá, Ana!\n\n");
    await page.getByLabel("Mensagem").fill("Olá, Ana & turma! 🦉\n*Tudo* _100%_?");
    await expect(page.getByRole("link", { name: "Abrir WhatsApp" })).toBeInViewport();
    await shot(page, `${area}-whatsapp`);
    expect(posts).toHaveLength(0);
    const popup = context.waitForEvent("page");
    await page.getByRole("link", { name: "Abrir WhatsApp" }).click();
    await popup;
    await expect.poll(() => whatsapp.length).toBe(1);
    expect(new URL(whatsapp[0]).hostname).toBe("web.whatsapp.com");
    expect(new URL(whatsapp[0]).searchParams.get("phone")).toBe("5531999998888");
    expect(new URL(whatsapp[0]).searchParams.get("text")).toBe("Olá, Ana & turma! 🦉\n*Tudo* _100%_?");
    await expect.poll(() => posts).toEqual([{ url: `/api/professor/events/${EVENT}/contacts/p-1`, body: { channel: "whatsapp" } }]);
    await expect(page.getByRole("heading", { name: "Mensagem por WhatsApp" })).toHaveCount(0);
  });

  test(`${area}: e-mail com um único envio, erro que preserva o texto e nova tentativa`, async () => {
    const { page } = await open(area);
    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    mailResponse = async () => { await gate; return { status: 502, body: { ok: false, message: "O provedor de e-mail recusou o envio. Nenhuma mensagem foi enviada." } }; };
    await page.getByRole("button", { name: "Enviar e-mail para Ana Beatriz Moura" }).click();
    const send = page.getByRole("button", { name: /^(Enviar e-mail|Enviando\.\.\.)$/ });
    await expect(page.getByText("E-mail: aluno1@example.com")).toBeVisible();
    await expect(page.getByLabel("Assunto")).toHaveValue("Evento PCMG");
    await expect(send).toBeDisabled();
    await page.getByLabel("Mensagem").fill("Olá, Ana! Parabéns pelo resultado.");
    await expect(send).toBeInViewport();
    await shot(page, `${area}-email`);
    await send.dblclick();
    await expect(send).toHaveText("Enviando...");
    await expect(send).toBeDisabled();
    await expect(page.getByRole("button", { name: "Cancelar" })).toBeDisabled();
    release();
    await expect(page.getByRole("alert")).toContainText("recusou o envio");
    await expect(page.getByLabel("Mensagem")).toHaveValue("Olá, Ana! Parabéns pelo resultado.");
    await expect(page.getByLabel("Assunto")).toHaveValue("Evento PCMG");
    await expect(send).toBeInViewport();
    expect(posts).toHaveLength(1);
    expect(posts[0].body).toEqual({ channel: "email", subject: "Evento PCMG", message: "Olá, Ana! Parabéns pelo resultado." });
    mailResponse = async () => ({ status: 200, body: { ok: true, message: "E-mail aceito pelo provedor para envio." } });
    await send.click();
    await expect(page.getByRole("heading", { name: "Enviar e-mail" })).toHaveCount(0);
    await expect(page.getByText("Ana Beatriz Moura: E-mail aceito pelo provedor para envio.")).toBeVisible();
    expect(posts).toHaveLength(2);
  });

  test(`${area}: contato indisponível desabilita o botão e informa o motivo`, async () => {
    const { page } = await open(area);
    const noPhone = page.getByRole("button", { name: /Enviar WhatsApp para Carla Dias/ });
    await expect(noPhone).toBeDisabled();
    await expect(noPhone.locator("xpath=..")).toHaveAttribute("title", "O aluno não possui telefone cadastrado.");
    const badEmail = page.getByRole("button", { name: /Enviar e-mail para Diego Souza/ });
    await expect(badEmail).toBeDisabled();
    await expect(badEmail.locator("xpath=..")).toHaveAttribute("title", "O e-mail cadastrado do aluno é inválido.");
    await expect(page.getByRole("button", { name: "Enviar e-mail para Carla Dias" })).toBeEnabled();
  });
}

test("admin: remover e histórico preservado continuam na lista; adicionar participante permanece", async () => {
  const { page } = await open("admin");
  await expect(row(page, "p-1")).toContainText("Histórico preservado");
  await expect(row(page, "p-1").getByRole("button", { name: "Remover" })).toHaveCount(0);
  await row(page, "p-4").getByRole("button", { name: "Remover" }).click();
  await expect(page.getByRole("heading", { name: "Remover aluno deste Evento?" })).toBeVisible();
  await expect(page.getByText("Diego Souza perderá o acesso")).toBeVisible();
  await expect(page.getByText("Aluno Elegível")).toBeVisible();
  await expect(page.getByText("30 inscritos · 0 resultados pendentes")).toBeVisible();
});

test("professor: o Ranking oficial continua sendo a visualização inicial", async () => {
  const page = await context.newPage();
  await page.goto(`${ORIGIN}/professor/eventos/${EVENT}`);
  await page.getByRole("button", { name: "Participantes", exact: true }).click();
  await expect(page.getByRole("button", { name: "Exportar ranking em PDF" })).toBeVisible();
  await expect(page.getByRole("table")).toBeVisible();
  await expect(page.locator("[data-contact]")).toHaveCount(0);
});
