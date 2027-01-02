/* eslint-disable @typescript-eslint/no-explicit-any */
import { expect, test } from "@playwright/test";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import ts from "typescript";

// Integridade cadastral e concessão de acessos: webhook, reprocessamento, matrícula
// administrativa e primeiro acesso REAIS sobre um banco em memória com dados fictícios.
// Nenhuma rede, compra, conta ou e-mail real.

const nodeRequire = createRequire(`${process.cwd()}/package.json`);
const DAY = 86_400_000;
const EMAIL = "aluno@example.com";
const SENHA = "Nova#Senha2027x";
type Row = Record<string, any>;
type Tables = Record<string, Row[]>;
const date = (offset: number) => new Date(Date.now() + offset * DAY).toISOString();
// Como now() no PostgreSQL: cada gravação tem um instante próprio, além dos milissegundos.
let writes = 0;
const stamp = () => new Date().toISOString().replace("Z", `${String(++writes).padStart(9, "0")}Z`);
const compiled = new Map<string, string>();
type Control = { fail: string | null; gate: (() => Promise<void>) | null };

const UNIQUE: Record<string, string[][]> = {
  students: [["id"], ["email"]], profiles: [["id"]],
  student_jornadas: [["student_id", "jornada_id"]], student_jornada_simulados: [["student_jornada_id", "jornada_simulado_id"]],
  simulado_event_participants: [["event_id", "student_id"]],
  hotmart_transactions: [["transaction_code"]], hotmart_access_links: [["hotmart_transaction_id"]], hotmart_webhook_events: [["external_event_id"]],
};
const DEFAULTS: Record<string, Row> = {
  hotmart_transactions: { processing_status: "received", access_email_attempt_count: 0, pending_email_attempt_count: 0 },
  simulado_event_participants: { access_status: "active", access_origin: "manual" }, student_jornadas: { access_origin: "manual", status: "active" },
};
const like = (pattern: string) => new RegExp(`^${pattern.replace(/\\(.)|([%_*])|([.+?^${}()|[\]\\])/g, (_all, literal, wildcard, special) => literal ? `\\${literal}` : wildcard ? (wildcard === "_" ? "." : ".*") : `\\${special}`)}$`, "i");

function database(tables: Tables, control: Control) {
  // Continua a numeração dos registros recebidos: um banco recarregado não repete identificadores.
  let sequence = Math.max(0, ...Object.values(tables).flat().map((row) => Number(/-(\d+)$/.exec(String(row.id))?.[1] ?? 0)));
  const from = (table: string) => {
    const rows = (tables[table] ??= []);
    const filters: Array<(row: Row) => boolean> = [];
    let op = "select"; let payload: any; let options: Row = {}; let columns = ""; let max = Infinity;
    const sorts: Array<[string, number]> = [];
    const where = (test: (row: Row) => boolean) => { filters.push(test); return query; };
    const error = (code: string) => ({ data: null, error: { code, message: `detalhe interno do banco: ${code} em ${table}` } });
    const execute = (): any => {
      if (control.fail === `${table}.${op}`) { control.fail = null; return error("XX000"); }
      let result = rows.filter((row) => filters.every((test) => test(row)));
      if (op === "insert" || op === "upsert") {
        result = [];
        const created: Row[] = [];
        for (const item of [payload].flat()) {
          const existing = op === "upsert" && rows.find((row) => String(options.onConflict).split(",").every((key) => row[key.trim()] === item[key.trim()]));
          if (existing) { if (!options.ignoreDuplicates) { Object.assign(existing, JSON.parse(JSON.stringify(item))); result.push(existing); } continue; }
          if ((UNIQUE[table] || []).some((keys) => [...rows, ...created].some((row) => keys.every((key) => item[key] !== undefined && row[key] === item[key])))) return error("23505");
          created.push({ id: `${table}-${++sequence}`, created_at: stamp(), updated_at: stamp(), ...DEFAULTS[table], ...JSON.parse(JSON.stringify(item)) });
        }
        rows.push(...created); result.push(...created);
      } else if (op === "update") {
        for (const row of result) Object.assign(row, JSON.parse(JSON.stringify(payload)), { updated_at: stamp() });
      } else if (op === "delete") {
        // Mesma proteção do banco: cronograma com tentativa não pode ser excluído.
        if (table === "student_jornada_simulados" && result.some((row) => (tables.simulado_attempts || []).some((attempt) => attempt.student_jornada_simulado_id === row.id))) return error("23503");
        if (table === "hotmart_access_links" && result.some((row) => (tables.hotmart_history || []).some((item) => item.access_link_id === row.id))) return error("23503");
        if (table === "student_jornadas" && result.some((row) => (tables.hotmart_access_links || []).some((item) => item.student_jornada_id === row.id))) return error("23503");
        for (const row of result) rows.splice(rows.indexOf(row), 1);
      }
      for (const [key, direction] of [...sorts].reverse()) result = [...result].sort((a, b) => (a[key] > b[key] ? direction : a[key] < b[key] ? -direction : 0));
      const joined = result.slice(0, max).map((row) => {
        const copy = { ...row };
        for (const [, name, key] of columns.matchAll(/(\w+):(\w+_id)\(/g)) copy[name] = (tables[name] || []).find((item) => item.id === row[key]) ?? null;
        return copy;
      });
      return { data: joined, error: null };
    };
    const one = async (required: boolean) => {
      await control.gate?.();
      const { data, error: failure } = execute();
      return failure ? { data: null, error: failure } : data.length > 1 || (required && !data.length) ? error("PGRST116") : { data: data[0] ?? null, error: null };
    };
    const query: any = {
      select: (value = "") => { columns = value; return query; },
      insert: (value: unknown) => { op = "insert"; payload = value; return query; }, update: (value: unknown) => { op = "update"; payload = value; return query; },
      upsert: (value: unknown, config: Row) => { op = "upsert"; payload = value; options = config; return query; }, delete: () => { op = "delete"; return query; },
      eq: (key: string, value: unknown) => where((row) => row[key] === value), neq: (key: string, value: unknown) => where((row) => row[key] !== value),
      is: (key: string, value: unknown) => where((row) => (row[key] ?? null) === value), in: (key: string, values: unknown[]) => where((row) => values.includes(row[key])),
      gt: (key: string, value: string) => where((row) => row[key] > value), lte: (key: string, value: string) => where((row) => row[key] <= value),
      like: (key: string, value: string) => where((row) => like(value).test(row[key])), ilike: (key: string, value: string) => where((row) => like(value).test(String(row[key]))),
      or: (expression: string) => where((row) => expression.split(",").some((part) => { const [key, operator, ...rest] = part.split("."); const value = rest.join(".").replaceAll('"', ""); return operator === "ilike" ? like(value).test(String(row[key])) : String(row[key] ?? "null") === value; })),
      order: (key: string, config?: Row) => { sorts.push([key, config?.ascending === false ? -1 : 1]); return query; }, limit: (value: number) => { max = value; return query; },
      single: () => one(true), maybeSingle: () => one(false),
      then: (resolve: (value: unknown) => void, reject: (reason: unknown) => void) => (control.gate?.() ?? Promise.resolve()).then(execute).then(resolve, reject),
    };
    return query;
  };
  const rpc = async (name: string, args: Row) => {
    await control.gate?.();
    if (name === "register_hotmart_webhook_event") {
      const events = (tables.hotmart_webhook_events ??= []);
      const found = events.find((row) => row.external_event_id === args.p_external_event_id);
      if (found) { found.delivery_count += 1; return { data: [{ event_id: found.id, delivery_count: found.delivery_count, is_first_delivery: false }], error: null }; }
      const row = { id: `evento-${++sequence}`, external_event_id: args.p_external_event_id, transaction_code: args.p_transaction_code, hotmart_event: args.p_hotmart_event, hotmart_creation_date: args.p_hotmart_creation_date, payload_sanitized: args.p_payload_sanitized, processing_status: "received", processed_at: null, delivery_count: 1 };
      events.push(row);
      return { data: [{ event_id: row.id, delivery_count: 1, is_first_delivery: true }], error: null };
    }
    const transaction = tables.hotmart_transactions?.find((row) => row.id === args.p_transaction_id);
    const type = args.p_email_type;
    if (name === "claim_hotmart_transaction_email" && transaction) {
      if (transaction[`${type}_email_sent_at`] || transaction[`${type}_email_claimed_at`]) return { data: [{ claimed: false }], error: null };
      transaction[`${type}_email_attempt_count`] += 1;
      transaction[`${type}_email_claimed_at`] = new Date().toISOString();
      return { data: [{ claimed: true, claimed_at: transaction[`${type}_email_claimed_at`] }], error: null };
    }
    if (name === "complete_hotmart_transaction_email" && transaction) {
      transaction[`${type}_email_claimed_at`] = null;
      if (args.p_success) transaction[`${type}_email_sent_at`] = new Date().toISOString();
      return { data: true, error: null };
    }
    return { data: null, error: null };
  };
  return { from, rpc };
}

function world(extra: Tables = {}) {
  const control = { fail: null as string | null, gate: null as Control["gate"], mailDown: false };
  const users: Row[] = [];
  const mails: Row[] = [];
  const background: Array<() => unknown> = [];
  const tables: Tables = {
    jornadas: ["j1", "j2"].map((id) => ({ id, title: `Preparatória ${id.toUpperCase()}`, status: "published", planned_simulados_count: 3, duration_days: 90, duration_months: 3, exam_date: null, release_mode: "schedule_and_previous" })),
    simulados: [1, 2, 3].map((n) => ({ id: `s${n}`, title: `Simulado ${n}` })),
    jornada_simulados: ["j1", "j2"].flatMap((jornada) => [1, 2, 3].map((n) => ({ id: `${jornada}-${n}`, jornada_id: jornada, simulado_id: `s${n}`, order_number: n }))),
    simulado_events: [{ id: "e1", name: "Evento Fictício", public_slug: "evento-x", status: "active", starts_at: date(-1), ends_at: date(5), simulado_id: null }],
    hotmart_product_mappings: [
      ...["j1", "j2"].map((id) => ({ id: `m-${id}`, hotmart_product_ucode: id, status: "active", destination_type: "jornada", jornada_id: id, event_id: null })),
      { id: "m-e1", hotmart_product_ucode: "e1", status: "active", destination_type: "event", jornada_id: null, event_id: "e1" },
    ],
    ...extra,
  };
  const db: any = database(tables, control);
  let userSequence = 0;
  db.auth = { admin: {
    createUser: async (input: Row) => { if (users.some((user) => user.email === input.email)) return { data: { user: null }, error: { message: "already been registered" } }; const user = { id: `u${++userSequence}`, email: input.email, password: input.password, user_metadata: {} }; users.push(user); return { data: { user }, error: null }; },
    getUserById: async (id: string) => ({ data: { user: users.find((user) => user.id === id) ?? null }, error: null }),
    updateUserById: async (id: string, change: Row) => { Object.assign(users.find((user) => user.id === id)!, change); return { data: {}, error: null }; },
    listUsers: async () => ({ data: { users, total: users.length }, error: null }), deleteUser: async (id: string) => { users.splice(users.findIndex((user) => user.id === id), 1); return { error: null }; },
  } };
  const silent = { logSecurityEvent: async () => {}, logSystemError: async () => {}, sanitizeLogMetadata: (value: unknown) => value ?? {}, logAdminAction: async () => {}, logActivity: async () => {}, logPasswordActivity: async () => {}, getRequestContext: () => ({}) };
  const NextResponse = class extends Response { static json(body: unknown, init?: ResponseInit) { return Object.assign(Response.json(body, init), { cookies: { set: () => {} } }); } };
  const stubs: Row = {
    "server-only": {}, "next/server": { NextResponse, after: (task: () => unknown) => { background.push(task); } }, "next/headers": { cookies: async () => ({ get: () => undefined }) },
    resend: { Resend: class { emails = { send: async (mail: Row, config?: Row) => { if (control.mailDown) return { error: new Error("provedor indisponível") }; if (!config?.idempotencyKey || !mails.some((sent) => sent.key === config.idempotencyKey)) mails.push({ ...mail, key: config?.idempotencyKey }); return { error: null }; } }; } },
    "lib/server/supabaseAdmin": { createSupabaseAdminClient: () => db }, "app/lib/server/supabaseAdmin": { createSupabaseAdminClient: () => db },
    "lib/server/authGuard": { requireAdmin: async () => ({ id: "admin", full_name: "Admin" }) }, "lib/server/publicAppUrl": { getPublicAppUrl: () => "https://exemplo.test" },
    "app/lib/server/hotmart/auth": { validateHotmartHottok: () => ({ ok: true }) },
    "app/lib/server/auditLogger": silent, "lib/logging/activity-log": silent, "lib/logging/error-log": silent, "lib/logging/security-log": silent, "app/lib/server/studentActivityLog": silent,
  };
  const cache = new Map<string, Row>();
  const load = (file: string): any => {
    const key = path.relative(process.cwd(), path.resolve(file)).replaceAll("\\", "/").replace(/\.tsx?$/, "");
    if (stubs[key]) return stubs[key];
    if (cache.has(key)) return cache.get(key);
    const exports = {};
    cache.set(key, exports);
    const code = compiled.get(file) ?? ts.transpileModule(fs.readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
    compiled.set(file, code);
    new Function("require", "exports", "process", "setTimeout", code)((name: string) => {
      if (stubs[name]) return stubs[name];
      if (!name.startsWith(".") && !name.startsWith("@/")) return nodeRequire(name);
      const target = name.startsWith("@/") ? path.resolve(name.slice(2)) : path.resolve(path.dirname(file), name);
      return load([".ts", ".tsx"].map((extension) => target + extension).find((candidate) => fs.existsSync(candidate))!);
    }, exports, { env: { RESEND_API_KEY: "ficticia", REGISTRATION_TOKEN_SECRET: "segredo-ficticio" } }, (task: () => void, delay: number) => (control.gate ? setImmediate(task) : setTimeout(task, delay)));
    return exports;
  };
  const call = async (file: string, body: unknown, params: Row = {}) => {
    const response = await load(file).POST(new Request("https://exemplo.test/api", { method: "POST", body: JSON.stringify(body) }), { params: Promise.resolve(params) });
    const result = { status: response.status as number, body: await response.json() };
    while (background.length) await background.shift()!();
    return result;
  };
  let eventSequence = 0;
  const hook = (event: string, input: Row = {}) => call("app/api/webhooks/hotmart/route.ts", {
    id: input.id ?? `w${++eventSequence}`, event: `PURCHASE_${event}`, version: "2.0.0", creation_date: input.at ?? Date.now() + ++eventSequence,
    data: { product: { id: 1, ucode: input.product ?? "j1", name: "Produto Fictício" }, buyer: { name: "Pessoa Fictícia", email: input.email ?? EMAIL }, purchase: { transaction: input.tx ?? "T1", status: event, approved_date: input.approved ?? Date.now(), price: { value: 1, currency_code: "BRL" }, ...input.purchase } },
  });
  const transaction = (code = "T1") => tables.hotmart_transactions.find((row) => row.transaction_code === code)!;
  return {
    tables, users, mails, control, load, call, hook, transaction, db,
    reprocess: (code = "T1") => call("app/api/admin/hotmart/transactions/[id]/actions/route.ts", { action: "reprocess" }, { id: transaction(code).id }),
    enroll: (student: string, jornada = "j1") => call("app/api/admin/jornadas/[id]/students/route.ts", { student_id: student }, { id: jornada }),
    resend: (student: string) => call("app/api/admin/students/[id]/resend-jornada-email/route.ts", { jornada_id: "j1" }, { id: student }),
    define: (mail: Row) => call("app/api/auth/first-access/route.ts", { token: /token=([a-f0-9]{64})/.exec(mail.text)?.[1], password: SENHA, confirmPassword: SENHA }),
    person(input: { email?: string; status?: string; must?: boolean; role?: string; student?: boolean; active?: boolean } = {}) {
      const id = `u${++userSequence}`;
      const email = input.email ?? EMAIL;
      const status = input.status ?? "active";
      users.push({ id, email, password: "original", user_metadata: {} });
      (tables.profiles ??= []).push({ id, full_name: "Pessoa Fictícia", role: input.role ?? "student", is_active: input.active ?? status === "active", must_change_password: Boolean(input.must) });
      if (input.role === "professor") (tables.professors ??= []).push({ id, status: "active" });
      if (input.student !== false) (tables.students ??= []).push({ id, name: "Pessoa Fictícia", email, status, approved_at: status === "pending" ? null : date(-10) });
      return id;
    },
    schedule: (enrollment: string) => (tables.student_jornada_simulados || []).filter((row) => row.student_jornada_id === enrollment).sort((a, b) => a.order_number - b.order_number),
  };
}

test.describe("F1 — identidade da compra", () => {
  for (const [buyer, other] of [["maria_silva@example.com", "maria.silva@example.com"], ["ana%b@example.com", "ana.x.b@example.com"], ["jo*o@example.com", "joao@example.com"]]) {
    test(`${buyer} nunca alcança a conta ${other}`, async () => {
      const w = world();
      const victim = w.person({ email: other, must: true });
      await w.hook("APPROVED", { email: buyer });
      const owner = w.users.find((user) => user.email === buyer)!;
      expect(owner.id).not.toBe(victim);
      expect(w.tables.student_jornadas.map((row) => row.student_id)).toEqual([owner.id]);
      expect(w.tables.student_registration_confirmations.map((row) => row.user_id)).toEqual([owner.id]);
      expect(w.mails.map((mail) => mail.to)).toEqual([buyer]);
      expect((await w.define(w.mails[0])).status).toBe(200);
      expect(w.users.find((user) => user.id === victim)!.password).toBe("original");
    });
  }

  test("maiúsculas e espaços continuam sendo a mesma pessoa", async () => {
    const w = world();
    const id = w.person();
    await w.hook("APPROVED", { email: "  ALUNO@Example.com " });
    expect(w.tables.students).toHaveLength(1);
    expect(w.tables.student_jornadas[0].student_id).toBe(id);
  });

  test("compra já ligada a uma conta com outro e-mail vira pendência, sem acesso, link ou mensagem", async () => {
    const w = world();
    const id = w.person({ must: true });
    w.tables.hotmart_product_mappings[0].status = "inactive";
    await w.hook("APPROVED");
    w.mails.length = 0;
    w.tables.hotmart_product_mappings[0].status = "active";
    Object.assign(w.transaction(), { student_id: id, buyer_email: "corrigido@example.com" });
    expect((await w.reprocess()).body.processing_status).toBe("processing_error");
    expect(w.transaction().processing_error_code).toBe("IDENTITY_REQUIRES_REVIEW");
    expect(w.tables.student_jornadas || []).toHaveLength(0);
    expect(w.mails).toHaveLength(0);
  });
});

test.describe("F4 e F6 — situação financeira", () => {
  for (const event of ["CANCELED", "DELAYED", "REFUNDED", "CHARGEBACK"]) {
    test(`${event} sem aprovação: nenhum e-mail, conta ou acesso, nem ao reprocessar`, async () => {
      const w = world();
      await w.hook(event);
      await w.reprocess();
      expect(w.mails).toHaveLength(0);
      expect(w.users).toHaveLength(0);
      expect(w.tables.student_jornadas || []).toHaveLength(0);
    });
  }

  for (const event of ["CANCELED", "REFUNDED", "CHARGEBACK"]) {
    test(`aprovação antiga que chega depois de ${event} não concede nem sobrescreve`, async () => {
      const w = world();
      w.person();
      await w.hook(event, { at: Date.now() });
      await w.hook("APPROVED", { at: Date.now() - DAY });
      await w.reprocess();
      expect(w.tables.student_jornadas || []).toHaveLength(0);
      expect(w.transaction().purchase_status).toBe(event);
      expect(w.mails).toHaveLength(0);
    });
  }

  test("aprovação posterior ao atraso concede; atraso antigo não pausa quem já pagou", async () => {
    const w = world();
    w.person();
    const now = Date.now();
    await w.hook("DELAYED", { at: now - 2 * DAY });
    await w.hook("APPROVED", { at: now });
    await w.hook("DELAYED", { at: now - DAY });
    expect(w.tables.student_jornadas[0].status).toBe("active");
    expect(w.transaction()).toMatchObject({ processing_status: "processed", purchase_status: "APPROVED" });
  });

  test("atraso suspende e o pagamento posterior regulariza, sem segundo e-mail", async () => {
    const w = world();
    w.person();
    await w.hook("APPROVED");
    await w.hook("DELAYED");
    expect(w.tables.student_jornadas[0].status).toBe("paused");
    await w.hook("APPROVED");
    expect(w.tables.student_jornadas[0].status).toBe("active");
    expect(w.mails).toHaveLength(1);
  });

  test("sem como ordenar as notificações, a compra fica para decisão do Admin", async () => {
    const w = world();
    w.person();
    const at = Date.now();
    await w.hook("CANCELED", { at });
    await w.hook("APPROVED", { at });
    expect(w.transaction()).toMatchObject({ processing_status: "processing_error", processing_error_code: "FINANCIAL_STATE_REQUIRES_REVIEW" });
    expect(w.tables.student_jornadas || []).toHaveLength(0);
  });

  test("reembolso simultâneo à aprovação nunca termina com acesso ativo", async () => {
    const w = world();
    w.person();
    await Promise.all([w.hook("APPROVED", { at: Date.now() - DAY }), w.hook("REFUNDED", { at: Date.now() })]);
    expect((w.tables.student_jornadas || []).filter((row) => row.status === "active")).toHaveLength(0);
    expect(w.transaction().processing_status).toBe("blocked_financial");
  });

  test("“Recebemos sua compra” só para compra aprovada com liberação pendente, uma única vez", async () => {
    const w = world();
    w.person();
    w.tables.hotmart_product_mappings = [];
    await w.hook("APPROVED");
    await w.hook("COMPLETE");
    expect(w.mails.map((mail) => mail.subject)).toEqual(["Recebemos sua compra"]);
  });
});

test.describe("F7 e F8 — retomada de falhas", () => {
  for (const fail of ["hotmart_transactions.upsert", "student_jornadas.insert", "jornada_simulados.select", "student_jornada_simulados.upsert", "hotmart_access_links.insert", "hotmart_history.insert", "profiles.update", "hotmart_webhook_events.update"]) {
    test(`falha em ${fail}: erro explícito e recuperação completa no reenvio`, async () => {
      const w = world();
      w.control.fail = fail;
      const first = await w.hook("APPROVED", { id: "w" });
      expect(first).toMatchObject({ status: 500, body: { ok: false } });
      expect(w.mails).toHaveLength(0);
      expect((await w.hook("APPROVED", { id: "w" })).status).toBe(200);
      expect(w.users).toHaveLength(1);
      expect(w.tables.student_jornadas).toHaveLength(1);
      expect(w.schedule(w.tables.student_jornadas[0].id).map((row) => row.status)).toEqual(["available", "locked", "locked"]);
      expect(w.tables.hotmart_access_links).toHaveLength(1);
      expect(w.tables.profiles[0]).toMatchObject({ is_active: true, must_change_password: true });
      expect(w.mails).toHaveLength(1);
      // Concluída: novas entregas não processam nem comunicam outra vez.
      expect((await w.hook("APPROVED", { id: "w" })).body.duplicate).toBe(true);
      expect(w.mails).toHaveLength(1);
    });
  }

  test("inscrição em Evento interrompida também é retomada", async () => {
    const w = world();
    w.person();
    w.control.fail = "hotmart_access_links.insert";
    expect((await w.hook("APPROVED", { id: "w", product: "e1" })).status).toBe(500);
    expect((await w.hook("APPROVED", { id: "w", product: "e1" })).body.processing_status).toBe("processed");
    expect(w.tables.simulado_event_participants).toHaveLength(1);
    expect(w.mails.map((mail) => mail.subject)).toEqual(["Inscrição confirmada — Evento Fictício"]);
  });

  for (const fail of ["student_jornadas.update", "hotmart_access_links.update"]) {
    test(`reembolso com falha em ${fail} não é dado como concluído e termina no reenvio`, async () => {
      const w = world();
      w.person();
      await w.hook("APPROVED");
      w.control.fail = fail;
      expect((await w.hook("REFUNDED", { id: "r" })).status).toBe(500);
      expect((await w.hook("REFUNDED", { id: "r" })).status).toBe(200);
      expect(w.tables.student_jornadas[0].status).toBe("cancelled");
      expect(w.tables.hotmart_access_links[0].access_state).toBe("cancelled");
    });
  }

  test("reembolso alcança a matrícula de uma concessão interrompida antes do vínculo", async () => {
    const w = world();
    w.person();
    w.control.fail = "hotmart_access_links.insert";
    await w.hook("APPROVED");
    await w.hook("REFUNDED");
    expect(w.tables.student_jornadas[0].status).toBe("cancelled");
  });

  test("entregas simultâneas: uma só concede; a outra pede novo envio", async () => {
    const w = world();
    w.person();
    const results = await Promise.all([1, 2, 3].map(() => w.hook("APPROVED", { id: "w" })));
    expect(results.filter((result) => result.body.processing_status === "processed")).toHaveLength(1);
    expect(results.every((result) => [200, 503].includes(result.status))).toBe(true);
    expect(w.tables.student_jornadas).toHaveLength(1);
    expect(w.mails).toHaveLength(1);
  });

  test("processamento em andamento não é tomado; abandonado há mais de 10 minutos é retomado", async () => {
    const w = world();
    w.person();
    const args = { p_external_event_id: "w", p_transaction_code: "T1", p_hotmart_event: "PURCHASE_APPROVED", p_hotmart_creation_date: date(0) };
    await w.db.rpc("register_hotmart_webhook_event", args);
    Object.assign(w.tables.hotmart_webhook_events[0], { processing_status: "processing", processed_at: date(0) });
    expect((await w.hook("APPROVED", { id: "w" })).status).toBe(503);
    w.tables.hotmart_webhook_events[0].processed_at = new Date(Date.now() - 11 * 60_000).toISOString();
    expect((await w.hook("APPROVED", { id: "w" })).body.processing_status).toBe("processed");
  });

  test("falha só no e-mail não desfaz a matrícula e pode ser recuperada", async () => {
    const w = world();
    w.person();
    w.control.mailDown = true;
    expect((await w.hook("APPROVED")).status).toBe(200);
    expect(w.tables.student_jornadas[0].status).toBe("active");
    w.control.mailDown = false;
    await w.call("app/api/admin/hotmart/recover-emails/route.ts", {});
    expect(w.mails).toHaveLength(1);
  });

  test("matrícula administrativa sem cronograma é desfeita, sem expor o erro do banco", async () => {
    const w = world();
    const id = w.person();
    w.control.fail = "student_jornada_simulados.insert";
    const result = await w.enroll(id);
    expect(result.status).toBe(500);
    expect(result.body.message).not.toContain("detalhe interno");
    expect(w.tables.student_jornadas).toHaveLength(0);
    expect(w.mails).toHaveLength(0);
    expect((await w.enroll(id)).status).toBe(201);
  });
});

test("F9 — rematrícula preserva tentativas e recria o restante do cronograma", async () => {
  const w = world();
  const id = w.person();
  await w.enroll(id);
  const enrollment = w.tables.student_jornadas[0];
  const [first, second] = w.schedule(enrollment.id);
  Object.assign(w.tables.student_jornada_simulados.find((row) => row.id === first.id)!, { status: "completed", completed_at: date(-1) });
  w.tables.simulado_attempts = [{ id: "a1", student_id: id, student_jornada_simulado_id: first.id, status: "completed" }];
  w.tables.simulado_results = [{ id: "r1", attempt_id: "a1", percentage: 80 }];
  const protectedRows = JSON.stringify([w.schedule(enrollment.id)[0], w.tables.simulado_attempts, w.tables.simulado_results]);
  enrollment.status = "cancelled";
  w.mails.length = 0;
  expect((await w.enroll(id)).status).toBe(201);
  const schedule = w.schedule(enrollment.id);
  expect(JSON.stringify([schedule[0], w.tables.simulado_attempts, w.tables.simulado_results])).toBe(protectedRows);
  expect(schedule.map((row) => row.status)).toEqual(["completed", "locked", "locked"]);
  expect(schedule[1].id).not.toBe(second.id);
  expect(w.tables.student_jornadas).toHaveLength(1);
  expect(w.tables.student_jornadas[0].status).toBe("active");
  expect(w.mails[0].text).toContain("Próximo Simulado: Simulado 2 — previsto para");
  expect(w.mails[0].text).not.toContain("já disponível");
});

test.describe("F10 — contas restritas", () => {
  for (const status of ["blocked", "inactive"]) {
    test(`${status}: compra registra o direito e a pendência, sem e-mail e sem mudar a conta; regularizada, o reprocessamento avisa`, async () => {
      const w = world();
      const id = w.person({ status });
      await w.hook("APPROVED");
      expect(w.mails).toHaveLength(0);
      expect(w.tables.students[0].status).toBe(status);
      expect(w.tables.profiles[0].is_active).toBe(false);
      expect(w.transaction()).toMatchObject({ processing_status: "processed", processing_error_code: "ACCOUNT_RESTRICTED" });
      expect((await w.reprocess()).body.ok).toBe(true);
      expect(w.mails).toHaveLength(0);
      w.tables.students[0].status = "active";
      w.tables.profiles.find((row) => row.id === id)!.is_active = true;
      await w.reprocess();
      await w.reprocess();
      expect(w.mails).toHaveLength(1);
      expect(w.transaction().processing_error_code).toBeNull();
    });
  }

  test("Admin matricula conta bloqueada: matrícula criada, conta intacta, nenhum e-mail e aviso claro", async () => {
    const w = world();
    const id = w.person({ status: "blocked" });
    const result = await w.enroll(id);
    expect(result.status).toBe(201);
    expect(result.body.message).toContain("nenhum e-mail foi enviado");
    expect(w.tables.students[0].status).toBe("blocked");
    expect((await w.resend(id)).status).toBe(409);
    expect(w.mails).toHaveLength(0);
  });

  test("exceções documentadas: Admin reativa inativo e aprova pendente ao matricular", async () => {
    for (const status of ["inactive", "pending"]) {
      const w = world();
      const id = w.person({ status, must: status === "pending" });
      // A integridade exigida na aprovação confere o cadastro de autenticação.
      expect((await w.enroll(id)).status).toBe(201);
      expect(w.tables.students[0].status).toBe("active");
      expect(w.mails).toHaveLength(1);
      if (status === "pending") expect(w.mails[0].text).toContain("Seu cadastro no EstudoTOP Simulados foi aprovado.");
    }
  });
});

test.describe("F11 e comunicação das Jornadas", () => {
  test("sem senha própria: link real e único; reenvio reutiliza o mesmo link e a senha definida o encerra", async () => {
    const w = world();
    const id = w.person({ must: true });
    await w.enroll(id);
    await w.resend(id);
    expect(w.mails).toHaveLength(2);
    const token = (mail: Row) => /token=([a-f0-9]{64})/.exec(mail.text)?.[1];
    expect(token(w.mails[0])).toBe(token(w.mails[1]));
    expect(w.tables.student_registration_confirmations).toHaveLength(1);
    expect(w.mails[0]).toMatchObject({ subject: "Matrícula confirmada — Preparatória J1", to: EMAIL });
    for (const body of [w.mails[0].html, w.mails[0].text]) {
      expect(body).toContain("DEFINIR MINHA SENHA");
      expect(body).toContain("(horário de Brasília)");
      expect(body).toContain("sua matrícula continua confirmada");
      expect(body).not.toMatch(/senha temporária|ACESSAR ESTUDOTOP/i);
    }
    expect((await w.define(w.mails[0])).status).toBe(200);
    expect((await w.define(w.mails[0])).status).toBe(400);
  });

  test("link válido anterior não é invalidado; senha já definida por outro caminho não pode ser trocada pelo link", async () => {
    const w = world();
    const id = w.person({ must: true });
    w.tables.student_registration_confirmations = [{ id: "anterior", purpose: "first_access", user_id: id, token_hash: "x", used_at: null, expires_at: date(1), metadata: {} }];
    await w.enroll(id);
    expect(w.tables.student_registration_confirmations[0].used_at).toBeNull();
    w.tables.profiles[0].must_change_password = false;
    expect((await w.define(w.mails[0])).status).toBe(400);
    expect(w.users[0].password).toBe("original");
  });

  test("com senha: orienta o login, sem link, com dados reais da matrícula", async () => {
    const w = world();
    const id = w.person();
    await w.enroll(id);
    const { html, text } = w.mails[0];
    expect(text).toContain("Você acaba de ser matriculado na Jornada Preparatória J1.");
    for (const body of [html, text]) {
      expect(body).toContain("Você já possui uma conta no EstudoTOP Simulados. Portanto, não precisa realizar um novo cadastro nem criar outra senha.");
      expect(body).toContain("ACESSAR ESTUDOTOP SIMULADOS");
      expect(body).toContain("Minhas Jornadas");
      expect(body).toContain("Simulado 1 — já disponível");
      expect(body).not.toContain("primeiro-acesso");
      expect(body).not.toContain("Hotmart");
    }
    expect(w.tables.student_registration_confirmations || []).toHaveLength(0);
  });

  test("Hotmart usa o mesmo modelo e identifica o produto comprado", async () => {
    const w = world();
    await w.hook("APPROVED");
    expect(w.mails[0].subject).toBe("Matrícula confirmada — Preparatória J1");
    expect(w.mails[0].text).toContain("Sua matrícula corresponde à compra de Produto Fictício, realizada pela Hotmart. O acesso aos Simulados acontece pelo EstudoTOP Simulados.");
    expect(w.mails[0].text).toContain("DEFINIR MINHA SENHA");
  });

  test("texto de liberação acompanha a modalidade e títulos são escapados", async () => {
    for (const [mode, expected] of [["schedule_only", "na data prevista no cronograma."], ["schedule_and_previous", "desde que o anterior já tenha sido concluído. Você"], ["schedule_and_previous_full_release", "Na data do último Simulado"]]) {
      const w = world();
      Object.assign(w.tables.jornadas[0], { release_mode: mode, title: "Jornada <b>X</b>" });
      await w.enroll(w.person());
      expect(w.mails[0].text).toContain(expected);
      expect(w.mails[0].text).toContain("matriculado na Jornada <b>X</b>.");
      expect(w.mails[0].html).not.toContain("<b>X</b>");
    }
  });
});

test.describe("F12 — professor que compra", () => {
  for (const product of ["j1", "e1"]) {
    test(`${product}: vira aluno na mesma identidade, com papel, senha e permissões intactos`, async () => {
      const w = world();
      const id = w.person({ role: "professor", student: false });
      expect((await w.hook("APPROVED", { product })).body.processing_status).toBe("processed");
      expect(w.users).toHaveLength(1);
      expect(w.users[0].password).toBe("original");
      expect(w.tables.profiles[0]).toMatchObject({ role: "professor", is_active: true, must_change_password: false });
      expect(w.tables.students[0]).toMatchObject({ id, status: "active", origin: "Hotmart" });
      expect(w.mails[0].text).not.toContain("primeiro-acesso");
    });
  }

  for (const [name, input] of [["Admin", { role: "admin", student: false }], ["professor inativo", { role: "professor", student: false, active: false }]] as const) {
    test(`${name}: nada é alterado e a compra vira pendência`, async () => {
      const w = world();
      w.person(input);
      const before = JSON.stringify([w.users, w.tables.profiles]);
      await w.hook("APPROVED");
      expect(JSON.stringify([w.users, w.tables.profiles])).toBe(before);
      expect(w.transaction()).toMatchObject({ processing_status: "processing_error", processing_error_code: "ACCOUNT_NOT_ELIGIBLE" });
      expect(w.mails).toHaveLength(0);
    });
  }
});

test.describe("F14 — confirmação no reprocessamento", () => {
  test("concessão pelo reprocessamento confirma uma vez; repetir não reenvia", async () => {
    const w = world();
    w.person();
    w.tables.hotmart_product_mappings[0].status = "inactive";
    await w.hook("APPROVED");
    w.mails.length = 0;
    w.tables.hotmart_product_mappings[0].status = "active";
    await w.reprocess();
    await w.reprocess();
    await w.hook("COMPLETE");
    expect(w.mails.map((mail) => mail.subject)).toEqual(["Matrícula confirmada — Preparatória J1"]);
  });

  test("importação com e-mail desmarcado continua sem e-mail em todos os caminhos posteriores", async () => {
    const w = world();
    const { importHotmartHistoricalSale } = w.load("app/lib/server/hotmart/buyerReconciliation.ts");
    const sale = { transaction: "T1", status: "APPROVED", buyerEmail: EMAIL, buyerName: "Pessoa Fictícia", productName: "Produto Fictício", approvedAt: date(-1), orderedAt: date(-1), currency: "BRL", amount: 1, paymentType: "PIX", installments: 1 };
    const result = await importHotmartHistoricalSale(w.db, { sale, mapping: { ...w.tables.hotmart_product_mappings[0], hotmart_product_name: "Produto Fictício", jornadas: w.tables.jornadas[0] }, productId: 1, adminId: "admin", sendAccessEmail: false });
    expect(result).toMatchObject({ outcome: "inserted", emailSent: false });
    await w.reprocess();
    await w.hook("COMPLETE");
    await w.call("app/api/admin/hotmart/recover-emails/route.ts", {});
    expect(w.mails).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// Etapa 2 — direitos independentes, recompra, parcelamento e autoridade do Admin
// ---------------------------------------------------------------------------

type World = ReturnType<typeof world>;
const dayOf = (offset: number) => date(offset).slice(0, 10);
const enrollmentOf = (w: World) => w.tables.student_jornadas[0];
const linkOf = (w: World, code: string) => w.tables.hotmart_access_links.find((row) => row.hotmart_transaction_id === w.transaction(code).id)!;
const historyOf = (w: World, action: string) => (w.tables.hotmart_history || []).filter((row) => row.action === action);

async function manage(w: World, student: string, body: Row) {
  const { PATCH } = w.load("app/api/admin/jornadas/[id]/students/[studentId]/route.ts");
  const response = await PATCH(new Request("https://exemplo.test/api", { method: "PATCH", body: JSON.stringify(body) }), { params: Promise.resolve({ id: "j1", studentId: student }) });
  return { status: response.status as number, body: await response.json() };
}
const panel = (w: World, code: string, action: string, extra: Row = {}) => w.call("app/api/admin/hotmart/transactions/[id]/actions/route.ts", { action, ...extra }, { id: w.transaction(code).id });

/** Aluno com três Simulados: um concluído com tentativa, um liberado e um bloqueado. */
function withProgress(w: World, student: string) {
  const [first, second] = w.schedule(enrollmentOf(w).id);
  const at = (id: string) => w.tables.student_jornada_simulados.find((row) => row.id === id)!;
  Object.assign(at(first.id), { status: "completed", completed_at: date(-30) });
  Object.assign(at(second.id), { status: "available", released_at: date(-20) });
  w.tables.simulado_attempts = [{ id: "a1", student_id: student, student_jornada_simulado_id: first.id, status: "completed", counts_toward_limit: true }];
  w.tables.simulado_results = [{ id: "r1", attempt_id: "a1", percentage: 80 }];
  w.tables.simulado_feedbacks = [{ id: "f1", attempt_id: "a1", rating: 5 }];
  w.tables.topcoin_earnings = [{ id: "c1", attempt_id: "a1", amount: 10 }];
  return () => JSON.stringify([w.schedule(enrollmentOf(w).id).slice(0, 2).map((row) => [row.id, row.status, row.completed_at, row.released_at, row.scheduled_release_at]), w.tables.simulado_attempts, w.tables.simulado_results, w.tables.simulado_feedbacks, w.tables.topcoin_earnings]);
}
/** Leva a contratação para o passado, como se a compra tivesse ocorrido há `days` dias. */
function age(w: World, code: string, days: number) {
  Object.assign(enrollmentOf(w), { started_at: dayOf(-days), expires_at: dayOf(90 - days) });
  Object.assign(linkOf(w, code), { access_started_at: date(-days), access_expires_at: date(90 - days) });
  w.transaction(code).purchase_approved_at = date(-days);
}

test.describe("Grupo A — múltiplas origens de acesso", () => {
  for (const event of ["REFUNDED", "CHARGEBACK", "CANCELED"]) {
    test(`cenário A, ${event}: sem outro direito, o acesso é encerrado e o histórico permanece`, async () => {
      const w = world();
      const id = w.person();
      await w.hook("APPROVED");
      const progress = withProgress(w, id);
      const before = progress();
      await w.hook(event);
      expect(enrollmentOf(w).status).toBe("cancelled");
      expect(linkOf(w, "T1").access_state).toBe("cancelled");
      expect(progress()).toBe(before);
    });
  }

  test("cenário B: concessão administrativa sobrevive ao reembolso com prazo, início e liberações originais", async () => {
    const w = world();
    const id = w.person();
    await w.enroll(id);
    Object.assign(enrollmentOf(w), { started_at: dayOf(-10), expires_at: dayOf(40) });
    const progress = withProgress(w, id);
    const before = [progress(), w.schedule(enrollmentOf(w).id)[2].scheduled_release_at];
    await w.hook("APPROVED");
    // A compra acrescenta um direito mais longo, sem trocar a origem nem o início.
    expect(enrollmentOf(w)).toMatchObject({ status: "active", access_origin: "manual", started_at: dayOf(-10), expires_at: linkOf(w, "T1").access_expires_at.slice(0, 10) });
    await w.hook("REFUNDED");
    expect(enrollmentOf(w)).toMatchObject({ status: "active", access_origin: "manual", started_at: dayOf(-10), expires_at: dayOf(40), commercial_block_reason: null });
    expect(linkOf(w, "T1")).toMatchObject({ access_state: "cancelled", block_reason: "hotmart_refund" });
    expect([progress(), w.schedule(enrollmentOf(w).id)[2].scheduled_release_at]).toEqual(before);
  });

  test("compra nunca encurta o prazo administrativo; dias somados pelo Admin permanecem após o reembolso", async () => {
    const w = world();
    const id = w.person();
    await w.enroll(id);
    enrollmentOf(w).expires_at = dayOf(200);
    await w.hook("APPROVED");
    expect(enrollmentOf(w).expires_at).toBe(dayOf(200));
    expect((await manage(w, id, { action: "add_days", days: 10 })).status).toBe(200);
    expect(enrollmentOf(w).expires_at).toBe(dayOf(210));
    await w.hook("REFUNDED");
    expect(enrollmentOf(w)).toMatchObject({ status: "active", expires_at: dayOf(210) });
  });

  test("direito administrativo vencido não mantém o acesso depois do reembolso", async () => {
    const w = world();
    const id = w.person();
    await w.enroll(id);
    Object.assign(enrollmentOf(w), { started_at: dayOf(-10), expires_at: dayOf(5) });
    await w.hook("APPROVED");
    historyOf(w, "admin_right_recorded")[0].new_data.expires_at = dayOf(-1);
    await w.hook("REFUNDED");
    expect(enrollmentOf(w)).toMatchObject({ status: "cancelled", commercial_block_reason: "hotmart_refund" });
  });

  test("cenário C: reembolso de uma contratação preserva a outra e o prazo dela", async () => {
    for (const refunded of ["T1", "T2"]) {
      const w = world();
      w.person();
      await w.hook("APPROVED", { tx: "T1" });
      await w.hook("APPROVED", { tx: "T2" });
      expect(w.transaction("T2").processing_status).toBe("pending_duplicate_purchase");
      // Extensão autorizada pelo Admin: segunda contratação com direito próprio.
      const end = enrollmentOf(w).expires_at;
      w.tables.hotmart_access_links.push({ ...linkOf(w, "T1"), id: "link-2", hotmart_transaction_id: w.transaction("T2").id, access_expires_at: date(180) });
      Object.assign(w.transaction("T2"), { processing_status: "resolved" });
      enrollmentOf(w).expires_at = dayOf(180);
      await w.hook("REFUNDED", { tx: refunded });
      expect(enrollmentOf(w)).toMatchObject({ status: "active", expires_at: refunded === "T1" ? dayOf(180) : end });
      await w.hook("REFUNDED", { tx: refunded === "T1" ? "T2" : "T1" });
      expect(enrollmentOf(w).status).toBe("cancelled");
    }
  });

  for (const source of ["public_link", "registration", "admin"]) {
    test(`cenário D: inscrição (${source}) em Evento continua após compra, atraso e reembolso`, async () => {
      const w = world();
      const id = w.person();
      w.tables.simulado_event_participants = [{ id: "p1", event_id: "e1", student_id: id, source, access_status: "active", access_origin: "manual", commercial_block_reason: null, updated_at: date(-1) }];
      await w.hook("APPROVED", { product: "e1" });
      expect(w.transaction().processing_status).toBe("processed");
      await w.hook("DELAYED", { product: "e1" });
      expect(w.tables.simulado_event_participants[0].access_status).toBe("active");
      await w.hook("REFUNDED", { product: "e1" });
      expect(w.tables.simulado_event_participants).toHaveLength(1);
      expect(w.tables.simulado_event_participants[0]).toMatchObject({ source, access_status: "active", access_origin: "manual", commercial_block_reason: null });
    });
  }

  test("participação criada só pela compra é encerrada com o reembolso", async () => {
    const w = world();
    w.person();
    await w.hook("APPROVED", { product: "e1" });
    await w.hook("REFUNDED", { product: "e1" });
    expect(w.tables.simulado_event_participants[0]).toMatchObject({ access_status: "cancelled", commercial_block_reason: "hotmart_refund" });
  });

  test("cenário E: reembolso de um produto não afeta os demais destinos", async () => {
    const w = world();
    w.person();
    await w.hook("APPROVED", { tx: "T1", product: "j1" });
    await w.hook("APPROVED", { tx: "T2", product: "j2" });
    await w.hook("APPROVED", { tx: "T3", product: "e1" });
    await w.hook("REFUNDED", { tx: "T1", product: "j1" });
    expect(w.tables.student_jornadas.map((row) => [row.jornada_id, row.status])).toEqual([["j1", "cancelled"], ["j2", "active"]]);
    expect(w.tables.simulado_event_participants[0].access_status).toBe("active");
  });

  test("matrícula convertida antes desta versão: a atribuição registrada comprova o direito administrativo", async () => {
    for (const proven of [true, false]) {
      const w = world();
      const id = w.person();
      await w.hook("APPROVED");
      const converted = historyOf(w, "jornada_access_granted")[0];
      converted.action = "manual_access_converted_to_hotmart";
      if (proven) w.tables.student_activity_log = [{ student_id: id, event_type: "jornada_assigned", created_at: date(-5), details: { jornada_id: "j1", started_at: dayOf(-5), expires_at: dayOf(85) } }];
      await w.hook("REFUNDED");
      expect(enrollmentOf(w)).toMatchObject(proven ? { status: "active", access_origin: "manual", expires_at: dayOf(85) } : { status: "cancelled" });
      expect(w.transaction().processing_error_code ?? null).toBe(proven ? null : "PREVIOUS_ACCESS_REQUIRES_REVIEW");
    }
  });

  test("falha entre o registro do prazo, o vínculo e a matrícula: o reenvio conclui sem perder o direito anterior", async () => {
    for (const fail of ["hotmart_history.insert", "hotmart_access_links.insert", "student_jornadas.update"]) {
      const w = world();
      const id = w.person();
      await w.enroll(id);
      enrollmentOf(w).expires_at = dayOf(40);
      w.control.fail = fail;
      expect((await w.hook("APPROVED", { id: "w" })).status).toBe(500);
      expect((await w.hook("APPROVED", { id: "w" })).body.processing_status).toBe("processed");
      expect(w.tables.hotmart_access_links).toHaveLength(1);
      expect(enrollmentOf(w).expires_at).toBe(linkOf(w, "T1").access_expires_at.slice(0, 10));
      await w.hook("REFUNDED");
      expect(enrollmentOf(w)).toMatchObject({ status: "active", expires_at: dayOf(40) });
    }
  });
});

test.describe("Grupo B — recompra e renovação", () => {
  test("recompra de Jornada vigente: nada muda, fica para análise e nenhum e-mail anuncia renovação", async () => {
    const w = world();
    const id = w.person();
    await w.hook("APPROVED", { tx: "T1" });
    const progress = withProgress(w, id);
    const before = [JSON.stringify(enrollmentOf(w)), progress()];
    await w.hook("APPROVED", { tx: "T2" });
    expect([JSON.stringify(enrollmentOf(w)), progress()]).toEqual(before);
    expect(w.transaction("T2").processing_status).toBe("pending_duplicate_purchase");
    expect(w.tables.hotmart_access_links).toHaveLength(1);
    expect(w.mails.map((mail) => mail.subject).join()).not.toContain("renovada");
  });

  for (const cause of ["vencida", "reembolsada"]) {
    test(`Jornada ${cause}: nova compra renova a mesma matrícula, preserva o progresso e avisa uma vez`, async () => {
      const w = world();
      const id = w.person();
      await w.hook("APPROVED", { tx: "T1" });
      const progress = withProgress(w, id);
      const before = progress();
      if (cause === "vencida") age(w, "T1", 100);
      else await w.hook("REFUNDED", { tx: "T1" });
      w.mails.length = 0;
      await w.hook("APPROVED", { tx: "T2", id: "renova" });
      const state = () => ["id", "status", "access_origin", "started_at", "expires_at", "commercial_block_reason"].map((key) => enrollmentOf(w)[key]);
      const renewed = state();
      expect(w.tables.student_jornadas).toHaveLength(1);
      expect(enrollmentOf(w)).toMatchObject({ status: "active", access_origin: "hotmart", commercial_block_reason: null, started_at: linkOf(w, "T2").access_started_at.slice(0, 10), expires_at: linkOf(w, "T2").access_expires_at.slice(0, 10) });
      expect(progress()).toBe(before);
      expect(w.schedule(enrollmentOf(w).id)[2].status).toBe("locked");
      expect(w.mails).toHaveLength(1);
      expect(w.mails[0].subject).toBe("Matrícula renovada — Preparatória J1");
      expect(w.mails[0].text).toContain("Seu progresso foi preservado");
      expect(w.mails[0].html).toContain("Seu progresso foi preservado");
      expect(w.mails[0].text).not.toContain("DEFINIR MINHA SENHA");
      // Repetição da notificação, conclusão da compra e aviso antigo da primeira não renovam outra vez.
      await w.hook("APPROVED", { tx: "T2", id: "renova" });
      await w.hook("COMPLETE", { tx: "T2" });
      await w.hook("REFUNDED", { tx: "T1" });
      expect(state()).toEqual(renewed);
      expect(w.mails).toHaveLength(1);
    });
  }

  for (const fail of ["hotmart_access_links.insert", "student_jornadas.update", "student_jornada_simulados.upsert"]) {
    test(`renovação interrompida em ${fail} é concluída no reenvio, uma única vez`, async () => {
      const w = world();
      w.person();
      await w.hook("APPROVED", { tx: "T1" });
      age(w, "T1", 100);
      w.mails.length = 0;
      w.control.fail = fail;
      expect((await w.hook("APPROVED", { tx: "T2", id: "w" })).status).toBe(500);
      expect((await w.hook("APPROVED", { tx: "T2", id: "w" })).body.processing_status).toBe("processed");
      expect(w.tables.hotmart_access_links).toHaveLength(2);
      expect(enrollmentOf(w)).toMatchObject({ status: "active", expires_at: linkOf(w, "T2").access_expires_at.slice(0, 10) });
      expect(w.mails.map((mail) => mail.subject)).toEqual(["Matrícula renovada — Preparatória J1"]);
    });
  }

  test("duas compras simultâneas após o vencimento: uma renova, a outra aguarda análise", async () => {
    const w = world();
    w.person();
    await w.hook("APPROVED", { tx: "T1" });
    age(w, "T1", 100);
    await Promise.all([w.hook("APPROVED", { tx: "T2" }), w.hook("APPROVED", { tx: "T3" })]);
    expect(["T2", "T3"].map((code) => w.transaction(code).processing_status).sort()).toEqual(["pending_duplicate_purchase", "processed"]);
    expect(w.tables.hotmart_access_links).toHaveLength(2);
  });

  test("compra feita durante a vigência e processada depois do vencimento não renova sozinha", async () => {
    const w = world();
    w.person();
    await w.hook("APPROVED", { tx: "T1" });
    age(w, "T1", 91);
    await w.hook("APPROVED", { tx: "T2", approved: Date.now() - 5 * DAY });
    expect(w.transaction("T2").processing_status).toBe("pending_duplicate_purchase");
  });

  test("nova compra após chargeback segue para análise; após compra cancelada, renova", async () => {
    for (const [event, processing, status] of [["CHARGEBACK", "pending_duplicate_purchase", "cancelled"], ["CANCELED", "processed", "active"]]) {
      const w = world();
      w.person();
      await w.hook("APPROVED", { tx: "T1" });
      await w.hook(event, { tx: "T1" });
      await w.hook("APPROVED", { tx: "T2" });
      expect(w.transaction("T2").processing_status).toBe(processing);
      expect(enrollmentOf(w).status).toBe(status);
    }
  });

  test("Evento reembolsado aceita nova compra; Evento vigente aguarda análise; encerrado não é reaberto", async () => {
    const w = world();
    w.person();
    await w.hook("APPROVED", { tx: "T1", product: "e1" });
    await w.hook("APPROVED", { tx: "T2", product: "e1" });
    expect(w.transaction("T2").processing_status).toBe("pending_duplicate_purchase");
    await w.hook("REFUNDED", { tx: "T1", product: "e1" });
    await w.hook("APPROVED", { tx: "T3", product: "e1" });
    expect(w.tables.simulado_event_participants).toHaveLength(1);
    expect(w.tables.simulado_event_participants[0]).toMatchObject({ access_status: "active", commercial_block_reason: null });
    await w.hook("REFUNDED", { tx: "T3", product: "e1" });
    w.tables.simulado_events[0].ends_at = date(-0.5);
    await w.hook("APPROVED", { tx: "T4", product: "e1" });
    expect(w.transaction("T4").processing_status).toBe("pending_destination");
    expect(w.tables.simulado_event_participants[0].access_status).toBe("cancelled");
  });
});

test.describe("Grupo C — parcelamento e situação financeira", () => {
  const installment = { payment: { type: "HOTMART_INSTALLMENTS", installments_number: 5 } };

  test("parcelamento sem identificador comprovado: nunca é recompra, duplicidade nem renovação", async () => {
    for (const elapsed of [31, 92]) {
      const w = world();
      w.person();
      await w.hook("APPROVED", { tx: "P1", purchase: installment });
      age(w, "P1", elapsed);
      const before = JSON.stringify(enrollmentOf(w));
      w.mails.length = 0;
      await w.hook("APPROVED", { tx: "P2", purchase: installment });
      expect(w.transaction("P2")).toMatchObject({ processing_status: "processing_error", processing_error_code: "INSTALLMENT_IDENTITY_REQUIRES_REVIEW" });
      await w.reprocess("P2");
      expect(JSON.stringify(enrollmentOf(w))).toBe(before);
      expect(w.tables.hotmart_access_links).toHaveLength(1);
      expect(w.mails).toHaveLength(0);
    }
  });

  test("parcela em atraso com código próprio: pendência visível, sem suspender por aproximação", async () => {
    const w = world();
    w.person();
    await w.hook("APPROVED", { tx: "P1", purchase: installment });
    await w.hook("DELAYED", { tx: "P2", purchase: installment });
    expect(enrollmentOf(w).status).toBe("active");
    expect(w.transaction("P2").processing_error_code).toBe("INSTALLMENT_IDENTITY_REQUIRES_REVIEW");
  });

  test("primeira parcela, parcelamento no cartão e compras de outras formas seguem o fluxo normal", async () => {
    for (const type of ["HOTMART_INSTALLMENTS", "CREDIT_CARD", "PIX"]) {
      const w = world();
      w.person();
      await w.hook("APPROVED", { purchase: { payment: { type, installments_number: 12 } } });
      expect(w.transaction().processing_status).toBe("processed");
      expect(w.tables.student_jornadas).toHaveLength(1);
    }
  });

  test("cobrança recorrente identificada pela Hotmart não renova nem duplica, inclusive no reprocessamento", async () => {
    const w = world();
    w.person();
    await w.hook("APPROVED", { tx: "R1", purchase: { recurrence_number: 1 } });
    age(w, "R1", 92);
    await w.hook("APPROVED", { tx: "R2", purchase: { recurrence_number: 2 } });
    await w.reprocess("R2");
    expect(w.transaction("R2").processing_error_code).toBe("INSTALLMENT_IDENTITY_REQUIRES_REVIEW");
    expect(w.tables.hotmart_access_links).toHaveLength(1);
  });

  test("a notificação guarda os nomes dos campos recebidos, nunca valores desconhecidos", async () => {
    const w = world();
    await w.hook("APPROVED", { purchase: { recurrence_number: 1, contrato_ficticio: "valor-sigiloso" } });
    const payload = w.tables.hotmart_webhook_events[0].payload_sanitized;
    expect(payload.billing).toMatchObject({ recurrence_number: 1 });
    expect(payload.billing.field_paths).toContain("purchase.contrato_ficticio");
    expect(JSON.stringify(payload)).not.toContain("valor-sigiloso");
  });

  test("atraso suspende só o direito financeiro; regularização restabelece sem somar dias nem reenviar e-mail", async () => {
    const w = world();
    const id = w.person();
    await w.enroll(id);
    Object.assign(enrollmentOf(w), { started_at: dayOf(-10), expires_at: dayOf(20) });
    w.mails.length = 0;
    await w.hook("APPROVED");
    const end = enrollmentOf(w).expires_at;
    await w.hook("DELAYED");
    expect(enrollmentOf(w)).toMatchObject({ status: "active", expires_at: dayOf(20) });
    await w.hook("APPROVED");
    expect(enrollmentOf(w)).toMatchObject({ status: "active", expires_at: end, started_at: dayOf(-10) });
    expect(w.mails).toHaveLength(1);
  });

  test("regularização interrompida em qualquer gravação é concluída no reenvio", async () => {
    for (const fail of ["student_jornadas.update", "hotmart_access_links.update"]) {
      const w = world();
      w.person();
      await w.hook("APPROVED");
      const end = enrollmentOf(w).expires_at;
      await w.hook("DELAYED");
      expect(enrollmentOf(w).status).toBe("paused");
      w.control.fail = fail;
      expect((await w.hook("APPROVED", { id: "pago" })).status).toBe(500);
      await w.hook("APPROVED", { id: "pago" });
      expect(enrollmentOf(w)).toMatchObject({ status: "active", expires_at: end });
      expect(w.transaction().processing_status).toBe("processed");
    }
  });

  test("atraso que chega depois do reembolso não transforma o encerramento em suspensão regularizável", async () => {
    const w = world();
    w.person();
    await w.hook("APPROVED");
    await w.hook("REFUNDED");
    await w.hook("DELAYED");
    await w.hook("APPROVED");
    expect(enrollmentOf(w)).toMatchObject({ status: "cancelled", commercial_block_reason: "hotmart_refund" });
  });
});

test.describe("Grupo D — autoridade administrativa", () => {
  for (const action of ["cancel", "pause"]) {
    test(`${action} do Admin não é desfeito por atraso, regularização ou nova compra`, async () => {
      const w = world();
      const id = w.person();
      await w.hook("APPROVED", { tx: "T1" });
      expect((await manage(w, id, { action })).status).toBe(200);
      const restricted = JSON.stringify([enrollmentOf(w).status, enrollmentOf(w).commercial_block_reason]);
      await w.hook("DELAYED", { tx: "T1" });
      await w.hook("APPROVED", { tx: "T1" });
      w.mails.length = 0;
      await w.hook("APPROVED", { tx: "T2" });
      expect(JSON.stringify([enrollmentOf(w).status, enrollmentOf(w).commercial_block_reason])).toBe(restricted);
      expect(w.transaction("T2")).toMatchObject({ processing_status: "processing_error", processing_error_code: "ADMIN_RESTRICTION_REQUIRES_REVIEW" });
      expect(w.mails).toHaveLength(0);
    });
  }

  test("cancelamento administrativo antigo, sem motivo gravado, também é respeitado — mesmo sobrescrito por reembolso", async () => {
    for (const reason of [null, "hotmart_refund"]) {
      const w = world();
      const id = w.person();
      await w.hook("APPROVED", { tx: "T1" });
      Object.assign(enrollmentOf(w), { status: "cancelled", commercial_block_reason: reason });
      Object.assign(linkOf(w, "T1"), { access_state: "cancelled", block_reason: "hotmart_refund" });
      w.tables.student_activity_log = [{ student_id: id, event_type: "jornada_cancelled", created_at: date(-1), details: { jornada_id: "j1" } }];
      await w.hook("APPROVED", { tx: "T2" });
      expect(enrollmentOf(w).status).toBe("cancelled");
      expect(w.transaction("T2").processing_error_code).toBe("ADMIN_RESTRICTION_REQUIRES_REVIEW");
    }
  });

  test("rematrícula do Admin não é cancelada por aviso antigo da compra", async () => {
    for (const late of ["REFUNDED", "CANCELED", "DELAYED", "CHARGEBACK"]) {
      const w = world();
      const id = w.person();
      await w.hook("APPROVED");
      await manage(w, id, { action: "cancel" });
      expect((await w.enroll(id)).status).toBe(201);
      await w.hook(late);
      expect(enrollmentOf(w)).toMatchObject({ status: "active", access_origin: "manual", commercial_block_reason: null });
    }
  });

  test("retirar a pausa do Admin devolve o acesso conforme a situação financeira", async () => {
    for (const [event, expected] of [[null, "active"], ["DELAYED", "paused"], ["REFUNDED", "cancelled"]] as const) {
      const w = world();
      const id = w.person();
      await w.hook("APPROVED");
      await manage(w, id, { action: "pause" });
      if (event) await w.hook(event);
      expect(enrollmentOf(w)).toMatchObject({ status: "paused", commercial_block_reason: "admin_paused" });
      const resumed = await manage(w, id, { action: "resume" });
      expect(resumed.status).toBe(200);
      expect(resumed.body.message.includes("situação financeira")).toBe(expected !== "active");
      expect(enrollmentOf(w).status).toBe(expected);
    }
  });

  test("painel Hotmart: cancelar e reativar não ressuscita compra reembolsada", async () => {
    const w = world();
    w.person();
    await w.hook("APPROVED");
    await panel(w, "T1", "admin_cancel");
    await w.hook("REFUNDED");
    expect(enrollmentOf(w)).toMatchObject({ status: "cancelled", commercial_block_reason: "admin_cancelled" });
    expect((await panel(w, "T1", "admin_reactivate")).status).toBe(200);
    expect(enrollmentOf(w)).toMatchObject({ status: "cancelled", commercial_block_reason: "hotmart_refund" });

    const regular = world();
    regular.person();
    await regular.hook("APPROVED");
    await panel(regular, "T1", "admin_cancel");
    await panel(regular, "T1", "admin_reactivate");
    expect(enrollmentOf(regular)).toMatchObject({ status: "active", commercial_block_reason: null });
    expect(linkOf(regular, "T1").access_state).toBe("active");
  });

  test("nenhuma operação financeira altera conta bloqueada, papel ou permissões", async () => {
    const w = world();
    const id = w.person({ status: "blocked" });
    await w.hook("APPROVED", { tx: "T1" });
    const account = () => JSON.stringify([w.tables.students.find((row) => row.id === id)!.status, w.tables.profiles.find((row) => row.id === id)]);
    const before = account();
    await w.hook("DELAYED", { tx: "T1" });
    await w.hook("APPROVED", { tx: "T1" });
    age(w, "T1", 100);
    await w.hook("APPROVED", { tx: "T2" });
    expect(w.transaction("T2").processing_error_code).toBe("ACCOUNT_RESTRICTED");
    expect(account()).toBe(before);
    expect(w.mails).toHaveLength(0);
  });

  test("falha ao registrar o cancelamento não é anunciada como sucesso nem expõe o banco", async () => {
    const w = world();
    const id = w.person();
    await w.enroll(id);
    w.control.fail = "student_jornadas.update";
    const result = await manage(w, id, { action: "cancel" });
    expect(result.status).toBe(500);
    expect(result.body.message).not.toContain("detalhe interno");
    expect(enrollmentOf(w).status).toBe("active");
  });
});

// ---------------------------------------------------------------------------
// Etapa 2, complementação — decisões comerciais, retomada do cronograma e concorrência
// ---------------------------------------------------------------------------

test.describe("Grupo E — novas contratações em situações especiais", () => {
  test("nova compra após chargeback: análise, inclusive sem acesso anterior, com reembolso posterior ou acesso do Admin", async () => {
    for (const scenario of ["concedida", "nunca concedida", "reembolsada depois", "com acesso do Admin"]) {
      const w = world();
      const id = w.person();
      if (scenario === "com acesso do Admin") await w.enroll(id);
      if (scenario !== "nunca concedida") await w.hook("APPROVED", { tx: "T1" });
      await w.hook("CHARGEBACK", { tx: "T1" });
      if (scenario === "reembolsada depois") await w.hook("REFUNDED", { tx: "T1" });
      const before = JSON.stringify(w.tables.student_jornadas || []);
      w.mails.length = 0;
      await w.hook("APPROVED", { tx: "T2" });
      expect(w.transaction("T2"), scenario).toMatchObject({ processing_status: "pending_duplicate_purchase", processing_error_code: "PREVIOUS_CHARGEBACK_REQUIRES_REVIEW" });
      expect(JSON.stringify(w.tables.student_jornadas || [])).toBe(before);
      expect(w.mails.map((mail) => mail.subject).join()).not.toContain("Matrícula");
      await w.hook("COMPLETE", { tx: "T2" });
      expect(JSON.stringify(w.tables.student_jornadas || [])).toBe(before);
    }
  });

  test("chargeback em outro produto não impede a compra; em Evento, segue para análise", async () => {
    const w = world();
    w.person();
    await w.hook("APPROVED", { tx: "T1", product: "e1" });
    await w.hook("CHARGEBACK", { tx: "T1", product: "e1" });
    await w.hook("APPROVED", { tx: "T2", product: "j1" });
    expect(w.transaction("T2").processing_status).toBe("processed");
    await w.hook("APPROVED", { tx: "T3", product: "e1" });
    expect(w.transaction("T3").processing_error_code).toBe("PREVIOUS_CHARGEBACK_REQUIRES_REVIEW");
    expect(w.tables.simulado_event_participants[0].access_status).toBe("cancelled");
  });

  test("nova compra após cancelamento financeiro renova a mesma matrícula, com progresso e um e-mail", async () => {
    const w = world();
    const id = w.person();
    await w.hook("APPROVED", { tx: "T1" });
    const progress = withProgress(w, id);
    const before = progress();
    await w.hook("CANCELED", { tx: "T1" });
    w.mails.length = 0;
    await w.hook("APPROVED", { tx: "T2", id: "nova" });
    await w.hook("APPROVED", { tx: "T2", id: "nova" });
    await w.hook("COMPLETE", { tx: "T2" });
    expect(w.tables.student_jornadas).toHaveLength(1);
    expect(enrollmentOf(w)).toMatchObject({ status: "active", commercial_block_reason: null, expires_at: linkOf(w, "T2").access_expires_at.slice(0, 10) });
    expect(progress()).toBe(before);
    expect(w.mails.map((mail) => mail.subject)).toEqual(["Matrícula renovada — Preparatória J1"]);

    const evento = world();
    evento.person();
    await evento.hook("APPROVED", { tx: "T1", product: "e1" });
    await evento.hook("CANCELED", { tx: "T1", product: "e1" });
    await evento.hook("APPROVED", { tx: "T2", product: "e1" });
    expect(evento.tables.simulado_event_participants).toHaveLength(1);
    expect(evento.tables.simulado_event_participants[0].access_status).toBe("active");
  });

  test("compra anterior ao cancelamento ou reembolso não é nova contratação, mesmo processada depois", async () => {
    for (const event of ["CANCELED", "REFUNDED"]) {
      const w = world();
      w.person();
      await w.hook("APPROVED", { tx: "T1" });
      age(w, "T1", 20);
      await w.hook(event, { tx: "T1" });
      await w.hook("APPROVED", { tx: "T2", approved: Date.now() - 5 * DAY });
      expect(w.transaction("T2").processing_status).toBe("pending_duplicate_purchase");
      expect(enrollmentOf(w).status).toBe("cancelled");
    }
  });

  test("nova compra durante a suspensão não regulariza a anterior; a regularização restabelece prazo e cronograma", async () => {
    const w = world();
    const id = w.person();
    await w.hook("APPROVED", { tx: "T1" });
    withProgress(w, id);
    const end = enrollmentOf(w).expires_at;
    const schedule = JSON.stringify(w.schedule(enrollmentOf(w).id));
    await w.hook("DELAYED", { tx: "T1" });
    w.mails.length = 0;
    await w.hook("APPROVED", { tx: "T2" });
    expect(w.transaction("T2")).toMatchObject({ processing_status: "pending_duplicate_purchase", processing_error_code: "OVERDUE_PURCHASE_REQUIRES_REVIEW" });
    expect(enrollmentOf(w)).toMatchObject({ status: "paused", commercial_block_reason: "hotmart_overdue" });
    await w.hook("APPROVED", { tx: "T1" });
    expect(enrollmentOf(w)).toMatchObject({ status: "active", expires_at: end });
    expect(JSON.stringify(w.schedule(enrollmentOf(w).id))).toBe(schedule);
    expect(w.tables.student_jornadas).toHaveLength(1);
    expect(w.mails.map((mail) => mail.subject).join()).not.toContain("Matrícula");
  });

  test("nova compra com outro direito vigente aguarda análise, mesmo após reembolso ou cancelamento da anterior", async () => {
    for (const event of ["REFUNDED", "CANCELED"]) {
      const w = world();
      const id = w.person();
      await w.enroll(id);
      await w.hook("APPROVED", { tx: "T1" });
      await w.hook(event, { tx: "T1" });
      const before = JSON.stringify(enrollmentOf(w));
      expect(enrollmentOf(w).status).toBe("active");
      await w.hook("APPROVED", { tx: "T2" });
      expect(w.transaction("T2").processing_status).toBe("pending_duplicate_purchase");
      expect(JSON.stringify(enrollmentOf(w))).toBe(before);
    }
  });

  test("recompra pendente não é liberada sozinha quando a primeira compra é reembolsada", async () => {
    const w = world();
    w.person();
    await w.hook("APPROVED", { tx: "T1" });
    await w.hook("APPROVED", { tx: "T2" });
    await w.hook("REFUNDED", { tx: "T1" });
    await w.hook("COMPLETE", { tx: "T2" });
    await w.reprocess("T2");
    expect(w.transaction("T2").processing_status).toBe("pending_duplicate_purchase");
    expect(enrollmentOf(w)).toMatchObject({ status: "cancelled", commercial_block_reason: "hotmart_refund" });
    expect(w.tables.hotmart_access_links).toHaveLength(1);
  });

  test("possível parcela registrada como recompra: o painel não a apresenta como duplicidade nem permite estender", async () => {
    const w = world();
    w.person();
    await w.hook("APPROVED", { tx: "P1", purchase: { payment: { type: "HOTMART_INSTALLMENTS", installments_number: 5 } } });
    await w.hook("APPROVED", { tx: "P2", purchase: { payment: { type: "HOTMART_INSTALLMENTS", installments_number: 5 } } });
    // Estado gravado pela versão anterior, sem código de pendência.
    Object.assign(w.transaction("P2"), { processing_status: "pending_duplicate_purchase", processing_error_code: null, processing_error_message: null });
    const before = JSON.stringify(enrollmentOf(w));
    const refused = await panel(w, "P2", "extend_jornada");
    expect(refused.status).toBe(409);
    expect(refused.body.message).toContain("parcela");
    expect(JSON.stringify(enrollmentOf(w))).toBe(before);
    const response = await w.load("app/api/admin/hotmart/route.ts").GET(new Request("https://exemplo.test/api"));
    const listed = (await response.json()).transactions as Row[];
    expect(listed.find((row) => row.transaction_code === "P2")!.processing_error_code).toBe("INSTALLMENT_IDENTITY_REQUIRES_REVIEW");
    expect(listed.find((row) => row.transaction_code === "P1")!.processing_error_code ?? null).toBeNull();
  });
});

test.describe("Grupo F — cronograma retomado do ponto em que o aluno parou", () => {
  /** Jornada de cinco Simulados com 15 dias entre eles; `states` e `dates` descrevem onde o aluno parou. */
  async function paused(mode: string, states: string[], dates: number[], cause: "vencida" | "reembolsada") {
    const w = world();
    const id = w.person();
    Object.assign(w.tables.jornadas[0], { release_mode: mode, planned_simulados_count: 5, duration_days: 67 });
    w.tables.simulados.push(...[4, 5].map((n) => ({ id: `s${n}`, title: `Simulado ${n}` })));
    w.tables.jornada_simulados.push(...[4, 5].map((n) => ({ id: `j1-${n}`, jornada_id: "j1", simulado_id: `s${n}`, order_number: n })));
    await w.hook("APPROVED", { tx: "T1" });
    const rows = () => w.schedule(enrollmentOf(w).id);
    rows().forEach((row, index) => Object.assign(w.tables.student_jornada_simulados.find((item) => item.id === row.id)!, {
      status: states[index], scheduled_release_at: dayOf(dates[index]), released_at: states[index] === "locked" ? null : date(dates[index]), completed_at: states[index] === "completed" ? date(dates[index] + 1) : null,
    }));
    w.tables.simulado_attempts = [{ id: "a1", student_id: id, student_jornada_simulado_id: rows()[0].id, status: "completed" }];
    if (cause === "vencida") {
      Object.assign(enrollmentOf(w), { started_at: dayOf(-77), expires_at: dayOf(-10) });
      Object.assign(linkOf(w, "T1"), { access_started_at: date(-77), access_expires_at: date(-10) });
    } else {
      await w.hook("REFUNDED", { tx: "T1" });
      enrollmentOf(w).commercial_blocked_at = date(-10);
    }
    const conquered = () => JSON.stringify([rows().filter((_row, index) => states[index] !== "locked"), w.tables.simulado_attempts]);
    const before = conquered();
    return { w, rows, conquered, before, renew: () => w.hook("APPROVED", { tx: "T2", id: "renova" }) };
  }
  const view = (rows: Row[]) => rows.map((row) => [row.status, row.scheduled_release_at]);

  test("exemplo aprovado: três realizados, o quarto liberado e o quinto sem repetir os intervalos anteriores", async () => {
    // Sem acesso há 10 dias e com 5 dias de espera restantes para o quinto Simulado.
    const s = await paused("schedule_and_previous", ["completed", "completed", "completed", "available", "locked"], [-65, -50, -35, -20, -5], "reembolsada");
    await s.renew();
    expect(s.conquered()).toBe(s.before);
    expect(view(s.rows())[4]).toEqual(["locked", dayOf(5)]);
    expect(s.w.mails.at(-1)!.subject).toBe("Matrícula renovada — Preparatória J1");
  });

  for (const [mode, status] of [["schedule_only", "available"], ["schedule_and_previous", "locked"], ["schedule_and_previous_full_release", "available"]] as const) {
    test(`${mode}: data já alcançada antes do vencimento não volta a ser exigida; condição educacional permanece`, async () => {
      const s = await paused(mode, ["completed", "completed", "completed", "available", "locked"], [-77, -62, -47, -32, -17], "vencida");
      await s.renew();
      expect(s.conquered()).toBe(s.before);
      expect(view(s.rows())[4]).toEqual([status, dayOf(-17)]);
    });
  }

  test("parado logo no início: só os itens futuros são adiados, pelo tempo sem acesso", async () => {
    const s = await paused("schedule_only", ["completed", "locked", "locked", "locked", "locked"], [-13, 2, 17, 32, 47], "reembolsada");
    await s.renew();
    expect(s.conquered()).toBe(s.before);
    expect(view(s.rows()).slice(1)).toEqual([["locked", dayOf(12)], ["locked", dayOf(27)], ["locked", dayOf(42)], ["locked", dayOf(57)]]);
    expect(s.rows().at(-1)!.scheduled_release_at < enrollmentOf(s.w).expires_at).toBe(true);
  });

  test("anterior concluído e data alcançada: o próximo é liberado na renovação", async () => {
    const s = await paused("schedule_and_previous", ["completed", "completed", "locked", "locked", "locked"], [-77, -62, -47, -32, -17], "vencida");
    await s.renew();
    expect(s.rows().map((row) => row.status)).toEqual(["completed", "completed", "available", "locked", "locked"]);
  });

  test("Simulado incluído na Jornada depois da interrupção espera um intervalo, não a sequência inteira", async () => {
    const s = await paused("schedule_and_previous", ["completed", "completed", "completed", "completed", "locked"], [-77, -62, -47, -32, -17], "vencida");
    s.w.tables.student_jornada_simulados.splice(s.w.tables.student_jornada_simulados.findIndex((row) => row.order_number === 5), 1);
    await s.renew();
    expect(s.rows()).toHaveLength(5);
    expect(view(s.rows())[4]).toEqual(["locked", dayOf(15)]);
  });

  for (const fail of ["student_jornadas.update", "student_jornada_simulados.upsert", "hotmart_access_links.insert"]) {
    test(`falha em ${fail}: a retomada não adia as datas duas vezes`, async () => {
      const s = await paused("schedule_only", ["completed", "locked", "locked", "locked", "locked"], [-13, 2, 17, 32, 47], "reembolsada");
      s.w.control.fail = fail;
      expect((await s.renew()).status).toBe(500);
      await s.renew();
      expect(view(s.rows()).slice(1).map(([, day]) => day)).toEqual([dayOf(12), dayOf(27), dayOf(42), dayOf(57)]);
    });
  }

  test("falha depois de gravar o cronograma: repetir chega às mesmas datas", async () => {
    const s = await paused("schedule_only", ["completed", "locked", "locked", "locked", "locked"], [-13, 2, 17, 32, 47], "reembolsada");
    await s.renew();
    const first = view(s.rows());
    // Última gravação perdida: conclusão ausente do histórico e transação ainda em erro.
    s.w.tables.hotmart_history = s.w.tables.hotmart_history.filter((row) => row.action !== "jornada_access_renewed");
    Object.assign(s.w.transaction("T2"), { processing_status: "processing_error" });
    await s.w.reprocess("T2");
    expect(s.w.transaction("T2").processing_status).toBe("processed");
    expect(view(s.rows())).toEqual(first);
  });
});

test.describe("Grupo G — períodos, persistência e concorrência", () => {
  const adminRight = (w: World, from: number, to: number) => {
    w.tables.hotmart_history = [...(w.tables.hotmart_history || []), { id: "direito", action: "admin_right_recorded", student_id: enrollmentOf(w).student_id, created_at: date(0), new_data: { student_jornada_id: enrollmentOf(w).id, started_at: dayOf(from), expires_at: dayOf(to) } }];
  };

  test("direito futuro não antecipa acesso: fica para o Admin conferir quando a compra é encerrada", async () => {
    const w = world();
    w.person();
    await w.hook("APPROVED");
    adminRight(w, 10, 100);
    await w.hook("REFUNDED");
    expect(enrollmentOf(w)).toMatchObject({ status: "cancelled", commercial_block_reason: "hotmart_refund" });
    expect(w.transaction().processing_error_code).toBe("PREVIOUS_ACCESS_REQUIRES_REVIEW");
  });

  test("períodos contíguos somam cobertura; intervalo sem direito não é preenchido", async () => {
    for (const [start, expected] of [[60, 200], [120, 90]]) {
      const w = world();
      w.person();
      await w.hook("APPROVED");
      adminRight(w, start, 200);
      await w.hook("DELAYED");
      await w.hook("APPROVED");
      expect(enrollmentOf(w)).toMatchObject({ status: "active", expires_at: dayOf(expected) });
    }
  });

  test("os direitos sobrevivem a reinício do servidor e novo deploy: tudo é relido do banco", async () => {
    let w = world();
    const id = w.person();
    await w.enroll(id);
    Object.assign(enrollmentOf(w), { started_at: dayOf(-10), expires_at: dayOf(40) });
    const restart = () => { const people = w.users; w = world(JSON.parse(JSON.stringify(w.tables))); w.users.push(...people); };
    restart();
    await w.hook("APPROVED", { id: "r1" });
    restart();
    await w.hook("DELAYED", { id: "r2" });
    restart();
    await w.hook("APPROVED", { id: "r3" });
    expect(enrollmentOf(w)).toMatchObject({ status: "active", expires_at: dayOf(90) });
    restart();
    await w.hook("REFUNDED", { id: "r4" });
    expect(enrollmentOf(w)).toMatchObject({ status: "active", access_origin: "manual", started_at: dayOf(-10), expires_at: dayOf(40) });
  });

  for (const action of ["cancel", "pause"]) {
    test(`${action} do Admin simultâneo a atraso, regularização, reembolso ou recompra prevalece`, async () => {
      for (const event of ["DELAYED", "REGULARIZA", "REFUNDED", "RECOMPRA"]) {
        const w = world();
        const id = w.person();
        await w.hook("APPROVED", { tx: "T1" });
        if (event === "REGULARIZA") await w.hook("DELAYED", { tx: "T1" });
        await Promise.all([
          event === "RECOMPRA" ? w.hook("APPROVED", { tx: "T2" }) : w.hook(event === "REGULARIZA" ? "APPROVED" : event, { tx: "T1" }),
          manage(w, id, { action }),
        ]);
        expect(enrollmentOf(w).status, event).not.toBe("active");
        // Repetir a última notificação não reabre o que o Admin encerrou.
        await w.hook("APPROVED", { tx: "T1" });
        if (event !== "REFUNDED") expect(enrollmentOf(w), event).toMatchObject({ commercial_block_reason: action === "cancel" ? "admin_cancelled" : "admin_paused" });
      }
    });
  }

  test("reembolso e atraso simultâneos de compras diferentes preservam o direito administrativo", async () => {
    const w = world();
    const id = w.person();
    await w.enroll(id);
    await w.hook("APPROVED", { tx: "T1" });
    w.tables.hotmart_access_links.push({ ...linkOf(w, "T1"), id: "link-2", hotmart_transaction_id: "outra" });
    w.tables.hotmart_transactions.push({ ...w.transaction("T1"), id: "outra", transaction_code: "T9" });
    await Promise.all([w.hook("REFUNDED", { tx: "T1" }), w.hook("DELAYED", { tx: "T9" })]);
    expect(enrollmentOf(w)).toMatchObject({ status: "active", access_origin: "manual", commercial_block_reason: null });
  });
});

/** Sequência repetível de números entre 0 e 1. */
const sequence = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
type Operation = () => Promise<{ status: number }>;

/**
 * Executa as operações ao mesmo tempo, com cada acesso ao banco liberado em uma ordem sorteada. Às vezes uma
 * gravação fica retida por muitos passos: é o cálculo antigo que tenta terminar depois do novo.
 */
async function interleave(w: World, operations: Operation[], seed: number) {
  const random = sequence(seed);
  const waiting: Array<() => void> = [];
  const results: Row[] = [];
  let done = 0;
  w.control.gate = () => new Promise((resolve) => { waiting.push(resolve); });
  operations.forEach((operation, index) => { operation().then((value) => { results[index] = value; done += 1; }, (error) => { results[index] = { status: 0, error }; done += 1; }); });
  let held: (() => void) | null = null;
  let steps = 0;
  while (done < operations.length) {
    await new Promise((resolve) => setImmediate(resolve));
    if (!waiting.length) continue;
    if (!held && random() < 0.12) { held = waiting[Math.floor(random() * waiting.length)]; steps = Math.floor(random() * 60); }
    let ready = waiting.filter((item) => item !== held);
    if (!ready.length || steps-- <= 0) { ready = [...waiting]; held = null; }
    const next = ready[Math.floor(random() * ready.length)];
    waiting.splice(waiting.indexOf(next), 1);
    if (next === held) held = null;
    next();
  }
  w.control.gate = null;
  return results;
}

const plain = (offset: number) => date(offset).slice(0, 10);
const request = async (w: World, file: string, method: "PATCH" | "POST", body: Row, params: Row) => {
  const response = await w.load(file)[method](new Request("https://exemplo.test", { method, body: JSON.stringify(body) }), { params: Promise.resolve(params) });
  return { status: response.status as number, body: await response.json() };
};
const onStudent = (w: World, id: string, body: Row) => () => request(w, "app/api/admin/jornadas/[id]/students/[studentId]/route.ts", "PATCH", body, { id: "j1", studentId: id });
const onPanel = (w: World, code: string, action: string, extra: Row = {}) => () => request(w, "app/api/admin/hotmart/transactions/[id]/actions/route.ts", "POST", { action, ...extra }, { id: w.transaction(code).id });
const onDuration = (w: World, days: number) => () => request(w, "app/api/admin/jornadas/[id]/route.ts", "PATCH", { duration_days: days }, { id: "j1" });
const notice = (w: World, event: string, tx: string, input: Row = {}) => () => w.hook(event, { id: `${event}-${tx}`, tx, ...input });
const adminAccess = (days: number) => async (w: World, id: string) => { await w.enroll(id); w.tables.student_jornadas[0].expires_at = plain(days); };
const steps = (...actions: Array<[string, string, Row?]>) => async (w: World) => { for (const [event, tx, input] of actions) await w.hook(event, { tx, ...input }); };
const both = (...prepare: Array<(w: World, id: string) => Promise<unknown>>) => async (w: World, id: string) => { for (const step of prepare) await step(w, id); };

/** Invariantes que valem para qualquer ordem: acesso e prazo iguais aos direitos válidos, compra coerente com o direito dela. */
function expectConsistentAccess(w: World, adminUntil: string | null, hint: string) {
  const links = w.tables.hotmart_access_links || [];
  const active = links.filter((link) => link.access_state === "active");
  expect(links.filter((link) => link.block_reason === "duplicate_purchase"), hint).toHaveLength(0);
  expect((w.tables.student_jornadas || []).length, hint).toBeLessThanOrEqual(1);
  const enrollment = w.tables.student_jornadas?.[0];
  const participant = w.tables.simulado_event_participants?.[0];
  if (enrollment) {
    const ends = [...active.map((link) => link.access_expires_at.slice(0, 10)), ...(adminUntil ? [adminUntil] : [])].sort();
    expect(enrollment.status === "active", hint).toBe(ends.length > 0);
    if (ends.length) expect(enrollment.expires_at, hint).toBe(ends.at(-1));
  }
  if (participant) expect(participant.access_status === "active", hint).toBe(active.length > 0 || participant.source !== "hotmart");
  for (const transaction of w.tables.hotmart_transactions || []) {
    const link = links.find((item) => item.hotmart_transaction_id === transaction.id);
    if (link?.current_origin === "hotmart") expect(transaction.processing_status, hint).toBe(link.access_state === "active" ? "processed" : "blocked_financial");
  }
  const sent = w.mails.map((mail) => mail.key).filter((key) => String(key).startsWith("hotmart-access"));
  expect(new Set(sent).size, hint).toBe(sent.length);
}

const ORDERS = 40;
const OVERDUE = steps(["APPROVED", "T1"], ["DELAYED", "T1"]);
const REFUNDED = steps(["APPROVED", "T1"], ["REFUNDED", "T1"]);
const BOUGHT = steps(["APPROVED", "T1"]);
const EVENT = { product: "e1" };
const later = (offset: number) => ({ at: Date.now() + offset });
const enrollFree = (w: World, id: string) => async () => { await w.load("lib/server/eventEnrollment.ts").enrollStudentInEvent(w.db, { eventId: "e1", studentId: id, source: "public_link" }); return { status: 200 }; };

test.describe("Grupo H — operações simultâneas em qualquer ordem", () => {
  const scenarios: Array<{ name: string; prepare: (w: World, id: string) => Promise<unknown>; run: (w: World, id: string) => Operation[]; admin?: string | ((results: Row[]) => string | null); check?: (w: World, results: Row[]) => void }> = [
    { name: "renovação e reembolso da mesma compra", prepare: REFUNDED, run: (w) => [notice(w, "APPROVED", "T2"), notice(w, "REFUNDED", "T2")], check: (w) => expect(w.tables.student_jornadas[0].status).toBe("cancelled") },
    { name: "duas compras e o reembolso de uma delas", prepare: REFUNDED, run: (w) => [notice(w, "APPROVED", "T2"), notice(w, "APPROVED", "T3"), notice(w, "REFUNDED", "T2")] },
    { name: "duas compras: uma concede, a outra aguarda análise", prepare: async () => {}, run: (w) => [notice(w, "APPROVED", "T1"), notice(w, "APPROVED", "T2")], check: (w) => expect(w.tables.hotmart_access_links).toHaveLength(1) },
    { name: "compra somada ao acesso do Admin e reembolso", prepare: adminAccess(30), admin: plain(30), run: (w) => [notice(w, "APPROVED", "T1"), notice(w, "REFUNDED", "T1")] },
    { name: "atraso e pagamento confirmado", prepare: BOUGHT, run: (w) => [notice(w, "DELAYED", "T1", later(9000)), notice(w, "COMPLETE", "T1", later(19000))], check: (w) => expect(w.tables.student_jornadas[0].status).toBe("active") },
    { name: "regularização e cancelamento da compra", prepare: OVERDUE, run: (w) => [notice(w, "APPROVED", "T1", later(9000)), notice(w, "CANCELED", "T1", later(19000))], check: (w) => expect(w.tables.student_jornadas[0].status).toBe("cancelled") },
    { name: "avisos fora de ordem", prepare: async () => {}, run: (w) => [notice(w, "DELAYED", "T1", later(-9000)), notice(w, "APPROVED", "T1", later(0)), notice(w, "REFUNDED", "T1", later(9000))] },
    { name: "reativação pelo Admin e reembolso", prepare: both(BOUGHT, (w, id) => onStudent(w, id, { action: "pause" })()), run: (w, id) => [onStudent(w, id, { action: "resume" }), notice(w, "REFUNDED", "T1")] },
    { name: "reativação no painel Hotmart e reembolso", prepare: both(BOUGHT, (w) => onPanel(w, "T1", "admin_cancel")()), run: (w) => [onPanel(w, "T1", "admin_reactivate"), notice(w, "REFUNDED", "T1")] },
    { name: "liberação do Admin sobre atraso e reembolso", prepare: OVERDUE, run: (w, id) => [onStudent(w, id, { action: "resume" }), notice(w, "REFUNDED", "T1")], check: (w) => expect(w.tables.student_jornadas[0].status).toBe("cancelled") },
    { name: "extensão do Admin, compra e reembolso", prepare: adminAccess(30), admin: plain(35), run: (w, id) => [onStudent(w, id, { action: "add_days", days: 5 }), notice(w, "APPROVED", "T1"), notice(w, "REFUNDED", "T1")] },
    { name: "extensão do Admin e compra", prepare: adminAccess(30), admin: plain(35), run: (w, id) => [onStudent(w, id, { action: "add_days", days: 5 }), notice(w, "APPROVED", "T1")] },
    { name: "duas extensões do Admin: as duas valem", prepare: adminAccess(30), admin: plain(38), run: (w, id) => [onStudent(w, id, { action: "add_days", days: 5 }), onStudent(w, id, { action: "add_days", days: 3 })] },
    { name: "dias no painel Hotmart e nova compra", prepare: both(adminAccess(30), REFUNDED), admin: plain(37), run: (w) => [onPanel(w, "T1", "add_days", { days: 7 }), notice(w, "APPROVED", "T2")] },
    { name: "dias no painel Hotmart e dias no cadastro", prepare: both(adminAccess(30), BOUGHT), admin: plain(42), run: (w, id) => [onPanel(w, "T1", "add_days", { days: 7 }), onStudent(w, id, { action: "add_days", days: 5 })], check: (w) => expect(w.tables.student_jornadas[0].expires_at).toBe(plain(102)) },
    { name: "duração da Jornada e reembolso", prepare: both(adminAccess(90), BOUGHT), admin: plain(60), run: (w) => [onDuration(w, 60), notice(w, "REFUNDED", "T1")] },
    { name: "conversão em acesso manual e reembolso: uma decide, a outra é recusada", prepare: OVERDUE, run: (w) => [onPanel(w, "T1", "grant_manual"), notice(w, "REFUNDED", "T1")], check: (w, results) => expect(w.tables.student_jornadas[0].status).toBe(results[0].status === 200 ? "active" : "cancelled") },
    { name: "rematrícula do Admin e nova compra", prepare: REFUNDED, admin: (results) => (results[0].status === 201 ? plain(90) : null), run: (w, id) => [() => w.enroll(id), notice(w, "APPROVED", "T2")], check: (w) => expect(w.schedule(w.tables.student_jornadas[0].id)).toHaveLength(3) },
    { name: "matrícula do Admin e primeira compra", prepare: async () => {}, admin: (results) => (results[0].status === 201 ? plain(90) : null), run: (w, id) => [() => w.enroll(id), notice(w, "APPROVED", "T1")] },
    { name: "Evento: renovação e reembolso da mesma compra", prepare: steps(["APPROVED", "T1", EVENT], ["REFUNDED", "T1", EVENT]), run: (w) => [notice(w, "APPROVED", "T2", EVENT), notice(w, "REFUNDED", "T2", EVENT)] },
    { name: "Evento: compra sobre inscrição gratuita e reembolso", prepare: (w, id) => enrollFree(w, id)(), run: (w) => [notice(w, "APPROVED", "T1", EVENT), notice(w, "REFUNDED", "T1", EVENT)], check: (w) => expect(w.tables.simulado_event_participants[0].access_status).toBe("active") },
    { name: "Evento: compra e inscrição gratuita", prepare: async () => {}, run: (w, id) => [notice(w, "APPROVED", "T1", EVENT), enrollFree(w, id)], check: (w) => expect(w.tables.simulado_event_participants).toHaveLength(1) },
    { name: "Evento: reprocessamentos simultâneos e reembolso", prepare: async (w) => { w.tables.hotmart_product_mappings[2].status = "inactive"; await w.hook("APPROVED", { tx: "T1", ...EVENT }); w.tables.hotmart_product_mappings[2].status = "active"; }, run: (w) => [onPanel(w, "T1", "reprocess"), onPanel(w, "T1", "reprocess"), notice(w, "REFUNDED", "T1", EVENT)], check: (w) => expect((w.tables.simulado_event_participants || []).filter((row) => row.access_status === "active")).toHaveLength(0) },
  ];
  for (const { name, prepare, run, admin, check } of scenarios) {
    test(name, async () => {
      test.setTimeout(60_000);
      for (let seed = 1; seed <= ORDERS; seed += 1) {
        const w = world();
        const id = w.person();
        await prepare(w, id);
        const operations = run(w, id);
        const results = await interleave(w, operations, seed);
        // A Hotmart reenvia o que não recebeu confirmação.
        for (const [index, result] of results.entries()) if ([500, 503].includes(result.status)) expect((await operations[index]()).status, `ordem ${seed}`).toBe(200);
        expectConsistentAccess(w, (typeof admin === "function" ? admin(results) : admin) ?? null, `ordem ${seed}`);
        check?.(w, results);
      }
    });
  }

  for (const [name, prepare, run] of [
    ["regularização", OVERDUE, (w: World) => notice(w, "APPROVED", "T1")],
    ["renovação", REFUNDED, (w: World) => notice(w, "APPROVED", "T2")],
    ["retirada da pausa por outro Admin", both(BOUGHT, (w, id) => onStudent(w, id, { action: "pause" })()), (w: World, id: string) => onStudent(w, id, { action: "resume" })],
  ] as Array<[string, (w: World, id: string) => Promise<unknown>, (w: World, id: string) => Operation]>) {
    test(`cancelamento do Admin prevalece sobre ${name} em qualquer ordem`, async () => {
      for (let seed = 1; seed <= ORDERS; seed += 1) {
        const w = world();
        const id = w.person();
        await prepare(w, id);
        const [cancelled] = await interleave(w, [onStudent(w, id, { action: "cancel" }), run(w, id)], seed);
        expect(cancelled.status).toBe(200);
        expect(w.tables.student_jornadas[0], `ordem ${seed}`).toMatchObject({ status: "cancelled", commercial_block_reason: "admin_cancelled" });
      }
    });
  }

  test("gravação feita com leitura desatualizada é recusada, mesmo quando a outra operação não mudou nada", async () => {
    const w = world();
    w.person();
    await BOUGHT(w);
    const { applyJornadaRights, loadEnrollment, writeEnrollment } = w.load("app/lib/server/hotmart/accessRights.ts");
    const { id } = w.tables.student_jornadas[0];
    const stale = await loadEnrollment(w.db, id);
    const { enrollment } = await applyJornadaRights(w.db, id);
    expect({ ...enrollment, updated_at: null }).toEqual({ ...stale, updated_at: null });
    expect(await writeEnrollment(w.db, stale, { status: "cancelled" })).toBeNull();
    expect(w.tables.student_jornadas[0].status).toBe("active");
  });

  test("conflito que não se resolve é falha recuperável: nada é dado como concluído", async () => {
    const w = world();
    w.person();
    await BOUGHT(w);
    const { from } = w.db;
    // Outra operação altera a matrícula antes de cada gravação.
    w.db.from = (table: string) => { const query = from(table); const { update } = query; query.update = (value: unknown) => { if (table === "student_jornadas") w.tables.student_jornadas[0].updated_at = stamp(); return update(value); }; return query; };
    expect(await w.hook("REFUNDED", { id: "r" })).toMatchObject({ status: 500, body: { ok: false } });
    expect(w.transaction().processing_status).toBe("processed");
    w.db.from = from;
    expect((await w.hook("REFUNDED", { id: "r" })).status).toBe(200);
    expectConsistentAccess(w, null, "reenvio");
  });
});

test.describe("Grupo I — servidor interrompido no meio da operação", () => {
  /** Interrompe a operação depois de `limit` acessos ao banco; o que já foi gravado permanece. */
  async function interrupt(w: World, operation: Operation, limit: number) {
    let count = 0;
    let finished = false;
    let idle = 0;
    w.control.gate = () => (count++ < limit ? Promise.resolve() : new Promise(() => {}));
    operation().then(() => { finished = true; }, () => { finished = true; });
    while (!finished && idle < 40) { const before = count; await new Promise((resolve) => setImmediate(resolve)); idle = count === before ? idle + 1 : 0; }
    w.control.gate = null;
    // Passado o tempo máximo de execução, o processamento é considerado interrompido.
    for (const table of ["hotmart_transactions", "hotmart_webhook_events"]) for (const row of w.tables[table] || []) if (row.processing_status === "processing") { row.updated_at = date(-1); if (row.processed_at) row.processed_at = date(-1); }
    return finished;
  }
  const situation = (w: World) => ({
    enrollments: (w.tables.student_jornadas || []).map(({ status, access_origin, started_at, expires_at, commercial_block_reason }) => ({ status, access_origin, started_at, expires_at, reason: commercial_block_reason ?? null })),
    links: (w.tables.hotmart_access_links || []).map(({ access_state, current_origin, block_reason, access_expires_at }) => ({ access_state, current_origin, reason: block_reason ?? null, end: access_expires_at?.slice(0, 10) })),
    transactions: (w.tables.hotmart_transactions || []).map(({ transaction_code, processing_status, refund_status }) => ({ transaction_code, processing_status, refund: refund_status ?? null })),
  });
  const source = fs.readFileSync("app/admin/configuracoes/hotmart/page-client.tsx", "utf8").replace(/\r\n/g, "\n");
  const start = source.indexOf("function canReprocessTransaction");
  const canReprocess = new Function(`${ts.transpile(source.slice(start, source.indexOf("\n}", start) + 2))}; return canReprocessTransaction;`)();

  for (const [name, prepare, event, tx] of [
    ["primeira compra", async () => {}, "APPROVED", "T1"], ["renovação", REFUNDED, "APPROVED", "T2"], ["compra sobre acesso do Admin", adminAccess(30), "APPROVED", "T1"],
    ["reembolso", both(adminAccess(30), BOUGHT), "REFUNDED", "T1"], ["atraso", BOUGHT, "DELAYED", "T1"], ["regularização", OVERDUE, "APPROVED", "T1"],
  ] as Array<[string, (w: World, id: string) => Promise<unknown>, string, string]>) {
    test(`${name}: o reenvio conclui, e o Admin conclui sozinho pelo painel`, async () => {
      test.setTimeout(60_000);
      const run = async (limit: number) => { const w = world(); const id = w.person(); await prepare(w, id); const operation = notice(w, event, tx, later(5000)); return { w, operation, finished: await interrupt(w, operation, limit) }; };
      const expected = situation((await run(Infinity)).w);
      for (let limit = 1; ; limit += 1) {
        const resent = await run(limit);
        if (resent.finished) { expect(limit).toBeGreaterThan(10); break; }
        expect((await resent.operation()).status).toBe(200);
        expect(situation(resent.w), `reenvio após ${limit} acessos`).toEqual(expected);

        const { w } = await run(limit);
        const transaction = (w.tables.hotmart_transactions || []).find((row) => row.transaction_code === tx);
        // Nova compra ainda sem registro: nada foi gravado para o aluno e só o reenvio a traz.
        if (!transaction) { expect((w.tables.hotmart_access_links || []).filter((link) => link.access_state === "active")).toHaveLength(0); continue; }
        if (JSON.stringify(situation(w)) === JSON.stringify(expected)) continue;
        const interrupted = w.tables.hotmart_webhook_events.some((row) => row.transaction_code === tx && (!row.processed_at || ["failed", "processing"].includes(row.processing_status)));
        expect(canReprocess({ ...transaction, interrupted }, true), `botão após ${limit} acessos`).toBe(true);
        await w.reprocess(tx);
        expect(situation(w), `painel após ${limit} acessos`).toEqual(expected);
      }
    });
  }

  for (const [name, prepare, run] of [
    ["duração da Jornada", both(adminAccess(90), BOUGHT), (w: World) => onDuration(w, 120)],
    ["conversão em acesso manual", OVERDUE, (w: World) => onPanel(w, "T1", "grant_manual")],
    ["cancelamento no painel", BOUGHT, (w: World) => onPanel(w, "T1", "admin_cancel")],
    ["reativação no painel", both(BOUGHT, (w) => onPanel(w, "T1", "admin_cancel")()), (w: World) => onPanel(w, "T1", "admin_reactivate")],
  ] as Array<[string, (w: World, id: string) => Promise<unknown>, (w: World) => Operation]>) {
    test(`${name}: repetir a ação conclui`, async () => {
      const attempt = async (limit: number) => { const w = world(); const id = w.person(); await prepare(w, id); const operation = run(w); return { w, operation, finished: await interrupt(w, operation, limit) }; };
      const expected = situation((await attempt(Infinity)).w);
      for (let limit = 0; ; limit += 1) {
        const { w, operation, finished } = await attempt(limit);
        if (finished) { expect(limit).toBeGreaterThan(3); break; }
        await operation();
        expect(situation(w), `após ${limit} acessos`).toEqual(expected);
      }
    });
  }

  test("duração: matrícula que não pôde ser atualizada mantém a duração anterior e salvar de novo conclui", async () => {
    const w = world();
    const id = w.person();
    await w.enroll(id);
    w.control.fail = "student_jornadas.update";
    expect(await onDuration(w, 120)()).toMatchObject({ status: 500, body: { ok: false } });
    expect(w.tables.jornadas[0].duration_days).toBe(90);
    expect((await onDuration(w, 120)()).status).toBe(200);
    expect(w.tables.jornadas[0].duration_days).toBe(120);
    expect(w.tables.student_jornadas[0].expires_at).toBe(plain(120));
  });

  test("rematrícula que falha no cronograma: o direito registrado não sobrevive e a compra encerrada não volta", async () => {
    const w = world();
    const id = w.person();
    await REFUNDED(w);
    w.control.fail = "student_jornada_simulados.insert";
    expect((await w.enroll(id)).status).toBe(500);
    expect(w.tables.student_jornadas[0]).toMatchObject({ status: "cancelled", commercial_block_reason: "hotmart_refund" });
    await w.load("app/lib/server/hotmart/accessRights.ts").applyJornadaRights(w.db, w.tables.student_jornadas[0].id);
    expect(w.tables.student_jornadas[0].status).toBe("cancelled");
    expect((await w.enroll(id)).status).toBe(201);
    expectConsistentAccess(w, plain(90), "nova tentativa");
  });
});
