/* eslint-disable @typescript-eslint/no-explicit-any */
import { expect, test } from "@playwright/test";
import fs from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import ts from "typescript";

// Inscrição nos Eventos por estado: rotas e processador REAIS executados sobre
// um banco em memória com dados fictícios. Nenhuma rede, e-mail ou compra real.

const nodeRequire = createRequire(`${process.cwd()}/package.json`);
function load(path: string, modules: Record<string, unknown>) {
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(path, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
  vm.runInNewContext(code, {
    exports, Request, Response, URL, console, Buffer, process: { env: { NODE_ENV: "test", RESEND_API_KEY: "ficticia", REGISTRATION_TOKEN_SECRET: "segredo-ficticio" } }, setTimeout,
    require: (name: string) => modules[name] ?? (name === "crypto" || name.startsWith("node:") ? nodeRequire(name) : {}),
  });
  return exports as any;
}

type Row = Record<string, any>;
type Tables = Record<string, Row[]>;
function database(tables: Tables, onWrite?: (op: string, table: string, row: Row) => void) {
  const writes: string[] = [];
  let sequence = 0;
  const join = (row: Row) => row.event_id && !row.simulado_events ? { ...row, simulado_events: (tables.simulado_events || []).find((event) => event.id === row.event_id) ?? null } : { ...row };
  return {
    writes, tables, rpc: async () => ({ data: null, error: null }),
    from(table: string) {
      const rows = (tables[table] ??= []);
      let values = rows;
      let change: { op: string; row: Row; options?: Row } | null = null;
      const apply = () => {
        if (!change) return values.map(join);
        const { op, row, options } = change;
        change = null;
        if (op === "update") { for (const item of values) Object.assign(item, row); if (values.length) { writes.push(`${op}:${table}`); onWrite?.(op, table, row); } return values.map(join); }
        if (op === "upsert") { const found = rows.find((item) => String(options?.onConflict).split(",").every((key) => item[key] === row[key])); if (found && options?.ignoreDuplicates) return []; if (found) return [join(Object.assign(found, row))]; }
        const created = { id: `novo-${table}-${++sequence}`, access_status: table === "simulado_event_participants" ? "active" : undefined, processing_status: table === "hotmart_transactions" ? "received" : undefined, created_at: new Date().toISOString(), used_at: null, ...row };
        rows.push(created); writes.push(`${op}:${table}`); onWrite?.(op, table, created);
        return [join(created)];
      };
      const filter = (test: (row: Row) => boolean) => { values = values.filter(test); return query; };
      const query: any = {
        select: () => query, order: () => query, limit: () => query,
        eq: (key: string, value: unknown) => key.includes(".") ? query : filter((row) => row[key] === value),
        is: (key: string, value: unknown) => filter((row) => (row[key] ?? null) === value),
        ilike: (key: string, value: string) => filter((row) => String(row[key]).toLowerCase() === value.toLowerCase()),
        gt: (key: string, value: string) => filter((row) => row[key] > value),
        in: (key: string, allowed: unknown[]) => filter((row) => allowed.includes(row[key])),
        or: (expression: string) => filter((row) => expression.split(",").some((part) => { const [key, , ...rest] = part.split("."); return String(row[key]) === rest.join(".").replaceAll('"', ""); })),
        insert: (row: Row) => { change = { op: "insert", row }; return query; },
        upsert: (row: Row, options: Row) => { change = { op: "upsert", row, options }; return query; },
        update: (row: Row) => { change = { op: "update", row }; return query; },
        single: async () => ({ data: apply()[0] ?? null, error: null }),
        maybeSingle: async () => ({ data: apply()[0] ?? null, error: null }),
        then: (resolve: (value: unknown) => void) => Promise.resolve({ data: apply(), error: null }).then(resolve),
      };
      return query;
    },
  };
}

const HOUR = 3_600_000;
const at = (offset: number) => new Date(Date.now() + offset).toISOString();
const CLOSED_TEXT = "O período de inscrições deste Evento foi encerrado.";
// `status` é o valor PERSISTIDO: "término vencido" ainda está `active`, como fica até a rotina diária.
const STATES: Record<string, { event: () => Row; open: boolean }> = {
  "agendado": { open: true, event: () => ({ status: "scheduled", starts_at: at(HOUR), ends_at: at(5 * HOUR) }) },
  "em andamento": { open: true, event: () => ({ status: "active", starts_at: at(-HOUR), ends_at: at(HOUR), started_at: at(-HOUR) }) },
  "em andamento por horário, rotina pendente": { open: true, event: () => ({ status: "scheduled", starts_at: at(-HOUR), ends_at: at(HOUR) }) },
  "a segundos do término": { open: true, event: () => ({ status: "active", starts_at: at(-HOUR), ends_at: at(20_000) }) },
  "encerrado manualmente": { open: false, event: () => ({ status: "closed", starts_at: at(-HOUR), ends_at: at(HOUR), closed_at: at(-1000) }) },
  "término vencido, rotina pendente": { open: false, event: () => ({ status: "active", starts_at: at(-5 * HOUR), ends_at: at(-1000) }) },
  "arquivado": { open: false, event: () => ({ status: "archived", starts_at: at(-5 * HOUR), ends_at: at(HOUR) }) },
  "reaberto": { open: true, event: () => ({ status: "active", starts_at: at(-5 * HOUR), ends_at: at(HOUR), started_at: at(-5 * HOUR), closed_at: null }) },
};
const makeEvent = (state: string): Row => ({ id: "e", name: "Evento Fictício", public_slug: "evento-x", simulado_id: "sim", started_at: null, closed_at: null, ...STATES[state].event() });

const EMAIL = "aluno@example.com";
const TOKEN = "a".repeat(64);
const tokens = load("lib/security/registrationTokens.ts", {});
function harness(tables: Tables, options: { student?: Row | null; cookie?: string; onWrite?: (op: string, table: string, row: Row) => void; onAccount?: () => void } = {}) {
  const db = database(tables, options.onWrite);
  const mails: Row[] = [];
  const cookies: Record<string, string> = {};
  const background: (() => unknown)[] = [];
  const NextResponse = { json: (body: unknown, init?: ResponseInit) => Object.assign(Response.json(body, init), { cookies: { set: (name: string, value: string) => { cookies[name] = value; }, delete: (name: string) => { cookies[name] = ""; } } }) };
  const events = load("lib/server/simuladoEvents.ts", { "@/lib/server/supabaseAdmin": { createSupabaseAdminClient: () => db } });
  const modules: Record<string, unknown> = {
    "next/server": { NextResponse, after: (task: () => unknown) => { background.push(task); } }, "next/headers": { cookies: async () => ({ get: () => options.cookie ? { value: options.cookie } : undefined }) },
    resend: { Resend: class { emails = { send: async (mail: Row) => { mails.push(mail); return { error: null }; } }; } },
    "@/lib/server/supabaseAdmin": { createSupabaseAdminClient: () => db },
    "@/lib/server/simuladoEvents": events,
    "@/lib/security/registrationTokens": tokens,
    "@/lib/server/recaptcha": { verifyRecaptchaToken: async () => ({ ok: true, diagnostics: {} }) },
    "@/lib/server/publicAppUrl": { getPublicAppUrl: () => "https://exemplo.test" },
    "@/lib/server/supabaseStudentAuth": { getStudentFromRequest: async () => options.student ?? null },
    "@/lib/logging/security-log": { logSecurityEvent: async () => {} },
    "@/app/lib/server/auditLogger": { logSecurityEvent: async () => {}, logSystemError: async () => {} },
    "@/lib/email/studentRegistrationTemplates": { eventContinueRegistrationPlainText: () => "", eventContinueRegistrationTemplate: () => "", publicRegistrationCodeTemplate: ({ code }: { code: string }) => code },
    "@/lib/server/studentRegistrationAttemptService": { startOrTouchEventRegistrationAttempt: async () => {}, startOrTouchRegistrationAttempt: async () => {}, touchRegistrationAttemptResend: async () => {}, markRegistrationAttemptConfirmed: async () => {}, markRegistrationAttemptFailed: async () => {} },
    "@/lib/server/studentAccountRepair": { authUserExists: async () => true, findAuthUserByEmail: async () => null },
    "@/lib/utils/cpf": load("lib/utils/cpf.ts", {}), "@/lib/utils/password": { generateTemporaryPassword: () => "Ficticia#2026" },
    "@/lib/server/studentAccountService": {
      createStudentAccount: async (_db: unknown, input: Row) => { (tables.students ??= []).push({ id: "nova", email: input.email, cpf: input.cpf, status: input.status, ...input.extraStudentFields }); (tables.profiles ??= []).push({ id: "nova", is_active: false }); options.onAccount?.(); return { userId: "nova" }; },
      studentAccountErrorResponse: () => ({ ok: false }),
    },
  };
  // O e-mail de confirmação tem cobertura própria em tests/first-access.
  modules["@/lib/server/eventEnrollment"] = load("lib/server/eventEnrollment.ts", modules);
  const route = (path: string) => load(path, modules);
  const call = async (path: string, method: string, body?: unknown, url = "http://localhost/api") => {
    const response = await route(path)[method](new Request(url, { method, headers: { Authorization: "Bearer t" }, body: body === undefined ? undefined : JSON.stringify(body) }), { params: Promise.resolve({ slug: "evento-x", id: "e" }) });
    while (background.length) await background.shift()!();
    return { status: response.status as number, body: await response.json() };
  };
  return { db, mails, cookies, call, events, modules };
}
const PUBLIC = "app/api/events/[slug]/route.ts";
const intent = (): Row => ({ id: "i", event_id: "e", email: EMAIL, token_hash: tokens.hashEmailActionToken(TOKEN), consumed_at: null, expires_at: at(HOUR), created_at: at(-10 * 60_000) });
const student = { id: "s", email: EMAIL, name: "Aluno Fictício", status: "active" };
const form = { fullName: "Aluno Fictício", whatsapp: "31999990000", email: EMAIL, cpf: "52998224725", desiredContests: "Teste", captcha_token: "ok" };

for (const [name, state] of Object.entries(STATES)) {
  test(`${name}: link público, cadastro, aluno existente e inclusão administrativa ${state.open ? "permitem" : "bloqueiam"}`, async () => {
    const start = harness({ simulado_events: [makeEvent(name)] });
    const joined = await start.call(PUBLIC, "POST", { email: EMAIL, captcha_token: "ok" });
    expect(joined.status).toBe(state.open ? 200 : 409);
    expect(start.mails).toHaveLength(state.open ? 1 : 0);
    if (!state.open) expect(joined.body).toMatchObject({ code: "EVENT_REGISTRATION_CLOSED", message: CLOSED_TEXT });

    const logged = harness({ simulado_events: [makeEvent(name)] }, { student });
    expect((await logged.call(PUBLIC, "PUT")).status).toBe(state.open ? 200 : 409);
    expect(logged.db.tables.simulado_event_participants ?? []).toHaveLength(state.open ? 1 : 0);

    const login = harness({ simulado_events: [makeEvent(name)], simulado_event_join_intents: [intent()] }, { student, cookie: TOKEN });
    expect((await login.call("app/api/events/join/route.ts", "POST")).status).toBe(state.open ? 200 : 409);
    expect(login.db.tables.simulado_event_participants ?? []).toHaveLength(state.open ? 1 : 0);

    const signup = harness({ simulado_events: [makeEvent(name)], simulado_event_join_intents: [intent()] }, { cookie: TOKEN });
    const registered = await signup.call("app/api/auth/register/route.ts", "POST", { ...form, event: "evento-x" });
    expect(registered.status).toBe(state.open ? 200 : 409);
    expect(signup.db.tables.student_registration_confirmations ?? []).toHaveLength(state.open ? 1 : 0);
    if (state.open) expect(signup.db.tables.student_registration_confirmations[0].metadata).toEqual({ source: "event_signup", event_id: "e" });

    // Inclusão administrativa: mesma função de status (rota não alterada).
    expect(["scheduled", "active"].includes(signup.events.effectiveEventStatus(makeEvent(name)))).toBe(state.open);
  });

  test(`${name}: Hotmart ${state.open ? "concede" : "deixa o destino indisponível, preserva a compra"}`, async () => {
    const h = hotmart(makeEvent(name));
    expect(await h.buy()).toBe(state.open ? "processed" : "pending_destination");
    expect(h.db.tables.simulado_event_participants ?? []).toHaveLength(state.open ? 1 : 0);
    expect(h.db.tables.hotmart_access_links ?? []).toHaveLength(state.open ? 1 : 0);
    expect(h.db.tables.hotmart_transactions).toHaveLength(1);
    expect(h.db.tables.hotmart_transactions[0]).toMatchObject({ transaction_code: "HP-FICTICIA", event_id: "e", student_id: "s", processing_status: state.open ? "processed" : "pending_destination" });
  });
}

function hotmart(event: Row) {
  const h = harness({
    simulado_events: [event],
    hotmart_product_mappings: [{ id: "m", status: "active", destination_type: "event", jornada_id: null, event_id: "e", hotmart_product_ucode: "produto" }],
    hotmart_transactions: [{ id: "t", transaction_code: "HP-FICTICIA", hotmart_product_ucode: "produto", hotmart_product_id: null, product_name_snapshot: "Produto", student_id: "s", buyer_name: "Aluno", buyer_email: EMAIL, purchase_status: "APPROVED", processing_status: "received", refund_status: null, refund_request_state: null }],
  });
  const processor = load("app/lib/server/hotmart/processor.ts", { ...h.modules, "./history": { recordHotmartHistory: async () => {} }, "./accessRights": load("app/lib/server/hotmart/accessRights.ts", {}), "@/app/admin/jornadas/utils": {} });
  return { db: h.db, buy: () => processor.reprocessHotmartTransaction(h.db, "t") as Promise<string> };
}

test("Hotmart: compra após o término fica pendente e é concedida no reprocessamento depois da reabertura, sem duplicar", async () => {
  const event = makeEvent("término vencido, rotina pendente");
  const h = hotmart(event);
  expect(await h.buy()).toBe("pending_destination");
  expect(await h.buy()).toBe("pending_destination");
  const { reopenSimuladoEvent } = harness({}).events;
  expect(await reopenSimuladoEvent(h.db, event, at(2 * HOUR))).toEqual({ ok: true });
  expect(await h.buy()).toBe("processed");
  expect(await h.buy()).toBe("processed");
  expect(h.db.tables.simulado_event_participants).toHaveLength(1);
  expect(h.db.tables.simulado_event_participants[0]).toMatchObject({ source: "hotmart", access_origin: "hotmart" });
});

for (const [name, state] of Object.entries(STATES)) {
  test(`${name}: a prévia da reconciliação Hotmart coincide com a concessão real`, async () => {
    const event = makeEvent(name);
    const h = harness({ simulado_events: [event], students: [{ ...student }], hotmart_product_mappings: [{ id: "m", status: "active", destination_type: "event", jornada_id: null, event_id: "e", hotmart_product_ucode: "produto", hotmart_product_name: "Produto" }] });
    const history = { recordHotmartHistory: async () => {} };
    const processor = load("app/lib/server/hotmart/processor.ts", { ...h.modules, "./history": history, "./accessRights": load("app/lib/server/hotmart/accessRights.ts", {}), "@/app/admin/jornadas/utils": {} });
    const buyers = load("app/lib/server/hotmart/buyerReconciliation.ts", { ...h.modules, "./processor": processor, "./history": history, "./email": { sendHotmartTransactionEmail: async () => false }, "./productionCatalog": { HotmartProductionCatalogError: class extends Error {} } });
    const mapping = h.db.tables.hotmart_product_mappings[0];
    const sale = { transaction: "HP-HISTORICA", status: "APPROVED", buyerName: "Aluno Fictício", buyerEmail: EMAIL, approvedAt: at(-HOUR), orderedAt: at(-HOUR), productName: "Produto" };
    const preview = async () => {
      const context = await buyers.loadHotmartReconciliationContext(h.db, mapping, [sale]);
      const rows = buyers.classifyHotmartSales([sale], context);
      return { category: rows[0].category, blocked: buyers.getImportBlockedReason(context), ready: buyers.summarizeReconciliationRows(rows).not_inserted };
    };
    const closedView = { category: "review", blocked: "O Evento vinculado não está agendado nem ativo.", ready: 0 };
    expect(await preview()).toEqual(state.open ? { category: "ready", blocked: null, ready: 1 } : closedView);
    expect(h.db.writes).toEqual([]);
    const importSale = () => buyers.importHotmartHistoricalSale(h.db, { sale, mapping, productId: 1, adminId: "admin", sendAccessEmail: false });
    if (!state.open) {
      expect(await importSale()).toMatchObject({ outcome: "review", reason: closedView.blocked });
      expect(h.db.writes).toEqual([]);
      Object.assign(event, STATES.reaberto.event());
      expect(await preview()).toEqual({ category: "ready", blocked: null, ready: 1 });
    }
    expect((await importSale()).outcome).toBe("inserted");
    expect(h.db.tables.simulado_event_participants).toHaveLength(1);
    expect((await preview()).category).toBe("already_inserted");
  });
}

test("encerramento após o código: nada é criado, o código continua válido e a reabertura conclui a inscrição", async () => {
  const event = makeEvent("em andamento");
  const h = harness({ simulado_events: [event], simulado_event_join_intents: [intent()] }, { cookie: TOKEN });
  await h.call("app/api/auth/register/route.ts", "POST", { ...form, event: "evento-x" });
  const code = h.mails[0].html;
  const closedEnd = event.ends_at;
  event.ends_at = at(-1000);
  const closed = await h.call("app/api/auth/confirm-registration/route.ts", "POST", { email: EMAIL, code });
  expect(closed).toMatchObject({ status: 409, body: { code: "EVENT_REGISTRATION_CLOSED", message: CLOSED_TEXT } });
  expect(h.db.tables.students ?? []).toHaveLength(0);
  expect(h.db.tables.simulado_event_participants ?? []).toHaveLength(0);
  expect(h.db.tables.student_registration_confirmations[0].used_at).toBeNull();
  event.ends_at = closedEnd;
  const done = await h.call("app/api/auth/confirm-registration/route.ts", "POST", { email: EMAIL, code });
  expect(done).toMatchObject({ status: 200, body: { event_id: "e", event_enrolled: true, password_setup_ready: true } });
  expect(h.db.tables.simulado_event_participants).toHaveLength(1);
});

test("escolha explícita pelo cadastro comum: segue sem Evento, em análise e sem vínculo", async () => {
  const h = harness({ simulado_events: [makeEvent("encerrado manualmente")], simulado_event_join_intents: [intent()] }, { cookie: TOKEN });
  expect((await h.call("app/api/auth/register/route.ts", "POST", { ...form, event: "evento-x" })).status).toBe(409);
  expect(h.mails).toHaveLength(0);
  expect((await h.call("app/api/auth/register/route.ts", "POST", form)).status).toBe(200);
  expect(h.db.tables.student_registration_confirmations[0].metadata).toEqual({ source: "public_signup", event_id: null });
  const done = await h.call("app/api/auth/confirm-registration/route.ts", "POST", { email: EMAIL, code: h.mails[0].html });
  expect(done.body).toMatchObject({ ok: true, event_id: null });
  expect(h.db.tables.students).toHaveLength(1);
  expect(h.db.tables.students[0].status).toBe("pending");
  expect(h.db.tables.simulado_event_participants ?? []).toHaveLength(0);
});

test("encerramento durante a criação da conta: a conta é preservada, sem vínculo, e o aluno é informado", async () => {
  const event = makeEvent("em andamento");
  const h = harness({ simulado_events: [event], simulado_event_join_intents: [intent()] }, { cookie: TOKEN, onAccount: () => { event.status = "closed"; } });
  await h.call("app/api/auth/register/route.ts", "POST", { ...form, event: "evento-x" });
  const done = await h.call("app/api/auth/confirm-registration/route.ts", "POST", { email: EMAIL, code: h.mails[0].html });
  expect(done).toMatchObject({ status: 200, body: { ok: true, event_enrolled: false, password_setup_ready: true } });
  expect(done.body.message).toContain("a inscrição no Evento não foi realizada");
  expect(h.db.tables.students).toHaveLength(1);
  expect(h.db.tables.profiles[0].is_active).toBe(true);
  expect(h.db.tables.simulado_event_participants ?? []).toHaveLength(0);
  expect(h.cookies.estudotop_first_access).toBeTruthy();
});

test("login após o encerramento: informa, descarta a intenção e não inscreve", async () => {
  const h = harness({ simulado_events: [makeEvent("término vencido, rotina pendente")], simulado_event_join_intents: [intent()] }, { student, cookie: TOKEN });
  const result = await h.call("app/api/events/join/route.ts", "POST");
  expect(result).toMatchObject({ status: 409, body: { code: "EVENT_REGISTRATION_CLOSED", event_slug: "evento-x" } });
  expect(result.body.message).toContain("Sua inscrição não foi realizada");
  expect(h.cookies.estudotop_event_intent).toBe("");
  expect(h.db.writes).toEqual([]);
});

test("'Já sou participante' só valida o vínculo ativo da própria conta e nunca inscreve, nem com o Evento aberto", async () => {
  const verify = (state: string, participants: Row[], who: Row | null = student) => {
    const h = harness({ simulado_events: [makeEvent(state)], simulado_event_participants: participants }, { student: who });
    return h.call(PUBLIC, "PUT", undefined, "http://localhost/api?participante=1").then((result) => ({ ...result, writes: h.db.writes }));
  };
  const link = (access_status: string, student_id = "s") => [{ id: "p", event_id: "e", student_id, access_status }];
  for (const state of ["encerrado manualmente", "término vencido, rotina pendente", "arquivado", "reaberto"]) {
    expect(await verify(state, link("active"))).toMatchObject({ status: 200, body: { event_id: "e" }, writes: [] });
    for (const participants of [[], link("cancelled"), link("active", "outro")]) {
      expect(await verify(state, participants)).toMatchObject({ status: 403, body: { code: "EVENT_PARTICIPATION_NOT_FOUND" }, writes: [] });
    }
  }
  expect((await verify("encerrado manualmente", link("active"), null)).status).toBe(401);
});

test("participante existente abre o link original após o encerramento e continua entrando no Evento", async () => {
  const h = harness({ simulado_events: [makeEvent("encerrado manualmente")], simulado_event_participants: [{ id: "p", event_id: "e", student_id: "s", access_status: "active", result_released_at: null }] }, { student });
  expect(await h.call(PUBLIC, "PUT")).toMatchObject({ status: 200, body: { event_id: "e" } });
  const detail = await h.call("app/api/student/events/[id]/route.ts", "GET");
  expect(detail.status).toBe(200);
  expect(detail.body.participant.simulado_events.effective_status).toBe("closed");
  expect(h.db.writes).toEqual([]);
});

test("consulta pública não expõe participantes nem contas", async () => {
  const h = harness({ simulado_events: [makeEvent("encerrado manualmente")], simulado_event_participants: [{ id: "p", event_id: "e", student_id: "s", access_status: "active" }] });
  const { body } = await h.call(PUBLIC, "GET");
  expect(Object.keys(body.event).sort()).toEqual(["ends_at", "id", "name", "starts_at", "status", "teachers"]);
  expect(body.event.status).toBe("closed");
});

test("tempo de prova integral perto do término; retomada mantida e novo início bloqueado após encerrar", async () => {
  const resolver = load("lib/server/attemptLimit.ts", {});
  const run = async (state: string, attempts: Row[]) => {
    const event: Row = { ...makeEvent(state), result_policy: "blocked", max_attempts: 3 };
    const h = harness({
      simulado_events: [event], simulado_event_participants: [{ id: "p", event_id: "e", student_id: "s", access_status: "active", simulado_events: event }],
      simulados: [{ id: "sim", status: "published", title: "Fictício", time_limit_minutes: 40, question_count: 1 }],
      simulado_questions: [{ id: "sq", simulado_id: "sim", question_id: "q", status: "active", points: 1, order_number: 1, questions: { question_alternatives: [] } }],
      simulado_attempts: attempts,
    }, { student });
    const assertions = load("lib/server/studentAssertions.ts", h.modules);
    Object.assign(h.modules, { "@/lib/server/attemptLimit": resolver, "@/lib/server/studentAssertions": { ...assertions, assertStudentCanStartSimulado: async () => null }, "@/lib/server/contextualSimuladoSettings": load("lib/server/contextualSimuladoSettings.ts", {}), "@/lib/logging/activity-log": { logActivity: async () => {} } });
    const route = load("app/api/student/simulados/[id]/attempts/route.ts", h.modules);
    const response = await route.POST(new Request("http://localhost/api?event=e", { method: "POST" }), { params: Promise.resolve({ id: "sim" }) });
    return { status: response.status, body: await response.json(), event, db: h.db };
  };
  const near = await run("a segundos do término", []);
  expect(near.status).toBe(200);
  const created = near.db.tables.simulado_attempts[0];
  expect(new Date(created.expires_at).getTime() - new Date(created.started_at).getTime()).toBe(40 * 60_000);
  expect(new Date(created.expires_at).getTime()).toBeGreaterThan(new Date(near.event.ends_at).getTime());

  expect((await run("término vencido, rotina pendente", [])).status).toBe(403);
  const running = { id: "a", student_id: "s", simulado_id: "sim", event_id: "e", event_participant_id: "p", attempt_context: "event", is_preview: false, status: "in_progress", attempt_number: 1, started_at: at(-60_000), expires_at: at(39 * 60_000), question_order: [{ simulado_question_id: "sq", question_id: "q", alternative_order: [] }], settings_snapshot: {} };
  const resumed = await run("término vencido, rotina pendente", [running]);
  expect(resumed.status).toBe(200);
  expect(resumed.db.tables.simulado_attempts).toHaveLength(1);
});

test("conclusão e recursos do participante não dependem do encerramento do Evento", () => {
  for (const file of ["lib/server/simuladoAttemptCompletion.ts", "app/api/student/simulados/[id]/attempts/[attemptId]/submit/route.ts", "app/api/student/simulados/[id]/attempts/[attemptId]/answers/route.ts", "app/api/student/simulados/[id]/resultado/route.ts", "app/api/student/resultados/route.ts", "supabase/migrations/20260909170000_atomic_attempt_transitions.sql"]) {
    expect(fs.readFileSync(file, "utf8"), file).not.toMatch(/effectiveEventStatus|ends_at|closed_at/);
  }
});
