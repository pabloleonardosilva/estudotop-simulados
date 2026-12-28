/* eslint-disable @typescript-eslint/no-explicit-any */
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";

// Modal "Excluir aluno e todo o histórico" na tela REAL do perfil do aluno
// (AlunoAdminDetalheClient), com React 19 no Chromium e o CSS do build.
// Bug reproduzido: clicar em "Excluir definitivamente" não gerava POST /hard-delete
// e nenhum aviso ficava perceptível. Rede e navegação são stubs; dados fictícios.

const root = process.cwd();
const ORIGIN = "http://localhost:47395";
const STUDENT_ID = "11111111-1111-4111-8111-111111111111";
const HARD_DELETE_URL = `/api/admin/students/${STUDENT_ID}/hard-delete`;

const STUDENT = {
  id: STUDENT_ID, name: "Aluno Teste", email: "student.test@example.com", phone: null, cpf: null, avatar_url: null,
  status: "active", notes: null, desired_contests: null, origin: "Manual", last_login_at: null,
  created_at: "2026-12-01T00:00:00Z", updated_at: "2026-12-01T00:00:00Z", welcome_email_status: null,
  welcome_email_sent_at: null, welcome_email_attempted_at: null, welcome_email_error: null, approved_at: null,
};

const STUBS: Record<string, string> = {
  "next/navigation": `
    export function useRouter() { return { push: (url: string) => { (window as any).__nav.push(url); }, refresh() {}, back() {} }; }
    export function useSearchParams() { return new URLSearchParams(window.location.search); }
    export function usePathname() { return window.location.pathname; }`,
  "next/link": `
    import { createElement } from "react";
    export default function Link({ href, children, ...rest }: any) { return createElement("a", { href, ...rest }, children); }`,
  "@/lib/supabase/adminFetch": "export async function adminFetch(url: string, init: any) { return (window as any).__adminFetch(url, init); }",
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
    import AlunoAdminDetalheClient from "@/app/admin/alunos/[id]/page-client";
    const w = window as any;
    createRoot(document.getElementById("root")!).render(
      <AlunoAdminDetalheClient student={w.__STUDENT__} activityLog={[]} usageSessions={[]} systemActivities={[]}
        jornadas={[]} availableJornadas={[]} emailHistory={[]} studentEvents={[]} availableEvents={[]} />
    );
    w.__mounted = true;
  `;
  const entryId = add(path.join(root, "__student_hard_delete_entry__.tsx"), entry);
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
  if (!css.includes("max-h-\\[92vh\\]")) throw new Error("Rode `npm run build` antes desta suíte.");
  return files;
}

let bundleCache: string | null = null;
let cssCache: string[] | null = null;

// __hardResponses: fila de respostas do POST /hard-delete; "pending" mantém a
// requisição aberta até window.__release(status, body).
async function installRoutes(context: BrowserContext) {
  bundleCache ??= buildBundle();
  cssCache ??= builtCss();
  const html = () => {
    const links = cssCache!.map((file) => `<link rel="stylesheet" href="/_next/static/chunks/${file}">`).join("");
    return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${links}</head>
      <body><div class="et-interface-dark min-h-dvh bg-[#03070D]"><main class="et-admin-dark-content min-w-0 flex-1"><div id="root"></div></main></div>
      <script>window.__STUDENT__=${JSON.stringify(STUDENT)};window.__nav=[];window.__calls=[];window.__hardResponses=[];
      function __json(status, body){return new Response(JSON.stringify(body),{status:status,headers:{"Content-Type":"application/json"}});}
      window.__adminFetch=function(url, init){
        var method=(init&&init.method)||"GET";
        window.__calls.push({url:url,method:method,body:init&&init.body?JSON.parse(init.body):null});
        if(method==="DELETE"&&/\\/api\\/admin\\/students\\/[^/]+$/.test(url)) return Promise.resolve(__json(409,{ok:false,code:"STUDENT_HAS_HISTORY",message:"Este aluno possui histórico.",dependencies:[{type:"jornadas",count:1},{type:"tentativas",count:2},{type:"topcoins",count:1}]}));
        if(/\\/hard-delete$/.test(url)){
          var next=window.__hardResponses.shift()||{status:200,body:{ok:true,mode:"full_identity",message:"ok"}};
          if(next==="pending") return new Promise(function(resolve){window.__release=function(status,body){resolve(__json(status,body));};});
          return Promise.resolve(__json(next.status,next.body));
        }
        return Promise.resolve(__json(200,{ok:true}));
      };</script>
      <script src="/__bundle.js"></script></body></html>`;
  };
  await context.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.protocol === "data:" || url.protocol === "blob:") return route.continue();
    if (url.origin !== ORIGIN) return route.abort();
    if (url.pathname === `/admin/alunos/${STUDENT_ID}`) return route.fulfill({ contentType: "text/html", body: html() });
    if (url.pathname === "/__bundle.js") return route.fulfill({ contentType: "text/javascript", body: bundleCache! });
    if (url.pathname.startsWith("/_next/static/")) {
      const file = path.join(root, ".next", decodeURIComponent(url.pathname.slice("/_next".length)));
      if (fs.existsSync(file)) return route.fulfill({ path: file });
    }
    return route.fulfill({ status: 404, body: url.pathname });
  });
}

// Viewport baixo, como o print do bug (modal com rolagem própria).
test.use({ viewport: { width: 1280, height: 600 } });

let context: BrowserContext;
test.beforeEach(async ({ browser }) => {
  context = await browser.newContext({ viewport: { width: 1280, height: 600 } });
  await installRoutes(context);
});
test.afterEach(async () => { await context.close(); });

async function openHardDeleteModal() {
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`${ORIGIN}/admin/alunos/${STUDENT_ID}`);
  await page.waitForFunction(() => (window as any).__mounted === true);
  await page.getByRole("button", { name: "Excluir definitivamente" }).first().click();
  await page.locator("#delete-confirm-input").fill("EXCLUIR");
  await modalOf(page, "#delete-confirm-input").getByRole("button", { name: "Excluir definitivamente" }).click();
  await page.getByRole("button", { name: "Excluir aluno e todo o histórico" }).click();
  await page.locator("#hard-delete-password-input").waitFor();
  return { page, errors };
}

const modalOf = (page: Page, inner: string) => page.locator(inner).locator("xpath=ancestor::div[contains(@class,'max-w-lg')]");
const finalButton = (page: Page) => modalOf(page, "#hard-delete-password-input").getByRole("button", { name: /^(Excluir definitivamente|Excluindo…)$/ });
const hardCalls = (page: Page) => page.evaluate(() => (window as any).__calls.filter((call: any) => /\/hard-delete$/.test(call.url)));

test.describe("Modal reforçado — o clique em \"Excluir definitivamente\" envia o hard-delete", () => {
  test("senha digitada + EXCLUIR: exatamente um POST com o contrato real e redirecionamento", async () => {
    const { page, errors } = await openHardDeleteModal();
    await page.locator("#hard-delete-password-input").fill("senha-ficticia-123");
    await page.locator("#hard-delete-confirm-input").fill("EXCLUIR");
    await finalButton(page).click();
    await expect.poll(() => page.evaluate(() => (window as any).__nav)).toEqual(["/admin/alunos"]);
    expect(await hardCalls(page)).toEqual([{ url: HARD_DELETE_URL, method: "POST", body: { password: "senha-ficticia-123", confirmation: "EXCLUIR" } }]);
    await expect(page.locator("#hard-delete-password-input")).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("autofill: senha só no DOM (estado React vazio) sobrevive ao re-render de EXCLUIR e é enviada", async () => {
    const { page, errors } = await openHardDeleteModal();
    // Preenchimento do gerenciador de senhas sem evento que o React perceba.
    await page.evaluate(() => { (document.getElementById("hard-delete-password-input") as HTMLInputElement).value = "senha-preenchida-pelo-navegador"; });
    await page.locator("#hard-delete-confirm-input").fill("EXCLUIR");
    await expect(page.locator("#hard-delete-password-input")).toHaveValue("senha-preenchida-pelo-navegador");
    await finalButton(page).click();
    await expect.poll(() => hardCalls(page)).toEqual([{ url: HARD_DELETE_URL, method: "POST", body: { password: "senha-preenchida-pelo-navegador", confirmation: "EXCLUIR" } }]);
    expect(errors).toEqual([]);
  });

  test("senha ausente: nenhum request, aviso visível junto ao botão, foco no campo e sem loading", async () => {
    const { page } = await openHardDeleteModal();
    await page.locator("#hard-delete-confirm-input").fill("EXCLUIR");
    await finalButton(page).click();
    const alert = modalOf(page, "#hard-delete-password-input").getByRole("alert");
    await expect(alert).toHaveText("Informe sua senha de administrador para confirmar.");
    await expect(alert).toBeInViewport();
    await expect(finalButton(page)).toBeInViewport();
    await expect(page.locator("#hard-delete-password-input")).toBeFocused();
    await expect(finalButton(page)).toHaveText("Excluir definitivamente");
    await expect(finalButton(page)).toBeEnabled();
    expect(await hardCalls(page)).toEqual([]);
  });

  test("confirmação diferente de EXCLUIR: botão desabilitado e nenhum request", async () => {
    const { page } = await openHardDeleteModal();
    await page.locator("#hard-delete-password-input").fill("senha-ficticia-123");
    await page.locator("#hard-delete-confirm-input").fill("excluir agora");
    await expect(finalButton(page)).toBeDisabled();
    await finalButton(page).click({ force: true });
    expect(await hardCalls(page)).toEqual([]);
  });

  test("loading: botão desabilitado durante o request, clique duplo não duplica, e 500 devolve o botão com erro", async () => {
    const { page } = await openHardDeleteModal();
    await page.evaluate(() => { (window as any).__hardResponses.push("pending"); });
    await page.locator("#hard-delete-password-input").fill("senha-ficticia-123");
    await page.locator("#hard-delete-confirm-input").fill("EXCLUIR");
    await finalButton(page).dblclick();
    await expect(finalButton(page)).toHaveText("Excluindo…");
    await expect(finalButton(page)).toBeDisabled();
    await page.evaluate(() => (window as any).__release(500, { ok: false, message: "Exclusão interrompida ao limpar o histórico." }));
    const alert = modalOf(page, "#hard-delete-password-input").getByRole("alert");
    await expect(alert).toHaveText("Exclusão interrompida ao limpar o histórico.");
    await expect(finalButton(page)).toHaveText("Excluir definitivamente");
    await expect(finalButton(page)).toBeEnabled();
    expect(await hardCalls(page)).toHaveLength(1);
  });

  test("403 (senha incorreta): request enviado, erro exibido, modal utilizável e nova tentativa possível", async () => {
    const { page } = await openHardDeleteModal();
    await page.evaluate(() => { (window as any).__hardResponses.push({ status: 403, body: { ok: false, message: "Senha incorreta. Nenhum dado foi excluído." } }); });
    await page.locator("#hard-delete-password-input").fill("senha-errada");
    await page.locator("#hard-delete-confirm-input").fill("EXCLUIR");
    await finalButton(page).click();
    const alert = modalOf(page, "#hard-delete-password-input").getByRole("alert");
    await expect(alert).toHaveText("Senha incorreta. Nenhum dado foi excluído.");
    await expect(alert).toBeInViewport();
    await expect(page.locator("#hard-delete-password-input")).toHaveValue("");
    await page.locator("#hard-delete-password-input").fill("senha-correta");
    await finalButton(page).click();
    await expect.poll(() => page.evaluate(() => (window as any).__nav)).toEqual(["/admin/alunos"]);
    expect((await hardCalls(page)).map((call: any) => call.body.password)).toEqual(["senha-errada", "senha-correta"]);
  });
});
