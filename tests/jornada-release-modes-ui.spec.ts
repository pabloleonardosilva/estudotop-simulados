/* eslint-disable @typescript-eslint/no-explicit-any */
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { createRequire } from "node:module";
import ts from "typescript";

// Cards "Modalidade de liberação dos Simulados" nas telas REAIS de criação e edição de
// Jornada (NovaJornadaClient e EditarJornadaClient), com React 19 no Chromium, o CSS
// do build e o mesmo invólucro do AppShell admin (fundo e barra lateral de 288 px a
// partir de 1024 px). Rede, navegação e adminFetch são substituídos por stubs.

const root = process.cwd();
const ORIGIN = "http://localhost:47394";
const VIEWPORTS = [1920, 1440, 1280, 1024, 768, 390, 375];
const SHOTS = process.env.RELEASE_MODE_SHOTS_DIR || path.join(os.tmpdir(), "estudotop-release-mode-shots");

const JORNADA = {
  id: "jor-1", title: "Jornada QA", description: "", status: "published", scope_type: "general", category: "administrativo",
  card_image_id: null, contest_name: null, exam_name: null, exam_position: null, exam_board: null, welcome_title: "Bem-vindo",
  welcome_message: "", study_strategy: "", important_guidelines: "", journey_highlights: [], planned_simulados_count: 5,
  duration_days: 90, duration_months: 3, max_attempts: 3, feedback_mode: "final_only", navigation_override: null,
  owl_help_enabled: false, owl_help_limit: null, result_policy: "released", exam_date: null, effective_end_date: null,
  created_by: null, published_at: null, archived_at: null, created_at: "2026-01-01", updated_at: "2026-01-01",
  release_mode: "schedule_and_previous",
};

const STUBS: Record<string, string> = {
  "next/navigation": `
    export function useRouter() { return { push: (url: string) => { (window as any).__nav.push(url); }, refresh() {}, back() {} }; }
    export function useSearchParams() { return new URLSearchParams(window.location.search); }
    export function usePathname() { return window.location.pathname; }
    export function notFound(): never { throw new Error("notFound"); }`,
  "next/link": `
    import { createElement } from "react";
    export default function Link({ href, children, ...rest }: any) { return createElement("a", { href, ...rest }, children); }`,
  "@/lib/supabase/adminFetch": "export async function adminFetch(url: string, init: any) { return (window as any).__adminFetch(url, init); }",
  "@/app/admin/configuracoes/imagens-do-sistema/ImageLibraryPicker": "export default function ImageLibraryPicker() { return null; } export async function loadSystemImages() { return []; }",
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
    import NovaJornadaClient from "@/app/admin/jornadas/nova/page-client";
    import EditarJornadaClient from "@/app/admin/jornadas/[id]/editar/page-client";
    const w = window as any;
    const sp = new URLSearchParams(window.location.search);
    const jornada = { ...w.__JORNADA__, release_mode: sp.get("mode") || w.__JORNADA__.release_mode };
    const page = window.location.pathname.endsWith("/nova")
      ? <NovaJornadaClient />
      : <EditarJornadaClient jornada={jornada} initialSimulados={[]} allSimulados={[]} />;
    createRoot(document.getElementById("root")!).render(page);
    w.__mounted = true;
  `;
  const entryId = add(path.join(root, "__release_mode_entry__.tsx"), entry);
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

function builtCss() {
  const dir = path.join(root, ".next/static/chunks");
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((file) => file.endsWith(".css")) : [];
  const css = files.map((file) => fs.readFileSync(path.join(dir, file), "utf8")).join("\n");
  if (!css.includes("@container (min-width:42rem)")) throw new Error("Rode `npm run build` antes desta suíte.");
  return files;
}

let bundleCache: string | null = null;
let cssCache: string[] | null = null;

async function installRoutes(context: BrowserContext) {
  bundleCache ??= buildBundle();
  cssCache ??= builtCss();
  const html = () => {
    const links = cssCache!.map((file) => `<link rel="stylesheet" href="/_next/static/chunks/${file}">`).join("");
    // Mesmo invólucro do AppShell admin (app/components/AppShell.tsx) e largura da Sidebar (w-72).
    return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${links}</head>
      <body><div class="et-interface-dark min-h-dvh bg-[#03070D]"><div class="flex min-h-dvh"><div class="hidden lg:block lg:shrink-0" style="width:288px"></div>
      <div class="flex min-h-dvh min-w-0 flex-1 flex-col"><main class="et-admin-dark-content et-laptop-density min-w-0 flex-1"><div id="root"></div></main></div></div></div>
      <script>window.__JORNADA__=${JSON.stringify(JORNADA)};window.__nav=[];window.__calls=[];window.__responses=[];
      window.__adminFetch=async function(url, init){window.__calls.push({url:url,method:init&&init.method,body:init&&init.body?JSON.parse(init.body):null});var next=window.__responses.shift()||{status:200,body:{ok:true,id:"jor-new",message:"ok"}};return new Response(JSON.stringify(next.body),{status:next.status,headers:{"Content-Type":"application/json"}});};</script>
      <script src="/__bundle.js"></script></body></html>`;
  };
  await context.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.protocol === "data:" || url.protocol === "blob:") return route.continue();
    if (url.origin !== ORIGIN) return route.abort();
    if (url.pathname === "/admin/jornadas/nova" || url.pathname === "/admin/jornadas/jor-1/editar") return route.fulfill({ contentType: "text/html", body: html() });
    if (url.pathname === "/__bundle.js") return route.fulfill({ contentType: "text/javascript", body: bundleCache! });
    if (url.pathname.startsWith("/_next/static/")) {
      const file = path.join(root, ".next", decodeURIComponent(url.pathname.slice("/_next".length)));
      if (fs.existsSync(file)) return route.fulfill({ path: file });
    }
    // Arquivos estáticos de public/ (imagens do cabeçalho), como o Next serve.
    const publicFile = path.join(root, "public", decodeURIComponent(url.pathname));
    if (publicFile.startsWith(path.join(root, "public")) && fs.existsSync(publicFile) && fs.statSync(publicFile).isFile()) return route.fulfill({ path: publicFile });
    return route.fulfill({ status: 404, body: url.pathname });
  });
}

async function open(context: BrowserContext, target: "nova" | "editar", mode?: string) {
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(`${message.text()} ${message.location().url}`); });
  const url = target === "nova" ? `${ORIGIN}/admin/jornadas/nova` : `${ORIGIN}/admin/jornadas/jor-1/editar${mode ? `?mode=${mode}` : ""}`;
  await page.goto(url);
  await page.waitForFunction(() => (window as any).__mounted === true);
  await page.locator("[data-release-mode-cards]").waitFor();
  await page.evaluate(() => document.fonts.ready);
  return { page, errors };
}

const radio = (page: Page, name: RegExp) => page.getByRole("radio", { name });
const LABEL = { schedule_only: /^Liberação por cronograma/, schedule_and_previous: /^Liberação progressiva\s*Respeita/, schedule_and_previous_full_release: /^Liberação progressiva com acesso integral/ };

async function layout(page: Page) {
  return page.locator("[data-release-mode-cards]").evaluate((fieldset) => {
    const cards = [...fieldset.querySelectorAll<HTMLElement>("label[data-release-mode]")];
    const rects = cards.map((card) => card.getBoundingClientRect());
    const textsFit = cards.every((card) => [card, ...card.querySelectorAll<HTMLElement>("span")].every((el) => el.scrollWidth <= el.clientWidth + 1));
    return {
      count: cards.length,
      tops: rects.map((r) => Math.round(r.top)),
      widths: rects.map((r) => Math.round(r.width)),
      heights: rects.map((r) => Math.round(r.height)),
      rights: rects.map((r) => Math.round(r.right)),
      fieldsetRight: Math.round(fieldset.getBoundingClientRect().right),
      textsFit,
      pageOverflow: document.documentElement.scrollWidth - window.innerWidth,
    };
  });
}

test.describe("Cards de modalidade — layout responsivo nas telas reais", () => {
  test.beforeAll(() => { fs.mkdirSync(SHOTS, { recursive: true }); });

  for (const target of ["nova", "editar"] as const) {
    for (const width of VIEWPORTS) {
      test(`${target} @ ${width}px: três cards equilibrados, sem corte nem rolagem horizontal`, async ({ browser }) => {
        const context = await browser.newContext({ viewport: { width, height: 900 } });
        await installRoutes(context);
        const { page, errors } = await open(context, target);
        const fieldset = page.locator("[data-release-mode-cards]");
        await fieldset.scrollIntoViewIfNeeded();
        const info = await layout(page);
        expect(info.count).toBe(3);
        expect(info.pageOverflow).toBeLessThanOrEqual(0);
        expect(info.textsFit).toBe(true);
        expect(Math.max(...info.rights)).toBeLessThanOrEqual(info.fieldsetRight + 1);
        expect(Math.max(...info.widths) - Math.min(...info.widths)).toBeLessThanOrEqual(2);
        const row = info.tops.every((top) => top === info.tops[0]);
        const stacked = info.tops[0] < info.tops[1] && info.tops[1] < info.tops[2];
        expect(row || stacked).toBe(true);
        if (row) expect(Math.max(...info.heights) - Math.min(...info.heights)).toBeLessThanOrEqual(1);
        // Três colunas só quando o próprio painel tem ≥ 672 px (container query @2xl). Com a
        // barra lateral de 288 px, isso ocorre em telas largas; abaixo, os cards empilham.
        const panel = await fieldset.evaluate((el) => el.getBoundingClientRect().width);
        expect(row).toBe(panel >= 672);
        if (width === 1920) expect(row).toBe(true);
        if (width <= 768) expect(stacked).toBe(true);
        test.info().annotations.push({ type: "layout", description: `${target} ${width}px: painel ${Math.round(panel)}px, ${row ? "3 colunas" : "empilhado"}, cards de ${info.widths[0]}px` });
        await fieldset.screenshot({ path: path.join(SHOTS, `${target}-${width}.png`) });
        // Painel "Planejamento da Jornada" inteiro: cards junto dos demais campos, que não mudaram.
        await fieldset.locator("xpath=ancestor::section[1]").screenshot({ path: path.join(SHOTS, `${target}-${width}-painel.png`) });
        expect(errors).toEqual([]);
        await context.close();
      });
    }
  }
});

test.describe("Cards de modalidade — seleção, acessibilidade e persistência", () => {
  test("criação: padrão Acesso integral, card inteiro clicável, teclado e envio do valor escolhido", async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await installRoutes(context);
    const { page, errors } = await open(context, "nova");
    await expect(page.getByRole("group", { name: "Modalidade de liberação dos Simulados" })).toBeVisible();
    await expect(radio(page, LABEL.schedule_and_previous_full_release)).toBeChecked();
    await expect(page.getByRole("radio")).toHaveCount(3);

    // Clique na descrição (não no título) seleciona: o card inteiro é clicável.
    await page.getByText("Cada Simulado é liberado na data programada, independentemente da conclusão dos anteriores.").click();
    await expect(radio(page, LABEL.schedule_only)).toBeChecked();
    await expect(radio(page, LABEL.schedule_and_previous_full_release)).not.toBeChecked();

    // Teclado: foco no grupo de rádios e setas trocam a seleção; o foco é visível no card.
    await radio(page, LABEL.schedule_only).focus();
    await page.keyboard.press("ArrowRight");
    await expect(radio(page, LABEL.schedule_and_previous)).toBeChecked();
    await expect(radio(page, LABEL.schedule_and_previous)).toBeFocused();
    const ring = await page.locator('label[data-release-mode="schedule_and_previous"]').evaluate((el) => getComputedStyle(el).boxShadow);
    expect(ring).not.toBe("none");
    await page.keyboard.press("ArrowRight");
    await expect(radio(page, LABEL.schedule_and_previous_full_release)).toBeChecked();
    await page.keyboard.press("ArrowLeft");
    await expect(radio(page, LABEL.schedule_and_previous)).toBeChecked();

    await page.getByPlaceholder("Ex.: Jornada Delegado AL 2026").fill("[QA] Jornada");
    await page.getByRole("button", { name: /Jornada Geral/ }).click();
    await page.getByRole("button", { name: /Criar e adicionar simulados/ }).click();
    await expect.poll(() => page.evaluate(() => (window as any).__calls.length)).toBe(1);
    const call = await page.evaluate(() => (window as any).__calls[0]);
    expect(call).toMatchObject({ url: "/api/admin/jornadas", method: "POST" });
    expect(call.body.release_mode).toBe("schedule_and_previous");
    expect(errors).toEqual([]);
    await context.close();
  });

  test("contraste AA dos textos nos cards selecionado e não selecionado", async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await installRoutes(context);
    for (const target of ["nova", "editar"] as const) {
      const { page } = await open(context, target);
      const ratios = await page.locator("[data-release-mode-cards]").evaluate((fieldset) => {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 1;
        const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
        const rgba = (color: string) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = "#000"; ctx.fillStyle = color; ctx.fillRect(0, 0, 1, 1); const d = ctx.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
        const background = (el: Element) => {
          const layers: number[][] = [];
          for (let node: Element | null = el; node; node = node.parentElement) {
            const c = rgba(getComputedStyle(node).backgroundColor);
            if (c[3] > 0) layers.push(c);
            if (c[3] >= 1) break;
          }
          let out = [3, 7, 13]; // #03070D, fundo do AppShell admin
          for (const [r, g, b, a] of layers.reverse()) out = [r * a + out[0] * (1 - a), g * a + out[1] * (1 - a), b * a + out[2] * (1 - a)];
          return out;
        };
        const lum = ([r, g, b]: number[]) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
        const ratio = (el: HTMLElement) => {
          const [r, g, b, a] = rgba(getComputedStyle(el).color);
          const bg = background(el);
          const fg = [r * a + bg[0] * (1 - a), g * a + bg[1] * (1 - a), b * a + bg[2] * (1 - a)];
          const [l1, l2] = [lum(fg), lum(bg)].sort((x, y) => y - x);
          return (l1 + 0.05) / (l2 + 0.05);
        };
        return [...fieldset.querySelectorAll<HTMLElement>("label[data-release-mode] span.block")].map(ratio);
      });
      expect(ratios).toHaveLength(6);
      for (const value of ratios) expect(value).toBeGreaterThanOrEqual(4.5);
      await page.close();
    }
    await context.close();
  });

  test("edição: reabre cada valor salvo marcado", async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await installRoutes(context);
    for (const [mode, label] of Object.entries(LABEL)) {
      const { page } = await open(context, "editar", mode);
      await expect(radio(page, label)).toBeChecked();
      await expect(page.getByRole("radio", { checked: true })).toHaveCount(1);
      await page.close();
    }
    await context.close();
  });

  for (const [width, height] of [[1440, 900], [375, 667]]) {
    test(`edição @ ${width}×${height}px: troca exige confirmação com a prévia; cancelar não grava; confirmar envia a confirmação`, async ({ browser }) => {
      const context = await browser.newContext({ viewport: { width, height } });
      await installRoutes(context);
      const { page, errors } = await open(context, "editar", "schedule_and_previous");
      const preview = { status: 409, body: { ok: false, requires_confirmation: true, message: "Confirme", release_mode_change: { from: "schedule_and_previous", to: "schedule_only", enrollments: 5, active_enrollments: 3, newly_eligible_simulados: 7, notifications: 6 } } };
      await page.evaluate((response) => { (window as any).__responses.push(response, response); }, preview);

      await page.locator('label[data-release-mode="schedule_only"]').click();
      await page.getByRole("button", { name: /Salvar informações/ }).click();
      const modal = page.locator("[data-release-mode-confirmation]");
      await expect(modal).toBeVisible();
      await expect(modal).toContainText("Modalidade atualLiberação progressiva");
      await expect(modal).toContainText("Nova modalidadeLiberação por cronograma");
      await expect(modal).toContainText("Matrículas ativas afetadas3");
      await expect(modal).toContainText("Simulados que se tornam elegíveis7");
      await expect(modal).toContainText('Até 6 e-mail(s) "Novo simulado liberado"');
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
      // O modal global não rola: os dois botões precisam caber inteiros na tela.
      for (const name of [/Confirmar alteração/, "Cancelar"]) {
        const box = await page.getByRole("button", { name }).boundingBox();
        expect(box!.y).toBeGreaterThanOrEqual(0);
        expect(box!.y + box!.height).toBeLessThanOrEqual(height);
      }
      await page.screenshot({ path: path.join(SHOTS, `editar-confirmacao-${width}.png`) });

      await page.getByRole("button", { name: "Cancelar" }).click();
      await expect(modal).toBeHidden();
      expect(await page.evaluate(() => (window as any).__nav.length)).toBe(0);

      await page.getByRole("button", { name: /Salvar informações/ }).click();
      await expect(modal).toBeVisible();
      await page.getByRole("button", { name: /Confirmar alteração/ }).click();
      await expect.poll(() => page.evaluate(() => (window as any).__nav)).toEqual(["/admin/jornadas/jor-1"]);
      const calls = await page.evaluate(() => (window as any).__calls);
      expect(calls).toHaveLength(3);
      expect(calls.map((call: any) => [call.method, call.body.release_mode, call.body.confirm_release_mode_change ?? null])).toEqual([
        ["PATCH", "schedule_only", null],
        ["PATCH", "schedule_only", null],
        ["PATCH", "schedule_only", true],
      ]);
      expect(errors).toEqual([]);
      await context.close();
    });
  }
});
