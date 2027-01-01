/* eslint-disable @typescript-eslint/no-explicit-any */
import { devices, expect, test, type Page } from "@playwright/test";
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import ts from "typescript";

// Primeiro acesso, inscrição no Evento e recuperação de senha. O navegador abre a
// aplicação compilada (exige `npm run build`) e cada chamada /api/* é respondida pela
// ROTA REAL do repositório sobre um banco em memória. Nenhuma requisição sai da
// máquina; contas, senhas, tokens e e-mails são fictícios.

const root = process.cwd();
const PORT = 47412 + Number(process.env.TEST_PARALLEL_INDEX || 0);
const APP = `http://127.0.0.1:${PORT}`;
const nodeRequire = createRequire(path.join(root, "package.json"));
const HOUR = 3_600_000;
const at = (offset: number) => new Date(Date.now() + offset).toISOString();
const EMAIL = "aluno@example.com";
const NEW_PASSWORD = "Xk9#mvTq27Lz";
const OLD_PASSWORD = "Rw4!pzHs83Nd";
const EVENT_TOKEN = "e".repeat(64);
const DIRECT_TOKEN = "d".repeat(64);
const RESTRICTED = "Não foi possível continuar sua inscrição por este link. Entre em contato com a equipe EstudoTOP.";
const REFUSED = "O link de criação ou redefinição de senha é inválido ou expirou.";

type Row = Record<string, any>;

// Nenhum processo de teste resolve endereço externo: impede que o servidor local
// alcance o Supabase configurado em .env.local.
const OFFLINE = `--import=data:text/javascript,${encodeURIComponent(`import dns from "node:dns";
const local = dns.lookup;
dns.lookup = (host, options, done) => /^(localhost|127\\.0\\.0\\.1|::1)$/.test(host) ? local(host, options, done) : (done || options)(new Error("rede externa bloqueada"));`)}`;

function createWorld(seed: Record<string, Row[]> = {}, passwords: Record<string, string> = {}) {
  const tables: Record<string, Row[]> = { security_event_logs: [], system_error_logs: [], ...seed };
  const failing = new Set<string>();
  const cookies = new Map<string, string>();
  const mails: Row[] = [];
  const delivered = new Set<string>();
  const background: Promise<unknown>[] = [];
  let sequence = 0;
  let session: string | null = null;
  const hooks: { passwordUpdated?: () => void; sending?: () => unknown } = {};

  const from = (table: string) => {
    const rows = (tables[table] ??= []);
    let values = rows;
    let change: { op: string; row: Row; options?: Row } | null = null;
    const error = failing.has(table) ? { message: "indisponível" } : null;
    const join = (row: Row) => ({ ...row, ...(row.event_id && { simulado_events: (tables.simulado_events || []).find((event) => event.id === row.event_id) ?? null }) });
    const run = () => {
      if (error) return [];
      if (!change) return values.map(join);
      const { op, row, options } = change;
      change = null;
      if (op === "update") { values.forEach((item) => Object.assign(item, row, table === "profiles" && { updated_at: `v${++sequence}` })); return values.map(join); }
      if (op === "upsert") {
        const found = rows.find((item) => String(options?.onConflict).split(",").every((key) => item[key] === row[key]));
        if (found) return options?.ignoreDuplicates ? [] : [join(Object.assign(found, row))];
      }
      const created = { id: `${table}-${++sequence}`, created_at: new Date().toISOString(), ...(table === "simulado_event_participants" && { access_status: "active", joined_at: new Date().toISOString() }), ...row };
      rows.push(created);
      return [join(created)];
    };
    const filter = (keep: (row: Row) => boolean) => { values = values.filter(keep); return query; };
    const one = async () => { const [first] = run(); return { data: first ?? null, error }; };
    const query: any = {
      select: () => query, order: () => query,
      limit: (count: number) => { values = values.slice(0, count); return query; },
      eq: (key: string, value: unknown) => key.includes(".") ? query : filter((row) => row[key] === value),
      neq: (key: string, value: unknown) => filter((row) => row[key] !== value),
      ilike: (key: string, value: string) => filter((row) => String(row[key]).toLowerCase() === value.toLowerCase()),
      is: (key: string, value: unknown) => filter((row) => (row[key] ?? null) === value),
      not: (key: string) => filter((row) => (row[key] ?? null) !== null),
      in: (key: string, allowed: unknown[]) => filter((row) => allowed.includes(row[key])),
      or: (expression: string) => filter((row) => expression.split(",").some((part) => { const [key, , ...rest] = part.split("."); return row[key] === rest.join("."); })),
      gt: (key: string, value: string) => filter((row) => row[key] > value),
      insert: (row: Row) => { change = { op: "insert", row }; return query; },
      upsert: (row: Row, options: Row) => { change = { op: "upsert", row, options }; return query; },
      update: (row: Row) => { change = { op: "update", row }; return query; },
      single: one, maybeSingle: one,
      then: (resolve: (value: unknown) => void) => Promise.resolve({ data: run(), error }).then(resolve),
    };
    return query;
  };
  // Contrato das RPCs de recuperação: espera de 60 s, invalidação do anterior e uso único.
  const recovery = () => (tables.password_recovery_requests ??= []);
  const rpc = async (name: string, args: Row) => {
    const byId = recovery().find((row) => row.id === args.p_request_id);
    if (failing.has(name)) return { data: null, error: { message: "indisponível" } };
    if (name === "create_password_recovery_request") {
      const own = recovery().filter((row) => row.user_id === args.p_user_id);
      if (own.some((row) => row.created_at > at(-60_000))) return { data: [{ request_id: null, outcome: "cooldown" }], error: null };
      own.forEach((row) => { if (row.status === "pending") row.status = "failed"; });
      const created = { id: `rec-${++sequence}`, user_id: args.p_user_id, token_hash: args.p_token_hash, expires_at: args.p_expires_at, status: "pending", email_sent_at: null, created_at: at(0) };
      recovery().push(created);
      return { data: [{ request_id: created.id, outcome: "created" }], error: null };
    }
    if (name === "mark_password_recovery_email_sent") { byId!.email_sent_at = at(0); return { data: true, error: null }; }
    if (name === "claim_password_recovery_request") {
      const row = recovery().find((item) => item.token_hash === args.p_token_hash && item.status === "pending" && item.expires_at > at(0));
      if (row) row.status = "processing";
      return { data: row ? [{ request_id: row.id, user_id: row.user_id }] : [], error: null };
    }
    if (name === "complete_password_recovery_request") { byId!.status = "used"; return { data: true, error: null }; }
    if (name === "release_password_recovery_claim") { byId!.status = "pending"; return { data: true, error: null }; }
    if (name === "claim_hotmart_transaction_email") return { data: [{ claimed: !tables.hotmart_transactions[0].access_email_sent_at, claimed_at: at(0) }], error: null };
    if (name === "complete_hotmart_transaction_email") { if (args.p_success) tables.hotmart_transactions[0].access_email_sent_at = at(0); return { data: true, error: null }; }
    return { data: null, error: null };
  };
  const emailOf = (id: string) => (tables.students || []).find((row) => row.id === id)?.email ?? EMAIL;
  const users = () => Object.keys(passwords).map((id) => ({ id, email: emailOf(id) }));
  const db = {
    from, rpc,
    auth: {
      getUser: async (token: string) => ({ data: { user: passwords[token] ? { id: token, email: emailOf(token) } : null }, error: null }),
      admin: {
        updateUserById: async (id: string, input: Row) => { if (failing.has("auth")) return { data: null, error: { message: "indisponível" } }; passwords[id] = input.password; hooks.passwordUpdated?.(); return { data: {}, error: null }; },
        getUserById: async (id: string) => ({ data: { user: { id, email: emailOf(id) } }, error: null }),
        listUsers: async () => ({ data: { users: users(), total: users().length }, error: null }),
      },
    },
  };
  const NextResponse = Object.assign(class {}, { json: (body: unknown, init?: ResponseInit) => Object.assign(Response.json(body, init), { cookies: {
    set: (name: string, value: string) => { if (value) cookies.set(name, value); else cookies.delete(name); },
    delete: (name: string) => { cookies.delete(name); },
  } }) });
  const stubs: Record<string, unknown> = {
    "server-only": {},
    "next/server": { NextResponse, after: (task: () => unknown) => { background.push(Promise.resolve().then(task)); } },
    "next/headers": { cookies: async () => ({ get: (name: string) => cookies.has(name) ? { value: cookies.get(name) } : undefined }) },
    supabaseAdmin: { createSupabaseAdminClient: () => db },
    publicAppUrl: { getPublicAppUrl: () => "https://exemplo.test" },
    authGuard: { requireAdmin: async () => ({ id: "admin", full_name: "Admin Fictício" }) },
    recaptcha: { verifyRecaptchaToken: async () => ({ ok: true, diagnostics: {} }) },
    sendPasswordRecoveryEmail: { sendPasswordRecoveryEmail: async (mail: Row) => { mails.push(mail); return { providerMessageId: "ficticio" }; } },
    // Como o provedor real: chave de idempotência repetida é aceita sem nova mensagem.
    resend: { Resend: class { emails = { send: async (mail: Row, options?: Row) => {
      await hooks.sending?.();
      if (failing.has("resend")) return { data: null, error: { message: "indisponível" } };
      if (!options?.idempotencyKey || !delivered.has(options.idempotencyKey)) mails.push(mail);
      if (options?.idempotencyKey) delivered.add(options.idempotencyKey);
      return { data: { id: "ficticio" }, error: null };
    } }; } },
    studentRegistrationTemplates: { publicRegistrationCodeTemplate: ({ code }: Row) => code, eventContinueRegistrationTemplate: ({ url, continueUrl }: Row) => url || continueUrl || "", eventContinueRegistrationPlainText: () => "" },
    studentRegistrationAttemptService: new Proxy({}, { get: () => async () => {} }),
    // Mesmos campos que o serviço real grava; o rollback dele tem suíte própria.
    studentAccountService: {
      createStudentAccount: async (_db: unknown, input: Row) => {
        const existing = (tables.students ??= []).find((row) => row.email.toLowerCase() === input.email);
        if (existing) return { userId: existing.id };
        (tables.students ??= []).push({ id: "novo", name: input.fullName, email: input.email, cpf: input.cpf, status: input.status, approved_at: null, ...input.extraStudentFields });
        (tables.profiles ??= []).push({ id: "novo", role: "student", full_name: input.fullName, is_active: false, must_change_password: true });
        passwords.novo = input.temporaryPassword;
        return { userId: "novo" };
      },
      studentAccountErrorResponse: () => ({ ok: false }),
      validateStudentAccountIntegrity: async () => true,
      ensureStudentRecordForExistingIdentity: async (_db: unknown, { userId, email }: Row) => {
        if (tables.students.some((row) => row.id === userId)) return { ok: true, alreadyExisted: true };
        tables.students.push({ id: userId, email, status: "active" });
        return { ok: true, alreadyExisted: false };
      },
    },
  };
  const cache = new Map<string, any>();
  const load = (file: string): any => {
    if (cache.has(file)) return cache.get(file);
    const record = { exports: {} as any };
    cache.set(file, record.exports);
    const code = ts.transpileModule(fs.readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX } }).outputText;
    const requireFrom = (name: string) => {
      const stub = stubs[name] ?? stubs[path.basename(name)];
      if (stub) return stub;
      if (!name.startsWith("@/") && !name.startsWith(".")) return nodeRequire(name);
      const base = name.startsWith("@/") ? path.join(root, name.slice(2)) : path.resolve(path.dirname(file), name);
      return load([`${base}.ts`, `${base}.tsx`, path.join(base, "index.ts")].find((candidate) => fs.existsSync(candidate))!);
    };
    new Function("require", "exports", "module", "fetch", "process", code)(requireFrom, record.exports, record, () => { throw new Error("rede externa bloqueada"); }, { env: { NODE_ENV: "test", REGISTRATION_TOKEN_SECRET: "segredo-ficticio", RESEND_API_KEY: "ficticia" } });
    return record.exports;
  };
  Object.assign(stubs.studentRegistrationTemplates as Row, (({ eventEnrollmentTemplate, eventEnrollmentPlainText }) => ({ eventEnrollmentTemplate, eventEnrollmentPlainText }))(load(path.join(root, "lib/email/studentRegistrationTemplates.ts"))));
  const hash = (token: string) => load(path.join(root, "lib/security/registrationTokens.ts")).hashEmailActionToken(token);

  const call = async (method: string, url: string, body?: unknown, headers: Record<string, string> = {}) => {
    const { pathname } = new URL(url, APP);
    const event = pathname.match(/^\/api\/events\/([^/]+)(\/confirm)?$/);
    const managed = pathname.match(/^\/api\/admin\/students\/([^/]+)(\/approve|\/reset-password)?$/);
    const enrollment = pathname.match(/^\/api\/admin\/events\/([^/]+)\/participants$/);
    const file = enrollment ? "app/api/admin/events/[id]/participants/route.ts" : managed ? `app/api/admin/students/[id]${managed[2] || ""}/route.ts` : event && event[1] !== "join" ? `app/api/events/[slug]${event[2] || ""}/route.ts` : `app${pathname}/route.ts`;
    const request = new Request(new URL(url, APP), { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    const response = await load(path.join(root, file))[method](request, { params: Promise.resolve({ slug: event?.[1], id: managed?.[1] ?? enrollment?.[1] }) });
    return { status: response.status as number, body: await response.json() };
  };
  const settle = async () => { while (background.length) await background.shift(); await new Promise((done) => setTimeout(done, 0)); };
  return { tables, passwords, hooks, cookies, mails, failing, hash, call, settle, db, delivered, load: (file: string) => load(path.join(root, file)), signedIn: () => session, signIn: (id: string | null) => { session = id; } };
}
type World = ReturnType<typeof createWorld>;

const student = (extra: Row = {}): Row => ({ id: "s", name: "Fulano Exemplo", email: EMAIL, cpf: "52998224725", phone: null, status: "active", origin: "Manual", approved_at: at(-HOUR), ...extra });
const profile = (extra: Row = {}): Row => ({ id: "s", role: "student", full_name: "Fulano Exemplo", is_active: true, must_change_password: true, updated_at: "v0", ...extra });
const makeEvent = (id: string, slug: string): Row => ({ id, name: "Evento Fictício", public_slug: slug, status: "active", starts_at: at(-HOUR), ends_at: at(HOUR), started_at: at(-HOUR), simulado_id: null });
const HOTMART_HISTORY = { id: "h", student_id: "s", action: "student_created", actor_type: "hotmart" };
const HOTMART = { origin: "Hotmart", approved_at: null };

function makeWorld(options: { student?: Row | null; profile?: Row; seed?: Record<string, Row[]>; password?: string } = {}) {
  const exists = options.student !== null;
  const world = createWorld({
    simulado_events: [makeEvent("ev", "evento-x"), makeEvent("outro", "evento-y")],
    simulado_event_join_intents: [], simulado_event_participants: [], student_registration_confirmations: [],
    students: exists ? [student(options.student ?? {})] : [], profiles: exists ? [profile(options.profile)] : [],
    ...options.seed,
  }, exists ? { s: options.password ?? "temporaria-desconhecida" } : {});
  world.tables.simulado_event_join_intents.push({ id: "i", event_id: "ev", email: EMAIL, token_hash: world.hash(EVENT_TOKEN), consumed_at: null, expires_at: at(HOUR), created_at: at(-HOUR) });
  return world;
}
function addToken(world: World, token: string, extra: Row = {}) {
  const row = { id: `c-${token[0]}`, purpose: "first_access", user_id: "s", email: EMAIL, token_hash: world.hash(token), used_at: null, expires_at: at(HOUR), metadata: {}, ...extra };
  world.tables.student_registration_confirmations.push(row);
  return row;
}
const refusals = (world: World) => world.tables.security_event_logs.filter((row) => row.event === "first_access_rejected");
const reasons = (world: World) => refusals(world).map((row) => row.metadata.reason);

// ── Navegador ───────────────────────────────────────────────────────────────
let server: ChildProcess;
test.beforeAll(async () => {
  server = spawn(process.execPath, [path.join(root, "node_modules/next/dist/bin/next"), "start", "-p", String(PORT), "-H", "127.0.0.1"], { cwd: root, stdio: "ignore", env: { ...process.env, NODE_OPTIONS: OFFLINE, SUPABASE_SERVICE_ROLE_KEY: "ficticia", RESEND_API_KEY: "ficticia", OPENAI_API_KEY: "ficticia" } });
  await expect.poll(() => fetch(`${APP}/login`).then((response) => response.ok, () => false), { timeout: 45_000 }).toBe(true);
});
test.afterAll(() => { server?.kill(); });

async function connect(page: Page, world: World) {
  const sent: string[] = [];
  const visited: string[] = [];
  await page.context().route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
    if (url.pathname.startsWith("/auth/v1/") || url.pathname.startsWith("/rest/v1/")) {
      if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
      const reply = (json: unknown, status = 200) => route.fulfill({ status, json, headers: cors });
      if (url.pathname === "/auth/v1/token") {
        const { email, password } = request.postDataJSON();
        const found = world.tables.students.find((row) => row.email === email);
        if (!found || world.passwords[found.id] !== password) return reply({ error_code: "invalid_credentials", msg: "Invalid login credentials" }, 400);
        world.signIn(found.id);
        const jwt = [{ alg: "HS256", typ: "JWT" }, { sub: found.id, exp: Math.floor(Date.now() / 1000) + 3600 }].map((part) => Buffer.from(JSON.stringify(part)).toString("base64url")).join(".") + ".x";
        return reply({ access_token: jwt, refresh_token: "r", token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: found.id, email, aud: "authenticated", app_metadata: {}, user_metadata: {}, created_at: at(0) } });
      }
      const table = url.pathname.split("/").pop()!;
      const row = (world.tables[table] || []).find((item) => item.id === world.signedIn());
      return reply(request.headers().accept?.includes("vnd.pgrst.object") ? row ?? {} : row ? [row] : []);
    }
    if (url.origin !== APP) return route.abort();
    if (!url.pathname.startsWith("/api/")) {
      // Com sessão, proxy.ts consultaria o Supabase Auth real: o destino é só registrado.
      if (!world.signedIn() || /^\/(_next|images)\/|\.\w+$/.test(url.pathname)) return route.continue();
      if (request.resourceType() === "document") visited.push(url.pathname);
      return route.fulfill({ contentType: "text/html", body: "<!doctype html><title>destino</title>" });
    }
    if (request.method() === "GET" && /^\/api\/events\/[^/]+$/.test(url.pathname)) {
      const event = world.tables.simulado_events.find((row) => url.pathname.endsWith(row.public_slug));
      return route.fulfill({ json: { ok: true, event: { ...event, teachers: [] } } });
    }
    if (!/^\/api\/(events\/|auth\/)/.test(url.pathname)) return route.fulfill({ status: 404, json: { ok: false, message: "Indisponível." } });
    if (url.pathname === "/api/auth/first-access" && request.method() === "POST") sent.push(request.postDataJSON().token);
    const { status, body } = await world.call(request.method(), request.url(), request.postDataJSON() ?? undefined, world.signedIn() ? { Authorization: `Bearer ${world.signedIn()}` } : {});
    return route.fulfill({ status, json: body });
  });
  return { sent, visited };
}
const password = (page: Page) => page.getByPlaceholder("Nova senha", { exact: true });
const save = (page: Page) => page.getByRole("button", { name: "Salvar nova senha" });
async function fill(page: Page, value = NEW_PASSWORD) {
  await password(page).fill(value);
  await page.getByPlaceholder("Confirmar nova senha").fill(value);
}
async function create(page: Page) { await fill(page); await save(page).click(); }
const created = (page: Page) => expect(page.getByText("Senha definida com sucesso.")).toBeVisible();
const urlToken = (page: Page) => new URL(page.url()).searchParams.get("token");
async function login(page: Page, value: string) {
  await page.locator("input[type=email]").fill(EMAIL);
  await page.locator("input[type=password]").fill(value);
  await page.locator("form button[type=submit]").click();
}
const openEventLink = (page: Page) => page.goto(`${APP}/evento/evento-x?token=${EVENT_TOKEN}`);

const { defaultBrowserType: _ignored, ...PHONE } = devices["Pixel 7"];
void _ignored;
for (const [device, use] of [["desktop", {}], ["celular", PHONE]] as const) test.describe(device, () => {
  test.use(use);

  const ACCOUNTS: Record<string, { student?: Row; seed?: Record<string, Row[]>; participants: number }> = {
    "conta do Admin": { participants: 1 },
    "conta da Hotmart": { student: HOTMART, seed: { hotmart_history: [HOTMART_HISTORY] }, participants: 1 },
    "aluno de Jornada": { seed: { student_jornadas: [{ id: "sj", student_id: "s", jornada_id: "j", status: "active" }] }, participants: 1 },
    "inscrito em outro Evento": { seed: { simulado_event_participants: [{ id: "p", event_id: "outro", student_id: "s", access_status: "active" }] }, participants: 2 },
    "já inscrito neste Evento": { seed: { simulado_event_participants: [{ id: "p", event_id: "ev", student_id: "s", access_status: "active" }] }, participants: 1 },
  };
  for (const [name, account] of Object.entries(ACCOUNTS)) test(`link do Evento → primeira senha → login → inscrição: ${name}`, async ({ page }) => {
    const world = makeWorld(account);
    const jornadas = JSON.stringify(world.tables.student_jornadas ?? null);
    const { sent, visited } = await connect(page, world);
    await openEventLink(page);
    await create(page);
    await created(page);
    expect(sent).toHaveLength(1);
    expect(sent[0]).not.toBe(EVENT_TOKEN);
    expect(sent[0]).toBe(urlToken(page));
    expect(world.passwords.s).toBe(NEW_PASSWORD);
    await page.getByRole("link", { name: "Ir para o login" }).click();
    await login(page, NEW_PASSWORD);
    await expect.poll(() => visited[0]).toBe("/meus-eventos/ev");
    expect(world.tables.simulado_event_join_intents[0].consumed_at).toBeTruthy();
    expect(world.tables.simulado_event_participants).toHaveLength(account.participants);
    expect(world.tables.simulado_event_participants.filter((row) => row.event_id === "ev")).toHaveLength(1);
    expect([world.tables.students.length, world.tables.profiles.length, Object.keys(world.passwords).length]).toEqual([1, 1, 1]);
    expect(JSON.stringify(world.tables.student_jornadas ?? null)).toBe(jornadas);
    await world.settle();
    expect(refusals(world)).toHaveLength(0);
  });

  test("link do Evento: atualizar a página mantém o token correto", async ({ page }) => {
    const world = makeWorld();
    const { sent } = await connect(page, world);
    await openEventLink(page);
    await expect(password(page)).toBeVisible();
    await page.reload();
    await create(page);
    await created(page);
    expect(sent).toEqual([urlToken(page)]);
  });

  test("abertura direta do link recebido por e-mail e nova aba", async ({ page, context }) => {
    const world = makeWorld();
    addToken(world, DIRECT_TOKEN);
    const { sent } = await connect(page, world);
    await page.goto(`${APP}/primeiro-acesso?token=${DIRECT_TOKEN}`);
    await expect(password(page)).toBeVisible();
    const tab = await context.newPage();
    await tab.goto(`${APP}/primeiro-acesso?token=${DIRECT_TOKEN}`);
    await create(tab);
    await created(tab);
    // O mesmo link, na primeira aba, já foi consumido: recusa e senha preservada.
    await fill(page, OLD_PASSWORD);
    await save(page).click();
    await expect(page.getByText(REFUSED)).toBeVisible();
    expect(sent).toEqual([DIRECT_TOKEN, DIRECT_TOKEN]);
    expect(world.passwords.s).toBe(NEW_PASSWORD);
  });

  test("mudança do token na URL e retorno pelo histórico usam sempre o token vigente", async ({ page }) => {
    const world = makeWorld();
    addToken(world, "a".repeat(64), { expires_at: at(-HOUR) });
    addToken(world, "b".repeat(64));
    const { sent } = await connect(page, world);
    await page.goto(`${APP}/primeiro-acesso?token=${"a".repeat(64)}`);
    await create(page);
    await expect(page.getByText(REFUSED)).toBeVisible();
    await page.evaluate((url) => window.history.pushState(null, "", url), `/primeiro-acesso?token=${"b".repeat(64)}`);
    await expect(page.getByText(REFUSED)).toHaveCount(0);
    await expect(password(page)).toHaveValue("");
    await page.goBack();
    await create(page);
    await expect(page.getByText(REFUSED)).toBeVisible();
    await page.goForward();
    await expect(password(page)).toHaveValue("");
    await create(page);
    await created(page);
    expect(sent.map((token) => token[0])).toEqual(["a", "a", "b"]);
  });

  for (const [name, origin, history] of [["Hotmart", HOTMART, true], ["Admin", {}, false]] as const) test(`recuperar a senha e entrar, sem segunda troca: conta ${name}`, async ({ page }) => {
    const world = recoveryWorld([origin, {}, history, true]);
    const { visited } = await connect(page, world);
    await requestRecovery(world);
    await page.goto(`${APP}/redefinir-senha?token=${recoveryToken(world)}`);
    expect(world.tables.profiles[0].must_change_password).toBe(true);
    await fill(page);
    await page.locator("form button[type=submit]").click();
    await page.waitForURL("**/login");
    await login(page, NEW_PASSWORD);
    await expect.poll(() => visited[0]).toBe("/aluno");
    expect(visited).not.toContain("/alterar-senha");
  });

  test("senha temporária do Admin continua levando à troca no login", async ({ page }) => {
    const world = makeWorld({ password: OLD_PASSWORD });
    const { visited } = await connect(page, world);
    await page.goto(`${APP}/login`);
    await login(page, OLD_PASSWORD);
    await expect.poll(() => visited[0]).toBe("/alterar-senha");
  });

  test("sem token o envio permanece bloqueado", async ({ page }) => {
    const { sent } = await connect(page, makeWorld());
    await page.goto(`${APP}/primeiro-acesso`);
    await fill(page);
    await expect(save(page)).toBeDisabled();
    expect(sent).toEqual([]);
  });

  test("aluno que já tem senha entra com a senha atual, que não é alterada", async ({ page }) => {
    const world = makeWorld({ profile: { must_change_password: false }, password: OLD_PASSWORD });
    const { sent, visited } = await connect(page, world);
    await openEventLink(page);
    await page.waitForURL(/\/login\?event=evento-x/);
    await login(page, OLD_PASSWORD);
    await expect.poll(() => visited[0]).toBe("/meus-eventos/ev");
    expect(world.passwords).toEqual({ s: OLD_PASSWORD });
    expect(world.tables.simulado_event_participants).toHaveLength(1);
    expect(world.tables.student_registration_confirmations).toHaveLength(0);
    expect(sent).toEqual([]);
  });

  for (const status of ["pending", "inactive", "blocked"]) test(`conta ${status} sem senha: o link do Evento informa sem abrir a criação de senha`, async ({ page }) => {
    const world = makeWorld({ student: { status }, profile: { is_active: false } });
    const { sent } = await connect(page, world);
    await openEventLink(page);
    await expect(page.getByText(RESTRICTED)).toBeVisible();
    expect(new URL(page.url()).pathname).toBe("/evento/evento-x");
    expect(sent).toEqual([]);
    expect(world.tables.student_registration_confirmations).toHaveLength(0);
  });

  test("aluno novo segue para o cadastro completo", async ({ page }) => {
    const world = makeWorld({ student: null });
    await connect(page, world);
    await openEventLink(page);
    await page.waitForURL(/\/cadastro\?event=evento-x/);
    await expect(page.getByPlaceholder("Melhor e-mail")).toHaveValue(EMAIL);
    expect(world.tables.students).toHaveLength(0);
  });
});

// ── Rotas ───────────────────────────────────────────────────────────────────
const firstAccess = (world: World, token: string | undefined, value = NEW_PASSWORD, headers: Record<string, string> = {}) =>
  world.call("POST", "/api/auth/first-access", { token, password: value, confirmPassword: value }, headers);

test("aluno novo: cadastro, senha pelo contexto protegido e inscrição, com uma única conta", async () => {
  const world = makeWorld({ student: null });
  await world.call("POST", "/api/events/evento-x/confirm", { token: EVENT_TOKEN });
  const form = { fullName: "Fulano Exemplo", whatsapp: "31999990000", email: EMAIL, cpf: "52998224725", desiredContests: "Teste", captcha_token: "ok", event: "evento-x" };
  expect((await world.call("POST", "/api/auth/register", form)).status).toBe(200);
  const code = JSON.stringify(world.mails).match(/\b\d{6}\b/)![0];
  const confirmed = await world.call("POST", "/api/auth/confirm-registration", { email: EMAIL, code, event: "evento-x" });
  expect(confirmed.body).toMatchObject({ ok: true, password_setup_ready: true });
  expect(await firstAccess(world, undefined)).toMatchObject({ status: 200, body: { ok: true } });
  expect(world.passwords).toEqual({ novo: NEW_PASSWORD });
  expect(world.tables.students).toHaveLength(1);
  expect(world.tables.simulado_event_participants).toHaveLength(1);
});

const REFUSALS: [string, string, (world: World) => string | undefined, Row][] = [
  ["ausente", "missing", () => undefined, { actor_id: null, resource_id: null }],
  ["malformado", "malformed", () => "abc", { actor_id: null, resource_id: null }],
  ["inexistente", "not_found", () => "9".repeat(64), { actor_id: null, resource_id: null }],
  ["do Evento", "not_found", () => EVENT_TOKEN, { actor_id: null, resource_id: null }],
  ["expirado", "expired", (world) => { addToken(world, DIRECT_TOKEN, { expires_at: at(-1000) }); return DIRECT_TOKEN; }, { actor_id: "s", resource_id: "c-d" }],
  ["já utilizado", "consumed", (world) => { addToken(world, DIRECT_TOKEN, { used_at: at(-1000) }); return DIRECT_TOKEN; }, { actor_id: "s", resource_id: "c-d" }],
  ["de outra finalidade", "wrong_purpose", (world) => { addToken(world, DIRECT_TOKEN, { purpose: "public_signup" }); return DIRECT_TOKEN; }, { actor_id: "s", resource_id: "c-d" }],
];
for (const [name, reason, prepare, identity] of REFUSALS) test(`token ${name}: resposta idêntica ao usuário e motivo registrado sem segredo`, async () => {
  const world = makeWorld();
  const token = prepare(world);
  const before = { ...world.passwords };
  expect(await firstAccess(world, token)).toEqual({ status: 400, body: { ok: false, code: "PASSWORD_TOKEN_INVALID", message: REFUSED } });
  await world.settle();
  expect(world.passwords).toEqual(before);
  expect(refusals(world)).toHaveLength(1);
  expect(refusals(world)[0]).toMatchObject({ ...identity, severity: "warning", request_path: "/api/auth/first-access", request_method: "POST", metadata: { operation: "first_access", reason } });
  expect(refusals(world)[0].created_at).toBeTruthy();
  const logs = JSON.stringify([world.tables.security_event_logs, world.tables.system_error_logs]);
  for (const secret of [token, token && world.hash(token), token && token.length > 8 ? token.slice(0, 8) : null, NEW_PASSWORD, EMAIL]) if (secret) expect(logs).not.toContain(secret);
});

test("senha fora da política é recusada, registrada sem a senha e não consome o link", async () => {
  const world = makeWorld();
  const row = addToken(world, DIRECT_TOKEN);
  expect((await firstAccess(world, DIRECT_TOKEN, "curta")).status).toBe(400);
  await world.settle();
  expect(refusals(world)[0]).toMatchObject({ actor_id: "s", severity: "info", metadata: { reason: "password_policy" } });
  expect(JSON.stringify(world.tables.security_event_logs)).not.toContain("curta");
  expect(row.used_at).toBeNull();
});

test("recusas repetidas não inundam os registros, por IP e no total", async () => {
  const world = makeWorld();
  const attempt = async (ip: string) => { await firstAccess(world, "9".repeat(64), NEW_PASSWORD, { "x-real-ip": ip }); await world.settle(); };
  for (let index = 0; index < 15; index++) await attempt("10.0.0.1");
  expect(refusals(world)).toHaveLength(10);
  await attempt("10.0.0.2");
  expect(refusals(world)).toHaveLength(11);
  for (let index = 0; index < 120; index++) await attempt(`10.1.0.${index}`);
  expect(refusals(world)).toHaveLength(100);
  refusals(world).forEach((row) => { row.created_at = at(-11 * 60_000); });
  await attempt("10.0.0.1");
  expect(refusals(world)).toHaveLength(101);
});

test("falha no registro de segurança não altera a recusa nem impede a criação da senha", async () => {
  const world = makeWorld();
  world.failing.add("security_event_logs");
  addToken(world, DIRECT_TOKEN);
  expect((await firstAccess(world, "9".repeat(64))).body.message).toBe(REFUSED);
  expect((await firstAccess(world, DIRECT_TOKEN)).body.ok).toBe(true);
  await world.settle();
  expect(world.passwords.s).toBe(NEW_PASSWORD);
});

test("link utilizado uma vez não pode ser reutilizado", async () => {
  const world = makeWorld();
  addToken(world, DIRECT_TOKEN);
  expect((await firstAccess(world, DIRECT_TOKEN)).status).toBe(200);
  expect((await firstAccess(world, DIRECT_TOKEN, OLD_PASSWORD)).status).toBe(400);
  await world.settle();
  expect(world.passwords.s).toBe(NEW_PASSWORD);
  expect(reasons(world)).toEqual(["consumed"]);
});

// Recuperação: [conta, perfil, histórico Hotmart, elegível]
const READY = { must_change_password: false };
const RECOVERY: Record<string, [Row, Row, boolean, boolean]> = {
  "Hotmart ativa": [HOTMART, READY, true, true],
  "Hotmart ativa com senha ainda pendente": [HOTMART, {}, true, true],
  "Evento aprovada": [{ origin: "Evento de Simulado" }, READY, false, true],
  "Manual aprovada": [{}, READY, false, true],
  "Hotmart inativa": [{ ...HOTMART, status: "inactive" }, { is_active: false }, true, false],
  "Hotmart bloqueada": [{ ...HOTMART, status: "blocked" }, { is_active: false }, true, false],
  "Hotmart pendente": [{ ...HOTMART, status: "pending" }, { is_active: false }, true, false],
  "Hotmart com perfil desativado": [HOTMART, { is_active: false }, true, false],
  "Hotmart com papel que não é de aluno": [HOTMART, { role: "admin" }, true, false],
  "cadastro manual com origem Hotmart, sem compra nem aprovação": [HOTMART, READY, false, false],
  "Manual ativa sem aprovação": [{ approved_at: null }, READY, false, false],
  "Manual pendente": [{ status: "pending", approved_at: null }, { is_active: false }, false, false],
  "Manual aprovada e bloqueada": [{ status: "blocked" }, { is_active: false }, false, false],
};
const requestRecovery = (world: World, email = EMAIL) => world.call("POST", "/api/auth/forgot-password", { email });
const recoveryToken = (world: World) => new URL(world.mails.at(-1)!.recoveryUrl).searchParams.get("token")!;
const reset = (world: World, token: string, value = NEW_PASSWORD) => world.call("POST", "/api/auth/reset-password", { token, password: value, confirmPassword: value });
const recoveryWorld = ([account, owner, history]: [Row, Row, boolean, boolean]) => makeWorld({ student: account, profile: owner, password: OLD_PASSWORD, seed: history ? { hotmart_history: [HOTMART_HISTORY] } : {} });

for (const [name, scenario] of Object.entries(RECOVERY)) test(`recuperação de senha ${scenario[3] ? "permitida" : "negada"}: ${name}`, async () => {
  const world = recoveryWorld(scenario);
  const before = structuredClone([world.tables.students, world.tables.profiles]);
  const unknown = await requestRecovery(createWorld({ students: [], profiles: [] }));
  expect(await requestRecovery(world)).toEqual(unknown);
  expect(world.mails).toHaveLength(scenario[3] ? 1 : 0);
  expect([world.tables.students, world.tables.profiles]).toEqual(before);
  if (scenario[3]) {
    const token = recoveryToken(world);
    expect(await reset(world, token, "curta")).toMatchObject({ status: 400 });
    expect([world.tables.students, world.tables.profiles]).toEqual(before);
    expect(await reset(world, token)).toMatchObject({ status: 200, body: { ok: true } });
    expect(await reset(world, token, OLD_PASSWORD)).toMatchObject({ status: 400 });
    expect(world.passwords.s).toBe(NEW_PASSWORD);
    // Só a exigência de troca é encerrada; situação, papel e perfil continuam iguais.
    before[1][0] = { ...before[1][0], must_change_password: false, updated_at: world.tables.profiles[0].updated_at };
  }
  expect([world.tables.students, world.tables.profiles]).toEqual(before);
});

// ── A senha recuperada é a senha própria: encerra a troca obrigatória ───────
const TEMPORARY: [Row, Row, boolean, boolean] = RECOVERY["Hotmart ativa com senha ainda pendente"];
async function recoveryInProgress() {
  const world = recoveryWorld(TEMPORARY);
  await requestRecovery(world);
  return { world, token: recoveryToken(world), before: snapshot(world) };
}
const mustChange = (world: World) => world.tables.profiles[0].must_change_password;

for (const [name, interfere] of Object.entries<(world: World) => void>({
  "link expirado": (world) => { world.tables.password_recovery_requests[0].expires_at = at(-1000); },
  "link já utilizado": (world) => { world.tables.password_recovery_requests[0].status = "used"; },
  "link substituído por outro": (world) => { world.tables.password_recovery_requests[0].status = "failed"; },
  "falha ao reservar o link": (world) => { world.failing.add("claim_password_recovery_request"); },
  "falha ao gravar a senha": (world) => { world.failing.add("auth"); },
})) test(`recuperação não concluída mantém a conta como estava: ${name}`, async () => {
  const { world, token, before } = await recoveryInProgress();
  interfere(world);
  expect((await reset(world, token)).body.ok).toBe(false);
  expect(snapshot(world)).toEqual(before);
});

test("link de recuperação inexistente ou malformado não altera a conta", async () => {
  const { world, before } = await recoveryInProgress();
  for (const token of ["f".repeat(64), "abc"]) expect((await reset(world, token)).status).toBe(400);
  expect(snapshot(world)).toEqual(before);
});

test("falha ao gravar a senha permite tentar de novo com o mesmo link", async () => {
  const { world, token } = await recoveryInProgress();
  world.failing.add("auth");
  await reset(world, token);
  world.failing.clear();
  expect((await reset(world, token)).status).toBe(200);
  expect(mustChange(world)).toBe(false);
});

for (const [name, failure] of [["a conclusão do link", "complete_password_recovery_request"], ["a atualização do perfil", "profiles"]]) {
  test(`falha depois da senha, durante ${name}: mantém a exigência e a troca continua possível`, async () => {
    const { world, token } = await recoveryInProgress();
    world.hooks.passwordUpdated = () => { world.failing.add(failure); };
    expect((await reset(world, token)).status).toBe(200);
    expect(world.passwords.s).toBe(NEW_PASSWORD);
    expect(mustChange(world)).toBe(true);
    expect((await reset(world, token, OLD_PASSWORD)).status).toBe(400);
    world.hooks.passwordUpdated = undefined;
    world.failing.clear();
    expect((await change(world)).body.ok).toBe(true);
    expect(mustChange(world)).toBe(false);
  });
}

test("senha temporária emitida pelo Admin durante a recuperação continua exigindo troca", async () => {
  const { world, token } = await recoveryInProgress();
  world.hooks.passwordUpdated = () => { world.passwords.s = "temporaria-do-admin"; Object.assign(world.tables.profiles[0], { must_change_password: true, updated_at: "v-admin" }); };
  await reset(world, token);
  expect(world.passwords.s).toBe("temporaria-do-admin");
  expect(mustChange(world)).toBe(true);
});

test("senha temporária emitida pelo Admin depois da recuperação volta a exigir troca", async () => {
  const { world, token } = await recoveryInProgress();
  await reset(world, token);
  expect(mustChange(world)).toBe(false);
  expect((await world.call("POST", "/api/admin/students/s/reset-password", {})).body.ok).toBe(true);
  expect(mustChange(world)).toBe(true);
});

test("conta bloqueada pelo Admin durante a recuperação continua bloqueada e com a exigência", async () => {
  const { world, token } = await recoveryInProgress();
  world.hooks.passwordUpdated = () => { world.tables.students[0].status = "blocked"; Object.assign(world.tables.profiles[0], { is_active: false, updated_at: "v-admin" }); };
  await reset(world, token);
  expect([world.tables.students[0].status, world.tables.profiles[0].is_active, mustChange(world)]).toEqual(["blocked", false, true]);
});

test("definir senha com sessão comum não encerra a exigência", async () => {
  const world = recoveryWorld(TEMPORARY);
  expect((await world.call("POST", "/api/auth/reset-password", { password: NEW_PASSWORD, confirmPassword: NEW_PASSWORD }, session)).status).toBe(200);
  expect(mustChange(world)).toBe(true);
});

test("Hotmart: limite de pedidos, expiração e bloqueio posterior continuam valendo", async () => {
  const world = recoveryWorld(RECOVERY["Hotmart ativa"]);
  await requestRecovery(world);
  await requestRecovery(world);
  expect(world.mails).toHaveLength(1);
  const [request] = world.tables.password_recovery_requests;
  request.expires_at = at(-1000);
  expect((await reset(world, recoveryToken(world))).status).toBe(400);
  request.expires_at = at(HOUR);
  world.tables.students[0].status = "blocked";
  expect((await reset(world, recoveryToken(world))).status).toBe(400);
  expect(world.passwords.s).toBe(OLD_PASSWORD);
});

// ── Situação cadastral: senha e inscrição nunca autorizam a conta ───────────
const RESTRICTED_STATUS = ["pending", "inactive", "blocked"] as const;
const BONDS = () => ({ student_jornadas: [{ id: "sj", student_id: "s", status: "active" }], simulado_event_participants: [{ id: "p", event_id: "outro", student_id: "s", access_status: "active" }] });
const restrictedWorld = (status: string, account: Row = {}, owner: Row = {}) => makeWorld({ student: { status, email_confirmed_at: at(-HOUR), ...account }, profile: { is_active: false, ...owner }, password: OLD_PASSWORD, seed: BONDS() });
const snapshot = (world: World) => structuredClone([world.tables.students, world.tables.profiles, world.tables.student_jornadas, world.tables.simulado_event_participants, world.passwords]);
const session = { Authorization: "Bearer s" };
const change = (world: World, id = "s") => world.call("POST", "/api/auth/complete-password-change", { password: NEW_PASSWORD, confirmPassword: NEW_PASSWORD }, { Authorization: `Bearer ${id}` });
const manage = (world: World, status: string) => world.call("PATCH", "/api/admin/students/s", { status });

test("o servidor de teste não alcança endereço externo", () => {
  const output = execFileSync(process.execPath, ["-e", 'fetch("https://example.com").then(() => console.log("SAIU"), (error) => console.log(error.cause?.message))'], { env: { ...process.env, NODE_OPTIONS: OFFLINE } }).toString();
  expect(output.trim()).toBe("rede externa bloqueada");
});

for (const status of RESTRICTED_STATUS) {
  test(`${status}: nenhum caminho público muda a situação, a senha ou os vínculos`, async () => {
    const world = restrictedWorld(status);
    const previous = addToken(world, DIRECT_TOKEN);
    const before = snapshot(world);
    expect(await world.call("POST", "/api/events/evento-x/confirm", { token: EVENT_TOKEN })).toEqual({ status: 403, body: { ok: false, message: RESTRICTED } });
    expect(world.cookies.size).toBe(0);
    expect(world.tables.student_registration_confirmations).toEqual([previous]);
    // Link emitido quando a conta estava ativa: resposta igual à de link inválido.
    expect(await firstAccess(world, DIRECT_TOKEN)).toEqual({ status: 400, body: { ok: false, code: "PASSWORD_TOKEN_INVALID", message: REFUSED } });
    expect((await change(world)).status).toBe(403);
    world.cookies.set("estudotop_event_intent", EVENT_TOKEN);
    expect((await world.call("POST", "/api/events/join", {}, session)).status).toBe(401);
    expect((await world.call("PUT", "/api/events/evento-x", {}, session)).status).toBe(401);
    const form = { fullName: "Fulano Exemplo", whatsapp: "31999990000", email: EMAIL, cpf: "52998224725", desiredContests: "Teste", captcha_token: "ok", event: "evento-x" };
    expect((await world.call("POST", "/api/auth/register", form)).status).toBe(409);
    await requestRecovery(world);
    expect(world.mails).toHaveLength(0);
    await world.settle();
    expect(snapshot(world)).toEqual(before);
    expect(previous.used_at).toBeNull();
    expect(reasons(world)).toEqual(["account_restricted"]);
  });

  test(`${status}: conta com senha própria também não se inscreve`, async () => {
    const world = restrictedWorld(status, {}, { must_change_password: false });
    const before = snapshot(world);
    await world.call("POST", "/api/events/evento-x/confirm", { token: EVENT_TOKEN });
    expect((await world.call("POST", "/api/events/join", {}, session)).status).toBe(401);
    expect((await change(world)).status).toBe(403);
    expect(snapshot(world)).toEqual(before);
  });

  test(`${status}: definido pelo Admin durante a criação da senha, prevalece`, async () => {
    for (const run of [(world: World) => firstAccess(world, DIRECT_TOKEN), (world: World) => change(world)]) {
      const world = makeWorld();
      addToken(world, DIRECT_TOKEN);
      world.hooks.passwordUpdated = () => { world.tables.students[0].status = status; world.tables.profiles[0].is_active = false; };
      expect((await run(world)).body.ok).toBe(false);
      expect(world.tables.students[0].status).toBe(status);
      expect(world.tables.profiles[0].is_active).toBe(false);
    }
  });

  test(`${status}: redefinição pedida pelo Admin define a senha sem mudar a situação`, async () => {
    const world = restrictedWorld(status);
    expect((await world.call("POST", "/api/admin/students/s/reset-password", {})).body.ok).toBe(true);
    const token = JSON.stringify(world.mails).match(/token=([0-9a-f]{64})/)![1];
    expect((await firstAccess(world, token)).body.ok).toBe(true);
    expect(world.passwords.s).toBe(NEW_PASSWORD);
    expect([world.tables.students[0].status, world.tables.profiles[0].is_active]).toEqual([status, false]);
  });

  test(`${status}: cadastro existente devolvido pela criação de conta não é liberado pelo Evento`, async () => {
    const world = restrictedWorld(status, { email: "ALUNO@example.com", cpf: null });
    const before = snapshot(world);
    await world.call("POST", "/api/events/evento-x/confirm", { token: EVENT_TOKEN });
    await world.call("POST", "/api/auth/register", { fullName: "Fulano Exemplo", whatsapp: "31999990000", email: EMAIL, cpf: "52998224725", desiredContests: "Teste", captcha_token: "ok", event: "evento-x" });
    const code = JSON.stringify(world.mails).match(/\b\d{6}\b/)![0];
    expect((await world.call("POST", "/api/auth/confirm-registration", { email: EMAIL, code, event: "evento-x" })).status).toBe(409);
    expect(snapshot(world)).toEqual(before);
  });

  test(`${status}: aluno que também é professor não contorna a restrição`, async () => {
    const world = restrictedWorld(status, {}, { role: "professor", is_active: true });
    world.tables.professors = [{ id: "s", status: "active" }];
    world.cookies.set("estudotop_event_intent", EVENT_TOKEN);
    expect((await world.call("POST", "/api/events/join", {}, session)).status).toBe(403);
    expect(world.tables.simulado_event_participants).toHaveLength(1);
    expect(world.tables.students[0].status).toBe(status);
  });
}

test("professor sem cadastro de aluno continua podendo se inscrever", async () => {
  const world = makeWorld({ student: null, seed: { professors: [{ id: "prof", status: "active" }], profiles: [profile({ id: "prof", role: "professor" })] } });
  world.passwords.prof = OLD_PASSWORD;
  world.cookies.set("estudotop_event_intent", EVENT_TOKEN);
  expect((await world.call("POST", "/api/events/join", {}, { Authorization: "Bearer prof" })).status).toBe(200);
  expect(world.tables.simulado_event_participants).toHaveLength(1);
});

test("depois de reativada pelo Admin, a conta volta a usar o link e a se inscrever uma única vez", async () => {
  for (const status of ["inactive", "blocked"]) {
    const world = restrictedWorld(status);
    addToken(world, DIRECT_TOKEN);
    expect((await firstAccess(world, DIRECT_TOKEN)).status).toBe(400);
    expect((await manage(world, "active")).body.ok).toBe(true);
    expect((await firstAccess(world, DIRECT_TOKEN)).status).toBe(200);
    world.cookies.set("estudotop_event_intent", EVENT_TOKEN);
    expect((await world.call("POST", "/api/events/join", {}, session)).status).toBe(200);
    expect((await world.call("PUT", "/api/events/evento-x", {}, session)).status).toBe(200);
    expect(world.tables.simulado_event_participants.map((row) => row.event_id)).toEqual(["outro", "ev"]);
    expect([world.tables.students.length, world.tables.student_jornadas.length]).toEqual([1, 1]);
  }
});

test("aprovação pelo Admin ativa a conta pendente, que então define a própria senha", async () => {
  const id = "11111111-1111-4111-8111-111111111111";
  const world = restrictedWorld("pending", { id, approved_at: null }, { id });
  world.passwords[id] = OLD_PASSWORD;
  expect((await world.call("POST", `/api/admin/students/${id}/approve`, {})).body.ok).toBe(true);
  expect(world.tables.students[0]).toMatchObject({ status: "active", approved_by: "admin" });
  expect((await change(world, id)).body.ok).toBe(true);
  expect(world.tables.profiles[0]).toMatchObject({ is_active: true, must_change_password: false });
});

test("cadastro manual do Admin: a senha temporária enviada por ele continua concluindo o acesso", async () => {
  const world = restrictedWorld("pending", { approved_at: null, email_confirmed_at: null });
  expect((await world.call("POST", "/api/events/evento-x/confirm", { token: EVENT_TOKEN })).status).toBe(403);
  expect(world.tables.students[0].status).toBe("pending");
  expect((await change(world)).body.ok).toBe(true);
  expect([world.tables.students[0].status, world.tables.profiles[0].is_active]).toEqual(["active", true]);
});

test("link da compra Hotmart: conclui conta pendente, nunca reativa inativa ou bloqueada", async () => {
  for (const [status, expected] of [["active", "active"], ["pending", "active"], ["inactive", "inactive"], ["blocked", "blocked"]]) {
    const world = restrictedWorld(status);
    addToken(world, DIRECT_TOKEN, { metadata: { source: "hotmart", transaction_id: "t" } });
    expect((await firstAccess(world, DIRECT_TOKEN)).body.ok).toBe(expected === "active");
    expect([world.tables.students[0].status, world.tables.profiles[0].is_active]).toEqual([expected, expected === "active"]);
  }
});

test("convite antigo do Admin não reativa conta inativa ou bloqueada", async () => {
  for (const [status, ok] of [["pending", true], ["inactive", false], ["blocked", false]] as const) {
    const world = restrictedWorld(status);
    addToken(world, DIRECT_TOKEN, { purpose: "admin_invite", desired_status: "active" });
    expect((await world.call("POST", "/api/auth/confirm-invite", { token: DIRECT_TOKEN })).body.ok).toBe(ok);
    expect([world.tables.students[0].status, world.tables.profiles[0].is_active]).toEqual(ok ? ["active", true] : [status, false]);
  }
});

// ── Inscrição direta e confirmação padrão ───────────────────────────────────
const NEUTRAL = { status: 200, body: { ok: true, state: "confirmation_pending", message: "Se a mensagem não chegar em alguns minutos, solicite novamente e use o link da mensagem mais recente." } };
const WITH_PASSWORD = { must_change_password: false };
const OPEN_EVENT = { name: "Evento <Fictício>", simulado_id: "sim", starts_at: "2026-12-31T12:00:00Z" };
function enrollmentWorld(options: Parameters<typeof makeWorld>[0] = {}) {
  const world = makeWorld({ password: OLD_PASSWORD, ...options });
  world.tables.simulado_event_join_intents.length = 0;
  Object.assign(world.tables.simulado_events[0], OPEN_EVENT);
  world.tables.simulados = [{ id: "sim", question_count: 99, time_limit_minutes: 100 }];
  world.tables.simulado_questions = [1, 2, 3].map((id) => ({ id: `q${id}`, simulado_id: "sim" }));
  return world;
}
const request = (world: World, slug = "evento-x") => world.call("POST", `/api/events/${slug}`, { email: EMAIL, captcha_token: "ok" });
// O e-mail sai depois da resposta: as verificações aguardam esse trabalho terminar.
const enroll = async (world: World, slug?: string) => { const response = await request(world, slug); await world.settle(); return response; };
const bonds = (world: World) => world.tables.simulado_event_participants.filter((row) => row.event_id === "ev");
const confirmations = (world: World) => world.mails.filter((mail) => mail.subject.startsWith("Inscrição confirmada"));
const linkToken = (mail: Row) => mail.html.match(/primeiro-acesso\?token=([0-9a-f]{64})/)?.[1] as string | undefined;
const mailLogs = (world: World) => world.tables.security_event_logs.filter((row) => row.event.startsWith("event_enrollment_email")).map((row) => row.event.slice(23));
const firstAccessRows = (world: World) => world.tables.student_registration_confirmations.filter((row) => row.purpose === "first_access");
const age = (world: World, minutes = 2) => {
  const back = (value: string) => new Date(Date.parse(value) - minutes * 60_000).toISOString();
  for (const row of world.tables.security_event_logs) row.created_at = back(row.created_at);
  for (const row of world.tables.simulado_event_participants) row.joined_at = back(row.joined_at);
  for (const row of world.tables.simulado_event_join_intents) row.created_at = back(row.created_at ?? at(0));
  // A chave do reenvio do link muda a cada minuto; a da confirmação permanece a mesma.
  for (const key of world.delivered) if (key.startsWith("event-first-access-")) world.delivered.delete(key);
};

test("conta com senha: vínculo imediato, e-mail padrão sem token e senha intacta", async () => {
  const world = enrollmentWorld({ profile: WITH_PASSWORD });
  expect(await enroll(world)).toEqual(NEUTRAL);
  expect(bonds(world)).toMatchObject([{ student_id: "s", source: "public_link", access_status: "active" }]);
  expect([world.tables.simulado_event_join_intents, world.tables.student_registration_confirmations]).toEqual([[], []]);
  expect(world.passwords).toEqual({ s: OLD_PASSWORD });
  expect(world.mails).toHaveLength(1);
  const [mail] = world.mails;
  expect(mail).toMatchObject({ to: EMAIL, subject: "Inscrição confirmada — Evento <Fictício>" });
  for (const content of [mail.html, mail.text]) {
    for (const text of ["Sua inscrição está confirmada!", "Fulano Exemplo", "31 de dezembro de 2026 às 09:00", "1 hora e 40 minutos", "utilizando seu e-mail e a senha que você já cadastrou", "No menu, clique em Eventos.", "ACESSAR ESTUDOTOP SIMULADOS", "https://exemplo.test/login?event=evento-x&participante=1", "Esqueci minha senha", "Bons estudos!", "Professor Pablo Leonardo", "Tecnologia a favor da sua aprovação."]) expect(content).toContain(text);
    expect(content).not.toContain("token=");
  }
  expect(mail.html).toContain("Evento &lt;Fictício&gt;");
  expect(mail.html).not.toContain("<Fictício>");
  expect(mail.text).toContain("Questões: 3");
  expect(mailLogs(world)).toEqual(["sent"]);
});

test("conta sem senha: vínculo imediato e link de primeira senha; o link expirado não desfaz a inscrição e um novo pode ser pedido", async () => {
  const world = enrollmentWorld();
  const previous = addToken(world, DIRECT_TOKEN);
  expect(await enroll(world)).toEqual(NEUTRAL);
  expect(bonds(world)).toHaveLength(1);
  const [mail] = confirmations(world);
  for (const content of [mail.html, mail.text]) for (const text of ["Como você ainda não definiu sua senha", "DEFINIR MINHA SENHA", "sua inscrição continua confirmada", "https://exemplo.test/evento/evento-x"]) expect(content).toContain(text);
  expect(previous.used_at).toBeNull();
  expect(world.passwords.s).toBe(OLD_PASSWORD);
  const issued = world.tables.student_registration_confirmations.at(-1)!;
  expect(issued).toMatchObject({ token_hash: world.hash(linkToken(mail)!), metadata: { source: "event_enrollment", event_id: "ev" } });

  issued.expires_at = at(-1000);
  expect((await firstAccess(world, linkToken(mail))).status).toBe(400);
  expect(bonds(world)).toMatchObject([{ access_status: "active" }]);

  age(world);
  expect(await enroll(world)).toEqual(NEUTRAL);
  expect(world.mails).toHaveLength(2);
  expect(confirmations(world)).toHaveLength(1);
  const renewed = linkToken(world.mails[1])!;
  expect(renewed).not.toBe(linkToken(mail));
  expect((await firstAccess(world, renewed)).status).toBe(200);
  // Uso único: o link usado e qualquer outro ainda válido são encerrados juntos.
  for (const token of [renewed, DIRECT_TOKEN]) expect((await firstAccess(world, token, OLD_PASSWORD)).status).toBe(400);
  expect(firstAccessRows(world).every((row) => row.used_at || row === issued)).toBe(true);
  await world.settle();
  expect(world.passwords.s).toBe(NEW_PASSWORD);
  expect(world.mails).toHaveLength(2);
  expect(bonds(world)).toHaveLength(1);
});

const enrolledLongAgo = (event_id = "ev") => ({ id: `p-${event_id}`, event_id, student_id: "s", access_status: "active", joined_at: at(-3 * HOUR) });
for (const [name, metadata] of Object.entries<Row>({
  "do Admin": { generated_by: "admin", preserve_account_status: true },
  "da Hotmart": { source: "hotmart", transaction_id: "t" },
  "do cadastro em andamento": { source: "event_signup_inline", event_id: "outro" },
})) test(`pedidos públicos repetidos não invalidam o link ${name}, que continua definindo a senha`, async () => {
  for (const enrolled of [true, false]) {
    const world = enrollmentWorld({ seed: enrolled ? { simulado_event_participants: [enrolledLongAgo()] } : {} });
    const owned = addToken(world, DIRECT_TOKEN, { metadata, expires_at: at(5 * HOUR) });
    const before = structuredClone(owned);
    for (let index = 0; index < 4; index++) { expect(await enroll(world)).toEqual(NEUTRAL); age(world); }
    expect(owned).toEqual(before);
    expect(world.mails).toHaveLength(4);
    // Todos os e-mails levam o mesmo link, com a validade original.
    expect(new Set(world.mails.map(linkToken)).size).toBe(1);
    expect(firstAccessRows(world)).toHaveLength(2);
    expect((await firstAccess(world, DIRECT_TOKEN)).status).toBe(200);
    expect((await firstAccess(world, linkToken(world.mails[0]), OLD_PASSWORD)).status).toBe(400);
    await world.settle();
    expect(world.passwords.s).toBe(NEW_PASSWORD);
    expect(reasons(world)).toEqual(["consumed"]);
  }
});

test("reenvio do link: mesma validade original, só o hash guardado e texto com a data real", async () => {
  const world = enrollmentWorld({ seed: { simulado_event_participants: [enrolledLongAgo()] } });
  await enroll(world);
  const [row] = firstAccessRows(world);
  row.expires_at = at(3 * HOUR);
  const expires = row.expires_at;
  age(world);
  await enroll(world);
  expect(firstAccessRows(world)).toEqual([row]);
  expect(row.expires_at).toBe(expires);
  const token = linkToken(world.mails[1])!;
  expect(token).toBe(linkToken(world.mails[0]));
  expect(JSON.stringify(world.tables)).not.toContain(token);
  const label = new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeStyle: "short", timeZone: "America/Sao_Paulo" }).format(new Date(expires));
  expect(world.mails[1].html).toContain(`Este link vale até ${label} (horário de Brasília).`);
});

test("link da inscrição não troca a senha definida por outro caminho", async () => {
  const world = enrollmentWorld();
  await enroll(world);
  world.passwords.s = NEW_PASSWORD;
  world.tables.profiles[0].must_change_password = false;
  expect(await firstAccess(world, linkToken(world.mails[0]), OLD_PASSWORD)).toEqual({ status: 400, body: { ok: false, code: "PASSWORD_TOKEN_INVALID", message: REFUSED } });
  await world.settle();
  expect(world.passwords.s).toBe(NEW_PASSWORD);
  expect(reasons(world)).toEqual(["password_already_set"]);
});

test("redefinição pelo Admin continua invalidando todos os links anteriores", async () => {
  const world = enrollmentWorld();
  await enroll(world);
  await world.call("POST", "/api/admin/students/s/reset-password", {});
  expect((await firstAccess(world, linkToken(world.mails[0]))).status).toBe(400);
  expect((await firstAccess(world, linkToken(world.mails[1]))).status).toBe(200);
});

test("o limite de envios soma todos os Eventos do aluno e é liberado depois de uma hora", async () => {
  const world = enrollmentWorld({ seed: { simulado_event_participants: [enrolledLongAgo(), enrolledLongAgo("outro")] } });
  for (let index = 0; index < 10; index++) { await enroll(world, index % 2 ? "evento-x" : "evento-y"); age(world); }
  expect(world.mails).toHaveLength(5);
  age(world, 60);
  await enroll(world);
  expect(world.mails).toHaveLength(6);
  expect(world.tables.simulado_event_participants).toHaveLength(2);
});

test("pedidos simultâneos de um novo link geram uma só mensagem", async () => {
  const world = enrollmentWorld({ seed: { simulado_event_participants: [enrolledLongAgo()] } });
  const owned = addToken(world, DIRECT_TOKEN);
  await Promise.all([1, 2, 3, 4].map(() => request(world)));
  await world.settle();
  expect(world.mails).toHaveLength(1);
  expect(owned.used_at).toBeNull();
  expect((await firstAccess(world, linkToken(world.mails[0]))).status).toBe(200);
  expect(firstAccessRows(world).every((row) => row.used_at)).toBe(true);
});

test("registros indisponíveis: nenhum reenvio sai sem poder conferir o limite", async () => {
  const world = enrollmentWorld({ seed: { simulado_event_participants: [enrolledLongAgo()] } });
  world.failing.add("security_event_logs");
  for (let index = 0; index < 3; index++) expect(await enroll(world)).toEqual(NEUTRAL);
  expect(world.mails).toHaveLength(0);
});

test("link de primeira senha pedido repetidamente respeita a espera e o limite por hora", async () => {
  const world = enrollmentWorld({ seed: { simulado_event_participants: [{ id: "p", event_id: "ev", student_id: "s", access_status: "active", joined_at: at(-HOUR) }] } });
  expect(await enroll(world)).toEqual(NEUTRAL);
  expect(await enroll(world)).toEqual(NEUTRAL);
  expect(world.mails).toHaveLength(1);
  for (let index = 0; index < 8; index++) { age(world); await enroll(world); }
  expect(world.mails).toHaveLength(5);
  expect(confirmations(world)).toHaveLength(0);
});

test("já inscrito com senha: nada duplica, nenhum e-mail retroativo e mesma resposta", async () => {
  for (const access_status of ["active", "cancelled"]) for (const owner of access_status === "active" ? [WITH_PASSWORD] : [WITH_PASSWORD, {}]) {
    const world = enrollmentWorld({ profile: owner, seed: { simulado_event_participants: [{ id: "p", event_id: "ev", student_id: "s", access_status, joined_at: at(-HOUR) }] } });
    for (let index = 0; index < 2; index++) expect(await enroll(world)).toEqual(NEUTRAL);
    expect(bonds(world)).toMatchObject([{ id: "p", access_status }]);
    expect(world.mails).toHaveLength(0);
  }
});

test("removido do Evento pode se reinscrever e recebe nova confirmação", async () => {
  const world = enrollmentWorld({ profile: WITH_PASSWORD });
  await enroll(world);
  world.tables.simulado_event_participants.length = 0;
  await enroll(world);
  expect(bonds(world)).toHaveLength(1);
  expect(confirmations(world)).toHaveLength(2);
});

test("cliques simultâneos: uma inscrição e um e-mail, com ou sem senha", async () => {
  for (const owner of [WITH_PASSWORD, {}]) {
    const world = enrollmentWorld({ profile: owner });
    expect(await Promise.all([1, 2, 3, 4].map(() => request(world)))).toEqual([NEUTRAL, NEUTRAL, NEUTRAL, NEUTRAL]);
    await world.settle();
    expect(bonds(world)).toHaveLength(1);
    expect(world.mails).toHaveLength(1);
  }
});

test("falha do provedor: inscrição preservada, falha registrada sem segredo e reenvio sem duplicar", async () => {
  for (const owner of [WITH_PASSWORD, {}]) {
    const world = enrollmentWorld({ profile: owner });
    world.failing.add("resend");
    expect(await enroll(world)).toEqual(NEUTRAL);
    expect(bonds(world)).toHaveLength(1);
    expect(mailLogs(world)).toEqual(["failed"]);
    expect(world.tables.system_error_logs).toHaveLength(1);
    const logs = JSON.stringify([world.tables.security_event_logs, world.tables.system_error_logs]);
    for (const secret of ["token=", EMAIL, OLD_PASSWORD, ...world.tables.student_registration_confirmations.map((row) => row.token_hash)]) expect(logs).not.toContain(secret);
    world.failing.clear();
    await enroll(world);
    expect(mailLogs(world)).toEqual(["failed"]);
    for (let index = 0; index < 3; index++) { age(world); expect(await enroll(world)).toEqual(NEUTRAL); }
    expect(confirmations(world)).toHaveLength(1);
    expect(bonds(world)).toHaveLength(1);
    expect(mailLogs(world)).toEqual(["failed", "sent"]);
    expect(world.passwords).toEqual({ s: OLD_PASSWORD });
    // Sem senha, a falha não gasta o link: o reenvio leva o mesmo.
    expect(firstAccessRows(world)).toHaveLength(owner === WITH_PASSWORD ? 0 : 1);
  }
});

test("provedor fora do ar: tentativas de recuperação também são limitadas", async () => {
  for (const owner of [WITH_PASSWORD, {}]) {
    const world = enrollmentWorld({ profile: owner });
    world.failing.add("resend");
    let calls = 0;
    world.hooks.sending = () => { calls++; };
    for (let index = 0; index < 10; index++) { expect(await enroll(world)).toEqual(NEUTRAL); age(world); }
    expect(mailLogs(world)).toEqual(Array(5).fill("failed"));
    expect(calls).toBe(10);
    expect([bonds(world).length, world.mails.length]).toEqual([1, 0]);
  }
});

test("falha parcial: só o reenvio do link falha, é registrado como falha e pode ser pedido de novo", async () => {
  const world = enrollmentWorld();
  await enroll(world);
  age(world);
  world.failing.add("resend");
  expect(await enroll(world)).toEqual(NEUTRAL);
  const links = () => world.tables.security_event_logs.filter((row) => row.event.startsWith("event_first_access_link")).map((row) => row.event.slice(24));
  expect(links()).toEqual(["failed"]);
  world.failing.clear();
  age(world);
  await enroll(world);
  expect(links()).toEqual(["failed", "sent"]);
  expect(linkToken(world.mails[1])).toBe(linkToken(world.mails[0]));
  expect(confirmations(world)).toHaveLength(1);
});

test("falha passageira do provedor é repetida com a mesma chave e gera uma só mensagem", async () => {
  const world = enrollmentWorld({ profile: WITH_PASSWORD });
  world.failing.add("resend");
  let calls = 0;
  world.hooks.sending = () => { if (++calls === 2) world.failing.clear(); };
  expect(await enroll(world)).toEqual(NEUTRAL);
  expect([calls, world.mails.length, mailLogs(world)]).toEqual([2, 1, ["sent"]]);
});

test("resposta pública idêntica, e nunca imediata, para qualquer situação cadastral", async () => {
  const enrolled = { simulado_event_participants: [{ id: "p", event_id: "ev", student_id: "s", access_status: "active", joined_at: at(-HOUR) }] };
  const all = (): World[] => [enrollmentWorld({ student: null }), enrollmentWorld(), enrollmentWorld({ profile: WITH_PASSWORD }), enrollmentWorld({ profile: WITH_PASSWORD, seed: enrolled }), enrollmentWorld({ seed: enrolled }), ...RESTRICTED_STATUS.map((status) => enrollmentWorld({ student: { status }, profile: { is_active: false } }))];
  // Provedor normal, recusando, lançando erro e lento: nada disso chega a quem pediu.
  const providers: ((world: World) => void)[] = [() => {}, (world) => { world.failing.add("resend"); }, (world) => { world.hooks.sending = () => { throw new Error("queda"); }; }, (world) => { world.hooks.sending = () => new Promise((done) => setTimeout(done, 4_000)); }];
  for (const provider of providers) {
    const worlds = all();
    worlds.forEach(provider);
    await Promise.all(worlds.map(async (world) => {
      for (let index = 0; index < 2; index++) {
        const startedAt = Date.now();
        expect(await request(world)).toEqual(NEUTRAL);
        const elapsed = Date.now() - startedAt;
        expect(elapsed).toBeGreaterThan(1_100);
        expect(elapsed).toBeLessThan(2_500);
      }
      await world.settle();
    }));
  }
});

test("falha no e-mail de quem não tem conta: resposta neutra, falha registrada e novo pedido atendido", async () => {
  const world = enrollmentWorld({ student: null });
  world.failing.add("resend");
  expect(await enroll(world)).toEqual(NEUTRAL);
  const logged = JSON.stringify(world.tables.security_events);
  expect(logged).toContain("event_join_intent_send_failed");
  expect(logged).not.toContain(EMAIL);
  world.failing.clear();
  await enroll(world);
  expect(world.mails.map((mail) => mail.subject)).toEqual(["Continue sua inscrição — Evento <Fictício>"]);
});

test("falha do banco responde igual com e sem conta", async () => {
  const known = enrollmentWorld();
  known.failing.add("simulado_event_participants");
  const unknown = enrollmentWorld({ student: null });
  unknown.failing.add("simulado_event_join_intents");
  const response = await enroll(known);
  expect(response.status).toBe(500);
  expect(await enroll(unknown)).toEqual(response);
});

for (const status of RESTRICTED_STATUS) test(`${status}: o pedido público não inscreve, não muda a conta e segue a confirmação em particular`, async () => {
  for (const owner of [{}, WITH_PASSWORD]) {
    const world = enrollmentWorld({ student: { status }, profile: { is_active: false, ...owner } });
    const before = snapshot(world);
    expect(await enroll(world)).toEqual(NEUTRAL);
    expect(snapshot(world)).toEqual(before);
    expect(world.tables.student_registration_confirmations).toHaveLength(0);
    expect(world.mails.map((mail) => mail.subject)).toEqual(["Continue sua inscrição — Evento <Fictício>"]);
  }
});

test("conta ativa com perfil desativado não é vinculada diretamente", async () => {
  const world = enrollmentWorld({ profile: { ...WITH_PASSWORD, is_active: false } });
  expect(await enroll(world)).toEqual(NEUTRAL);
  expect(bonds(world)).toHaveLength(0);
});

test("aluno que também é professor ou admin é inscrito sem mudar papel nem permissão", async () => {
  for (const role of ["professor", "admin"]) {
    const world = enrollmentWorld({ profile: { ...WITH_PASSWORD, role } });
    const profiles = structuredClone(world.tables.profiles);
    expect(await enroll(world)).toEqual(NEUTRAL);
    expect(bonds(world)).toHaveLength(1);
    expect(confirmations(world)).toHaveLength(1);
    expect(world.tables.profiles).toEqual(profiles);
  }
});

const EVENT_STATES: [string, Row, boolean][] = [
  ["agendado", { status: "scheduled", starts_at: at(HOUR), ends_at: at(2 * HOUR), started_at: null }, true],
  ["em andamento", {}, true],
  ["reaberto", { status: "active", starts_at: at(-5 * HOUR), closed_at: null }, true],
  ["encerrado", { status: "closed" }, false],
  ["com término vencido", { ends_at: at(-1000) }, false],
  ["arquivado", { status: "archived" }, false],
];
test("estado do Evento: só agendado, em andamento e reaberto criam vínculo, em todas as entradas", async () => {
  for (const [name, state, open] of EVENT_STATES) for (const entry of ["página", "autenticado", "Admin"]) {
    const world = enrollmentWorld({ profile: WITH_PASSWORD });
    Object.assign(world.tables.simulado_events[0], state);
    const { status } = entry === "página" ? await enroll(world) : entry === "autenticado" ? await world.call("PUT", "/api/events/evento-x", {}, session) : await world.call("POST", "/api/admin/events/ev/participants", { student_id: "s" });
    await world.settle();
    expect([name, entry, status < 300, bonds(world).length, confirmations(world).length]).toEqual([name, entry, open, Number(open), Number(open)]);
  }
});

test("autenticado: ingresso direto com uma confirmação; abrir de novo ou só conferir não reenvia", async () => {
  const world = enrollmentWorld({ profile: WITH_PASSWORD });
  expect((await world.call("PUT", "/api/events/evento-x?participante=1", {}, session)).status).toBe(403);
  expect(bonds(world)).toHaveLength(0);
  for (const query of ["", "", "?participante=1"]) expect(await world.call("PUT", `/api/events/evento-x${query}`, {}, session)).toMatchObject({ status: 200, body: { event_id: "ev" } });
  await world.settle();
  expect([bonds(world).length, world.mails.length]).toEqual([1, 1]);
});

test("link antigo ainda em circulação conclui pelo login e confirma uma única vez", async () => {
  const world = enrollmentWorld({ profile: WITH_PASSWORD });
  world.tables.simulado_event_join_intents.push({ id: "i", event_id: "ev", email: EMAIL, token_hash: world.hash(EVENT_TOKEN), consumed_at: null, expires_at: at(HOUR) });
  expect((await world.call("POST", "/api/events/evento-x/confirm", { token: EVENT_TOKEN })).body.next).toBe("/login?event=evento-x");
  expect((await world.call("POST", "/api/events/join", {}, session)).body).toMatchObject({ ok: true, event_id: "ev", participant: { event_id: "ev" } });
  await world.settle();
  expect([bonds(world).length, confirmations(world).length]).toEqual([1, 1]);
});

test("inclusão pelo Admin: confirma uma vez; repetição e falha de e-mail não afetam o vínculo", async () => {
  const add = (world: World) => world.call("POST", "/api/admin/events/ev/participants", { student_id: "s" });
  const world = enrollmentWorld({ profile: WITH_PASSWORD });
  expect(await add(world)).toMatchObject({ status: 201, body: { message: "Aluno adicionado ao Evento com sucesso." } });
  expect((await add(world)).status).toBe(409);
  expect([bonds(world).length, world.mails.length]).toEqual([1, 1]);
  const failed = enrollmentWorld();
  failed.failing.add("resend");
  expect(await add(failed)).toMatchObject({ status: 201, body: { ok: true, message: expect.stringContaining("não pôde ser enviado") } });
  expect(bonds(failed)).toHaveLength(1);
});

async function signUp(world: World) {
  await enroll(world);
  const token = "e".repeat(64);
  world.tables.simulado_event_join_intents[0].token_hash = world.hash(token);
  await world.call("POST", "/api/events/evento-x/confirm", { token });
  await world.call("POST", "/api/auth/register", { fullName: "Fulano Exemplo", whatsapp: "31999990000", email: EMAIL, cpf: "52998224725", desiredContests: "Teste", captcha_token: "ok", event: "evento-x" });
  const code = world.mails.at(-1)!.html.match(/\b\d{6}\b/)![0];
  expect((await world.call("POST", "/api/auth/confirm-registration", { email: EMAIL, code, event: "evento-x" })).body).toMatchObject({ ok: true, event_enrolled: true });
  await world.settle();
}
test("aluno novo: cadastro atual preservado e confirmação só depois da senha definida", async () => {
  const world = enrollmentWorld({ student: null });
  await signUp(world);
  expect(bonds(world)).toMatchObject([{ source: "registration" }]);
  expect(confirmations(world)).toHaveLength(0);
  expect((await firstAccess(world, undefined)).status).toBe(200);
  await world.settle();
  expect(confirmations(world)).toHaveLength(1);
  expect(confirmations(world)[0].html).toContain("ACESSAR ESTUDOTOP SIMULADOS");
  await enroll(world);
  expect(world.mails).toHaveLength(3);
});

test("aluno novo que abandona antes da senha: ao voltar recebe a confirmação com link, uma única vez", async () => {
  const world = enrollmentWorld({ student: null });
  await signUp(world);
  age(world);
  await enroll(world);
  const [mail] = confirmations(world);
  expect((await firstAccess(world, linkToken(mail))).status).toBe(200);
  await world.settle();
  expect(confirmations(world)).toHaveLength(1);
  expect([bonds(world).length, world.passwords.novo]).toEqual([1, NEW_PASSWORD]);
});

test("Hotmart: a compra que cria a inscrição usa o modelo padrão em um só e-mail; conversão mantém o e-mail de acesso", async () => {
  for (const [owner, existing] of [[WITH_PASSWORD, false], [{}, false], [WITH_PASSWORD, true]] as const) {
    const world = enrollmentWorld({ profile: owner, seed: {
      ...(existing && { simulado_event_participants: [{ id: "p", event_id: "ev", student_id: "s", access_status: "active", access_origin: "manual", joined_at: at(-HOUR) }] }),
      hotmart_product_mappings: [{ id: "m", status: "active", destination_type: "event", jornada_id: null, event_id: "ev", hotmart_product_ucode: "produto" }],
      hotmart_transactions: [{ id: "t", transaction_code: "HP-FICTICIA", hotmart_product_ucode: "produto", hotmart_product_id: null, product_name_snapshot: "Produto Fictício", destination_type: "event", event_id: "ev", student_id: "s", buyer_name: "Fulano Exemplo", buyer_email: EMAIL, purchase_status: "APPROVED", processing_status: "received", refund_status: null, refund_request_state: null }],
    } });
    const { reprocessHotmartTransaction } = world.load("app/lib/server/hotmart/processor.ts");
    const { sendHotmartTransactionEmail } = world.load("app/lib/server/hotmart/email.ts");
    for (let index = 0; index < 2; index++) {
      expect(await reprocessHotmartTransaction(world.db, "t")).toBe("processed");
      await sendHotmartTransactionEmail(world.db, "t", false);
    }
    expect(bonds(world)).toMatchObject([{ access_origin: "hotmart" }]);
    expect(world.mails).toHaveLength(1);
    const [mail] = world.mails;
    expect(mail.subject).toBe(existing ? "Seu acesso EstudoTOP está disponível" : "Inscrição confirmada — Evento <Fictício>");
    expect(mail.html).toContain("Produto Fictício");
    expect(Boolean(linkToken(mail))).toBe(!existing && owner !== WITH_PASSWORD);
  }
});

test("dados ausentes do Simulado não são inventados no e-mail", async () => {
  const cases: [Row | null, string[], string[]][] = [
    [null, [], ["Questões", "Duração"]],
    [{ id: "sim", question_count: null, time_limit_minutes: null }, ["Sem limite de tempo"], ["Questões"]],
    [{ id: "sim", question_count: 10, time_limit_minutes: 40 }, ["Questões: 10", "Duração do Simulado: 40 minutos"], []],
  ];
  for (const [simulado, present, absent] of cases) {
    const world = enrollmentWorld({ profile: WITH_PASSWORD });
    world.tables.simulado_questions = [];
    world.tables.simulados = simulado ? [simulado] : [];
    if (!simulado) world.tables.simulado_events[0].simulado_id = null;
    await enroll(world);
    for (const text of present) expect(world.mails[0].text).toContain(text);
    for (const text of absent) expect(world.mails[0].text).not.toContain(text);
  }
});

test("recusas do link do Evento ficam registradas, com a nova orientação e sem o token", async () => {
  const cases: [string, Row, string][] = [["not_found", {}, "9".repeat(64)], ["malformed", {}, "abc"], ["expired", { expires_at: at(-1000) }, EVENT_TOKEN], ["consumed", { consumed_at: at(-1000) }, EVENT_TOKEN]];
  for (const [reason, change, token] of cases) for (const failing of [false, true]) {
    const world = makeWorld();
    Object.assign(world.tables.simulado_event_join_intents[0], change);
    if (failing) world.failing.add("security_event_logs");
    expect(await world.call("POST", "/api/events/evento-x/confirm", { token })).toEqual({ status: 400, body: { ok: false, message: "Este link não é mais válido. Se você solicitou mais de um e-mail, utilize o mais recente ou solicite um novo link." } });
    await world.settle();
    if (failing) continue;
    expect(world.tables.security_event_logs).toMatchObject([{ event: "event_join_confirmation_rejected", metadata: { reason } }]);
    expect(JSON.stringify(world.tables.security_event_logs)).not.toContain(token);
  }
});

// ── Inscrição direta no navegador ───────────────────────────────────────────
const shot = async (page: Page, name: string) => { if (process.env.ENROLLMENT_SHOTS) await page.screenshot({ path: path.join(process.env.ENROLLMENT_SHOTS, `${name}.png`), fullPage: true }); };
async function requestOnPage(page: Page, world: World) {
  const connection = await connect(page, world);
  await page.context().route("https://www.google.com/**", (route) => route.fulfill({ contentType: "text/javascript", body: 'window.grecaptcha = { ready: (run) => run(), execute: async () => "ok" };' }));
  await page.goto(`${APP}/evento/evento-x`);
  await page.locator("input[type=email]").fill(EMAIL);
  await page.waitForFunction(() => Boolean((window as any).grecaptcha));
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByText("Confira seu e-mail")).toBeVisible();
  await world.settle();
  return connection;
}
for (const [device, use] of [["desktop", { viewport: { width: 1280, height: 800 } }], ["celular", PHONE]] as const) test.describe(`inscrição direta: ${device}`, () => {
  test.use(use);

  test("caso motivador: redefinição pelo Admin, nova senha, inscrição, e-mail e login normal até o Evento, sem token", async ({ page }) => {
    const world = enrollmentWorld({ profile: WITH_PASSWORD });
    Object.assign(world.tables.simulado_events[0], { name: "Prefeitura de Exemplo — Simulado Gratuito" });
    await world.call("POST", "/api/admin/students/s/reset-password", {});
    expect((await firstAccess(world, linkToken(world.mails[0]))).status).toBe(200);
    // Link antigo do Evento esquecido na caixa de entrada: deixa de importar.
    world.tables.simulado_event_join_intents.push({ id: "i", event_id: "ev", email: EMAIL, token_hash: world.hash(EVENT_TOKEN), consumed_at: null, expires_at: at(-1000) });
    const { visited } = await requestOnPage(page, world);
    await shot(page, `confirmacao-${device}`);
    expect(bonds(world)).toHaveLength(1);
    expect(world.tables.simulado_event_join_intents).toHaveLength(1);
    const [mail] = confirmations(world);
    const cta = new URL(mail.html.match(/href="([^"]+)"[^>]*>ACESSAR/)![1]);
    expect(cta.searchParams.has("token")).toBe(false);
    await page.goto(`${APP}${cta.pathname}${cta.search}`);
    await shot(page, `login-${device}`);
    await login(page, NEW_PASSWORD);
    await expect.poll(() => visited[0]).toBe("/meus-eventos/ev");
    expect(world.passwords.s).toBe(NEW_PASSWORD);
    expect([bonds(world).length, confirmations(world).length]).toEqual([1, 1]);
  });

  test("conta sem senha: o link do e-mail define a senha e o login leva ao Simulado", async ({ page }) => {
    const world = enrollmentWorld();
    Object.assign(world.tables.simulado_events[0], { name: "Prefeitura de Exemplo — Simulado Gratuito" });
    const { visited } = await requestOnPage(page, world);
    await page.goto(`${APP}/primeiro-acesso?token=${linkToken(world.mails[0])}`);
    await shot(page, `primeira-senha-${device}`);
    await create(page);
    await created(page);
    await page.goto(`${APP}/login?event=evento-x&participante=1`);
    await login(page, NEW_PASSWORD);
    await expect.poll(() => visited[0]).toBe("/meus-eventos/ev");
    expect([bonds(world).length, world.mails.length]).toEqual([1, 1]);
  });

  test("e-mails cabem na tela, nas duas variações", async ({ page }) => {
    for (const [name, owner] of [["com-senha", WITH_PASSWORD], ["sem-senha", {}]] as const) {
      const world = enrollmentWorld({ profile: owner });
      Object.assign(world.tables.simulado_events[0], { name: "Prefeitura de Exemplo — Simulado Gratuito" });
      await enroll(world);
      await page.setContent(`<!doctype html><html lang="pt-BR"><meta name="viewport" content="width=device-width"><body style="margin:0">${world.mails[0].html}</body></html>`);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await shot(page, `email-${name}-${device}`);
    }
  });

  test("link antigo inválido mostra a nova orientação", async ({ page }) => {
    const world = enrollmentWorld();
    await connect(page, world);
    await openEventLink(page);
    await expect(page.getByText("Este link não é mais válido.")).toBeVisible();
    await shot(page, `link-invalido-${device}`);
  });
});
