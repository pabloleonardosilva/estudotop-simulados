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

function database(tables: Tables, control: { fail: string | null }) {
  let sequence = 0;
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
          created.push({ id: `${table}-${++sequence}`, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), ...DEFAULTS[table], ...JSON.parse(JSON.stringify(item)) });
        }
        rows.push(...created); result.push(...created);
      } else if (op === "update") {
        for (const row of result) Object.assign(row, JSON.parse(JSON.stringify(payload)), { updated_at: new Date().toISOString() });
      } else if (op === "delete") {
        // Mesma proteção do banco: cronograma com tentativa não pode ser excluído.
        if (table === "student_jornada_simulados" && result.some((row) => (tables.simulado_attempts || []).some((attempt) => attempt.student_jornada_simulado_id === row.id))) return error("23503");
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
      then: (resolve: (value: unknown) => void, reject: (reason: unknown) => void) => Promise.resolve().then(execute).then(resolve, reject),
    };
    return query;
  };
  const rpc = async (name: string, args: Row) => {
    if (name === "register_hotmart_webhook_event") {
      const events = (tables.hotmart_webhook_events ??= []);
      const found = events.find((row) => row.external_event_id === args.p_external_event_id);
      if (found) { found.delivery_count += 1; return { data: [{ event_id: found.id, delivery_count: found.delivery_count, is_first_delivery: false }], error: null }; }
      const row = { id: `evento-${++sequence}`, external_event_id: args.p_external_event_id, transaction_code: args.p_transaction_code, hotmart_event: args.p_hotmart_event, hotmart_creation_date: args.p_hotmart_creation_date, processing_status: "received", processed_at: null, delivery_count: 1 };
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
  const control = { fail: null as string | null, mailDown: false };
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
    const code = ts.transpileModule(fs.readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
    new Function("require", "exports", "process", code)((name: string) => {
      if (stubs[name]) return stubs[name];
      if (!name.startsWith(".") && !name.startsWith("@/")) return nodeRequire(name);
      const target = name.startsWith("@/") ? path.resolve(name.slice(2)) : path.resolve(path.dirname(file), name);
      return load([".ts", ".tsx"].map((extension) => target + extension).find((candidate) => fs.existsSync(candidate))!);
    }, exports, { env: { RESEND_API_KEY: "ficticia", REGISTRATION_TOKEN_SECRET: "segredo-ficticio" } });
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
    data: { product: { id: 1, ucode: input.product ?? "j1", name: "Produto Fictício" }, buyer: { name: "Pessoa Fictícia", email: input.email ?? EMAIL }, purchase: { transaction: input.tx ?? "T1", status: event, approved_date: Date.now() - 3_600_000, price: { value: 1, currency_code: "BRL" } } },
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
