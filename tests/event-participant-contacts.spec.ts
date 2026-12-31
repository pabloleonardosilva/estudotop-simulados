/* eslint-disable @typescript-eslint/no-explicit-any */
import { expect, test } from "@playwright/test";
import crypto from "node:crypto";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import * as rules from "../lib/eventParticipantContacts";

// Contato individual com participantes de Evento: executa as regras, o serviço
// e as rotas reais. Banco em memória (com o corte de 1000 linhas do PostgREST)
// e Resend simulado: nenhum e-mail real é enviado.

type Row = Record<string, any>;

function load(file: string, modules: Record<string, unknown>, env: Row = {}) {
  const code = ts.transpileModule(fs.readFileSync(file, "utf8"), { fileName: file, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
  const moduleRecord = { exports: {} as any };
  vm.runInNewContext(code, {
    module: moduleRecord, exports: moduleRecord.exports, Request, Response, URL, console, Date, process: { env },
    require: (name: string) => { if (!(name in modules)) throw new Error(`Módulo não previsto: ${name}`); return modules[name]; },
  });
  return moduleRecord.exports;
}

const EVENT = "10000000-0000-4000-8000-000000000001";
const OTHER_EVENT = "10000000-0000-4000-8000-000000000002";
const uuid = (n: number) => `20000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

function database(tables: Record<string, Row[]>, failing: string[] = []) {
  const requests: Array<{ table: string; ids: number }> = [];
  return {
    requests,
    from(table: string) {
      const filters: Array<(row: Row) => boolean> = [];
      let window: [number, number] | null = null;
      let head = false;
      const request = { table, ids: 0 };
      requests.push(request);
      const matching = () => (tables[table] || []).filter((row) => filters.every((filter) => filter(row)));
      const q: any = {
        select(_columns: string, options?: { head?: boolean }) { head = Boolean(options?.head); return q; },
        eq(key: string, value: unknown) { filters.push((row) => row[key] === value); return q; },
        in(key: string, values: unknown[]) { request.ids = values.length; filters.push((row) => values.includes(row[key])); return q; },
        gte(key: string, value: string) { filters.push((row) => row[key] >= value); return q; },
        order(key: string) { (tables[table] || []).sort((a, b) => String(a[key]).localeCompare(String(b[key]))); return q; },
        range(from: number, to: number) { window = [from, to]; return q; },
        insert: async (row: Row) => { (tables[table] ||= []).push({ created_at: new Date().toISOString(), ...row }); return { error: null }; },
        maybeSingle: async () => (failing.includes(table) ? { data: null, error: { message: "falha" } } : { data: matching()[0] || null, error: null }),
        then(resolve: any, reject: any) {
          const rows = matching();
          const [from, to] = window || [0, 999];
          const response = failing.includes(table) ? { data: null, error: { message: "falha" }, count: null } : { data: head ? null : rows.slice(from, Math.min(to + 1, from + 1000)), error: null, count: rows.length };
          return Promise.resolve(response).then(resolve, reject);
        },
      };
      return q;
    },
  };
}

const student = (n: number, extra: Row = {}) => ({ name: `Aluno ${n}`, email: `aluno${n}@example.com`, phone: "(31) 99999-8888", status: "active", ...extra });
const participant = (n: number, extra: Row = {}) => ({ id: uuid(n), event_id: EVENT, student_id: `stu-${n}`, joined_at: "2026-12-01T12:00:00Z", source: "public_link", representative_attempt_id: null, students: student(n), simulado_events: { name: "Evento PCMG" }, ...extra });
let sequence = 0;
const attempt = (n: number, status: string, extra: Row = {}) => ({ id: `att-${String(++sequence).padStart(6, "0")}`, event_id: EVENT, student_id: `stu-${n}`, event_participant_id: uuid(n), status, attempt_number: 1, started_at: "2026-12-02T12:00:00Z", submitted_at: status === "completed" ? "2026-12-02T13:00:00Z" : null, disqualification_reason: null, is_preview: false, ...extra });
const resultOf = (row: Row, score = 70) => ({ id: `res-${row.id}`, attempt_id: row.id, display_score: score, display_percentage: score, percentage: score });

function setup(options: { tables?: Record<string, Row[]>; send?: (payload: any, options: any) => any; manager?: any; env?: Row; failing?: string[] } = {}) {
  const tables: Record<string, Row[]> = options.tables || { simulado_event_participants: [participant(1)] };
  const db = database(tables, options.failing);
  const sent: Array<{ payload: any; options: any }> = [];
  class Resend { emails = { send: async (payload: any, sendOptions: any) => { sent.push({ payload, options: sendOptions }); return options.send ? options.send(payload, sendOptions) : { data: { id: "provider-1" }, error: null }; } }; }
  const systemErrors: any[] = [];
  const auditLogger = {
    logSecurityEvent: (input: any) => db.from("security_event_logs").insert({ event: input.event, actor_type: input.actorType, actor_id: input.actorId, actor_email: input.actorEmail ?? null, severity: input.severity, resource_type: input.resourceType, resource_id: input.resourceId, metadata: input.metadata }),
    logSystemError: async (input: any) => { systemErrors.push(input); },
  };
  const service = load("lib/server/eventParticipantContacts.ts", {
    "server-only": {}, "node:crypto": crypto, resend: { Resend },
    "@/app/lib/email/jornadaEmailTemplates": load("app/lib/email/jornadaEmailTemplates.ts", {}),
    "@/app/lib/server/auditLogger": auditLogger,
    "@/lib/eventParticipantContacts": rules,
    "@/lib/server/supabasePagination": load("lib/server/supabasePagination.ts", { "server-only": {} }),
  }, options.env || { RESEND_API_KEY: "chave-ficticia" });
  const guardCalls: string[] = [];
  const common = {
    "next/server": { NextResponse: Response },
    "@/lib/server/authGuard": { requireEventManager: async (_request: Request, eventId: string) => { guardCalls.push(eventId); return options.manager?.() || { actor: { id: "prof-1" }, role: "professor" }; } },
    "@/lib/server/supabaseAdmin": { createSupabaseAdminClient: () => db },
    "@/lib/server/eventParticipantContacts": service, "@/lib/eventParticipantContacts": rules, "@/app/lib/server/auditLogger": auditLogger,
  };
  const listRoute = load("app/api/professor/events/[id]/contacts/route.ts", common);
  const contactRoute = load("app/api/professor/events/[id]/contacts/[participantId]/route.ts", common);
  return {
    tables, db, sent, service, guardCalls, systemErrors,
    logs: () => tables.security_event_logs || [],
    list: async (eventId = EVENT) => { const r = await listRoute.GET(new Request("http://localhost/x"), { params: Promise.resolve({ id: eventId }) }); return { status: r.status, cache: r.headers.get("cache-control"), body: await r.json() }; },
    post: async (body: unknown, participantId = uuid(1), eventId = EVENT) => {
      const r = await contactRoute.POST(new Request("http://localhost/x", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) }), { params: Promise.resolve({ id: eventId, participantId }) });
      return { status: r.status, body: await r.json() };
    },
  };
}
const mail = (extra: Row = {}) => ({ channel: "email", subject: "Seu desempenho", message: "Olá!\nVamos conversar?", ...extra });

test.describe("Classificação", () => {
  test("quatro grupos, com categorias exclusivas que somam os inscritos", async () => {
    const done = attempt(1, "completed"), noResult = attempt(5, "completed");
    const abandoned = attempt(6, "abandoned"), later = attempt(6, "completed", { attempt_number: 2 });
    const { list } = setup({ tables: {
      simulado_event_participants: [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => participant(n, n === 1 ? { representative_attempt_id: done.id } : {})),
      simulado_attempts: [done, noResult, abandoned, later, attempt(3, "in_progress"), attempt(4, "disqualified"), attempt(7, "expired"), attempt(8, "disqualified", { disqualification_reason: "admin_terminated" }), attempt(9, "completed", { is_preview: true })],
      simulado_results: [resultOf(done, 82.5), resultOf(later)],
    } });
    const { status, cache, body } = await list();
    expect(status).toBe(200);
    expect(cache).toBe("no-store");
    expect(body.counts).toEqual({ registered: 9, completed: 2, not_started: 2, not_completed: 5 });
    const by = Object.fromEntries(body.contacts.map((c: any) => [c.student_id, c]));
    expect(Object.fromEntries(Object.entries(by).map(([id, c]: any) => [id, c.situation]))).toEqual({
      "stu-1": "completed", "stu-2": "not_started", "stu-3": "in_progress", "stu-4": "disqualified", "stu-5": "without_result",
      "stu-6": "completed", "stu-7": "expired", "stu-8": "admin_terminated", "stu-9": "not_started",
    });
    expect(by["stu-1"]).toMatchObject({ score: 82.5, percentage: 82.5, completed_at: "2026-12-02T13:00:00Z", attempts_count: 1 });
    expect(new Set(body.contacts.map((c: any) => c.id)).size).toBe(9);
  });

  test("várias tentativas: nota da tentativa oficial, nunca a maior nem a última", () => {
    const first = attempt(1, "completed"), second = attempt(1, "completed", { attempt_number: 2, submitted_at: "2026-12-05T13:00:00Z" });
    const source = { id: uuid(1), student_id: "stu-1", joined_at: "", source: "admin", representative_attempt_id: first.id, student: student(1) };
    expect(rules.buildEventContacts([source], [second, first] as any, [resultOf(first, 40), resultOf(second, 95)])[0]).toMatchObject({ group: "completed", score: 40, completed_at: first.submitted_at, attempts_count: 2 });
    // Representativa legada inválida não empresta nota.
    const legacy = attempt(1, "disqualified");
    expect(rules.buildEventContacts([{ ...source, representative_attempt_id: legacy.id }], [legacy, second] as any, [resultOf(second, 95)])[0]).toMatchObject({ group: "completed", score: null });
  });

  test("encerramento por tempo grava completed e conta como conclusão, sem depender de counts_toward_limit", () => {
    const timeout = attempt(1, "completed", { counts_toward_limit: false });
    expect(rules.buildEventContacts([{ ...participant(1), student: student(1) } as any], [timeout] as any, [resultOf(timeout)])[0].group).toBe("completed");
    expect(fs.readFileSync("lib/server/simuladoAttemptCompletion.ts", "utf8")).toContain('"timeout_cron"');
  });

  test("tentativas de outro Evento ou de Jornada não interferem", async () => {
    const other = attempt(1, "completed", { event_id: OTHER_EVENT, event_participant_id: uuid(99) }), jornada = attempt(1, "completed", { event_id: null, event_participant_id: null });
    const { list } = setup({ tables: { simulado_event_participants: [participant(1), participant(2, { event_id: OTHER_EVENT })], simulado_attempts: [other, jornada], simulado_results: [resultOf(other), resultOf(jornada)] } });
    expect((await list()).body.counts).toEqual({ registered: 1, completed: 0, not_started: 1, not_completed: 0 });
  });

  test("Evento com 2.350 participantes: contadores completos, sem corte em 1.000 e sem URL gigante", async () => {
    const ids = Array.from({ length: 2350 }, (_, i) => i + 1);
    const attempts = ids.slice(0, 1500).map((n) => attempt(n, n <= 1200 ? "completed" : "expired"));
    const { list, db } = setup({ tables: { simulado_event_participants: ids.map((n) => participant(n)), simulado_attempts: attempts, simulado_results: attempts.slice(0, 1200).map((row) => resultOf(row)) } });
    expect((await list()).body.counts).toEqual({ registered: 2350, completed: 1200, not_started: 850, not_completed: 300 });
    expect(Math.max(...db.requests.map((r) => r.ids))).toBeLessThanOrEqual(100);
  });

  test("falha de consulta responde 500 em vez de mostrar contagem parcial", async () => {
    const { list, systemErrors } = setup({ failing: ["simulado_attempts"] });
    const { status, body } = await list();
    expect(status).toBe(500);
    expect(body).not.toHaveProperty("counts");
    expect(systemErrors).toHaveLength(1);
  });

  test("pesquisa por nome ou e-mail, sem acento, e ordenação por nome, nota e conclusão", () => {
    const base = { group: "completed", email: "x@example.com" } as any;
    const contacts = [{ ...base, id: "1", name: "Érica", score: 50, completed_at: "2026-12-03" }, { ...base, id: "2", name: "Bruno", score: 90, completed_at: "2026-12-01", email: "bruno@teste.com" }, { ...base, id: "3", name: "Zeca", score: null, completed_at: null, group: "not_started" }];
    const ids = (options: any) => rules.selectEventContacts(contacts, { tab: "registered", search: "", sort: "name", ...options }).map((c) => c.id);
    expect(ids({})).toEqual(["2", "1", "3"]);
    expect(ids({ search: "erica" })).toEqual(["1"]);
    expect(ids({ search: "BRUNO@teste" })).toEqual(["2"]);
    expect(ids({ sort: "score" })).toEqual(["2", "1", "3"]);
    expect(ids({ sort: "completed_at" })).toEqual(["1", "2", "3"]);
    expect(ids({ tab: "not_started" })).toEqual(["3"]);
  });
});

test.describe("WhatsApp", () => {
  test("telefone: nacional, DDD 55, com DDI, estrangeiro e inválidos", () => {
    const cases: Array<[string | null, string | null]> = [
      ["(31) 99999-8888", "5531999998888"], ["3133334444", "553133334444"], ["031 99999-8888", "5531999998888"],
      ["(55) 99999-8888", "5555999998888"], ["+55 31 99999-8888", "5531999998888"], ["5531999998888", "5531999998888"], ["0055 31 99999-8888", "5531999998888"],
      ["+351 912 345 678", "351912345678"], ["+1 (415) 555-2671", "14155552671"],
      [null, null], ["", null], ["99999-8888", null], ["abc", null], ["351912345678", null], ["(00) 00000-0000", null], ["+55 99999", null],
    ];
    for (const [input, expected] of cases) expect(rules.normalizeWhatsAppPhone(input), String(input)).toBe(expected);
  });

  test("link oficial do WhatsApp com a mensagem codificada, sem o wa.me que corrompe emojis", () => {
    const message = "Olá, João & cia! 100% #1\nhttps://x.com/?a=1&b=2 😀";
    const link = new URL(rules.buildWhatsAppLink("(31) 99999-8888", message)!);
    expect(link.origin + link.pathname).toBe("https://web.whatsapp.com/send/");
    expect([...link.searchParams]).toEqual([["phone", "5531999998888"], ["text", message]]);
    expect(link.href).toContain("%F0%9F%98%80");
    const phone = new URL(rules.buildWhatsAppLink("(31) 99999-8888", message, true)!);
    expect(phone.origin + phone.pathname).toBe("https://api.whatsapp.com/send/");
    expect(phone.search).toBe(link.search);
    expect(link.searchParams.get("text")).toBe(message);
    expect(link.hash).toBe("");
    expect(rules.buildWhatsAppLink("123", "x")).toBeNull();
  });

  test("registra somente a abertura da conversa, sem telefone nem mensagem", async () => {
    const { post, logs, sent } = setup();
    expect((await post({ channel: "whatsapp", message: "conteúdo privado" })).status).toBe(200);
    expect(logs()).toHaveLength(1);
    expect(logs()[0]).toMatchObject({ event: "event_contact_whatsapp_opened", actor_type: "professor", actor_id: "prof-1", resource_id: uuid(1), metadata: { event_id: EVENT, channel: "whatsapp", outcome: "conversation_opened" } });
    expect(JSON.stringify(logs())).not.toMatch(/privado|99999|example\.com/);
    expect(sent).toHaveLength(0);
  });

  test("telefone ausente ou inválido: contato recusado e sem registro", async () => {
    for (const phone of [null, "1234"]) {
      const { post, logs } = setup({ tables: { simulado_event_participants: [participant(1, { students: student(1, { phone }) })] } });
      expect((await post({ channel: "whatsapp" })).status).toBe(422);
      expect(logs()).toHaveLength(0);
    }
  });
});

test.describe("E-mail", () => {
  test("sucesso: remetente institucional, destinatário do banco, texto escapado e auditoria sem conteúdo", async () => {
    const { post, sent, logs } = setup();
    const { status, body } = await post(mail({ message: "<script>alert(1)</script>\nLinha 2 & fim", to: "invasor@example.org", email: "invasor@example.org", participant_id: uuid(2) }));
    expect(status).toBe(200);
    expect(body.message).toContain("aceito pelo provedor");
    expect(body.message).toContain("não é confirmada");
    expect(sent).toHaveLength(1);
    const { payload } = sent[0];
    expect(payload).toMatchObject({ to: "aluno1@example.com", from: "EstudoTOP <estudotop@estudotop.com.br>", replyTo: "estudotop@estudotop.com.br", subject: "Seu desempenho" });
    expect(JSON.stringify(payload)).not.toContain("invasor");
    expect(payload.html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;<br />Linha 2 &amp; fim");
    expect(payload.html).not.toContain("<script>");
    expect(payload.html).not.toContain("Mensagem automática");
    expect(logs()).toHaveLength(1);
    expect(logs()[0]).toMatchObject({ event: "event_contact_email_accepted", severity: "info", metadata: { event_id: EVENT, channel: "email", outcome: "accepted_by_provider" } });
    expect(JSON.stringify(logs())).not.toMatch(/alert|desempenho|aluno1@/);
  });

  test("validação de assunto, mensagem, limites, canal e corpo", async () => {
    const { post, sent, logs } = setup();
    for (const body of [mail({ subject: "  " }), mail({ message: "\n \n" }), mail({ subject: "a".repeat(151) }), mail({ message: "a".repeat(5001) }), mail({ subject: 1 }), mail({ message: ["x"] }), mail({ channel: "sms" }), "não é json"]) expect((await post(body)).status).toBe(400);
    expect(sent).toHaveLength(0);
    expect(logs()).toHaveLength(0);
    const clean = rules.validateContactEmail({ subject: "Oi\r\nBcc: x@y.com", message: "a\r\nb" });
    expect(clean).toEqual({ ok: true, subject: "Oi Bcc: x@y.com", message: "a\nb" });
  });

  test("e-mail ausente, inválido ou cadastro inativo não envia", async () => {
    for (const extra of [{ email: null }, { email: "sem-arroba" }, { email: "a@b.com, c@d.com" }, { status: "blocked" }, { status: "inactive" }]) {
      const { post, sent } = setup({ tables: { simulado_event_participants: [participant(1, { students: student(1, extra) })] } });
      expect((await post(mail())).status, JSON.stringify(extra)).toBe(422);
      expect(sent).toHaveLength(0);
    }
  });

  test("duplicidade: mensagem idêntica bloqueada; texto diferente permitido; chave estável no provedor", async () => {
    const { post, sent } = setup();
    expect((await post(mail())).status).toBe(200);
    const repeated = await post(mail());
    expect(repeated.status).toBe(409);
    expect(repeated.body.message).toContain("já foi enviada");
    expect((await post(mail({ message: "Outro texto" }))).status).toBe(200);
    expect(sent).toHaveLength(2);
    expect(sent[0].options.idempotencyKey).toMatch(/^event-contact\/[0-9a-f]{64}$/);
    expect(sent[0].options.idempotencyKey).not.toBe(sent[1].options.idempotencyKey);
  });

  test("cliques simultâneos usam a mesma chave de idempotência", async () => {
    const { post, sent } = setup();
    await Promise.all([post(mail()), post(mail())]);
    expect(new Set(sent.map((s) => s.options.idempotencyKey)).size).toBe(1);
  });

  test("limites: 5 por aluno em 24 h e 60 por operador por hora", async () => {
    const one = setup();
    for (let i = 0; i < 5; i++) expect((await one.post(mail({ message: `Texto ${i}` }))).status).toBe(200);
    expect((await one.post(mail({ message: "Texto 6" }))).status).toBe(429);
    const recent = (hours: number) => Array.from({ length: 60 }, (_, i) => ({ id: `l${i}`, event: "event_contact_email_accepted", actor_id: "prof-1", resource_type: "simulado_event_participants", resource_id: "outro", created_at: new Date(Date.now() - hours * 3600_000).toISOString() }));
    const blocked = setup({ tables: { simulado_event_participants: [participant(1)], security_event_logs: recent(0.5) } });
    expect((await blocked.post(mail())).status).toBe(429);
    expect(blocked.sent).toHaveLength(0);
    expect((await setup({ tables: { simulado_event_participants: [participant(1)], security_event_logs: recent(2) } }).post(mail())).status).toBe(200);
  });

  test("falhas do provedor nunca viram sucesso, são auditadas e permitem nova tentativa", async () => {
    for (const [name, status] of [["validation_error", 502], ["rate_limit_exceeded", 503], ["application_error", 502], ["concurrent_idempotent_requests", 409], ["invalid_idempotent_request", 409]] as const) {
      let fail = true;
      const { post, logs } = setup({ send: () => (fail ? { data: null, error: { name, message: "detalhe interno aluno1@example.com" } } : { data: { id: "ok" }, error: null }) });
      const response = await post(mail());
      expect(response.status, name).toBe(status);
      expect(response.body.ok).toBe(false);
      expect(JSON.stringify(response.body)).not.toContain("detalhe interno");
      expect(logs()[0]).toMatchObject({ event: "event_contact_email_failed", severity: "warning", metadata: { outcome: "failed", provider_error: name } });
      expect(JSON.stringify(logs())).not.toContain("aluno1@");
      fail = false;
      expect((await post(mail())).status).toBe(200);
    }
    const thrown = setup({ send: () => { throw new Error("rede"); } });
    expect((await thrown.post(mail())).status).toBe(502);
  });

  test("sem chave do provedor ou sem conseguir conferir limites, não envia", async () => {
    const noKey = setup({ env: {} });
    expect((await noKey.post(mail())).status).toBe(503);
    const noLogs = setup({ failing: ["security_event_logs"] });
    expect((await noLogs.post(mail())).status).toBe(503);
    expect(noLogs.sent).toHaveLength(0);
  });
});

test.describe("Autorização", () => {
  test("as duas rotas param no guard do Evento, antes de ler dados", async () => {
    for (const status of [401, 403]) {
      const denied = setup({ manager: () => Response.json({ ok: false, message: "Acesso negado." }, { status }) });
      // O guard real devolve NextResponse; aqui NextResponse é Response.
      expect((await denied.list()).status).toBe(status);
      expect((await denied.post(mail())).status).toBe(status);
      expect(denied.guardCalls).toEqual([EVENT, EVENT]);
      expect(denied.db.requests).toHaveLength(0);
      expect(denied.sent).toHaveLength(0);
    }
  });

  test("guard real: professor sem vínculo com o Evento recebe 403; vinculado e Admin passam", async () => {
    const tables = { profiles: [{ id: "prof-1", role: "professor", is_active: true }, { id: "adm-1", role: "admin", is_active: true }, { id: "stu-1", role: "student", is_active: true }], professors: [{ id: "prof-1", email: "p@example.com", status: "active" }], simulado_event_professors: [{ id: "x", event_id: EVENT, professor_id: "prof-1" }] };
    const db: any = database(tables);
    const from = db.from.bind(db);
    db.from = (table: string) => { const q = from(table); q.single = q.maybeSingle; return q; };
    db.auth = { getUser: async (token: string) => ({ data: { user: { id: token } }, error: null }) };
    const guard = load("lib/server/authGuard.ts", { "next/server": { NextResponse: Response }, "next/navigation": {}, "@/lib/server/supabaseAdmin": { createSupabaseAdminClient: () => db }, "@/lib/supabase/server": {}, "@/app/lib/server/auditLogger": { logSecurityEvent: async () => {} } });
    const call = (token: string | null, event: string) => guard.requireEventManager(new Request("http://localhost/x", { headers: token ? { Authorization: `Bearer ${token}` } : {} }), event);
    expect((await call("prof-1", EVENT)).role).toBe("professor");
    expect((await call("prof-1", OTHER_EVENT)).status).toBe(403);
    expect((await call("adm-1", OTHER_EVENT)).role).toBe("admin");
    expect((await call("stu-1", EVENT)).status).toBe(403);
    expect((await call(null, EVENT)).status).toBe(401);
  });

  test("participante de outro Evento, inexistente ou id malformado: 404 sem envio", async () => {
    const { post, sent, logs } = setup({ tables: { simulado_event_participants: [participant(1), participant(2, { event_id: OTHER_EVENT })] } });
    for (const id of [uuid(2), uuid(77), "1 or 1=1"]) for (const body of [mail(), { channel: "whatsapp" }]) expect((await post(body, id)).status).toBe(404);
    expect(sent).toHaveLength(0);
    expect(logs()).toHaveLength(0);
  });
});
