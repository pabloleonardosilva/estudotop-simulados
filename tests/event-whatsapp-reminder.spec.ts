/* eslint-disable @typescript-eslint/no-explicit-any */
import { expect, test } from "@playwright/test";
import crypto from "node:crypto";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import * as contactRules from "../lib/eventParticipantContacts";

// Lembrete de Evento por WhatsApp: regras, fila (com relógio simulado), rota e
// serviço reais. Banco em memória e Resend simulado; nenhum e-mail ou mensagem
// real é enviado. A tela é coberta em tests/event-detail-ui.spec.ts.

type Row = Record<string, any>;
function load(file: string, modules: Row, globals: Row = {}) {
  const code = ts.transpileModule(fs.readFileSync(file, "utf8"), { fileName: file, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
  const record = { exports: {} as any };
  vm.runInNewContext(code, { module: record, exports: record.exports, Request, Response, URL, console, Date, Intl, setTimeout, clearTimeout, process: { env: { RESEND_API_KEY: "falsa" } }, ...globals,
    require: (name: string) => { if (!(name in modules)) throw new Error(`Módulo não previsto: ${name}`); return modules[name]; } });
  return record.exports;
}
const RULES = { "@/lib/eventParticipantContacts": contactRules };
const rules = load("lib/eventWhatsAppReminder.ts", RULES);
const templates = load("lib/email/studentRegistrationTemplates.ts", { "@/app/lib/email/jornadaEmailTemplates": load("app/lib/email/jornadaEmailTemplates.ts", {}) });

const student = (name: string | null, phone: string | null, extra: Row = {}) => ({ name, phone, email: "a@example.com", status: "active", ...extra });

test("destinatários: cadastro ativo mesmo sem e-mail, telefone inválido, ausente e compartilhado", () => {
  const plan = rules.planWhatsAppReminder([
    { id: "4", student: student("Érica Nunes", "(31) 99999-0004") },
    { id: "1", student: student("Ana Lima", "+55 31 99999-0001") },
    { id: "2", student: student("Bia Reis", null) },
    { id: "3", student: student("Caio Paz", "123") },
    { id: "5", student: student("Davi Sá", "31 99999-0005") },
    { id: "6", student: student("Rui Sá", "+55 (31) 99999-0005") },
    { id: "7", student: student("Bloqueado", "(31) 99999-0007", { status: "blocked" }) },
    { id: "8", student: student("Sem e-mail", "(31) 99999-0008", { email: null }) },
    { id: "9", student: null },
    { id: "10", student: student(null, "(31) 99999-0010") },
    { id: "11", student: student("Uma sem e-mail", "(31) 99999-0011", { email: null }) },
    { id: "12", student: student("Vera", "31 99999-0011") },
    { id: "13", student: student("Zuleica", null, { email: "" }) },
  ]);
  expect(plan.eligible_count).toBe(11);
  expect(plan.recipients.map((item: Row) => item.participant_id)).toEqual(["10", "1", "4", "8"]);
  expect(plan.invalid.map((item: Row) => [item.participant_id, item.reason])).toEqual([["2", "O aluno não possui telefone cadastrado."], ["3", "O telefone cadastrado do aluno é inválido para o WhatsApp."], ["13", "O aluno não possui telefone cadastrado."]]);
  expect(plan.shared.map((item: Row) => item.participant_id)).toEqual(["5", "6", "11", "12"]);
  // A regra do e-mail continua exigindo e-mail.
  expect(rules.isReminderEligible(student("X", "(31) 99999-0008", { email: null }))).toBe(false);
  expect(JSON.stringify(plan)).not.toContain("example.com");
  expect({ ...rules.planWhatsAppReminder([]) }).toMatchObject({ eligible_count: 0 });
});

const CONTENT = { eventName: "Prefeitura de *Contagem*", startsAtLabel: "31 de dezembro de 2026 às 09:00", endsAtLabel: "4 de janeiro de 2027 às 09:30", professorNames: ["Pã", "Zé"], eventUrl: "https://exemplo.test/meus-eventos/e_1" };
test("mensagem: dados do e-mail, personalização, formatação e codificação da URL", () => {
  const template = templates.eventReminderWhatsAppText(CONTENT) as string;
  for (const text of ["🦉 *ESTUDOTOP SIMULADOS*", "Olá, {primeiro_nome}! Tudo bem?", "🎯 *Prefeitura de Contagem*", "📅 *Início:* 31 de dezembro de 2026 às 09:00\n⏰ *Término:* 4 de janeiro de 2027 às 09:30\n_Horário de Brasília_\n🎓 *Professores:* Pã, Zé\n\n", "alguns minutos de antecedência", `🔗 *Acesse o seu simulado:*\n${CONTENT.eventUrl}\n`, "*Equipe EstudoTOP*"]) expect(template).toContain(text);
  expect(template).not.toMatch(/<[a-z]/i);
  expect(templates.eventReminderWhatsAppText({ ...CONTENT, professorNames: [] })).toContain("_Horário de Brasília_\n\nRecomendamos");
  const message = rules.personalizeReminder(template, "  José $& da Silva");
  expect(message).toContain("Olá, José! Tudo bem?");
  expect(rules.personalizeReminder(template, "  ")).toContain("Olá! Tudo bem?");
  expect(rules.personalizeReminder("{primeiro_nome}", "$& X")).toBe("$&");
  const link = new URL(contactRules.buildWhatsAppLink("(31) 99999-0001", message)!);
  expect(link.origin + link.pathname).toBe("https://web.whatsapp.com/send/");
  expect(link.searchParams.get("phone")).toBe("5531999990001");
  for (const emoji of ["🦉", "🎯", "📅", "⏰", "🎓", "🔗", "🚀"]) expect(link.href).toContain(encodeURIComponent(emoji));
  expect(link.href).not.toContain("%EF%BF%BD");
  expect(link.searchParams.get("text")).toBe(message);
  const parts = rules.parseWhatsAppMessage(message) as Row[];
  expect(parts.map((part) => part.text).join("")).toBe(message.replace(/\*/g, "").replace("_Horário de Brasília_", "Horário de Brasília"));
  expect(parts.filter((part) => part.type === "link").map((part) => part.text)).toEqual([CONTENT.eventUrl]);
  expect(parts.filter((part) => part.type === "bold")).toHaveLength(7);
  expect(parts.filter((part) => part.type === "italic").map((part) => part.text)).toEqual(["Horário de Brasília"]);
});

// Relógio simulado: Date.now e setTimeout sob controle do teste.
function setup(count = 3, interval: number | null = 10) {
  let now = 1_000_000;
  let id = 0;
  const timers = new Map<number, { at: number; run: () => void }>();
  const rulesModule = load("lib/eventWhatsAppReminder.ts", RULES, {
    Date: { now: () => now },
    setTimeout: (run: () => void, ms: number) => { timers.set(++id, { at: now + ms, run }); return id; },
    clearTimeout: (key: number) => timers.delete(key),
  });
  const opened: Array<[string, number]> = [];
  const states: Row[] = [];
  let allow = true;
  const queue = rulesModule.createWhatsAppReminderQueue({
    recipients: Array.from({ length: count }, (_, i) => ({ participant_id: `p${i + 1}`, name: `P${i + 1}`, phone: "x" })),
    interval,
    open: (item: Row) => { if (!allow) return false; opened.push([item.participant_id, (now - 1_000_000) / 1000]); return true; },
    onChange: (state: Row) => states.push(state),
  });
  return {
    queue, opened, states, timers,
    state: () => ({ ...queue.snapshot() }) as Row,
    block: (value: boolean) => { allow = !value; },
    advance(ms: number) {
      const end = now + ms;
      for (;;) {
        const due = [...timers].filter(([, timer]) => timer.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!due) break;
        timers.delete(due[0]); now = Math.max(now, due[1].at); due[1].run();
      }
      now = end;
    },
    // Aba suspensa: o relógio anda sem executar timers, que só rodam na volta.
    suspend(ms: number) { now += ms; },
  };
}

test("fila: primeira abertura imediata, exatos 10 segundos e conclusão natural", () => {
  const { queue, opened, state, advance, timers } = setup();
  expect(opened).toEqual([]);
  queue.start();
  expect(opened).toEqual([["p1", 0]]);
  expect(state()).toMatchObject({ status: "running", opened: 1, pending: 2, secondsLeft: 10, next: { name: "P2", position: 2 } });
  advance(9_999);
  expect(opened).toHaveLength(1);
  expect(state().secondsLeft).toBe(1);
  advance(1);
  expect(opened).toEqual([["p1", 0], ["p2", 10]]);
  advance(10_000);
  expect(opened).toEqual([["p1", 0], ["p2", 10], ["p3", 20]]);
  expect(state()).toMatchObject({ status: "completed", opened: 3, pending: 0, next: null, secondsLeft: null });
  advance(60_000);
  queue.start(); queue.openNow(); queue.resume(); queue.skip();
  expect(opened).toHaveLength(3);
  expect(timers.size).toBe(0);
});

for (const seconds of [10, 15, 20, 30]) {
  test(`fila automática: intervalo exato de ${seconds} segundos`, () => {
    const { queue, opened, advance } = setup(3, seconds);
    queue.start();
    advance(seconds * 1000 - 1);
    expect(opened).toHaveLength(1);
    advance(1);
    advance(seconds * 1000);
    expect(opened).toEqual([["p1", 0], ["p2", seconds], ["p3", seconds * 2]]);
  });
}

test("fila manual: só o clique abre, sem nenhum timer, e cada pessoa tem a sua situação", () => {
  const { queue, opened, advance, state, block, timers } = setup(4, null);
  const items = () => state().items.map((item: Row) => item.status);
  queue.start();
  expect(timers.size).toBe(0);
  advance(3_600_000);
  expect(opened).toHaveLength(1);
  expect(state()).toMatchObject({ status: "running", secondsLeft: null, next: { name: "P2" } });
  // O aviso de saída pausa e retoma a fila: no manual isso não programa nada.
  queue.pause(); queue.resume();
  expect(timers.size).toBe(0);
  block(true);
  queue.openNow();
  expect(items()).toEqual(["opened", "failed", "pending", "pending"]);
  expect(state()).toMatchObject({ status: "blocked", pending: 3 });
  block(false);
  advance(1_000);
  queue.openNow();
  advance(1_000);
  queue.skip();
  expect(items()).toEqual(["opened", "opened", "skipped", "pending"]);
  advance(3_600_000);
  expect(opened).toHaveLength(2);
  queue.openNow();
  expect(state()).toMatchObject({ status: "completed", opened: 3, skipped: 1 });
});

test("fila: pausa, retomada com novo intervalo e abertura manual durante a pausa", () => {
  const { queue, opened, state, advance, timers } = setup(4);
  queue.start();
  advance(7_000);
  queue.pause();
  expect(timers.size).toBe(0);
  advance(60_000);
  expect(opened).toHaveLength(1);
  expect(state()).toMatchObject({ status: "paused", secondsLeft: null });
  queue.resume(); queue.resume();
  expect(timers.size).toBe(1);
  advance(9_999);
  expect(opened).toHaveLength(1);
  advance(1);
  expect(opened.at(-1)).toEqual(["p2", 77]);
  queue.pause();
  queue.openNow();
  expect(opened.at(-1)?.[0]).toBe("p3");
  expect(state().status).toBe("paused");
  advance(30_000);
  expect(opened).toHaveLength(3);
});

test("fila: abrir agora reinicia o intervalo e o clique duplo age uma só vez", () => {
  const { queue, opened, advance, state } = setup(5);
  queue.start(); queue.start(); queue.openNow();
  expect(opened).toHaveLength(1);
  advance(4_000);
  queue.openNow(); queue.openNow();
  expect(opened).toEqual([["p1", 0], ["p2", 4]]);
  advance(9_999);
  expect(opened).toHaveLength(2);
  advance(1);
  expect(opened.at(-1)).toEqual(["p3", 14]);
  advance(1_000);
  queue.skip(); queue.skip();
  expect(state()).toMatchObject({ skipped: 1, opened: 3, pending: 1, next: { name: "P5" }, secondsLeft: 9 });
  advance(1_000);
  queue.skip();
  expect(state()).toMatchObject({ status: "completed", skipped: 2, opened: 3, pending: 0 });
});

test("fila: bloqueio não conta, não avança e exige ação direta", () => {
  const { queue, opened, advance, state, block, timers } = setup();
  queue.start();
  block(true);
  advance(10_000);
  expect(state()).toMatchObject({ status: "blocked", opened: 1, pending: 2, blockedAttempts: 1, next: { name: "P2" }, secondsLeft: null });
  advance(120_000);
  expect(state().blockedAttempts).toBe(1);
  expect(timers.size).toBe(0);
  queue.openNow();
  expect(state()).toMatchObject({ status: "blocked", blockedAttempts: 2, next: { name: "P2" } });
  block(false);
  advance(1_000);
  queue.openNow();
  expect(opened.map(([id]) => id)).toEqual(["p1", "p2"]);
  expect(state()).toMatchObject({ status: "running", secondsLeft: 10 });
  const first = setup();
  first.block(true);
  first.queue.start();
  expect(first.state()).toMatchObject({ status: "blocked", opened: 0, pending: 3 });
});

test("fila: aba suspensa abre no máximo uma conversa e recomeça o intervalo", () => {
  const { queue, opened, advance, suspend } = setup(6);
  queue.start();
  suspend(45_000);
  advance(0);
  expect(opened).toEqual([["p1", 0], ["p2", 45]]);
  advance(9_999);
  expect(opened).toHaveLength(2);
  advance(1);
  expect(opened.at(-1)).toEqual(["p3", 55]);
});

test("fila: encerrar e desmontar cancelam timers e nada mais abre", () => {
  const ended = setup();
  ended.queue.start();
  ended.queue.end();
  expect(ended.state()).toMatchObject({ status: "ended", opened: 1, pending: 2 });
  const disposed = setup();
  disposed.queue.start();
  const updates = disposed.states.length;
  disposed.queue.dispose();
  for (const item of [ended, disposed]) {
    expect(item.timers.size).toBe(0);
    item.advance(60_000);
    item.queue.resume(); item.queue.openNow(); item.queue.start();
    expect(item.opened).toHaveLength(1);
  }
  expect(disposed.states).toHaveLength(updates);
});

// Banco em memória mínimo, com registro de escritas.
function database(tables: Record<string, Row[]>) {
  const writes: string[] = [];
  const from = (table: string) => {
    let rows = [...(tables[table] || [])];
    let result: Row | null = null;
    let patch: Row | null = null;
    let conflict: Row | null = null;
    // Como no banco, os filtros valem antes da atualização.
    const settle = () => { if (patch) for (const row of rows) Object.assign(row, patch); patch = null; };
    const api: any = {
      select: () => api, order: () => api, limit: (n: number) => { rows = rows.slice(0, n); return api; },
      eq: (key: string, value: unknown) => { const [column, field] = key.split("->>"); if (!result) rows = rows.filter((row) => (field ? row[column]?.[field] : row[key]) === value); return api; },
      in: (key: string, values: unknown[]) => { rows = rows.filter((row) => values.includes(row[key])); return api; },
      range: (a: number, b: number) => { rows = rows.slice(a, b + 1); return api; },
      insert: (row: Row) => { if (row.id && (tables[table] || []).some((other) => other.id === row.id)) { conflict = { code: "23505", message: "duplicate key" }; return api; } writes.push(`insert ${table}`); result = { id: `${table}-1`, created_at: new Date().toISOString(), ...row }; (tables[table] ||= []).push(result); return api; },
      update: (value: Row) => { writes.push(`update ${table}`); patch = value; return api; },
      single: async () => { settle(); return { data: result || rows[0] || null, error: null }; },
      maybeSingle: async () => { settle(); return { data: result || rows[0] || null, error: null }; },
      then: (done: any, fail: any) => (settle(), Promise.resolve({ data: result ? [result] : rows, error: conflict, count: null })).then(done, fail),
    };
    return api;
  };
  return { client: { from }, writes };
}
const EVENT = { id: "e1", name: "Evento A", starts_at: "2099-12-31T12:00:00Z", ends_at: "2100-01-01T01:30:00Z", started_at: null, simulado_id: "s1", status: "scheduled" };
const tables = () => ({
  simulado_events: [{ ...EVENT }, { ...EVENT, id: "e2", name: "Evento B" }, { ...EVENT, id: "e3", status: "closed" }],
  simulado_event_professors: [{ event_id: "e1", professors: { name: "Zé" } }],
  simulado_event_participants: [
    { id: "p1", event_id: "e1", student_id: "s1", students: { id: "s1", ...student("Ana Lima", "(31) 99999-0001") } },
    { id: "p2", event_id: "e1", student_id: "s2", students: { id: "s2", ...student("Beto", null, { email: "b@example.com" }) } },
    { id: "p3", event_id: "e1", student_id: "s3", students: { id: "s3", ...student("Inativo", "(31) 99999-0003", { status: "blocked" }) } },
    { id: "p4", event_id: "e2", student_id: "s4", students: { id: "s4", ...student("De outro Evento", "(31) 99999-0004") } },
  ],
});
const historyRules = load("lib/eventReminderHistory.ts", {});
const historyService = load("lib/server/eventReminderHistory.ts", {
  "server-only": {}, "node:crypto": crypto, "@/lib/eventReminderHistory": historyRules, "@/lib/eventWhatsAppReminder": rules, "@/lib/server/supabasePagination": load("lib/server/supabasePagination.ts", { "server-only": {} }),
  "@/app/lib/server/auditLogger": { getRequestContext: () => ({ ip_address: null, user_agent: null, request_path: null, request_method: null }) }, "@/lib/server/eventParticipantContacts": { CONTACT_LOG_EVENTS: { whatsapp: "event_contact_whatsapp_opened" } },
});
function service() {
  const emails: Row[] = [];
  const logs: Row[] = [];
  const loaded = load("lib/server/eventReminders.ts", {
    "server-only": {}, resend: { Resend: class { emails = { send: async (mail: Row) => { emails.push(mail); return { error: null }; } }; } },
    "@/lib/server/simuladoEvents": { effectiveEventStatus: (event: Row) => event.status }, "@/lib/server/publicAppUrl": { getPublicAppUrl: () => "https://exemplo.test" },
    "@/lib/email/studentRegistrationTemplates": templates, "@/lib/eventWhatsAppReminder": rules, "@/lib/eventReminderHistory": historyRules, "@/lib/server/eventReminderHistory": historyService, "@/lib/server/supabasePagination": load("lib/server/supabasePagination.ts", { "server-only": {} }),
    "@/app/lib/server/auditLogger": { logSecurityEvent: async (row: Row) => logs.push(row), logSystemError: async (row: Row) => logs.push(row) },
  });
  return { loaded, emails, logs };
}

test("rota: só Admin, só o Evento pedido, somente leitura e sem dados além do necessário", async () => {
  const db = database(tables());
  const { loaded, emails } = service();
  let guard: any = Response.json({ ok: false }, { status: 401 });
  const route = load("app/api/admin/events/[id]/whatsapp-reminder/route.ts", {
    "next/server": { NextResponse: Response }, "@/lib/server/authGuard": { requireAdmin: async () => guard }, "@/lib/server/supabaseAdmin": { createSupabaseAdminClient: () => db.client },
    "@/lib/server/eventReminders": loaded, "@/lib/server/eventReminderHistory": historyService, "@/app/lib/server/auditLogger": { logSystemError: async () => {} },
  });
  const get = (id: string) => route.GET(new Request("http://localhost/x"), { params: Promise.resolve({ id }) });
  for (const status of [401, 403]) {
    guard = Response.json({ ok: false }, { status });
    const denied = await get("e1");
    expect(denied.status).toBe(status);
    expect(await denied.text()).not.toContain("99999");
  }
  guard = { id: "admin" };
  const response = await get("e1");
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  const body = await response.json();
  expect(body).toMatchObject({ ok: true, event_name: "Evento A", eligible_count: 2, registered_count: 3, recipients: [{ participant_id: "p1", name: "Ana Lima", phone: "(31) 99999-0001", last_reminder_at: null }], unconfirmed: [], invalid: [{ participant_id: "p2" }], shared: [] });
  // Fuso de Brasília: 01h30 UTC de 1º/01 ainda é 31/12 às 22h30.
  expect(body.template).toContain("*Início:* 31 de dezembro de 2099 às 09:00\n⏰ *Término:* 31 de dezembro de 2099 às 22:30");
  expect(body.template).toContain("https://exemplo.test/meus-eventos/e1");
  expect(JSON.stringify(body)).not.toMatch(/example\.com|De outro Evento|Inativo/);
  expect((await get("e3")).status).toBe(409);
  expect((await get("inexistente")).status).toBe(404);
  expect(db.writes).toEqual([]);
  expect(emails).toEqual([]);
  // O guard real recusa quem não é Admin ativo.
  const source = fs.readFileSync("app/api/admin/events/[id]/whatsapp-reminder/route.ts", "utf8");
  expect(source.indexOf("requireAdmin(request)")).toBeLessThan(source.indexOf("createSupabaseAdminClient()"));
});

test("participante sem e-mail: entra no WhatsApp e continua fora do e-mail", async () => {
  const { data, db, loaded, emails, prepare, read, post } = historySetup();
  data.simulado_event_participants.push({ ...data.simulado_event_participants[0], id: uuid(50), student_id: "s50", students: { ...data.simulado_event_participants[0].students, id: "s50", name: "Bento Sem E-mail", email: null, phone: "(31) 99999-0050" } });
  const before = await prepare("e1");
  expect(before.recipients.map((item: Row) => item.name)).toEqual(["Ana Lima", "Bento Sem E-mail"]);
  expect((await post("e1", step("confirmed", uuid(50)))).status).toBe(200);
  expect((await prepare("e1")).recipients[1].last_reminder_at).not.toBeNull();
  expect((await read("e1")).email_eligible_ids).toEqual([uuid(1), uuid(2)]);
  await loaded.sendEventReminderBatch(db.client, EVENT, "admin");
  expect(emails.map((mail) => mail.to)).toEqual(["a@example.com", "b@example.com"]);
});

test("e-mail: destinatários, conteúdo e registros do lote continuam os mesmos", async () => {
  const db = database(tables());
  const { loaded, emails, logs } = service();
  const result = await loaded.sendEventReminderBatch(db.client, EVENT, "admin");
  expect({ ...result }).toEqual({ ok: true, state: "sent", recipientsTotal: 2, recipientsSent: 2, recipientsFailed: 0 });
  const content = { eventName: "Evento A", startsAtLabel: "31 de dezembro de 2099 às 09:00", professorNames: ["Zé"], eventUrl: "https://exemplo.test/meus-eventos/e1" };
  expect(emails.map((mail) => ({ ...mail }))).toEqual(["a@example.com", "b@example.com"].map((to) => ({ from: "EstudoTOP <estudotop@estudotop.com.br>", replyTo: "estudotop@estudotop.com.br", to, subject: "Lembrete do Evento — Evento A", html: templates.eventReminderTemplate(content), text: templates.eventReminderPlainText(content) })));
  expect(db.writes).toEqual(["insert simulado_event_reminders", "insert simulado_event_reminder_recipients", "insert simulado_event_reminder_recipients", "update simulado_event_reminders"]);
  expect(logs.map((row) => row.event)).toEqual(["event_reminder_sent"]);
});

test("escopo: sem automação do WhatsApp, persistência local ou estado de envio", () => {
  const sources = ["lib/eventWhatsAppReminder.ts", "app/admin/eventos/[id]/ReminderDialog.tsx"].map((file) => fs.readFileSync(file, "utf8")).join("\n");
  expect(sources).not.toMatch(/localStorage|sessionStorage|indexedDB|dangerouslySetInnerHTML|graph\.facebook|web\.whatsapp/);
  expect(sources).not.toMatch(/mensage(m|ns) enviadas?["<:]|entregue|["'>]Lida/i);
});

// ---- Histórico de lembretes por participante ----
const HOUR = 3_600_000;
const NOW = Date.parse("2026-12-31T12:00:00Z");
const ago = (hours: number) => new Date(NOW - hours * HOUR).toISOString();
const rec = (id: string, participant: string, channel: string, status: string, hours: number, operation: string | null = null) => ({ id, participant_id: participant, channel, status, at: ago(hours), operator: null, operation_id: operation });

test("períodos: 6, 24 e 48 horas e desde o primeiro lembrete, inclusive nos limites", () => {
  const cases: Array<[string, number, boolean]> = [["6h", 5.99, true], ["6h", 6, false], ["24h", 6, true], ["24h", 23.99, true], ["24h", 24, false], ["48h", 47, true], ["48h", 48, false], ["all", 5000, true]];
  for (const [window, hours, expected] of cases) expect(historyRules.isRecentlyReminded(ago(hours), window, NOW), `${window} / ${hours}h`).toBe(expected);
  expect(historyRules.isRecentlyReminded(null, "all", NOW)).toBe(false);
  expect(historyRules.isRecentlyReminded(ago(1), null, NOW)).toBe(false);
  expect(historyRules.DEFAULT_REMINDER_WINDOW).toBe("24h");
  for (const value of ["24h", "all"]) expect(historyRules.isReminderWindow(value)).toBe(true);
  for (const value of ["0h", "", null, 24, {}]) expect(historyRules.isReminderWindow(value)).toBe(false);
});

test("último lembrete: só aceito pelo provedor ou confirmado conta, e cada canal é independente", () => {
  const records = [
    rec("1", "a", "whatsapp", "opened", 1, "op"), rec("2", "a", "whatsapp", "skipped", 1, "op"), rec("3", "a", "whatsapp", "open_failed", 1, "op"), rec("4", "a", "email", "failed", 1), rec("5", "a", "email", "sent", 30),
    rec("6", "b", "whatsapp", "confirmed", 3, "op"), rec("7", "b", "whatsapp", "confirmed", 9, "op0"), rec("8", "b", "email", "sent", 5),
  ];
  const id = (channel?: string) => Object.fromEntries([...historyRules.lastReminders(records, channel)].map(([key, value]: any) => [key, value.id]));
  expect(id()).toEqual({ a: "5", b: "6" });
  expect(id("whatsapp")).toEqual({ b: "6" });
  expect(id("email")).toEqual({ a: "5", b: "8" });
});

test("retomada: conversa aberta sem confirmação é recuperada por 24 horas e some ao confirmar", () => {
  const open = (records: Row[]) => historyRules.unconfirmedOpenings(records, NOW).map((item: Row) => item.id);
  expect(open([rec("1", "a", "whatsapp", "opened", 2, "op1"), rec("2", "b", "whatsapp", "opened", 25, "op1"), rec("3", "c", "whatsapp", "opened", 3, "op1"), rec("4", "c", "whatsapp", "confirmed", 1, "op1")])).toEqual(["1"]);
  // Confirmação de um envio antigo não cobre a conversa aberta depois.
  expect(open([rec("1", "a", "whatsapp", "confirmed", 20, "op1"), rec("2", "a", "whatsapp", "opened", 2, "op2"), rec("3", "a", "whatsapp", "opened", 4, "op3")])).toEqual(["2"]);
  // Quem foi pulado depois de aberto não volta a pedir confirmação, só naquele envio.
  expect(open([rec("1", "a", "whatsapp", "opened", 2, "op1"), rec("2", "a", "whatsapp", "skipped", 2, "op1"), rec("3", "b", "whatsapp", "opened", 2, "op1"), rec("4", "b", "whatsapp", "skipped", 3, "op0")])).toEqual(["3"]);
});

const uuid = (n: number) => `10000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
function historySetup() {
  const data: Record<string, Row[]> = tables();
  data.simulado_event_participants = data.simulado_event_participants.map((row, index) => ({ ...row, id: uuid(index + 1) }));
  data.profiles = [{ id: "admin", full_name: "Operador Um" }];
  const db = database(data);
  const reminders = service();
  let guard: any = { id: "admin" };
  const errors: Row[] = [];
  const modules = { "next/server": { NextResponse: Response }, "@/lib/server/authGuard": { requireAdmin: async () => guard }, "@/lib/server/supabaseAdmin": { createSupabaseAdminClient: () => db.client }, "@/lib/server/eventReminders": reminders.loaded, "@/lib/server/eventReminderHistory": historyService, "@/app/lib/server/auditLogger": { logSystemError: async (row: Row) => { errors.push(row); } } };
  const assisted = load("app/api/admin/events/[id]/whatsapp-reminder/route.ts", modules);
  const history = load("app/api/admin/events/[id]/reminder-history/route.ts", modules);
  const params = (id: string) => ({ params: Promise.resolve({ id }) });
  return {
    data, db, errors, ...reminders, setGuard: (value: unknown) => { guard = value; },
    post: (event: string, body: unknown) => assisted.POST(new Request("http://localhost/x", { method: "POST", body: JSON.stringify(body) }), params(event)) as Promise<Response>,
    prepare: async (event: string) => (await assisted.GET(new Request("http://localhost/x"), params(event))).json(),
    read: async (event: string) => (await history.GET(new Request("http://localhost/x"), params(event))).json(),
    readStatus: async (event: string) => (await history.GET(new Request("http://localhost/x"), params(event))).status,
  };
}
const OP = uuid(900);
const step = (action: string, participant = uuid(1), operation = OP) => ({ participant_id: participant, operation_id: operation, action });

test("registro: cada etapa separada, confirmação única e nada de telefone, mensagem ou e-mail", async () => {
  const { post, data, read, prepare } = historySetup();
  for (const action of ["open_failed", "opened"]) expect((await post("e1", { ...step(action), phone: "31999990001", message: "conteúdo privado" })).status).toBe(200);
  expect((await prepare("e1")).recipients[0].last_reminder_at).toBeNull();
  expect((await prepare("e1")).unconfirmed).toMatchObject([{ participant_id: uuid(1), name: "Ana Lima", operation_id: OP }]);
  expect((await post("e1", step("skipped"))).status).toBe(200);
  expect((await prepare("e1")).unconfirmed).toEqual([]);
  // Clique duplo, nova tentativa e requisições simultâneas gravam uma só vez.
  const replies = await Promise.all([1, 2, 3].map(() => post("e1", step("confirmed"))));
  expect(replies.map((reply) => reply.status)).toEqual([200, 200, 200]);
  const logs = data.security_event_logs;
  expect(logs.map((row) => row.event)).toEqual(["event_reminder_whatsapp_open_failed", "event_contact_whatsapp_opened", "event_reminder_whatsapp_skipped", "event_reminder_whatsapp_confirmed"]);
  for (const row of logs) {
    expect(row.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-a[0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(row).toMatchObject({ actor_id: "admin", resource_id: uuid(1), metadata: { event_id: "e1", student_id: "s1", operation_id: OP, channel: "whatsapp", source: "event_reminder" } });
  }
  expect(JSON.stringify(logs)).not.toMatch(/99999|conteúdo|example\.com|Ana Lima/);
  const after = await prepare("e1");
  expect(after.recipients[0].last_reminder_at).toBe(logs[3].created_at);
  expect(after.unconfirmed).toEqual([]);
  const history = await read("e1");
  expect(history).toMatchObject({ ok: true, registered_count: 3, email_eligible_ids: [uuid(1), uuid(2)] });
  expect(history.records.find((row: Row) => row.status === "confirmed")).toMatchObject({ participant_id: uuid(1), channel: "whatsapp", operator: "Operador Um" });
  // Outro envio, outra operação: é um novo lembrete, não duplicidade.
  await post("e1", step("confirmed", uuid(1), uuid(901)));
  expect(data.security_event_logs).toHaveLength(5);
});

test("segurança: sem Admin, participante de outro Evento e dados inválidos não gravam nada", async () => {
  const { post, setGuard, db, readStatus, prepare, read } = historySetup();
  expect((await post("e1", step("confirmed", uuid(4)))).status).toBe(404);
  expect((await post("e2", step("confirmed", uuid(1)))).status).toBe(404);
  for (const body of [null, {}, step("sent"), step("delivered"), step("constructor"), { ...step("confirmed"), participant_id: "x" }, { ...step("confirmed"), operation_id: null }]) expect((await post("e1", body)).status).toBe(400);
  for (const status of [401, 403]) {
    setGuard(Response.json({ ok: false }, { status }));
    expect((await post("e1", step("confirmed"))).status).toBe(status);
    expect(await readStatus("e1")).toBe(status);
  }
  setGuard({ id: "admin" });
  expect(db.writes).toEqual([]);
  // Independência entre Eventos, inclusive para o mesmo aluno.
  await post("e2", step("confirmed", uuid(4)));
  expect((await read("e1")).records).toEqual([]);
  expect((await prepare("e2")).recipients[0].last_reminder_at).not.toBeNull();
});

test("contato individual pelo WhatsApp não vira lembrete e falha de leitura não vira lista vazia", async () => {
  const { data, read, db, readStatus } = historySetup();
  data.security_event_logs = [{ id: "x", event: "event_contact_whatsapp_opened", actor_id: "admin", created_at: new Date().toISOString(), metadata: { event_id: "e1", student_id: "s1", channel: "whatsapp" } }];
  expect((await read("e1")).records).toEqual([]);
  const from = db.client.from;
  db.client.from = (table: string) => { if (table === "security_event_logs") throw new Error("indisponível"); return from(table); };
  expect(await readStatus("e1")).toBe(500);
});

test("e-mail: filtro usa só o histórico de e-mail e nunca contorna o intervalo de 6 horas", async () => {
  const past = (hours: number) => new Date(Date.now() - hours * HOUR).toISOString();
  const run = async (window: string | null, sentHours: number) => {
    const { data, db, loaded, emails, post } = historySetup();
    data.simulado_event_reminders = [{ id: "r1", event_id: "e1", status: "sent", triggered_by: "admin", completed_at: past(sentHours) }];
    data.simulado_event_reminder_recipients = [{ id: "a", reminder_id: "r1", event_id: "e1", student_id: "s1", status: "sent", sent_at: past(sentHours), created_at: past(sentHours) }, { id: "b", reminder_id: "r1", event_id: "e1", student_id: "s2", status: "failed", sent_at: null, created_at: past(sentHours) }];
    await post("e1", step("confirmed", uuid(2)));
    const result = await loaded.sendEventReminderBatch(db.client, EVENT, "admin", undefined, window);
    return [result.state, emails.map((mail) => mail.to)];
  };
  expect(await run("24h", 10)).toEqual(["sent", ["b@example.com"]]);
  expect(await run("6h", 10)).toEqual(["sent", ["a@example.com", "b@example.com"]]);
  expect(await run("24h", 30)).toEqual(["sent", ["a@example.com", "b@example.com"]]);
  expect(await run("48h", 30)).toEqual(["sent", ["b@example.com"]]);
  expect(await run("all", 900)).toEqual(["sent", ["b@example.com"]]);
  expect(await run(null, 10)).toEqual(["sent", ["a@example.com", "b@example.com"]]);
  for (const window of [null, "24h", "all"]) expect(await run(window, 5)).toEqual(["blocked", []]);
});
