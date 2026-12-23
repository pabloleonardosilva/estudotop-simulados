/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from "@playwright/test";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

// Exclusão definitiva de aluno (comum e com histórico). As rotas reais são
// carregadas com um Supabase em memória que IMPÕE as FKs reais do schema
// operacional (pg_constraint lido em 2026-12-23): RESTRICT/NO ACTION abortam o
// comando inteiro, CASCADE e SET NULL propagam. Uma ordem de limpeza errada
// falha aqui exatamente como falharia no Postgres. Dados sempre fictícios.

const HARD_DELETE_ROUTE = "app/api/admin/students/[id]/hard-delete/route.ts";
const DELETE_ROUTE = "app/api/admin/students/[id]/route.ts";
const PAGE_CLIENT = "app/admin/alunos/[id]/page-client.tsx";
const REQUEST_HELPER = "app/admin/alunos/[id]/studentDeletionRequest.ts";

const A = "11111111-1111-4111-8111-111111111111"; // aluno puro com histórico completo
const B = "22222222-2222-4222-8222-222222222222"; // outro aluno (não pode ser afetado)
const C = "44444444-4444-4444-8444-444444444444"; // aluno puro sem histórico
const P = "33333333-3333-4333-8333-333333333333"; // professor que também é aluno
const ADMIN = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const PASSWORD = "senha-correta-do-admin";

type Fk = { table: string; column: string; ref: string; onDelete: "CASCADE" | "SET NULL" | "RESTRICT" };
const FKS: Fk[] = [
  ...["password_recovery_requests.user_id", "profiles.id", "simulado_attempts.student_id", "simulado_event_reminder_recipients.student_id",
    "simulado_feedbacks.student_id", "simulado_results.student_id", "student_registration_confirmations.user_id", "students.id", "topcoin_earnings.student_id"]
    .map((entry) => ({ table: entry.split(".")[0], column: entry.split(".")[1], ref: "auth.users", onDelete: "CASCADE" as const })),
  { table: "professors", column: "id", ref: "auth.users", onDelete: "RESTRICT" },
  { table: "student_jornadas", column: "assigned_by", ref: "profiles", onDelete: "SET NULL" },
  { table: "students", column: "approved_by", ref: "profiles", onDelete: "SET NULL" },
  { table: "simulado_answers", column: "attempt_id", ref: "simulado_attempts", onDelete: "CASCADE" },
  { table: "simulado_event_participants", column: "representative_attempt_id", ref: "simulado_attempts", onDelete: "SET NULL" },
  { table: "simulado_feedbacks", column: "attempt_id", ref: "simulado_attempts", onDelete: "SET NULL" },
  { table: "simulado_results", column: "attempt_id", ref: "simulado_attempts", onDelete: "CASCADE" },
  { table: "topcoin_earnings", column: "attempt_id", ref: "simulado_attempts", onDelete: "CASCADE" },
  { table: "hotmart_access_links", column: "event_participant_id", ref: "simulado_event_participants", onDelete: "RESTRICT" },
  { table: "simulado_attempts", column: "event_participant_id", ref: "simulado_event_participants", onDelete: "RESTRICT" },
  { table: "hotmart_access_links", column: "student_jornada_id", ref: "student_jornadas", onDelete: "RESTRICT" },
  { table: "student_jornada_simulados", column: "student_jornada_id", ref: "student_jornadas", onDelete: "CASCADE" },
  { table: "simulado_attempts", column: "student_jornada_simulado_id", ref: "student_jornada_simulados", onDelete: "RESTRICT" },
  ...["hotmart_access_links.student_id", "hotmart_history.student_id", "hotmart_transactions.student_id", "hotmart_transactions.possible_duplicate_student_id",
    "simulado_event_participants.student_id", "student_jornadas.student_id"]
    .map((entry) => ({ table: entry.split(".")[0], column: entry.split(".")[1], ref: "students", onDelete: "RESTRICT" as const })),
  ...["simulado_result_change_logs", "student_activity_log", "student_correction_video_progress", "student_help_messages", "student_notifications", "student_simulado_notes"]
    .map((table) => ({ table, column: "student_id", ref: "students", onDelete: "CASCADE" as const })),
  { table: "student_help_ticket_messages", column: "ticket_id", ref: "student_help_messages", onDelete: "CASCADE" },
  { table: "answers", column: "attempt_id", ref: "attempts", onDelete: "CASCADE" },
];

const SHARED_TABLES = ["jornadas", "jornada_simulados", "simulados", "questions", "simulado_questions", "simulado_events"];
const AUDIT_TABLES = ["security_event_logs", "system_activity_logs", "system_error_logs", "user_sessions", "admin_audit_logs"];

type Tables = Record<string, any[]>;

function createDatabase(initial: Tables) {
  let tables: Tables = structuredClone(initial);
  const failures: Record<string, number> = {};
  const calls: string[] = [];

  function deleteRows(state: Tables, table: string, predicate: (row: any) => boolean): string | null {
    const doomed = (state[table] || []).filter(predicate);
    if (!doomed.length) return null;
    state[table] = (state[table] || []).filter((row) => !predicate(row));
    for (const row of doomed) {
      for (const fk of FKS.filter((item) => item.ref === table)) {
        const matches = (child: any) => child[fk.column] != null && child[fk.column] === row.id;
        if (!(state[fk.table] || []).some(matches)) continue;
        if (fk.onDelete === "RESTRICT") return `update or delete on table "${table}" violates foreign key constraint on table "${fk.table}"`;
        if (fk.onDelete === "SET NULL") state[fk.table] = state[fk.table].map((child) => (matches(child) ? { ...child, [fk.column]: null } : child));
        if (fk.onDelete === "CASCADE") {
          const error = deleteRows(state, fk.table, matches);
          if (error) return error;
        }
      }
    }
    return null;
  }

  function transactionalDelete(table: string, predicate: (row: any) => boolean) {
    const draft = structuredClone(tables);
    const error = deleteRows(draft, table, predicate);
    if (error) return { message: error, code: "23503" };
    tables = draft;
    return null;
  }

  function consumeFailure(key: string) {
    if (!failures[key]) return false;
    failures[key] -= 1;
    return true;
  }

  function from(table: string) {
    const filters: Array<(row: any) => boolean> = [];
    let operation: "select" | "delete" = "select";
    let head = false;
    const query: any = {
      select(_columns?: string, options?: { head?: boolean }) { if (operation === "select") head = Boolean(options?.head); return query; },
      delete() { operation = "delete"; return query; },
      eq(column: string, value: unknown) { filters.push((row) => row[column] === value); return query; },
      is(column: string, value: unknown) { filters.push((row) => (row[column] ?? null) === value); return query; },
      or(expression: string) {
        const parts = expression.split(",").map((part) => { const [column, , value] = part.split("."); return [column, value]; });
        filters.push((row) => parts.some(([column, value]) => String(row[column]) === value));
        return query;
      },
      async execute() {
        const predicate = (row: any) => filters.every((filter) => filter(row));
        calls.push(`${operation}:${table}`);
        if (consumeFailure(`${operation}:${table}`)) return { data: null, count: null, error: { message: `simulated failure on ${table}` } };
        if (operation === "delete") return { data: null, error: transactionalDelete(table, predicate) };
        const rows = (tables[table] || []).filter(predicate).map((row) => ({ ...row }));
        return { data: head ? null : rows, count: rows.length, error: null };
      },
      maybeSingle: async () => { const result = await query.execute(); return { data: result.data?.[0] ?? null, error: result.error }; },
      then: (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) => query.execute().then(resolve, reject),
    };
    return query;
  }

  const client = {
    from,
    async rpc(fn: string, args: Record<string, string>) {
      calls.push(`rpc:${fn}`);
      if (fn === "complete_student_registration_attempt") {
        const email = args.p_email.trim().toLowerCase();
        transactionalDelete("student_registration_attempts", (row) => row.email_normalized === email);
      }
      return { data: { ok: true }, error: null };
    },
    auth: {
      admin: {
        async getUserById(id: string) {
          const user = (tables["auth.users"] || []).find((row) => row.id === id);
          return user ? { data: { user: { ...user } }, error: null } : { data: { user: null }, error: { message: "User not found", status: 404 } };
        },
        async deleteUser(id: string) {
          calls.push("auth.deleteUser");
          if (consumeFailure("auth.deleteUser")) return { data: null, error: { message: "simulated auth outage" } };
          if (!(tables["auth.users"] || []).some((row) => row.id === id)) return { data: null, error: { message: "User not found" } };
          const error = transactionalDelete("auth.users", (row) => row.id === id);
          return { data: null, error: error ? { message: "Database error deleting user" } : null };
        },
      },
    },
  };

  return {
    client,
    calls,
    failNext(key: string, times = 1) { failures[key] = times; },
    rows(table: string) { return tables[table] || []; },
    snapshot() { return JSON.stringify(tables); },
    has(table: string, id: string) { return (tables[table] || []).some((row) => row.id === id); },
  };
}

function baseFixture(): Tables {
  return {
    "auth.users": [{ id: A, email: "aluno.a@example.com" }, { id: B, email: "aluno.b@example.com" }, { id: C, email: "aluno.c@example.com" }, { id: P, email: "professor.teste@example.com" }, { id: ADMIN, email: "admin@example.com" }],
    profiles: [{ id: A, role: "student" }, { id: B, role: "student" }, { id: C, role: "student" }, { id: P, role: "professor" }, { id: ADMIN, role: "admin" }],
    professors: [{ id: P, email: "professor.teste@example.com", status: "active" }],
    students: [
      { id: A, name: "Aluno A", email: "aluno.a@example.com", approved_by: ADMIN },
      { id: B, name: "Aluno B", email: "aluno.b@example.com" },
      { id: C, name: "Aluno C", email: "aluno.c@example.com" },
      { id: P, name: "Professor Teste", email: "professor.teste@example.com" },
    ],
    jornadas: [{ id: "jornada-1" }], jornada_simulados: [{ id: "js-1", jornada_id: "jornada-1" }],
    simulados: [{ id: "sim-1" }], questions: [{ id: "q-1" }], simulado_questions: [{ id: "sq-1" }], simulado_events: [{ id: "event-1" }],
    student_jornadas: [{ id: "sj-a", student_id: A, assigned_by: ADMIN }, { id: "sj-b", student_id: B }, { id: "sj-p", student_id: P }],
    student_jornada_simulados: [{ id: "sjs-a", student_jornada_id: "sj-a" }, { id: "sjs-b", student_jornada_id: "sj-b" }, { id: "sjs-p", student_jornada_id: "sj-p" }],
    simulado_event_participants: [{ id: "part-a", student_id: A, representative_attempt_id: "att-a2" }, { id: "part-b", student_id: B, representative_attempt_id: null }],
    simulado_attempts: [
      { id: "att-a1", student_id: A, student_jornada_simulado_id: "sjs-a", event_participant_id: null },
      { id: "att-a2", student_id: A, student_jornada_simulado_id: null, event_participant_id: "part-a" },
      { id: "att-b1", student_id: B, student_jornada_simulado_id: "sjs-b", event_participant_id: null },
      { id: "att-p1", student_id: P, student_jornada_simulado_id: "sjs-p", event_participant_id: null },
    ],
    simulado_answers: [{ id: "ans-a1", attempt_id: "att-a1" }, { id: "ans-a2", attempt_id: "att-a2" }, { id: "ans-b1", attempt_id: "att-b1" }, { id: "ans-p1", attempt_id: "att-p1" }],
    simulado_results: [{ id: "res-a1", attempt_id: "att-a1", student_id: A }, { id: "res-b1", attempt_id: "att-b1", student_id: B }, { id: "res-p1", attempt_id: "att-p1", student_id: P }],
    simulado_feedbacks: [{ id: "fb-a1", attempt_id: "att-a1", student_id: A }],
    topcoin_earnings: [{ id: "tc-a1", attempt_id: "att-a1", student_id: A }, { id: "tc-b1", attempt_id: "att-b1", student_id: B }, { id: "tc-p1", attempt_id: "att-p1", student_id: P }],
    student_simulado_notes: [{ id: "note-a", student_id: A }, { id: "note-b", student_id: B }],
    student_correction_video_progress: [{ id: "video-a", student_id: A }],
    student_notifications: [{ id: "notif-a", student_id: A }],
    simulado_event_reminder_recipients: [{ id: "rr-a", student_id: A, email: "aluno.a@example.com" }],
    student_help_messages: [{ id: "help-a", student_id: A }], student_help_ticket_messages: [{ id: "help-msg-a", ticket_id: "help-a" }],
    student_activity_log: [{ id: "act-a", student_id: A }, { id: "act-b", student_id: B }],
    simulado_result_change_logs: [{ id: "chg-a", student_id: A }],
    attempts: [{ id: "legacy-att-a", student_id: A }], answers: [{ id: "legacy-ans-a", attempt_id: "legacy-att-a" }], student_simulados: [{ id: "legacy-ss-a", student_id: A }],
    student_registration_confirmations: [{ id: "conf-a", user_id: A, email: "aluno.a@example.com" }, { id: "conf-c", user_id: null, email: "aluno.c@example.com" }, { id: "conf-other", user_id: null, email: "outra.pessoa@example.com" }],
    student_registration_attempts: [{ id: "reg-a", email_normalized: "aluno.a@example.com" }, { id: "reg-c", email_normalized: "aluno.c@example.com" }, { id: "reg-b", email_normalized: "aluno.b@example.com" }],
    simulado_event_join_intents: [
      { id: "intent-a-open", email: "aluno.a@example.com", consumed_at: null },
      { id: "intent-a-consumed", email: "aluno.a@example.com", consumed_at: "2026-01-01" },
      { id: "intent-other", email: "outra.pessoa@example.com", consumed_at: null },
    ],
    hotmart_transactions: [], hotmart_access_links: [], hotmart_history: [],
    password_recovery_requests: [],
    security_event_logs: [{ id: "sec-a", actor_id: A }], system_activity_logs: [{ id: "sal-a", actor_id: A }],
    system_error_logs: [{ id: "err-a", actor_id: A }], user_sessions: [{ id: "sess-a", actor_id: A }], admin_audit_logs: [{ id: "audit-a", entity_id: A }],
  };
}

function load(path: string, modules: Record<string, unknown>): any {
  const exports: Record<string, unknown> = {};
  const code = ts.transpileModule(fs.readFileSync(path, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  vm.runInNewContext(code, {
    exports, require: (name: string) => modules[name] ?? {}, Request, Response, URL, console, setTimeout, clearTimeout, AbortController,
  });
  return exports;
}

function harness(fixture: Tables = baseFixture(), options: { authenticated?: boolean } = {}) {
  const db = createDatabase(fixture);
  const activity: any[] = [];
  const security: any[] = [];
  const errors: any[] = [];
  const passwordChecks: string[] = [];
  const auditLogger = { logSecurityEvent: async (entry: any) => { security.push(entry); }, logSystemError: async (entry: any) => { errors.push(entry); } };
  const deletion = load("lib/server/studentDeletion.ts", {});
  const registrationAttempts = load("lib/server/studentRegistrationAttemptService.ts", { "@/app/lib/server/auditLogger": auditLogger });
  const modules = {
    "next/server": { NextResponse: Response },
    "@/lib/server/authGuard": {
      requireAdmin: async () => (options.authenticated === false
        ? Response.json({ ok: false, message: "Não autorizado." }, { status: 401 })
        : { id: ADMIN, full_name: "Admin Teste", email: "admin@example.com" }),
    },
    "@/lib/server/supabaseAdmin": { createSupabaseAdminClient: () => db.client },
    "@/lib/server/verifyAdminPassword": { verifyAdminPassword: async (_email: string, password: string) => { passwordChecks.push("checked"); return password === PASSWORD; } },
    "@/lib/logging/activity-log": { logActivity: async (entry: any) => { activity.push(entry); } },
    "@/lib/logging/error-log": { logSystemError: async (entry: any) => { errors.push(entry); } },
    "@/app/lib/server/auditLogger": auditLogger,
    "@/lib/server/studentRegistrationAttemptService": registrationAttempts,
    "@/lib/server/studentDeletion": deletion,
    "@/lib/server/studentAccountService": {},
  };
  const hardDelete = load(HARD_DELETE_ROUTE, modules).POST;
  const simpleDelete = load(DELETE_ROUTE, modules).DELETE;
  return {
    db, activity, security, errors, passwordChecks,
    async hard(id: string, body: Record<string, unknown> = { password: PASSWORD, confirmation: "EXCLUIR" }) {
      const response = await hardDelete(new Request(`http://localhost/api/admin/students/${id}/hard-delete`, { method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "application/json" } }), { params: Promise.resolve({ id }) });
      return { status: response.status as number, body: await response.json() };
    },
    async simple(id: string) {
      const response = await simpleDelete(new Request(`http://localhost/api/admin/students/${id}`, { method: "DELETE" }), { params: Promise.resolve({ id }) });
      return { status: response.status as number, body: await response.json() };
    },
  };
}

const STUDENT_A_ROWS: Array<[string, string]> = [
  ["student_jornadas", "sj-a"], ["student_jornada_simulados", "sjs-a"], ["simulado_event_participants", "part-a"],
  ["simulado_attempts", "att-a1"], ["simulado_attempts", "att-a2"], ["simulado_answers", "ans-a1"], ["simulado_answers", "ans-a2"],
  ["simulado_results", "res-a1"], ["simulado_feedbacks", "fb-a1"], ["topcoin_earnings", "tc-a1"], ["student_simulado_notes", "note-a"],
  ["student_correction_video_progress", "video-a"], ["student_notifications", "notif-a"], ["simulado_event_reminder_recipients", "rr-a"],
  ["student_help_messages", "help-a"], ["student_help_ticket_messages", "help-msg-a"], ["student_activity_log", "act-a"],
  ["simulado_result_change_logs", "chg-a"], ["attempts", "legacy-att-a"], ["answers", "legacy-ans-a"], ["student_simulados", "legacy-ss-a"],
];
const STUDENT_B_ROWS: Array<[string, string]> = [
  ["auth.users", B], ["profiles", B], ["students", B], ["student_jornadas", "sj-b"], ["student_jornada_simulados", "sjs-b"],
  ["simulado_event_participants", "part-b"], ["simulado_attempts", "att-b1"], ["simulado_answers", "ans-b1"], ["simulado_results", "res-b1"],
  ["topcoin_earnings", "tc-b1"], ["student_simulado_notes", "note-b"], ["student_activity_log", "act-b"],
];

function expectSharedAndAuditPreserved(h: ReturnType<typeof harness>) {
  for (const table of SHARED_TABLES) expect(h.db.rows(table), table).toHaveLength(1);
  for (const table of AUDIT_TABLES) expect(h.db.rows(table), table).toHaveLength(1);
  for (const [table, id] of STUDENT_B_ROWS) expect(h.db.has(table, id), `${table}:${id}`).toBe(true);
}

test.describe("Cenário 1 — aluno sem histórico", () => {
  test("DELETE comum exclui Auth/profile/students e limpa resíduos cadastrais do e-mail", async () => {
    const h = harness();
    const result = await h.simple(C);
    expect(result.status).toBe(200);
    expect(result.body).toMatchObject({ ok: true, mode: "full_identity" });
    for (const table of ["auth.users", "profiles", "students"]) expect(h.db.has(table, C), table).toBe(false);
    expect(h.db.has("student_registration_confirmations", "conf-c")).toBe(false);
    expect(h.db.has("student_registration_attempts", "reg-c")).toBe(false);
    expect(h.db.has("student_registration_confirmations", "conf-other")).toBe(true);
    expectSharedAndAuditPreserved(h);
  });
});

test.describe("Cenário 2 — dois níveis: histórico detectado, depois confirmação reforçada", () => {
  test("DELETE comum devolve 409 STUDENT_HAS_HISTORY com inventário e não altera nada", async () => {
    const h = harness();
    const before = h.db.snapshot();
    const result = await h.simple(A);
    expect(result.status).toBe(409);
    expect(result.body.code).toBe("STUDENT_HAS_HISTORY");
    expect(result.body.dependencies.map((dep: any) => dep.type)).toEqual(expect.arrayContaining(["jornadas", "tentativas", "resultados", "topcoins"]));
    expect(h.db.snapshot()).toBe(before);
  });

  test("hard-delete confirmado remove vínculos de Jornada sem tocar jornadas/jornada_simulados", async () => {
    const h = harness();
    const result = await h.hard(A);
    expect(result.status).toBe(200);
    expect(h.db.has("student_jornadas", "sj-a")).toBe(false);
    expect(h.db.has("student_jornada_simulados", "sjs-a")).toBe(false);
    expect(h.db.has("jornadas", "jornada-1")).toBe(true);
    expect(h.db.has("jornada_simulados", "js-1")).toBe(true);
  });
});

test.describe("Cenários 3 a 6 — exclusão total com todas as dependências", () => {
  test("remove tentativas, respostas, resultados, Evento, TopCoins e demais dados do aluno; preserva terceiros, compartilhados e auditoria", async () => {
    const h = harness();
    const result = await h.hard(A);
    expect(result.status).toBe(200);
    expect(result.body).toMatchObject({ ok: true, mode: "full_identity" });
    for (const [table, id] of STUDENT_A_ROWS) expect(h.db.has(table, id), `${table}:${id}`).toBe(false);
    for (const table of ["auth.users", "profiles", "students"]) expect(h.db.has(table, A), table).toBe(false);
    expect(h.db.rows("simulado_event_participants").some((row) => row.student_id === A)).toBe(false);
    expect(h.db.has("simulado_events", "event-1")).toBe(true);
    expect(h.db.has("simulado_event_join_intents", "intent-a-open")).toBe(false);
    expect(h.db.has("simulado_event_join_intents", "intent-a-consumed")).toBe(true);
    expect(h.db.has("simulado_event_join_intents", "intent-other")).toBe(true);
    expectSharedAndAuditPreserved(h);
  });

  test("é uma única operação servidor e usa DELETE por student_id (sem laço por linha)", async () => {
    const h = harness();
    await h.hard(A);
    const deletes = h.db.calls.filter((call) => call.startsWith("delete:"));
    // Confirmações são limpas por user_id e por e-mail; todas as demais tabelas
    // recebem um único DELETE em lote, independentemente do número de linhas.
    const repeated = deletes.filter((call, index) => deletes.indexOf(call) !== index);
    expect(repeated).toEqual(["delete:student_registration_confirmations"]);
    expect(h.db.calls).not.toContain("delete:jornadas");
    expect(h.db.calls).not.toContain("delete:simulados");
    expect(h.db.calls).not.toContain("delete:simulado_events");
  });
});

test.describe("E-mail reutilizável após exclusão do aluno puro", () => {
  test("nenhum resíduo bloqueante permanece para o e-mail (Auth, students, profiles, confirmações, tentativa de cadastro, intent aberta)", async () => {
    const h = harness();
    expect((await h.hard(A)).status).toBe(200);
    const email = "aluno.a@example.com";
    expect(h.db.rows("auth.users").some((row) => row.email === email)).toBe(false);
    expect(h.db.rows("students").some((row) => row.email === email)).toBe(false);
    expect(h.db.rows("student_registration_confirmations").some((row) => row.email === email)).toBe(false);
    expect(h.db.rows("student_registration_attempts").some((row) => row.email_normalized === email)).toBe(false);
    expect(h.db.rows("simulado_event_join_intents").some((row) => row.email === email && row.consumed_at === null)).toBe(false);
    expect(h.db.has("student_registration_attempts", "reg-b")).toBe(true);
  });
});

test.describe("Cenário 7 — senha do Admin errada", () => {
  test("403, evento de segurança sem senha e nenhum dado excluído", async () => {
    const h = harness();
    const before = h.db.snapshot();
    const result = await h.hard(A, { password: "senha-errada", confirmation: "EXCLUIR" });
    expect(result.status).toBe(403);
    expect(result.body.message).toContain("Nenhum dado foi excluído");
    expect(h.db.snapshot()).toBe(before);
    expect(h.security).toHaveLength(1);
    expect(JSON.stringify(h.security)).not.toContain("senha-errada");
  });
});

test.describe("Cenário 8 — confirmação EXCLUIR", () => {
  test("servidor rejeita confirmação incorreta ou senha ausente com 400 antes de qualquer consulta", async () => {
    const h = harness();
    const before = h.db.snapshot();
    expect((await h.hard(A, { password: PASSWORD, confirmation: "excluir" })).status).toBe(400);
    expect((await h.hard(A, { confirmation: "EXCLUIR" })).status).toBe(400);
    expect(h.db.snapshot()).toBe(before);
    expect(h.passwordChecks).toHaveLength(0);
  });

  test("frontend só habilita a operação final com EXCLUIR e o handler também recusa sem EXCLUIR", () => {
    const source = fs.readFileSync(PAGE_CLIENT, "utf8");
    expect(source).toContain('disabled={hardDeleting || hardDeleteConfirmText.trim() !== "EXCLUIR"}');
    const start = source.indexOf("async function handleHardDelete()");
    const body = source.slice(start, source.indexOf("async function handleSendResendEmail", start));
    expect(body.indexOf('hardDeleteConfirmText.trim() !== "EXCLUIR"')).toBeLessThan(body.indexOf("requestStudentDeletion("));
  });
});

test.describe("Cenário 9 — Admin nunca é excluído", () => {
  test("403 nas duas rotas, sem verificar senha e sem alterar dados", async () => {
    const h = harness();
    const before = h.db.snapshot();
    expect((await h.hard(ADMIN)).status).toBe(403);
    expect((await h.simple(ADMIN)).status).toBe(403);
    expect(h.db.snapshot()).toBe(before);
    expect(h.passwordChecks).toHaveLength(0);
  });

  test("não autenticado recebe 401 do requireAdmin", async () => {
    const h = harness(baseFixture(), { authenticated: false });
    expect((await h.hard(A)).status).toBe(401);
    expect((await h.simple(A)).status).toBe(401);
  });
});

test.describe("Cenário 10 — professor que também é aluno", () => {
  test("hard-delete remove só a condição de aluno e o histórico; Auth, profile e professors sobrevivem", async () => {
    const h = harness();
    const result = await h.hard(P);
    expect(result.status).toBe(200);
    expect(result.body.mode).toBe("student_condition_only");
    expect(h.db.has("students", P)).toBe(false);
    for (const [table, id] of [["student_jornadas", "sj-p"], ["simulado_attempts", "att-p1"], ["simulado_answers", "ans-p1"], ["simulado_results", "res-p1"], ["topcoin_earnings", "tc-p1"]]) {
      expect(h.db.has(table, id), `${table}:${id}`).toBe(false);
    }
    expect(h.db.has("auth.users", P)).toBe(true);
    expect(h.db.has("profiles", P)).toBe(true);
    expect(h.db.has("professors", P)).toBe(true);
    expect(h.db.calls).not.toContain("auth.deleteUser");
    expect(h.db.calls).not.toContain("delete:profiles");
  });

  test("DELETE comum (sem histórico) também preserva a identidade profissional", async () => {
    const fixture = baseFixture();
    for (const table of ["student_jornadas", "student_jornada_simulados", "simulado_attempts", "simulado_answers", "simulado_results", "topcoin_earnings"]) {
      fixture[table] = fixture[table].filter((row) => !String(row.id).endsWith("-p") && !String(row.id).endsWith("-p1"));
    }
    const h = harness(fixture);
    const result = await h.simple(P);
    expect(result.status).toBe(200);
    expect(result.body.mode).toBe("student_condition_only");
    expect(h.db.has("students", P)).toBe(false);
    expect(h.db.has("auth.users", P)).toBe(true);
    expect(h.db.has("profiles", P)).toBe(true);
    expect(h.db.has("professors", P)).toBe(true);
  });

  test("registro em professors protege a identidade mesmo se profiles.role divergir", async () => {
    const fixture = baseFixture();
    fixture.profiles = fixture.profiles.map((row) => (row.id === P ? { ...row, role: "student" } : row));
    const h = harness(fixture);
    expect((await h.hard(P)).body.mode).toBe("student_condition_only");
    expect(h.db.has("auth.users", P)).toBe(true);
  });
});

test.describe("Cenários 11 e 12 — falha no meio, repetição e idempotência", () => {
  test("falha ao limpar histórico: 500 sanitizado, identidade intacta, e a repetição conclui", async () => {
    const h = harness();
    h.db.failNext("delete:student_jornadas");
    const failed = await h.hard(A);
    expect(failed.status).toBe(500);
    expect(failed.body.message).not.toContain("simulated failure");
    for (const table of ["auth.users", "profiles", "students"]) expect(h.db.has(table, A), table).toBe(true);
    expect(h.errors.length).toBeGreaterThan(0);

    const retried = await h.hard(A);
    expect(retried.status).toBe(200);
    for (const [table, id] of STUDENT_A_ROWS) expect(h.db.has(table, id), `${table}:${id}`).toBe(false);
    expectSharedAndAuditPreserved(h);
  });

  test("falha no Auth: aluno continua visível e administrável; repetição conclui", async () => {
    const h = harness();
    h.db.failNext("auth.deleteUser");
    const failed = await h.hard(A);
    expect(failed.status).toBe(500);
    expect(h.db.has("students", A)).toBe(true);
    expect(h.db.has("profiles", A)).toBe(true);
    const retried = await h.hard(A);
    expect(retried.status).toBe(200);
    for (const table of ["auth.users", "profiles", "students"]) expect(h.db.has(table, A), table).toBe(false);
  });

  test("segunda execução após sucesso não corrompe nada (404) e não afeta terceiros", async () => {
    const h = harness();
    expect((await h.hard(A)).status).toBe(200);
    const after = h.db.snapshot();
    expect((await h.hard(A)).status).toBe(404);
    expect(h.db.snapshot()).toBe(after);
    expectSharedAndAuditPreserved(h);
  });
});

test.describe("Registros comerciais Hotmart (FK RESTRICT) são preservados", () => {
  for (const [table, row] of [
    ["hotmart_transactions", { id: "hm-tx", student_id: A, possible_duplicate_student_id: null }],
    ["hotmart_transactions", { id: "hm-dup", student_id: B, possible_duplicate_student_id: A }],
    ["hotmart_access_links", { id: "hm-link", student_id: A, student_jornada_id: "sj-a", event_participant_id: null }],
    ["hotmart_history", { id: "hm-hist", student_id: A }],
  ] as const) {
    test(`bloqueia antes de apagar qualquer dado: ${row.id}`, async () => {
      const fixture = baseFixture();
      fixture[table] = [row];
      const h = harness(fixture);
      const before = h.db.snapshot();
      const result = await h.hard(A);
      expect(result.status).toBe(409);
      expect(result.body.code).toBe("STUDENT_HAS_COMMERCIAL_RECORDS");
      expect(h.db.snapshot()).toBe(before);
    });
  }

  test("DELETE comum de aluno sem histórico também bloqueia com Hotmart", async () => {
    const fixture = baseFixture();
    fixture.hotmart_history = [{ id: "hm-hist-c", student_id: C }];
    const h = harness(fixture);
    const before = h.db.snapshot();
    const result = await h.simple(C);
    expect(result.status).toBe(409);
    expect(result.body.code).toBe("STUDENT_HAS_COMMERCIAL_RECORDS");
    expect(h.db.snapshot()).toBe(before);
  });
});

test.describe("Auditoria", () => {
  test("registra ator, aluno, modo e inventário sanitizado; nunca a senha", async () => {
    const h = harness();
    await h.hard(A);
    expect(h.activity).toHaveLength(1);
    const entry = h.activity[0];
    expect(entry).toMatchObject({ actorId: ADMIN, action: "student_hard_deleted", entityType: "student", entityId: A });
    expect(entry.metadata.mode).toBe("full_identity");
    expect(entry.metadata.had_history.map((dep: any) => dep.type)).toEqual(expect.arrayContaining(["jornadas", "tentativas", "eventos", "topcoins"]));
    expect(JSON.stringify(h.activity)).not.toContain(PASSWORD);
    expect(JSON.stringify(h.errors)).not.toContain(PASSWORD);
  });
});

test.describe("Bug reportado — modal reforçado nunca fica parado", () => {
  function helper() {
    return load(REQUEST_HELPER, { "@/lib/supabase/adminFetch": { adminFetch: async () => { throw new Error("adminFetch real não deve ser usado no teste"); } } });
  }

  test("requisição que não responde termina por tempo limite e aborta o fetch", async () => {
    const { requestStudentDeletion, StudentDeletionTimeoutError } = helper();
    let signal: AbortSignal | undefined;
    const started = Date.now();
    const error = await requestStudentDeletion("/x", {}, {
      timeoutMs: 50,
      fetcher: (_input: string, init: RequestInit) => { signal = init.signal ?? undefined; return new Promise(() => {}); },
    }).catch((reason: unknown) => reason);
    expect(error).toBeInstanceOf(StudentDeletionTimeoutError);
    expect(signal?.aborted).toBe(true);
    expect(Date.now() - started).toBeLessThan(2000);
  });

  test("resposta sem JSON (ex.: página 504 da plataforma) vira mensagem tratável, não exceção", async () => {
    const { requestStudentDeletion, studentDeletionErrorMessage } = helper();
    const result = await requestStudentDeletion("/x", {}, { fetcher: async () => new Response("<html>Gateway Timeout</html>", { status: 504 }) });
    expect(result).toEqual({ status: 504, data: null });
    expect(studentDeletionErrorMessage(504)).toContain("repetir a operação é seguro");
    for (const status of [400, 401, 403, 404, 409, 422, 500]) expect(studentDeletionErrorMessage(status).length).toBeGreaterThan(10);
  });

  test("handler do modal reforçado: endpoint dedicado, senha lida do input real, loading sempre encerrado", () => {
    const source = fs.readFileSync(PAGE_CLIENT, "utf8");
    const start = source.indexOf("async function handleHardDelete()");
    const body = source.slice(start, source.indexOf("async function handleSendResendEmail", start));
    expect(body).toContain("requestStudentDeletion(`/api/admin/students/${student.id}/hard-delete`");
    expect(body).toContain('method: "POST"');
    expect(body).toContain("hardDeletePasswordRef.current?.value || hardDeletePassword");
    expect(body).toContain("Informe sua senha de administrador para confirmar.");
    expect(body).toMatch(/finally \{[\s\S]*setHardDeleting\(false\)/);
    expect(body).toContain("StudentDeletionTimeoutError");
    expect(body).toContain("studentDeletionErrorMessage(status)");
    expect(body).toMatch(/setHardDeleteModal\(false\);\s*router\.push\("\/admin\/alunos"\);\s*router\.refresh\(\);/);
    expect(source).toContain("ref={hardDeletePasswordRef}");
    expect(source).not.toContain('hardDeleteConfirmText.trim() !== "EXCLUIR" || !hardDeletePassword');
  });
});
