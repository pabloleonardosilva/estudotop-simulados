/* eslint-disable @typescript-eslint/no-explicit-any */
import { expect, test, chromium, type BrowserContext, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import ts from "typescript";

// Modo Print (captura para slide): botão "Captura para slide" (captura e copia a questão exibida).
// A página é o Server Component REAL de app/simulados/[id]/print/page.tsx (Supabase e autenticação
// substituídos por stubs), com PrintToolbar, PrintSlideFrame, PrintSlideScaler, PrintSlideCopy e o
// html2canvas reais, React 19 no Chromium e o CSS do build. A área de transferência é a real do
// navegador (permissão concedida à origem localhost, contexto seguro). Nenhum banco é tocado.

const root = process.cwd();
const ORIGIN = "http://localhost:47393";
const PRINT = (question: number, mode = "slide") => `${ORIGIN}/simulados/sim-1/print?popup=1&mode=${mode}&question=${question}`;
const SCALE = 3;

// ---------------------------------------------------------------------------
// Fixtures (ordem = número da questão)
// ---------------------------------------------------------------------------

const words = (count: number, seed: string) =>
  Array.from({ length: count }, (_, index) => `${seed}${index % 7 === 0 ? "," : ""}`).join(" ");

function alternatives(texts: string[]) {
  return texts.map((text, index) => ({ id: `alt-${index}`, label: "ABCDE"[index], text, image_url: null, order_number: index + 1 }));
}

const QUESTIONS = [
  // 1 — pequena
  {
    statement: "<p>Qual protocolo garante a navegação segura em sites?</p>",
    alternatives: alternatives(["HTTP", "HTTPS", "FTP", "SMTP"]),
  },
  // 2 — média
  {
    statement: `<p>${words(70, "conteudo")} assinale a alternativa correta sobre redes.</p>`,
    alternatives: alternatives([words(18, "primeira"), words(16, "segunda"), words(20, "terceira"), words(15, "quarta"), words(17, "quinta")]),
  },
  // 3 — grande, com rolagem na tela (alternativas extensas)
  {
    statement: `<p>${words(260, "enunciado")}</p><p>${words(60, "complemento")}</p>`,
    alternatives: alternatives([words(52, "alfa"), words(55, "beta"), words(50, "gama"), words(54, "delta"), words(53, "omega")]),
  },
  // 4 — com imagem no enunciado
  {
    statement: "<p>Observe a figura e responda.</p>",
    image_url: "/img/figura.svg",
    alternatives: alternatives(["Figura laranja", "Figura azul", "Figura verde", "Figura roxa"]),
  },
  // 5 — HTML rico
  {
    statement:
      '<p>Analise as afirmativas:</p><p><strong>I.</strong> O <em>firewall</em> filtra pacotes.</p><p><strong>II.</strong> O <u>antivírus</u> remove malware.</p><ul><li>item de lista</li><li>outro item</li></ul><ol><li>primeiro</li><li>segundo</li></ol><p style="color:red;font-size:40px">Texto com estilo inline neutralizado.</p>',
    alternatives: alternatives(["Apenas I", "Apenas II", "I e II", "Nenhuma"]),
  },
  // 6 — enorme: não cabe nem com a fonte mínima legível
  {
    statement: `<p>${words(1900, "extenso")}</p>`,
    alternatives: alternatives([words(80, "um"), words(80, "dois"), words(80, "tres"), words(80, "quatro")]),
  },
  // 7 — imagem inexistente (falha de geração)
  {
    statement: "<p>Questão com imagem quebrada.</p>",
    image_url: "/img/inexistente.png",
    alternatives: alternatives(["A", "B"]),
  },
];

const SIMULADO = {
  id: "sim-1",
  title: "Simulado de teste",
  description: null,
  simulado_questions: QUESTIONS.map((question, index) => ({
    id: `sq-${index + 1}`,
    order_number: index + 1,
    points: 1,
    status: "active",
    questions: {
      id: `q-${index + 1}`,
      statement: question.statement,
      image_url: (question as any).image_url ?? null,
      question_type: "multiple_choice",
      subjects: { name: "Internet E Redes De Computadores" },
      question_alternatives: question.alternatives,
    },
  })),
};

// ---------------------------------------------------------------------------
// Bundle do navegador (mesmo método da suíte do Modo Apresentação)
// ---------------------------------------------------------------------------

const STUBS: Record<string, string> = {
  "@/lib/server/supabaseAdmin": `export function createSupabaseAdminClient() {
    const query: any = { select() { return query; }, eq() { return query; }, single: async () => ({ data: (window as any).__SIMULADO__, error: null }) };
    return { from() { return query; } };
  }`,
  "@/lib/server/authGuard": "export async function requireAdminPage() { return { id: 'admin-1' }; }",
  "next/navigation": "export function notFound(): never { throw new Error('notFound'); }",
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
      if (specifier in STUBS) {
        record.deps[specifier] = add(`__stub__${specifier}.tsx`, STUBS[specifier]);
        continue;
      }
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
    import SimuladoPrintPage from "@/app/simulados/[id]/print/page";
    const w = window as any;
    (async () => {
      const sp = new URLSearchParams(window.location.search);
      const element = await SimuladoPrintPage({
        params: Promise.resolve({ id: "sim-1" }),
        searchParams: Promise.resolve({ mode: sp.get("mode") || undefined, question: sp.get("question") || undefined }),
      });
      createRoot(document.getElementById("root")!).render(element);
      w.__mounted = true;
    })().catch((error) => { w.__mountError = String(error); });
  `;
  const entryId = add(path.join(root, "__print_entry__.tsx"), entry);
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
  if (!css.includes(".slide-stage") && !css.includes(".h-screen")) throw new Error("Rode `npm run build` antes desta suíte.");
  return files;
}

let bundleCache: string | null = null;
let cssCache: string[] | null = null;

const FIGURE_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="300"><rect width="100%" height="100%" fill="#f97316"/><circle cx="300" cy="150" r="90" fill="#1d4ed8"/></svg>';

async function installRoutes(context: BrowserContext, unexpected: string[]) {
  bundleCache ??= buildBundle();
  cssCache ??= builtCss();
  const html = () => {
    const links = cssCache!.map((file) => `<link rel="stylesheet" href="/_next/static/chunks/${file}">`).join("");
    const data = JSON.stringify(SIMULADO).replace(/</g, "\\u003c");
    return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">${links}</head><body><div id="root"></div><script>window.__SIMULADO__=${data};</script><script src="/__bundle.js"></script></body></html>`;
  };
  await context.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.protocol === "data:" || url.protocol === "blob:") return route.continue();
    if (url.origin !== ORIGIN) {
      unexpected.push(url.href);
      return route.abort();
    }
    if (/^\/simulados\/sim-1\/print$/.test(url.pathname)) return route.fulfill({ contentType: "text/html", body: html() });
    if (url.pathname === "/__bundle.js") return route.fulfill({ contentType: "text/javascript", body: bundleCache! });
    if (url.pathname === "/img/figura.svg") return route.fulfill({ contentType: "image/svg+xml", body: FIGURE_SVG });
    if (url.pathname === "/img/inexistente.png") return route.fulfill({ status: 404, body: "" });
    if (url.pathname.startsWith("/_next/static/")) {
      const file = path.join(root, ".next", decodeURIComponent(url.pathname.slice("/_next".length)));
      if (fs.existsSync(file)) return route.fulfill({ path: file });
    }
    if (url.pathname === "/favicon.ico") return route.fulfill({ status: 204, body: "" });
    unexpected.push(url.href);
    return route.fulfill({ status: 404, body: "" });
  });
}

async function newContext(browser: { newContext: (options: any) => Promise<BrowserContext> }, options: any = {}) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...options });
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: ORIGIN });
  const unexpected: string[] = [];
  await installRoutes(context, unexpected);
  return { context, unexpected };
}

async function openSlide(page: Page, question: number, mode = "slide") {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error" && !message.text().includes("[Modo Print]")) errors.push(message.text()); });
  await page.goto(PRINT(question, mode));
  await page.waitForFunction(() => (window as any).__mounted || (window as any).__mountError);
  expect(await page.evaluate(() => (window as any).__mountError ?? null)).toBeNull();
  if (mode === "slide") {
    await expect(page.locator(".slide-question")).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
  }
  return errors;
}

const copyButton = (page: Page) => page.locator("[data-print-copy-question]");

async function copyAndWait(page: Page, expected: "copied" | "error") {
  await copyButton(page).click();
  await expect(page.locator(`[data-print-copy-question='${expected}']`)).toBeVisible({ timeout: 30_000 });
}

// Lê o PNG da área de transferência e mede o que importa (feito no navegador, sem dependências).
async function readClipboardImage(page: Page) {
  return page.evaluate(async () => {
    const items = await navigator.clipboard.read();
    const item = items[0];
    const blob = await item.getType("image/png");
    const bitmap = await createImageBitmap(blob);
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(bitmap, 0, 0);
    const { data, width, height } = ctx.getImageData(0, 0, bitmap.width, bitmap.height);
    let firstInkRow = -1;
    let lastInkRow = -1;
    let rightBandInk = 0;
    let orange = 0;
    let blue = 0;
    let transparent = 0;
    let red = 0;
    for (let y = 0; y < height; y += 2) {
      let rowInk = false;
      for (let x = 0; x < width; x += 2) {
        const i = (y * width + x) * 4;
        const [r, g, b, a] = [data[i], data[i + 1], data[i + 2], data[i + 3]];
        if (a < 250) transparent++;
        const ink = r + g + b < 3 * 200;
        if (ink) {
          rowInk = true;
          if (x > width * 0.985) rightBandInk++;
        }
        if (r > 230 && g > 100 && g < 140 && b < 40) orange++;
        if (r < 50 && g > 60 && g < 90 && b > 200) blue++;
        if (r > 200 && g < 60 && b < 60) red++;
      }
      if (rowInk) {
        if (firstInkRow < 0) firstInkRow = y;
        lastInkRow = y;
      }
    }
    // Impressão digital estável do conteúdo (amostra em grade 64×36).
    let fingerprint = "";
    for (let gy = 0; gy < 36; gy++) {
      for (let gx = 0; gx < 64; gx++) {
        const x = Math.floor(((gx + 0.5) / 64) * width);
        const y = Math.floor(((gy + 0.5) / 36) * height);
        const i = (y * width + x) * 4;
        fingerprint += data[i] + data[i + 1] + data[i + 2] < 600 ? "1" : "0";
      }
    }
    return { types: item.types, mime: blob.type, bytes: blob.size, width, height, firstInkRow, lastInkRow, rightBandInk, orange, blue, red, transparent, fingerprint };
  });
}

async function frameMetrics(page: Page) {
  return page.evaluate(() => {
    const frame = document.querySelector<HTMLElement>(".slide-stage > div")!;
    const article = frame.querySelector<HTMLElement>(".slide-question")!;
    const content = (article.lastElementChild as HTMLElement).firstElementChild as HTMLElement;
    const rect = frame.getBoundingClientRect();
    const style = getComputedStyle(article);
    return {
      width: rect.width,
      height: rect.height,
      paddingTop: parseFloat(style.paddingTop),
      paddingBottom: parseFloat(style.paddingBottom),
      overflowing: article.scrollHeight > article.clientHeight + 1,
      contentFont: content.style.fontSize,
      articleOverflowY: style.overflowY,
      articleInlineOverflow: article.style.overflow,
      scrollTop: article.scrollTop,
      fontFamily: getComputedStyle(content.querySelector(".print-richtext") || content).fontFamily,
      frameHtml: frame.outerHTML,
    };
  });
}

function expectSlideImage(image: Awaited<ReturnType<typeof readClipboardImage>>, metrics: Awaited<ReturnType<typeof frameMetrics>>) {
  expect(image.types).toContain("image/png");
  expect(image.mime).toBe("image/png");
  expect(image.bytes).toBeGreaterThan(5_000);
  // Exatamente o retângulo 16:9 do slide, em escala 3×.
  expect(Math.abs(image.width - metrics.width * SCALE)).toBeLessThanOrEqual(SCALE);
  expect(Math.abs(image.height - metrics.height * SCALE)).toBeLessThanOrEqual(SCALE);
  expect(Math.abs(image.width / image.height - 16 / 9)).toBeLessThan(0.01);
  // Fundo branco opaco, sem barra de rolagem na faixa direita, nada colado às bordas
  // (nem barra de ferramentas acima, nem conteúdo cortado abaixo).
  expect(image.transparent).toBe(0);
  expect(image.rightBandInk).toBe(0);
  expect(image.firstInkRow).toBeGreaterThanOrEqual(metrics.paddingTop * SCALE * 0.8);
  expect(image.lastInkRow).toBeLessThan(image.height - metrics.paddingBottom * SCALE * 0.8);
}

// ---------------------------------------------------------------------------
// Testes funcionais (Chromium do Playwright, área de transferência real)
// ---------------------------------------------------------------------------

test.describe("Modo Print — Captura para slide (captura e cópia reais)", () => {
  test.describe.configure({ mode: "serial" });
  let context: BrowserContext;
  let page: Page;
  let unexpected: string[];

  test.beforeEach(async ({ browser }) => {
    ({ context, unexpected } = await newContext(browser));
    page = await context.newPage();
  });
  test.afterEach(async () => {
    expect(unexpected).toEqual([]);
    await context.close();
  });

  test("T01/T06 — questão pequena: PNG 16:9 do slide chega à área de transferência; flash e toast só depois", async () => {
    const errors = await openSlide(page, 1);
    await expect(copyButton(page)).toHaveText("Captura para slide");
    await expect(page.locator("[data-print-copy-flash]")).toHaveCount(0);
    const before = await frameMetrics(page);
    await copyAndWait(page, "copied");
    await expect(page.getByRole("status")).toHaveText("Questão copiada! Ctrl + V no PowerPoint.");
    await expect(page.locator("[data-print-copy-flash]")).toHaveCount(1);
    expectSlideImage(await readClipboardImage(page), before);
    expect(errors).toEqual([]);
  });

  test("T02 — questão média: proporção e conteúdo íntegros", async () => {
    await openSlide(page, 2);
    const metrics = await frameMetrics(page);
    await copyAndWait(page, "copied");
    expectSlideImage(await readClipboardImage(page), metrics);
  });

  test("T03 — questão grande com rolagem na tela: a imagem traz o conteúdo inteiro, sem barra e sem corte", async () => {
    await openSlide(page, 3);
    const metrics = await frameMetrics(page);
    expect(metrics.overflowing).toBe(true); // na tela há rolagem interna
    await copyAndWait(page, "copied");
    const image = await readClipboardImage(page);
    expectSlideImage(image, metrics);
    // Com a fonte da tela o texto chegaria até a borda inferior; na imagem termina antes do padding.
    expect(image.lastInkRow).toBeLessThan(image.height - metrics.paddingBottom * SCALE);
  });

  test("T03b — a captura não altera a tela: fonte, rolagem e markup do slide idênticos", async () => {
    await openSlide(page, 3);
    await page.locator(".slide-question").evaluate((article) => { article.scrollTop = 120; });
    const before = await frameMetrics(page);
    await copyAndWait(page, "copied");
    const after = await frameMetrics(page);
    expect(after.contentFont).toBe(before.contentFont);
    expect(after.articleOverflowY).toBe(before.articleOverflowY);
    expect(after.articleInlineOverflow).toBe(before.articleInlineOverflow);
    expect(after.scrollTop).toBe(before.scrollTop);
    expect(after.frameHtml).toBe(before.frameHtml);
    // A imagem começa do topo da questão, não do ponto rolado.
    const image = await readClipboardImage(page);
    expect(image.firstInkRow).toBeLessThan(image.height * 0.2);
  });

  test("T04 — questão com imagem: a figura aparece na captura", async () => {
    await openSlide(page, 4);
    await expect(page.locator(".slide-question img")).toHaveJSProperty("complete", true);
    const metrics = await frameMetrics(page);
    await copyAndWait(page, "copied");
    const image = await readClipboardImage(page);
    expectSlideImage(image, metrics);
    expect(image.orange).toBeGreaterThan(1000);
    expect(image.blue).toBeGreaterThan(500);
  });

  test("T05 — HTML rico: formatação preservada na tela capturada e estilo inline neutralizado", async () => {
    await openSlide(page, 5);
    const rich = page.locator(".slide-question .print-richtext").first();
    await expect(rich.locator("strong")).toHaveCount(2);
    await expect(rich.locator("em")).toHaveCount(1);
    await expect(rich.locator("ul li")).toHaveCount(2);
    await expect(rich.locator("ol li")).toHaveCount(2);
    const metrics = await frameMetrics(page);
    await copyAndWait(page, "copied");
    const image = await readClipboardImage(page);
    expectSlideImage(image, metrics);
    expect(image.red).toBe(0); // style="color:red" removido, como na tela
  });

  // Comparação pixel a pixel só faz sentido em questão que cabe na tela: quando o conteúdo transborda
  // (mesmo por poucos pixels), a captura reduz a fonte para incluir tudo (T03), e as quebras de linha mudam.
  test("T12 — integridade visual: a imagem é o slide exibido (comparação com o print da tela)", async ({}, testInfo) => {
    await openSlide(page, 1);
    expect((await frameMetrics(page)).overflowing).toBe(false);
    const screenshotBuffer = await page.locator(".slide-stage > div").screenshot();
    const screenshot = screenshotBuffer.toString("base64");
    await copyAndWait(page, "copied");
    const copiedBase64 = await page.evaluate(async () => {
      const blob = await (await navigator.clipboard.read())[0].getType("image/png");
      const bytes = new Uint8Array(await blob.arrayBuffer());
      let binary = "";
      for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      return btoa(binary);
    });
    fs.writeFileSync(testInfo.outputPath("tela.png"), screenshotBuffer);
    fs.writeFileSync(testInfo.outputPath("copiada.png"), Buffer.from(copiedBase64, "base64"));
    await testInfo.attach("tela.png", { path: testInfo.outputPath("tela.png"), contentType: "image/png" });
    await testInfo.attach("copiada.png", { path: testInfo.outputPath("copiada.png"), contentType: "image/png" });
    const diff = await page.evaluate(async (shot) => {
      const items = await navigator.clipboard.read();
      const copied = await createImageBitmap(await items[0].getType("image/png"));
      const screen = await createImageBitmap(await (await fetch(`data:image/png;base64,${shot}`)).blob());
      const sample = (bitmap: ImageBitmap) => {
        const canvas = document.createElement("canvas");
        canvas.width = 320;
        canvas.height = 180;
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(bitmap, 0, 0, 320, 180);
        return ctx.getImageData(0, 0, 320, 180).data;
      };
      const a = sample(copied);
      const b = sample(screen);
      let total = 0;
      for (let i = 0; i < a.length; i += 4) total += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
      return total / ((a.length / 4) * 3 * 255);
    }, screenshot);
    expect(diff).toBeLessThan(0.03);
  });

  test("T12b — fonte Aptos (com fallbacks) no slide, como aprovado em 21/06", async () => {
    await openSlide(page, 1);
    const metrics = await frameMetrics(page);
    expect(metrics.fontFamily).toBe('Aptos, "Aptos Display", Arial, Helvetica, sans-serif');
  });

  test("T08/T09 — cinco capturas sucessivas navegando pela barra: cada uma é a questão exibida", async () => {
    const prints: Record<number, string> = {};
    await openSlide(page, 1);
    for (let question = 1; question <= 5; question++) {
      if (question > 1) {
        await page.getByTitle("Próxima questão").click();
        await page.waitForURL(`**question=${question}`);
        await page.waitForFunction(() => (window as any).__mounted);
        await page.evaluate(() => document.fonts.ready);
      }
      await expect(page.getByText(`${question} / ${QUESTIONS.length}`)).toBeVisible();
      await copyAndWait(page, "copied");
      prints[question] = (await readClipboardImage(page)).fingerprint;
    }
    expect(new Set(Object.values(prints)).size).toBe(5);
    // Volta para a questão 2: a área de transferência passa a ter de novo a questão 2.
    for (let question = 4; question >= 2; question--) {
      await page.getByTitle("Questão anterior").click();
      await page.waitForURL(`**question=${question}`);
      await page.waitForFunction(() => (window as any).__mounted);
    }
    await page.evaluate(() => document.fonts.ready);
    await copyAndWait(page, "copied");
    expect((await readClipboardImage(page)).fingerprint).toBe(prints[2]);
  });

  test("T08b — capturas repetidas na mesma página, sem recarregar", async () => {
    await openSlide(page, 2);
    const fingerprints: string[] = [];
    for (let i = 0; i < 3; i++) {
      await copyAndWait(page, "copied");
      fingerprints.push((await readClipboardImage(page)).fingerprint);
      await expect(copyButton(page)).toHaveAttribute("data-print-copy-question", "idle", { timeout: 6_000 });
    }
    expect(new Set(fingerprints).size).toBe(1);
  });

  test("T10 — cliques rápidos: uma única escrita, botão travado durante a captura", async () => {
    await page.addInitScript(() => {
      const clipboard = navigator.clipboard;
      const original = clipboard.write.bind(clipboard);
      (window as any).__writes = 0;
      clipboard.write = (items: ClipboardItem[]) => { (window as any).__writes++; return original(items); };
    });
    await openSlide(page, 3);
    await copyButton(page).evaluate((button: HTMLButtonElement) => { button.click(); button.click(); button.click(); });
    await expect(copyButton(page)).toBeDisabled();
    await expect(page.locator("[data-print-copy-question='copied']")).toBeVisible({ timeout: 30_000 });
    expect(await page.evaluate(() => (window as any).__writes)).toBe(1);
  });
});

test.describe("Modo Print — Captura para slide: erros sem sucesso falso", () => {
  let context: BrowserContext;
  let page: Page;

  test.beforeEach(async ({ browser }) => {
    ({ context } = await newContext(browser));
    page = await context.newPage();
  });
  test.afterEach(async () => context.close());

  async function expectError(text: string) {
    await copyAndWait(page, "error");
    await expect(page.getByRole("status")).toContainText(text);
    await expect(page.locator("[data-print-copy-flash]")).toHaveCount(0);
    await expect(page.getByRole("status")).not.toContainText("Questão copiada");
  }

  test("T11a — escrita bloqueada pelo navegador (NotAllowedError) e nova tentativa bem-sucedida", async () => {
    await page.addInitScript(() => {
      const clipboard = navigator.clipboard;
      const original = clipboard.write.bind(clipboard);
      let fail = true;
      clipboard.write = async (items: ClipboardItem[]) => {
        if (fail) {
          fail = false;
          await items[0].getType("image/png");
          throw new DOMException("Document is not focused.", "NotAllowedError");
        }
        return original(items);
      };
    });
    await openSlide(page, 1);
    await expectError("O navegador bloqueou o acesso à área de transferência. Nada foi copiado.");
    await copyAndWait(page, "copied");
    await expect(page.locator("[data-print-copy-flash]")).toHaveCount(1);
    expect((await readClipboardImage(page)).types).toContain("image/png");
  });

  test("T11b — falha de geração (imagem da questão não carrega): nada é copiado", async () => {
    await openSlide(page, 7);
    await expectError("Não foi possível carregar todas as imagens da questão");
  });

  test("T11c — questão que não cabe em um slide legível: aviso claro, sem corte silencioso", async () => {
    await openSlide(page, 6);
    await expectError("A questão não cabe inteira em um slide com fonte legível. Nada foi copiado para não cortar o conteúdo.");
  });

  test("T11d — navegador sem suporte a imagens na área de transferência", async () => {
    await page.addInitScript(() => { delete (window as { ClipboardItem?: unknown }).ClipboardItem; });
    await openSlide(page, 1);
    await expectError("Este navegador não permite copiar imagens para a área de transferência.");
  });
});

test.describe("Modo Print — resoluções e zoom", () => {
  for (const [label, options] of [
    ["1280×720", { viewport: { width: 1280, height: 720 } }],
    ["1920×1080", { viewport: { width: 1920, height: 1080 } }],
    ["1366×768 com zoom 125%", { viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1.25 }],
    ["1536×864 com zoom 150%", { viewport: { width: 1536, height: 864 }, deviceScaleFactor: 1.5 }],
  ] as const) {
    test(`${label}: questões média e grande copiadas inteiras em 16:9`, async ({ browser }) => {
      const { context, unexpected } = await newContext(browser, options);
      const page = await context.newPage();
      for (const question of [2, 3]) {
        await openSlide(page, question);
        const metrics = await frameMetrics(page);
        await copyAndWait(page, "copied");
        expectSlideImage(await readClipboardImage(page), metrics);
      }
      expect(unexpected).toEqual([]);
      await context.close();
    });
  }
});

test.describe("Modo Print — regressões", () => {
  test("T13 — Lista contínua inalterada: todas as questões, sem moldura de slide nem captura ativa", async ({ browser }) => {
    const { context } = await newContext(browser);
    const page = await context.newPage();
    await openSlide(page, 1, "continuous");
    await expect(page.locator("article")).toHaveCount(QUESTIONS.length);
    await expect(copyButton(page)).toHaveCount(0);
    await expect(page.locator(".slide-stage")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Imprimir" })).toBeVisible();
    await context.close();
  });

  test("barra unificada: 'Captura para slide' à esquerda de 'Lista contínua'; sem botão redundante", async ({ browser }) => {
    const { context } = await newContext(browser);
    const page = await context.newPage();
    await openSlide(page, 1);
    const toolbar = page.locator(".no-print.sticky");
    const controls = await toolbar.locator("a, button, span.min-w-\\[84px\\]").evaluateAll((items) =>
      items.map((item) => (item.textContent || item.getAttribute("title") || "").trim() || item.getAttribute("title")),
    );
    expect(controls).toEqual([
      "Sair do modo printar",
      "Captura para slide",
      "Lista contínua",
      "Questão anterior",
      `1 / ${QUESTIONS.length}`,
      "Próxima questão",
      "Imprimir",
    ]);
    await expect(page.getByText("Copiar questão")).toHaveCount(0);
    await expect(toolbar.getByText("Captura para slide")).toHaveCount(1);
    // No modo slide é o botão de captura (não um link que recarrega a página).
    await expect(page.getByRole("button", { name: "Captura para slide" })).toHaveAttribute("data-print-copy-question", "idle");
    await expect(page.getByRole("link", { name: "Captura para slide" })).toHaveCount(0);
    const capture = await page.getByRole("button", { name: "Captura para slide" }).boundingBox();
    const list = await page.getByRole("link", { name: "Lista contínua" }).boundingBox();
    expect(capture!.x + capture!.width).toBeLessThanOrEqual(list!.x);
    expect(Math.abs(capture!.y - list!.y)).toBeLessThan(1);
    await context.close();
  });

  test("aparência: mesma altura, padding e texto dos demais botões; ícone de câmera; laranja suave com contraste AA", async ({ browser }) => {
    const { context } = await newContext(browser);
    const page = await context.newPage();
    await openSlide(page, 1);
    const capture = page.getByRole("button", { name: "Captura para slide" });
    const metrics = (locator: ReturnType<Page["locator"]>) =>
      locator.evaluate((element) => {
        const style = getComputedStyle(element);
        const rect = element.getBoundingClientRect();
        return { height: rect.height, paddingLeft: style.paddingLeft, paddingRight: style.paddingRight, fontSize: style.fontSize, fontWeight: style.fontWeight, radius: style.borderTopLeftRadius };
      });
    const captureMetrics = await metrics(capture);
    const listMetrics = await metrics(page.getByRole("link", { name: "Lista contínua" }));
    expect(captureMetrics).toEqual(listMetrics);
    expect((await metrics(page.getByRole("button", { name: "Sair do modo printar" }))).height).toBe(captureMetrics.height);
    expect((await metrics(page.getByRole("button", { name: "Imprimir" }))).height).toBe(captureMetrics.height);
    await expect(capture.locator("svg.lucide-camera")).toHaveCount(1);

    const colors = await capture.evaluate((element) => {
      const style = getComputedStyle(element);
      return { background: style.backgroundColor, border: style.borderTopColor, text: style.color, shadow: style.boxShadow, animation: style.animationName };
    });
    expect(colors.background).toBe("rgb(255, 241, 228)");
    expect(colors.border).toBe("rgb(234, 145, 75)");
    expect(colors.text).toBe("rgb(176, 78, 11)");
    expect(colors.shadow).toBe("none");
    expect(colors.animation).toBe("none");
    const luminance = ([r, g, b]: number[]) => {
      const [lr, lg, lb] = [r, g, b].map((value) => { const c = value / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
      return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
    };
    const contrast = (luminance([255, 241, 228]) + 0.05) / (luminance([176, 78, 11]) + 0.05);
    expect(contrast).toBeGreaterThanOrEqual(4.5);

    await capture.hover();
    await expect.poll(() => capture.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe("rgb(255, 230, 207)");
    await context.close();
  });

  test("modo slide: clicar captura e copia sem recarregar a página nem mudar a URL", async ({ browser }) => {
    const { context } = await newContext(browser);
    const page = await context.newPage();
    await openSlide(page, 3);
    await page.evaluate(() => { (window as any).__sameDocument = true; });
    const url = page.url();
    await copyAndWait(page, "copied");
    await expect(page.getByRole("status")).toHaveText("Questão copiada! Ctrl + V no PowerPoint.");
    await expect(page.locator("[data-print-copy-flash]")).toHaveCount(1);
    expect(page.url()).toBe(url);
    expect(await page.evaluate(() => (window as any).__sameDocument)).toBe(true);
    expect((await readClipboardImage(page)).types).toContain("image/png");
    await context.close();
  });

  test("transições: slide → Lista contínua → 'Captura para slide' volta ao slide sem copiar; o clique seguinte copia", async ({ browser }) => {
    const { context } = await newContext(browser);
    const page = await context.newPage();
    await page.addInitScript(() => {
      const clipboard = navigator.clipboard;
      const original = clipboard.write.bind(clipboard);
      (window as any).__writes = 0;
      clipboard.write = (items: ClipboardItem[]) => { (window as any).__writes++; return original(items); };
    });
    await openSlide(page, 2);
    await page.getByRole("link", { name: "Lista contínua" }).click();
    await page.waitForURL("**mode=continuous**");
    await page.waitForFunction(() => (window as any).__mounted);
    await expect(page.locator("article")).toHaveCount(QUESTIONS.length);

    const back = page.getByRole("link", { name: "Captura para slide" });
    await expect(back.locator("svg.lucide-camera")).toHaveCount(1);
    await back.click();
    await page.waitForURL("**mode=slide**");
    await page.waitForFunction(() => (window as any).__mounted);
    await expect(page.locator(".slide-question")).toBeVisible();
    expect(await page.evaluate(() => (window as any).__writes)).toBe(0);
    await expect(page.locator("[data-print-copy-flash]")).toHaveCount(0);
    await expect(page.getByRole("status")).toHaveText("");

    await page.evaluate(() => document.fonts.ready);
    await copyAndWait(page, "copied");
    expect(await page.evaluate(() => (window as any).__writes)).toBe(1);
    expect((await readClipboardImage(page)).types).toContain("image/png");
    await context.close();
  });

  test("responsividade: em janela estreita a barra quebra linha sem rolagem horizontal e o botão continua usável", async ({ browser }) => {
    const { context } = await newContext(browser, { viewport: { width: 760, height: 900 } });
    const page = await context.newPage();
    await openSlide(page, 1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    for (const name of ["Captura para slide", "Imprimir"]) await expect(page.getByRole("button", { name })).toBeInViewport();
    await expect(page.getByRole("link", { name: "Lista contínua" })).toBeInViewport();
    await copyAndWait(page, "copied");
    await context.close();
  });

  test("impressão convencional: barra, flash e toast ficam fora do papel (no-print)", async ({ browser }) => {
    const { context } = await newContext(browser);
    const page = await context.newPage();
    await openSlide(page, 1);
    await copyAndWait(page, "copied");
    await page.emulateMedia({ media: "print" });
    for (const selector of [".no-print.sticky", "[data-print-copy-flash]", "[data-print-copy-toast]"]) {
      const classes = await page.locator(selector).getAttribute("class");
      expect(classes).toContain("no-print");
    }
    await context.close();
  });

  test("T14 — pontos de entrada do Modo Print e consumidores do módulo de captura inalterados", () => {
    const read = (file: string) => fs.readFileSync(path.join(root, file), "utf8");
    expect(read("app/simulados/[id]/editar/page-client.tsx")).toContain("/print?popup=1&mode=slide&question=1");
    expect(read("app/simulados/[id]/SimuladoDetailActions.tsx")).toContain("/print?popup=1");
    const capture = read("app/questoes/[id]/preview/question-image-capture.tsx");
    expect(capture).toContain("export async function copyQuestionCaptureToClipboard(data: QuestionCaptureData) {\n  return writeCapturePngToClipboard(() => renderQuestionCapture(data));");
    expect(read("app/simulados/[id]/print/PrintSlideCopy.ts")).toContain('from "@/app/questoes/[id]/preview/question-image-capture"');
    expect(read("app/simulados/[id]/print/PrintSlideCopy.ts")).not.toMatch(/import\("html2canvas"\)|new ClipboardItem/);
  });
});

// ---------------------------------------------------------------------------
// Navegadores instalados e colagem real (Windows): Chrome, Edge e PowerPoint
// ---------------------------------------------------------------------------

function powershell(script: string) {
  return execFileSync("powershell.exe", ["-NoProfile", "-STA", "-Command", script], { encoding: "utf8" }).trim();
}

test.describe("Modo Print — colagem real fora do navegador (Windows)", () => {
  test.describe.configure({ mode: "serial" });
  test.skip(process.platform !== "win32", "Somente no Windows");
  // Abre janelas do Chrome/Edge e sobrescreve a área de transferência do usuário: só sob pedido.
  test.skip(process.env.PRINT_PASTE_REAL !== "1", "Defina PRINT_PASTE_REAL=1 para a colagem real (Chrome, Edge e PowerPoint)");

  for (const channel of ["chrome", "msedge"] as const) {
    test(`${channel}: a imagem copiada chega à área de transferência do Windows e é colada no PowerPoint`, async () => {
      test.setTimeout(180_000);
      // Com janela: o navegador headless usa uma área de transferência própria, isolada da do Windows.
      const browser = await chromium.launch({ channel, headless: false });
      try {
        const { context, unexpected } = await newContext(browser);
        const page = await context.newPage();
        await openSlide(page, 3);
        const metrics = await frameMetrics(page);
        await copyAndWait(page, "copied");
        expectSlideImage(await readClipboardImage(page), metrics);

        // 1) Área de transferência do sistema operacional.
        const system = powershell(
          "Add-Type -AssemblyName System.Windows.Forms; $i = [System.Windows.Forms.Clipboard]::GetImage(); if ($i) { \"$($i.Width)x$($i.Height)\" } else { 'sem-imagem' }",
        );
        expect(system).toMatch(/^\d+x\d+$/);
        const [width, height] = system.split("x").map(Number);
        expect(Math.abs(width - metrics.width * SCALE)).toBeLessThanOrEqual(SCALE);
        expect(Math.abs(height - metrics.height * SCALE)).toBeLessThanOrEqual(SCALE);

        // 2) Ctrl+V real no PowerPoint (apresentação temporária sem janela, fechada sem salvar).
        const pasted = powershell(`
          $running = [bool](Get-Process POWERPNT -ErrorAction SilentlyContinue)
          $ppt = New-Object -ComObject PowerPoint.Application
          $pres = $ppt.Presentations.Add(0)
          try {
            $pres.PageSetup.SlideWidth = 960; $pres.PageSetup.SlideHeight = 540
            $slide = $pres.Slides.Add(1, 12)
            $shape = $slide.Shapes.Paste().Item(1)
            "$($shape.Type)|$([math]::Round($shape.Width / $shape.Height, 3))"
          } finally {
            $pres.Close()
            if (-not $running) { $ppt.Quit() }
          }
        `);
        const [type, ratio] = pasted.split("|");
        expect(type).toBe("13"); // msoPicture
        expect(Math.abs(Number(ratio) - 16 / 9)).toBeLessThan(0.01);
        expect(unexpected).toEqual([]);
        await context.close();
      } finally {
        await browser.close();
      }
    });
  }
});
