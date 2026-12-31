/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from "@playwright/test";
import fs from "node:fs";
import vm from "node:vm";
import { execFileSync } from "node:child_process";
import ts from "typescript";

// Modalidades de liberação dos Simulados da Jornada (jornadas.release_mode).
// Rotas REAIS (release-job, PATCH/POST da Jornada, duplicação e detalhe do aluno)
// carregadas com um Supabase em memória. Nenhum banco real é tocado. A versão
// anterior (HEAD) do release-job e da API do aluno é executada nos mesmos dados
// para provar que a modalidade Progressiva não mudou.

type Row = Record<string, any>;

function transpile(source: string) {
  return ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
}

const utilsModule = loadSource(fs.readFileSync("app/admin/jornadas/utils.ts", "utf8"), {});

function loadSource(source: string, modules: Record<string, unknown>) {
  const exports = {};
  vm.runInNewContext(transpile(source), {
    exports,
    require: (name: string) => modules[name] || (name === "@/app/admin/jornadas/utils" ? utilsModule : {}),
    process: { env: { RESEND_API_KEY: "re_test" } },
    Request, Response, URL, console,
  });
  return exports as any;
}
const load = (file: string, modules: Record<string, unknown>) => loadSource(fs.readFileSync(file, "utf8"), modules);
const loadHead = (file: string, modules: Record<string, unknown>) => loadSource(execFileSync("git", ["show", `HEAD:${file}`], { encoding: "utf8" }), modules);

// ---------------------------------------------------------------------------
// Supabase em memória (filtros, ordenação, joins usados pelas rotas)
// ---------------------------------------------------------------------------

function createDb(tables: Record<string, Row[]>) {
  let seq = 0;
  const writes: string[] = [];
  const get = (row: Row, key: string) => key.split(".").reduce((value: any, part) => value?.[part], row);
  function attach(table: string, row: Row, columns: string) {
    const out: Row = { ...row };
    if (table === "student_jornada_simulados" && columns.includes("student_jornadas")) {
      const sj = (tables.student_jornadas || []).find((item) => item.id === row.student_jornada_id);
      out.student_jornadas = sj
        ? { ...sj, students: (tables.students || []).find((s) => s.id === sj.student_id) || null, jornadas: (tables.jornadas || []).find((j) => j.id === sj.jornada_id) || null }
        : null;
    }
    if (table === "student_jornada_simulados" && columns.includes("simulados:simulado_id")) out.simulados = (tables.simulados || []).find((s) => s.id === row.simulado_id) || null;
    if (table === "student_jornadas" && columns.includes("student_jornada_simulados(")) {
      out.student_jornada_simulados = (tables.student_jornada_simulados || [])
        .filter((item) => item.student_jornada_id === row.id)
        .map((item) => ({ ...item, simulados: (tables.simulados || []).find((s) => s.id === item.simulado_id) || null }));
    }
    if (table === "student_jornadas" && columns.includes("jornadas:jornada_id")) out.jornadas = (tables.jornadas || []).find((j) => j.id === row.jornada_id) || null;
    return out;
  }
  function from(table: string) {
    tables[table] ||= [];
    let op = "select";
    let payload: any = null;
    let columns = "*";
    let head = false;
    let returning = false;
    let orderBy: { key: string; ascending: boolean } | null = null;
    let limit: number | null = null;
    const filters: Array<(row: Row) => boolean> = [];
    const run = () => {
      const match = (row: Row) => filters.every((filter) => filter(row));
      if (op === "insert") {
        const created = payload.map((row: Row) => ({ id: `${table}-new-${++seq}`, ...row }));
        tables[table].push(...created);
        writes.push(`insert:${table}`);
        return { data: created.map((row: Row) => ({ ...row })), error: null };
      }
      if (op === "update") {
        const hit = tables[table].filter(match);
        hit.forEach((row) => Object.assign(row, payload));
        if (hit.length) writes.push(`update:${table}`);
        return { data: returning ? hit.map((row) => ({ ...row })) : null, error: null };
      }
      if (op === "delete") {
        tables[table] = tables[table].filter((row) => !match(row));
        writes.push(`delete:${table}`);
        return { data: null, error: null };
      }
      let data = tables[table].filter(match).map((row) => attach(table, row, columns));
      if (orderBy) {
        const { key, ascending } = orderBy;
        data = [...data].sort((a, b) => (a[key] > b[key] ? 1 : a[key] < b[key] ? -1 : 0) * (ascending ? 1 : -1));
      }
      if (limit !== null) data = data.slice(0, limit);
      return head ? { data: null, count: data.length, error: null } : { data, count: data.length, error: null };
    };
    const q: any = {
      select(cols?: string, options?: { head?: boolean }) {
        if (op === "select") { columns = cols || "*"; head = Boolean(options?.head); } else returning = true;
        return q;
      },
      eq(key: string, value: unknown) { filters.push((row) => get(row, key) === value); return q; },
      neq(key: string, value: unknown) { filters.push((row) => get(row, key) !== value); return q; },
      lte(key: string, value: any) { filters.push((row) => get(row, key) <= value); return q; },
      gt(key: string, value: any) { filters.push((row) => get(row, key) > value); return q; },
      in(key: string, values: unknown[]) { filters.push((row) => values.includes(get(row, key))); return q; },
      is(key: string, value: unknown) { filters.push((row) => (get(row, key) ?? null) === value); return q; },
      ilike(key: string, pattern: string) { const prefix = pattern.replace(/%$/, "").toLowerCase(); filters.push((row) => String(get(row, key) || "").toLowerCase().startsWith(prefix)); return q; },
      order(key: string, options?: { ascending?: boolean }) { orderBy = { key, ascending: options?.ascending !== false }; return q; },
      limit(n: number) { limit = n; return q; },
      insert(rows: Row | Row[]) { op = "insert"; payload = Array.isArray(rows) ? rows : [rows]; return q; },
      update(values: Row) { op = "update"; payload = values; return q; },
      delete() { op = "delete"; return q; },
      maybeSingle: async () => { const r = run(); return { data: Array.isArray(r.data) ? r.data[0] ?? null : r.data, error: null }; },
      single: async () => { const r = run(); return { data: Array.isArray(r.data) ? r.data[0] ?? null : r.data, error: null }; },
      then: (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) => Promise.resolve().then(run).then(resolve, reject),
    };
    return q;
  }
  return { tables, writes, from };
}

// ---------------------------------------------------------------------------
// Cenários
// ---------------------------------------------------------------------------

const DAY = 24 * 60 * 60 * 1000;
const day = (offset: number) => new Date(Date.now() + offset * DAY).toISOString().slice(0, 10);
const TODAY = day(0);

type ItemSpec = [order: number, offset: number, status?: string];
type EnrollmentSpec = { id: string; status?: string; expires?: number; items: ItemSpec[] };

function scenario(mode: string | undefined, enrollments: EnrollmentSpec[], attempts: Row[] = []) {
  const items = enrollments.flatMap((enrollment) => enrollment.items.map(([order, offset, status = "locked"]) => ({
    id: `${enrollment.id}-s${order}`,
    student_jornada_id: enrollment.id,
    jornada_simulado_id: `js-${order}`,
    simulado_id: `sim-${order}`,
    order_number: order,
    scheduled_release_at: day(offset),
    status,
    released_at: status === "locked" ? null : `${day(offset)}T08:00:00.000Z`,
    completed_at: status === "completed" ? `${day(offset)}T12:00:00.000Z` : null,
    release_email_sent_at: status === "locked" ? null : `${day(offset)}T08:00:01.000Z`,
    release_email_error: null,
  })));
  const maxOrder = Math.max(1, ...items.map((item) => item.order_number));
  return createDb({
    jornadas: [{ id: "jor-1", title: "Jornada QA", planned_simulados_count: maxOrder, ...(mode === undefined ? {} : { release_mode: mode }) }],
    students: enrollments.map((enrollment) => ({ id: `stu-${enrollment.id}`, name: `Aluno ${enrollment.id}`, email: `${enrollment.id}@teste.invalid` })),
    student_jornadas: enrollments.map((enrollment) => ({
      id: enrollment.id, student_id: `stu-${enrollment.id}`, jornada_id: "jor-1", status: enrollment.status || "active",
      started_at: day(-30), expires_at: day(enrollment.expires ?? 60),
    })),
    student_jornada_simulados: items,
    simulados: Array.from({ length: maxOrder }, (_, index) => ({ id: `sim-${index + 1}`, title: `Simulado ${index + 1}` })),
    simulado_attempts: attempts,
  });
}

const statusOf = (db: any, id: string) => db.tables.student_jornada_simulados.find((row: Row) => row.id === id)?.status;

function jobModules(db: any, sent: any[]) {
  return {
    "next/server": { NextResponse: Response },
    resend: { Resend: class { emails = { send: async (payload: any) => { sent.push(payload); return { error: null }; } }; } },
    "@/lib/server/supabaseAdmin": { createSupabaseAdminClient: () => db },
    "@/app/lib/server/cronAuth": { verifyCronSecret: () => null },
    "@/app/lib/email/jornadaEmailTemplates": { simuladoReleasedTemplate: (p: any) => `html:${p.simuladoTitle}`, simuladoReleasedPlainText: () => "text" },
    "@/app/lib/server/auditLogger": { logAdminAction: async () => {}, logSystemError: async () => {} },
    "@/lib/server/publicAppUrl": { getPublicAppUrl: () => "https://app.test" },
  };
}

const JOB = "app/api/admin/jornadas/release-job/route.ts";

async function runJob(db: any, version: "current" | "head" = "current") {
  const sent: any[] = [];
  const modules = jobModules(db, sent);
  const route = version === "head" ? loadHead(JOB, modules) : load(JOB, modules);
  const response = await route.GET(new Request("http://localhost/api/admin/jornadas/release-job"));
  return { body: await response.json(), sent };
}

// ---------------------------------------------------------------------------
// Funções puras
// ---------------------------------------------------------------------------

test.describe("utils — regras das modalidades", () => {
  test("valores, rótulos e padrões de compatibilidade", () => {
    expect([...utilsModule.RELEASE_MODES]).toEqual(["schedule_only", "schedule_and_previous", "schedule_and_previous_full_release"]);
    expect(utilsModule.LEGACY_RELEASE_MODE).toBe("schedule_and_previous");
    expect(utilsModule.NEW_JORNADA_RELEASE_MODE).toBe("schedule_and_previous_full_release");
    expect(utilsModule.RELEASE_MODE_LABELS).toEqual({ schedule_only: "Liberação por cronograma", schedule_and_previous: "Liberação progressiva", schedule_and_previous_full_release: "Liberação progressiva com acesso integral" });
    expect(utilsModule.isReleaseMode("schedule_only")).toBe(true);
    for (const invalid of ["", "SCHEDULE_ONLY", "progressiva", null, undefined, 1, {}]) expect(utilsModule.isReleaseMode(invalid)).toBe(false);
    // Linha sem a coluna (código novo antes da migration) ou valor desconhecido → regra histórica.
    expect(utilsModule.resolveReleaseMode(undefined)).toBe("schedule_and_previous");
    expect(utilsModule.resolveReleaseMode("x")).toBe("schedule_and_previous");
  });

  test("releaseRequiresPrevious por modalidade e pela data do último Simulado", () => {
    const f = utilsModule.releaseRequiresPrevious;
    expect(f("schedule_only", null, TODAY)).toBe(false);
    expect(f("schedule_and_previous", day(-10), TODAY)).toBe(true);
    expect(f("schedule_and_previous_full_release", day(1), TODAY)).toBe(true);
    expect(f("schedule_and_previous_full_release", TODAY, TODAY)).toBe(false);
    expect(f("schedule_and_previous_full_release", day(-3), TODAY)).toBe(false);
    expect(f("schedule_and_previous_full_release", null, TODAY)).toBe(true);
    expect(utilsModule.finalScheduledReleaseAt([{ order_number: 2, scheduled_release_at: "2026-05-02" }, { order_number: 3, scheduled_release_at: "2026-05-09" }, { order_number: 1, scheduled_release_at: "2026-05-01" }])).toBe("2026-05-09");
    expect(utilsModule.finalScheduledReleaseAt([])).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// release-job
// ---------------------------------------------------------------------------

test.describe("Por cronograma (schedule_only)", () => {
  test("data futura mantém bloqueado", async () => {
    const db = scenario("schedule_only", [{ id: "a", items: [[1, -10, "available"], [2, 1]] }]);
    const { body, sent } = await runJob(db);
    expect(body.released).toBe(0);
    expect(statusOf(db, "a-s2")).toBe("locked");
    expect(sent).toHaveLength(0);
  });

  test("data atingida libera sem depender do anterior", async () => {
    const db = scenario("schedule_only", [{ id: "a", items: [[1, -10, "available"], [2, 0]] }]);
    const { body, sent } = await runJob(db);
    expect(body.released).toBe(1);
    expect(statusOf(db, "a-s2")).toBe("available");
    expect(statusOf(db, "a-s1")).toBe("available");
    expect(sent).toHaveLength(1);
  });

  test("aluno sem nenhum Simulado realizado recebe os demais conforme o cronograma", async () => {
    const db = scenario("schedule_only", [{ id: "a", items: [[1, -20, "available"], [2, -10], [3, -5], [4, 0], [5, 3]] }]);
    const { body, sent } = await runJob(db);
    expect(body.released).toBe(3);
    expect(["a-s2", "a-s3", "a-s4"].map((id) => statusOf(db, id))).toEqual(["available", "available", "available"]);
    expect(statusOf(db, "a-s5")).toBe("locked");
    expect(sent.map((mail) => mail.to)).toEqual(["a@teste.invalid", "a@teste.invalid", "a@teste.invalid"]);
    expect(db.tables.simulado_attempts).toHaveLength(0);
  });
});

test.describe("Progressiva (schedule_and_previous) — comportamento anterior preservado", () => {
  test("data futura com anterior concluído: permanece bloqueado", async () => {
    const db = scenario("schedule_and_previous", [{ id: "a", items: [[1, -10, "completed"], [2, 2]] }]);
    expect((await runJob(db)).body.released).toBe(0);
    expect(statusOf(db, "a-s2")).toBe("locked");
  });

  test("data atingida sem conclusão do anterior: permanece bloqueado", async () => {
    const db = scenario("schedule_and_previous", [{ id: "a", items: [[1, -10, "available"], [2, -1]] }]);
    expect((await runJob(db)).body.released).toBe(0);
    expect(statusOf(db, "a-s2")).toBe("locked");
  });

  test("data atingida e anterior concluído (status ou tentativa que conta): libera", async () => {
    const db = scenario("schedule_and_previous", [
      { id: "a", items: [[1, -10, "completed"], [2, -1]] },
      { id: "b", items: [[1, -10, "available"], [2, -1]] },
    ], [{ id: "att-b1", student_id: "stu-b", simulado_id: "sim-1", student_jornada_simulado_id: "b-s1", status: "completed", counts_toward_limit: true, submitted_at: `${day(-2)}T10:00:00.000Z` }]);
    const { body } = await runJob(db);
    expect(body.released).toBe(2);
    expect(statusOf(db, "a-s2")).toBe("available");
    expect(statusOf(db, "b-s2")).toBe("available");
    expect(statusOf(db, "b-s1")).toBe("completed"); // sincronização histórica do anterior, como antes
  });

  test("resultado idêntico ao release-job anterior à Sprint (HEAD), com e sem a coluna", async () => {
    const enrollments: EnrollmentSpec[] = [
      { id: "a", items: [[1, -20, "completed"], [2, -5], [3, -2], [4, 4]] },
      { id: "b", items: [[1, -20, "available"], [2, -3], [3, -1]] },
      { id: "c", expires: -1, items: [[1, -40, "completed"], [2, -10]] },
      { id: "d", status: "cancelled", items: [[1, -20, "completed"], [2, -10]] },
      { id: "e", status: "paused", items: [[1, -20, "completed"], [2, -10]] },
      { id: "f", items: [[1, -20, "in_progress"], [2, -4]] },
      { id: "g", items: [[1, -20, "available"], [2, -9], [3, -4]] },
      { id: "h", items: [[1, -3], [2, 5]] },
    ];
    const attempts = [{ id: "att-b1", student_id: "stu-b", simulado_id: "sim-1", student_jornada_simulado_id: "b-s1", status: "completed", counts_toward_limit: true, submitted_at: `${day(-4)}T10:00:00.000Z` }];
    const snapshot = (db: any, sent: any[]) => ({
      rows: db.tables.student_jornada_simulados.map((row: Row) => [row.id, row.status, Boolean(row.released_at), Boolean(row.release_email_sent_at), row.completed_at ? "done" : null]),
      mails: sent.map((mail) => [mail.to, mail.subject]),
    });
    const head = scenario(undefined, enrollments, structuredClone(attempts));
    const headRun = await runJob(head, "head");
    for (const mode of [undefined, "schedule_and_previous"]) {
      const current = scenario(mode, enrollments, structuredClone(attempts));
      const currentRun = await runJob(current);
      expect(currentRun.body).toEqual(headRun.body);
      expect(snapshot(current, currentRun.sent)).toEqual(snapshot(head, headRun.sent));
    }
    expect(headRun.body.released).toBe(3); // a-s2, b-s2 (via tentativa), h-s1 (1º Simulado)
  });
});

test.describe("Progressiva com acesso integral (schedule_and_previous_full_release)", () => {
  const FULL = "schedule_and_previous_full_release";

  test("antes da data do último Simulado, respeita a progressão", async () => {
    const db = scenario(FULL, [{ id: "a", items: [[1, -10, "available"], [2, -2], [3, 6]] }]);
    expect((await runJob(db)).body.released).toBe(0);
    expect(statusOf(db, "a-s2")).toBe("locked");
  });

  test("na data do último Simulado libera todos os bloqueados, sem tentativas e sem acesso do aluno", async () => {
    const db = scenario(FULL, [{ id: "a", items: [[1, -20, "available"], [2, -10], [3, -5], [4, 0]] }]);
    const { body, sent } = await runJob(db);
    expect(body.released).toBe(3);
    expect(["a-s2", "a-s3", "a-s4"].map((id) => statusOf(db, id))).toEqual(["available", "available", "available"]);
    expect(sent).toHaveLength(3);
    expect(db.tables.simulado_attempts).toHaveLength(0);
  });

  test("preserva Simulados disponíveis, iniciados e concluídos", async () => {
    const db = scenario(FULL, [{ id: "a", items: [[1, -20, "completed"], [2, -10, "in_progress"], [3, -6, "available"], [4, -3], [5, -1]] }]);
    const before = structuredClone(db.tables.student_jornada_simulados.filter((row: Row) => row.status !== "locked"));
    expect((await runJob(db)).body.released).toBe(2);
    expect(db.tables.student_jornada_simulados.filter((row: Row) => before.some((old: Row) => old.id === row.id))).toEqual(before);
  });

  test("execuções repetidas não geram liberações nem notificações duplicadas", async () => {
    const db = scenario(FULL, [{ id: "a", items: [[1, -20, "available"], [2, -10], [3, -1]] }]);
    const first = await runJob(db);
    const second = await runJob(db);
    expect(first.body.released).toBe(2);
    expect(first.sent).toHaveLength(2);
    expect(second.body.released).toBe(0);
    expect(second.sent).toHaveLength(0);
  });

  test("matrículas em datas diferentes na mesma Jornada usam o último Simulado de cada uma", async () => {
    const db = scenario(FULL, [
      { id: "old", items: [[1, -40, "available"], [2, -20], [3, -2]] },
      { id: "new", items: [[1, -5, "available"], [2, -1], [3, 20]] },
    ]);
    expect((await runJob(db)).body.released).toBe(2);
    expect([statusOf(db, "old-s2"), statusOf(db, "old-s3")]).toEqual(["available", "available"]);
    expect([statusOf(db, "new-s2"), statusOf(db, "new-s3")]).toEqual(["locked", "locked"]);
  });

  test("novo Simulado vinculado como último adia a liberação integral para a nova data", async () => {
    const db = scenario(FULL, [{ id: "a", items: [[1, -20, "available"], [2, -2], [3, 9]] }]);
    expect((await runJob(db)).body.released).toBe(0);
  });

  test("Jornadas com e sem data da prova, cronograma real de calcReleaseSchedule", async () => {
    const start = new Date(`${day(-20)}T00:00:00`);
    for (const exam of [null, new Date(`${day(7)}T00:00:00`)]) {
      const expires = exam ? new Date(`${day(60)}T00:00:00`) : new Date(`${day(7)}T00:00:00`);
      const dates: Date[] = utilsModule.calcReleaseSchedule(start, 4, expires, exam, 4);
      const toIso = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
      expect(toIso(dates[3])).toBe(day(0)); // data-limite = (prova ou expiração) - 7 dias
      for (const [mode, expected] of [[FULL, 3], ["schedule_and_previous", 0]] as const) {
        const db = scenario(mode, [{ id: "a", items: [[1, -20, "available"], [2, -14], [3, -7], [4, 0]] }]);
        db.tables.student_jornada_simulados.forEach((row: Row, index: number) => { row.scheduled_release_at = toIso(dates[index]); });
        expect((await runJob(db)).body.released).toBe(expected);
      }
    }
  });
});

test.describe("Cenários adicionais do release-job", () => {
  test("Jornada com apenas um Simulado: o 1º é liberado em qualquer modalidade", async () => {
    for (const mode of ["schedule_only", "schedule_and_previous", "schedule_and_previous_full_release"]) {
      const db = scenario(mode, [{ id: "a", items: [[1, 0]] }]);
      expect((await runJob(db)).body.released).toBe(1);
      expect(statusOf(db, "a-s1")).toBe("available");
    }
  });

  test("matrícula tardia já liberada integralmente: nada a fazer", async () => {
    const db = scenario("schedule_and_previous_full_release", [{ id: "a", items: [[1, -3, "available"], [2, -3, "available"], [3, -3, "available"]] }]);
    const { body, sent } = await runJob(db);
    expect(body.released).toBe(0);
    expect(sent).toHaveLength(0);
  });

  test("matrículas expiradas, canceladas, pausadas e vencidas hoje não recebem liberações em nenhuma modalidade", async () => {
    for (const mode of ["schedule_only", "schedule_and_previous", "schedule_and_previous_full_release"]) {
      const db = scenario(mode, [
        { id: "exp", status: "expired", items: [[1, -30, "completed"], [2, -10], [3, -1]] },
        { id: "due", expires: 0, items: [[1, -30, "completed"], [2, -10], [3, -1]] },
        { id: "can", status: "cancelled", items: [[1, -30, "completed"], [2, -10], [3, -1]] },
        { id: "pau", status: "paused", items: [[1, -30, "completed"], [2, -10], [3, -1]] },
      ]);
      const { body, sent } = await runJob(db);
      expect(body.released).toBe(0);
      expect(sent).toHaveLength(0);
      expect(db.tables.student_jornada_simulados.filter((row: Row) => row.status === "locked")).toHaveLength(8);
    }
  });

  test("liberação manual e desfazer liberação seguem a modalidade vigente", async () => {
    // Desfazer liberação devolve o item a locked/released_at null; o job o trata como qualquer bloqueado.
    const full = scenario("schedule_and_previous_full_release", [{ id: "a", items: [[1, -20, "available"], [2, -10], [3, -1]] }]);
    expect((await runJob(full)).body.released).toBe(2);
    const legacy = scenario("schedule_and_previous", [{ id: "a", items: [[1, -20, "available"], [2, -10, "available"], [3, -1]] }]);
    expect((await runJob(legacy)).body.released).toBe(0);
    expect(statusOf(legacy, "a-s2")).toBe("available"); // liberação manual nunca é recolhida
  });

  test("concorrência: execuções simultâneas e a conclusão de tentativa usam a transição condicional locked → available", async () => {
    const db = scenario("schedule_only", [{ id: "a", items: [[1, -20, "available"], [2, -1]] }]);
    const [first, second] = await Promise.all([runJob(db), runJob(db)]);
    expect(first.body.released + second.body.released).toBe(1);
    expect(first.sent.length + second.sent.length).toBe(1);
    // Mesmo update condicional usado por simuladoAttemptCompletion ao liberar o próximo item.
    const late = await db.from("student_jornada_simulados").update({ status: "available", released_at: "x" }).eq("id", "a-s2").eq("status", "locked").select("id").maybeSingle();
    expect(late.data).toBeNull();
    const completion = fs.readFileSync("lib/server/simuladoAttemptCompletion.ts", "utf8");
    expect(completion).toContain('.update({ status: "available", released_at: releaseTimestamp })');
    expect(completion).toMatch(/\.eq\("id", nextItem\.id\)\s*\.eq\("status", "locked"\)/);
  });

  test("cron sem segredo válido não processa nada", async () => {
    const db = scenario("schedule_only", [{ id: "a", items: [[1, -20, "available"], [2, -1]] }]);
    const modules = { ...jobModules(db, []), "@/app/lib/server/cronAuth": { verifyCronSecret: () => new Response("{}", { status: 401 }) } };
    const response = await load(JOB, modules).GET(new Request("http://localhost/api/admin/jornadas/release-job"));
    expect(response.status).toBe(401);
    expect(db.writes).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// PATCH: troca de modalidade com prévia e confirmação
// ---------------------------------------------------------------------------

function adminModules(db: any, admin: unknown = { id: "admin-1" }, logs: any[] = []) {
  return {
    "next/server": { NextResponse: Response, after: () => {} },
    resend: { Resend: class { emails = { send: async () => ({ error: null }) }; } },
    "@/lib/server/supabaseAdmin": { createSupabaseAdminClient: () => db },
    "@/lib/server/authGuard": { requireAdmin: async () => admin },
    "@/app/lib/server/auditLogger": { logAdminAction: async (entry: any) => { logs.push(entry); }, logSystemError: async () => {} },
    "@/lib/server/contextualSimuladoSettings": { parseContextualSettings: () => ({}), reconcileJornadaResultReleases: async () => {} },
    "@/app/lib/server/topcoinsSync": { resyncTopCoinEarnings: async () => {} },
    "@/app/lib/email/jornadaEmailTemplates": { simuladoReleasedTemplate: () => "", simuladoReleasedPlainText: () => "" },
    "@/lib/server/publicAppUrl": { getPublicAppUrl: () => "https://app.test" },
  };
}

function impactScenario(mode: string) {
  return scenario(mode, [
    { id: "a", items: [[1, -20, "available"], [2, -10], [3, -5], [4, 5]] },
    { id: "b", items: [[1, -20, "completed"], [2, -6], [3, -1]] },
    { id: "c", expires: -1, items: [[1, -40, "available"], [2, -20], [3, -10]] },
    { id: "d", status: "cancelled", items: [[1, -40, "available"], [2, -20], [3, -10]] },
    { id: "e", items: [[1, -20, "available"], [2, -2], [3, 30]] },
  ], [{ id: "att-e1", student_id: "stu-e", simulado_id: "sim-1", student_jornada_simulado_id: "e-s1", status: "completed", counts_toward_limit: true, submitted_at: `${day(-3)}T10:00:00.000Z` }]);
}

async function patch(db: any, body: Row, admin?: unknown) {
  const route = load("app/api/admin/jornadas/[id]/route.ts", adminModules(db, admin));
  const response = await route.PATCH(new Request("http://localhost/api/admin/jornadas/jor-1", { method: "PATCH", body: JSON.stringify(body) }), { params: Promise.resolve({ id: "jor-1" }) });
  return { status: response.status, body: await response.json() };
}

test.describe("Alteração de modalidade em Jornada com alunos", () => {
  const expected: Record<string, number> = {
    "schedule_and_previous>schedule_only": 3, // a-s2, a-s3, b-s3
    "schedule_and_previous>schedule_and_previous_full_release": 1, // b-s3 (último de b já passou)
    "schedule_only>schedule_and_previous": 0,
    "schedule_only>schedule_and_previous_full_release": 0,
    "schedule_and_previous_full_release>schedule_only": 2, // a-s2, a-s3
    "schedule_and_previous_full_release>schedule_and_previous": 0,
  };

  for (const [pair, newlyEligible] of Object.entries(expected)) {
    const [from, to] = pair.split(">");
    test(`${from} → ${to}: prévia sem gravação e aplicação somente após confirmação`, async () => {
      const db = impactScenario(from);
      const before = structuredClone(db.tables.student_jornada_simulados);
      const preview = await patch(db, { release_mode: to });
      expect(preview.status).toBe(409);
      expect(preview.body).toMatchObject({ ok: false, requires_confirmation: true });
      expect(preview.body.release_mode_change).toEqual({ from, to, enrollments: 5, active_enrollments: 3, newly_eligible_simulados: newlyEligible, notifications: newlyEligible });
      expect(db.writes).toEqual([]);
      expect(db.tables.jornadas[0].release_mode).toBe(from);

      const confirmed = await patch(db, { release_mode: to, confirm_release_mode_change: true });
      expect(confirmed.status).toBe(200);
      expect(db.tables.jornadas[0].release_mode).toBe(to);
      expect(db.writes).toEqual(["update:jornadas"]);
      expect(db.tables.student_jornada_simulados).toEqual(before); // nada liberado, recolhido ou reprogramado
    });
  }

  test("após a confirmação, a rotina automática libera exatamente o previsto e nada volta a ser bloqueado", async () => {
    const db = impactScenario("schedule_and_previous");
    const legacyOnly = impactScenario("schedule_and_previous");
    const legacyReleased = (await runJob(legacyOnly)).body.released; // já elegíveis antes da troca (b-s2, e-s2)
    await patch(db, { release_mode: "schedule_only", confirm_release_mode_change: true });
    const { body } = await runJob(db);
    expect(body.released).toBe(legacyReleased + 3);
    const releasedIds = db.tables.student_jornada_simulados.filter((row: Row) => row.status === "available").map((row: Row) => row.id);
    await patch(db, { release_mode: "schedule_and_previous", confirm_release_mode_change: true });
    await runJob(db);
    for (const id of releasedIds) expect(statusOf(db, id)).toBe("available");
  });

  test("sem alunos matriculados, a troca é aplicada sem confirmação", async () => {
    const db = scenario("schedule_and_previous", []);
    const result = await patch(db, { release_mode: "schedule_only" });
    expect(result.status).toBe(200);
    expect(db.tables.jornadas[0].release_mode).toBe("schedule_only");
  });

  test("mesma modalidade não exige confirmação nem grava a coluna", async () => {
    const db = impactScenario("schedule_and_previous_full_release");
    const result = await patch(db, { release_mode: "schedule_and_previous_full_release", title: "Jornada QA" });
    expect(result.status).toBe(200);
    expect(db.tables.jornadas[0].release_mode).toBe("schedule_and_previous_full_release");
  });

  test("valor inválido é recusado (400) sem gravação", async () => {
    for (const value of ["", "progressiva", "SCHEDULE_ONLY", null, 3]) {
      const db = impactScenario("schedule_and_previous");
      const result = await patch(db, { release_mode: value });
      expect(result.status).toBe(400);
      expect(db.writes).toEqual([]);
    }
  });

  test("sem permissão administrativa: nenhuma leitura de impacto nem gravação", async () => {
    const db = impactScenario("schedule_and_previous");
    const result = await patch(db, { release_mode: "schedule_only", confirm_release_mode_change: true }, new Response(JSON.stringify({ ok: false }), { status: 403 }));
    expect(result.status).toBe(403);
    expect(db.writes).toEqual([]);
    expect(db.tables.jornadas[0].release_mode).toBe("schedule_and_previous");
  });
});

// ---------------------------------------------------------------------------
// POST e duplicação
// ---------------------------------------------------------------------------

test.describe("Criação e duplicação", () => {
  const payload = { title: "[QA] Jornada", category: "administrativo", duration_days: 30, planned_simulados_count: 2 };
  async function post(db: any, body: Row, admin?: unknown) {
    const route = load("app/api/admin/jornadas/route.ts", adminModules(db, admin));
    const response = await route.POST(new Request("http://localhost/api/admin/jornadas", { method: "POST", body: JSON.stringify(body) }));
    return { status: response.status, body: await response.json() };
  }

  test("nova Jornada sem modalidade informada recebe Progressiva com acesso integral", async () => {
    const db = createDb({ jornadas: [] });
    expect((await post(db, payload)).status).toBe(201);
    expect(db.tables.jornadas[0].release_mode).toBe("schedule_and_previous_full_release");
  });

  test("cada modalidade válida é persistida; inválida é recusada sem gravação", async () => {
    for (const mode of ["schedule_only", "schedule_and_previous", "schedule_and_previous_full_release"]) {
      const db = createDb({ jornadas: [] });
      expect((await post(db, { ...payload, release_mode: mode })).status).toBe(201);
      expect(db.tables.jornadas[0].release_mode).toBe(mode);
    }
    const db = createDb({ jornadas: [] });
    expect((await post(db, { ...payload, release_mode: "qualquer" })).status).toBe(400);
    expect(db.writes).toEqual([]);
  });

  test("sem permissão administrativa não cria", async () => {
    const db = createDb({ jornadas: [] });
    expect((await post(db, payload, new Response("{}", { status: 401 }))).status).toBe(401);
    expect(db.writes).toEqual([]);
  });

  test("duplicação preserva a modalidade da Jornada original", async () => {
    for (const mode of ["schedule_only", "schedule_and_previous", "schedule_and_previous_full_release"]) {
      const db = createDb({ jornadas: [{ id: "src", title: "Origem", release_mode: mode, planned_simulados_count: 1 }], jornada_simulados: [] });
      const route = load("app/api/admin/jornadas/duplicate/route.ts", adminModules(db));
      const response = await route.POST(new Request("http://localhost/api/admin/jornadas/duplicate", { method: "POST", body: JSON.stringify({ source_jornada_id: "src" }) }));
      expect(response.status).toBe(201);
      expect(db.tables.jornadas[1].release_mode).toBe(mode);
    }
  });
});

// ---------------------------------------------------------------------------
// Área do aluno
// ---------------------------------------------------------------------------

test.describe("API do aluno — status Atrasado conforme a modalidade", () => {
  const STUDENT_ROUTE = "app/api/student/jornadas/[id]/route.ts";
  function studentDb(mode: string | undefined, items: ItemSpec[]) {
    const db = scenario(mode, [{ id: "a", items }]);
    db.tables.jornadas[0] = { ...db.tables.jornadas[0], max_attempts: 3 };
    db.tables.student_jornadas[0].student_id = "stu-a";
    return db;
  }
  async function detail(db: any, version: "current" | "head" = "current") {
    const modules = {
      "next/server": { NextResponse: Response },
      "@/lib/server/supabaseAdmin": { createSupabaseAdminClient: () => db },
      "@/lib/server/supabaseStudentAuth": { getStudentFromRequest: async () => ({ id: "stu-a" }) },
      "@/app/lib/server/auditLogger": { logStudentActivity: async () => {}, logSystemError: async () => {} },
      "@/lib/server/contextualSimuladoSettings": { releasedAttemptIds: async () => new Set() },
    };
    const route = version === "head" ? loadHead(STUDENT_ROUTE, modules) : load(STUDENT_ROUTE, modules);
    const response = await route.GET(new Request("http://localhost/api/student/jornadas/a"), { params: Promise.resolve({ id: "a" }) });
    return response.json();
  }
  const items: ItemSpec[] = [[1, -20, "available"], [2, -5], [3, 10]];

  test("Progressiva: Atrasado e 'Conclua o anterior' como antes (idêntico ao HEAD)", async () => {
    const current = await detail(studentDb("schedule_and_previous", items));
    const head = await detail(studentDb(undefined, items), "head");
    expect(current.simulados.map((s: Row) => s.status)).toEqual(["available", "locked_late", "locked"]);
    expect(current.simulados).toEqual(head.simulados);
    const { release_mode, final_release_at, reference_date, ...rest } = current.jornada;
    expect(rest).toEqual(head.jornada);
    expect(reference_date).toBe(day(0));
    expect(release_mode).toBe("schedule_and_previous");
    expect(final_release_at).toBe(day(10));
  });

  test("Por cronograma: nunca exibe Atrasado", async () => {
    const body = await detail(studentDb("schedule_only", items));
    expect(body.simulados.map((s: Row) => s.status)).toEqual(["available", "locked", "locked"]);
    expect(body.jornada.late_simulado).toBeNull();
    expect(body.jornada.release_mode).toBe("schedule_only");
  });

  test("Acesso integral: Atrasado antes da data do último; depois dela, aguarda a rotina sem Atrasado", async () => {
    const before = await detail(studentDb("schedule_and_previous_full_release", items));
    expect(before.simulados.map((s: Row) => s.status)).toEqual(["available", "locked_late", "locked"]);
    expect(before.jornada.final_release_at).toBe(day(10));
    const after = await detail(studentDb("schedule_and_previous_full_release", [[1, -20, "available"], [2, -5], [3, 0]]));
    expect(after.simulados.map((s: Row) => s.status)).toEqual(["available", "locked", "locked"]);
  });
});

// ---------------------------------------------------------------------------
// Preservação e migration
// ---------------------------------------------------------------------------

test.describe("Preservação dos mecanismos não alterados e migration", () => {
  test("matrícula manual, Hotmart, vínculo de Simulado, liberação manual, conclusão e cron sem alteração", () => {
    const untouched = [
      "app/api/admin/jornadas/[id]/students/route.ts",
      "app/api/admin/jornadas/[id]/simulados/route.ts",
      "app/api/admin/student-jornadas/[studentJornadaId]/simulados/[studentJornadaSimuladoId]/route.ts",
      "lib/server/simuladoAttemptCompletion.ts",
      "app/api/student/simulados/[id]/attempts/route.ts",
      "app/lib/email/jornadaEmailTemplates.ts",
      "vercel.json",
    ];
    for (const file of untouched) {
      expect(execFileSync("git", ["diff", "--name-only", "HEAD", "--", file], { encoding: "utf8" }).trim(), file).toBe("");
    }
    // Hotmart: só a concessão de EVENTO pode divergir; Jornada, reembolso e reserva ficam idênticos.
    const withoutEventGrant = (source: string) => source.replace(/\r\n/g, "\n").replace(/import \{ effectiveEventStatus \}[^\n]*\n/, "").replace(/async function grantEvent\([\s\S]*?\n\}\n/, "");
    const headProcessor = execFileSync("git", ["show", "HEAD:app/lib/server/hotmart/processor.ts"], { encoding: "utf8" });
    expect(withoutEventGrant(fs.readFileSync("app/lib/server/hotmart/processor.ts", "utf8"))).toBe(withoutEventGrant(headProcessor));
    // Fórmula do cronograma, data-limite de 7 dias e janela encerrada inalteradas.
    const headUtils = execFileSync("git", ["show", "HEAD:app/admin/jornadas/utils.ts"], { encoding: "utf8" });
    expect(fs.readFileSync("app/admin/jornadas/utils.ts", "utf8").startsWith(headUtils.trimEnd())).toBe(true);
  });

  test("migration nova: default de compatibilidade, check dos três valores, transação e nenhuma escrita em dados", () => {
    const sql = fs.readFileSync("supabase/migrations/20261203150000_add_jornada_release_mode.sql", "utf8");
    const code = sql.replace(/--.*$/gm, "");
    expect(code.trim().startsWith("begin;")).toBe(true);
    expect(code.trim().endsWith("commit;")).toBe(true);
    expect(code).toContain("add column if not exists release_mode text not null default 'schedule_and_previous'");
    expect(code).toContain("check (release_mode in ('schedule_only', 'schedule_and_previous', 'schedule_and_previous_full_release'))");
    expect(code).not.toMatch(/\b(update|delete|insert|truncate|drop)\b/i);
    expect(code).not.toMatch(/student_jornada_simulados|simulado_attempts|simulado_results|release_duration_days/);
    // Nenhuma migration anterior foi modificada.
    expect(execFileSync("git", ["diff", "--name-only", "HEAD", "--", "supabase/migrations", "migrations"], { encoding: "utf8" }).trim()).toBe("");
  });
});
