import type { JornadaReleaseMode } from "@/app/admin/jornadas/utils";

type ScheduleItem = {
  order: number;
  title: string;
  scheduledReleaseAt: string | null;
  releasedAt?: string | null;
  status: string;
  highlight?: boolean;
};

type WelcomeParams = {
  studentName: string;
  jornadaTitle: string;
  startedAt: string;
  expiresAt: string;
  totalSimulados: number;
  examDate?: string | null;
  effectiveEndDate?: string | null;
  jornadaUrl: string;
  firstSimuladoTitle?: string | null;
  schedule?: ScheduleItem[];
};

type ReleasedParams = {
  studentName: string;
  simuladoTitle: string;
  jornadaTitle: string;
  position: number;
  total: number;
  expiresAt: string;
  simuladoUrl: string;
  schedule?: ScheduleItem[];
};

function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat("pt-BR").format(new Date(value + "T00:00:00"));
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function statusLabel(status: string): string {
  if (status === "completed") return "Concluído";
  if (status === "in_progress") return "Em andamento";
  if (status === "available") return "Disponível";
  if (status === "locked_late") return "Atrasado";
  if (status === "locked") return "Aguardando liberação";
  return status || "—";
}

export function shell(title: string, preheader: string, body: string): string {
  return `
  <div style="margin:0;padding:0;background:#f8fafc;font-family:Inter,Arial,Helvetica,sans-serif;color:#0f172a;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader)}</div>
    <div style="max-width:720px;margin:0 auto;padding:28px 16px;">
      <div style="background:#0f172a;border-radius:28px 28px 0 0;padding:26px 28px;color:#fff;">
        <div style="font-size:12px;letter-spacing:0.18em;text-transform:uppercase;color:#fb923c;font-weight:700;">EstudoTOP Simulados</div>
        <h1 style="margin:10px 0 0;font-size:24px;line-height:1.25;">${escapeHtml(title)}</h1>
      </div>
      <div style="background:#fff;border:1px solid #e2e8f0;border-top:0;border-radius:0 0 28px 28px;padding:28px;">
        ${body}
      </div>
      <p style="text-align:center;color:#94a3b8;font-size:12px;margin:18px 0 0;">Mensagem automática da plataforma EstudoTOP Simulados.</p>
    </div>
  </div>`;
}

function scheduleTable(schedule: ScheduleItem[] | undefined): string {
  if (!schedule || schedule.length === 0) return "";

  const rows = schedule.map((item) => `
    <tr style="background:${item.highlight ? "#fff7ed" : "#ffffff"};">
      <td style="padding:12px;border-bottom:1px solid #e2e8f0;font-weight:700;color:#0f172a;">${item.order}</td>
      <td style="padding:12px;border-bottom:1px solid #e2e8f0;color:#0f172a;">${escapeHtml(item.title)}</td>
      <td style="padding:12px;border-bottom:1px solid #e2e8f0;color:#475569;">${formatDate(item.scheduledReleaseAt)}</td>
      <td style="padding:12px;border-bottom:1px solid #e2e8f0;color:#475569;">${item.releasedAt ? formatDate(item.releasedAt.slice(0, 10)) : "—"}</td>
      <td style="padding:12px;border-bottom:1px solid #e2e8f0;font-weight:700;color:${item.highlight ? "#ea580c" : "#334155"};">${statusLabel(item.status)}</td>
    </tr>`).join("");

  return `
    <h2 style="font-size:18px;margin:26px 0 12px;color:#0f172a;">Cronograma da Jornada</h2>
    <div style="overflow:hidden;border:1px solid #e2e8f0;border-radius:18px;">
      <table width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;font-size:13px;">
        <thead>
          <tr style="background:#f8fafc;color:#475569;text-align:left;">
            <th style="padding:12px;border-bottom:1px solid #e2e8f0;">#</th>
            <th style="padding:12px;border-bottom:1px solid #e2e8f0;">Simulado</th>
            <th style="padding:12px;border-bottom:1px solid #e2e8f0;">Previsto</th>
            <th style="padding:12px;border-bottom:1px solid #e2e8f0;">Liberado</th>
            <th style="padding:12px;border-bottom:1px solid #e2e8f0;">Status</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

export function jornadaWelcomeTemplate(params: WelcomeParams): string {
  const hasLinkedSimulados = Boolean(params.firstSimuladoTitle) || Boolean(params.schedule?.length);
  const firstSimulado = params.firstSimuladoTitle
    ? `<div style="margin:20px 0;padding:18px;border-radius:18px;background:#fff7ed;border:1px solid #fed7aa;">
        <div style="font-size:12px;text-transform:uppercase;letter-spacing:0.14em;color:#ea580c;font-weight:800;">Primeiro simulado liberado</div>
        <p style="margin:8px 0 0;font-size:16px;font-weight:800;color:#0f172a;">${escapeHtml(params.firstSimuladoTitle)}</p>
      </div>`
    : "";

  const emptyNotice = !hasLinkedSimulados
    ? `<div style="margin:20px 0;padding:18px;border-radius:18px;background:#f8fafc;border:1px dashed #cbd5e1;color:#475569;">
        <strong style="color:#0f172a;">Ainda não há simulados disponíveis nesta Jornada.</strong><br />
        Assim que um simulado for liberado para você, enviaremos um novo aviso por email. Enquanto isso, acompanhe sua área do aluno e siga o cronograma da Jornada.
      </div>`
    : "";

  return shell(
    `Bem-vindo à ${params.jornadaTitle}`,
    `Você foi matriculado na Jornada ${params.jornadaTitle}.`,
    `
      <p style="margin:0 0 18px;font-size:16px;line-height:1.6;">Olá, <strong>${escapeHtml(params.studentName)}</strong>.</p>
      <p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#334155;">Sua matrícula na Jornada <strong>${escapeHtml(params.jornadaTitle)}</strong> foi criada com sucesso.</p>

      <div style="display:grid;gap:12px;margin:18px 0;">
        <div style="padding:14px;border-radius:16px;background:#f8fafc;border:1px solid #e2e8f0;"><strong>Início:</strong> ${formatDate(params.startedAt)}</div>
        <div style="padding:14px;border-radius:16px;background:#f8fafc;border:1px solid #e2e8f0;"><strong>Acesso até:</strong> ${formatDate(params.expiresAt)}</div>
        <div style="padding:14px;border-radius:16px;background:#f8fafc;border:1px solid #e2e8f0;"><strong>Total de simulados:</strong> ${params.totalSimulados}</div>
        ${params.examDate ? `<div style="padding:14px;border-radius:16px;background:#f8fafc;border:1px solid #e2e8f0;"><strong>Data da prova:</strong> ${formatDate(params.examDate)}</div>` : ""}
        ${params.effectiveEndDate ? `<div style="padding:14px;border-radius:16px;background:#f8fafc;border:1px solid #e2e8f0;"><strong>Liberação planejada até:</strong> ${formatDate(params.effectiveEndDate)}</div>` : ""}
      </div>

      ${firstSimulado}
      ${emptyNotice}

      <h2 style="font-size:18px;margin:26px 0 10px;color:#0f172a;">Como funciona</h2>
      <ul style="padding-left:20px;color:#334155;line-height:1.7;font-size:14px;">
        <li>Os simulados são liberados progressivamente.</li>
        <li>O ideal é concluir o simulado anterior para avançar com regularidade.</li>
        <li>Quando houver data de prova, o cronograma é organizado para antecipar as liberações.</li>
        <li>Após a expiração, novas tentativas não poderão ser iniciadas.</li>
      </ul>

      ${scheduleTable(params.schedule)}

      <div style="margin-top:28px;text-align:center;">
        <a href="${params.jornadaUrl}" style="display:inline-block;background:#ea580c;color:#fff;text-decoration:none;font-weight:800;border-radius:14px;padding:14px 20px;">Acessar minhas Jornadas</a>
      </div>
    `,
  );
}

type EnrollmentEmailProps = {
  studentName: string;
  jornadaTitle: string;
  startedAt: string;
  expiresAt: string;
  totalSimulados: number;
  examDate?: string | null;
  releaseMode: JornadaReleaseMode;
  schedule: ScheduleItem[];
  purchasedProduct?: string;
  accountApproved?: boolean;
  renewed?: boolean;
  loginUrl: string;
  ctaUrl: string;
  linkValidity: string;
};

const RELEASE_MODE_TEXT: Record<JornadaReleaseMode, string> = {
  schedule_only: "Cada novo Simulado é liberado na data prevista no cronograma.",
  schedule_and_previous: "Cada novo Simulado é liberado na data prevista no cronograma, desde que o anterior já tenha sido concluído.",
  schedule_and_previous_full_release: "Cada novo Simulado é liberado na data prevista no cronograma, desde que o anterior já tenha sido concluído. Na data do último Simulado, todos os que ainda estiverem bloqueados são liberados.",
};

const LOGIN_TEXT = "Você já possui uma conta no EstudoTOP Simulados. Portanto, não precisa realizar um novo cadastro nem criar outra senha.";
const LOGIN_STEPS = [
  "Clique no botão abaixo.",
  "Entre com seu e-mail e a senha já cadastrada.",
  "Acesse o menu “Minhas Jornadas”.",
  "Localize sua Jornada e acompanhe o cronograma.",
];
const RECOVERY_TEXT = "Não lembra sua senha? Na tela de login, utilize a opção “Esqueci minha senha”.";
const PASSWORD_TEXT = "Como você ainda não definiu sua senha pessoal de acesso ao EstudoTOP Simulados, clique no botão abaixo para criá-la.";
const AFTER_PASSWORD_TEXT = "Depois de definir sua senha, entre na plataforma e acesse sua Jornada no menu “Minhas Jornadas”.";
const APPROVED_TEXT = "Seu cadastro no EstudoTOP Simulados foi aprovado.";
const RENEWED_TEXT = "Seu progresso foi preservado: os Simulados já liberados ou realizados, as tentativas e os resultados continuam na sua conta.";
const enrollmentTitle = (renewed?: boolean) => (renewed ? "Sua matrícula foi renovada!" : "Sua matrícula está confirmada!");
const enrollmentIntro = (renewed?: boolean) => (renewed ? "Você ganhou um novo período de acesso na" : "Você acaba de ser matriculado na");
const NOTICE_TEXT = "Você receberá um aviso por e-mail quando um novo Simulado for liberado.";
const HELP_TEXT = "Se você não reconhece esta matrícula ou precisa de ajuda, responda a este e-mail para falar com nossa equipe.";

/** Títulos como "Jornada PCMG" não repetem a palavra na frase. */
const jornadaPrefix = (title: string) => (/^jornada\b/i.test(title.trim()) ? "" : "Jornada ");

function enrollmentDetails(props: EnrollmentEmailProps): Array<[string, string]> {
  const next = props.schedule.find((item) => item.status !== "completed");
  const label = next && next === props.schedule[0] ? "Primeiro Simulado" : "Próximo Simulado";
  const details: Array<[string, string]> = [
    ["Jornada", props.jornadaTitle],
    ["Início", formatDate(props.startedAt)],
    ["Acesso até", formatDate(props.expiresAt)],
    ["Quantidade de Simulados", String(props.totalSimulados)],
  ];
  if (next) details.push([label, `${next.title} — ${next.status === "locked" ? `previsto para ${formatDate(next.scheduledReleaseAt)}` : "já disponível"}`]);
  else if (!props.schedule.length) details.push(["Simulados", "nenhum disponível no momento"]);
  if (props.examDate) details.push(["Data da prova", formatDate(props.examDate)]);
  return details;
}

function enrollmentSchedule(schedule: ScheduleItem[]): string {
  if (!schedule.length) return "";
  const cell = "padding:10px 8px;border-bottom:1px solid #e2e8f0;text-align:left;vertical-align:top;";
  const rows = schedule.map((item) => `
      <tr>
        <td style="${cell}color:#0f172a;">${item.order}. ${escapeHtml(item.title)}</td>
        <td style="${cell}color:#475569;white-space:nowrap;">${formatDate(item.scheduledReleaseAt)}</td>
        <td style="${cell}font-weight:700;color:${item.status === "locked" ? "#64748b" : "#ea580c"};">${item.status === "locked" ? "Programado" : statusLabel(item.status)}</td>
      </tr>`).join("");
  return `
    <h2 style="font-size:17px;margin:26px 0 12px;color:#0f172a;">Cronograma da sua Jornada</h2>
    <table width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;border:1px solid #e2e8f0;font-size:12px;line-height:1.5;">
      <tr style="background:#f8fafc;color:#475569;"><th style="${cell}">Simulado</th><th style="${cell}">Data</th><th style="${cell}">Situação</th></tr>${rows}
    </table>`;
}

function enrollmentTemplate(props: EnrollmentEmailProps, needsPassword: boolean): string {
  const paragraph = (content: string) => `<p style="margin:0 0 20px;font-size:15px;line-height:1.7;color:#334155;">${content}</p>`;
  const strong = (value: string) => `<strong style="color:#0f172a;">${escapeHtml(value)}</strong>`;
  const rows = enrollmentDetails(props).map(([label, value]) => `<p style="margin:0 0 8px;font-size:15px;line-height:1.6;color:#334155;">${strong(`${label}:`)} ${escapeHtml(value)}</p>`).join("");
  return shell(
    enrollmentTitle(props.renewed),
    `${enrollmentIntro(props.renewed)} ${jornadaPrefix(props.jornadaTitle)}${props.jornadaTitle}.`,
    `
    ${paragraph(`Olá, ${strong(props.studentName)}!`)}
    ${props.accountApproved ? paragraph(APPROVED_TEXT) : ""}
    ${paragraph(`${enrollmentIntro(props.renewed)} ${jornadaPrefix(props.jornadaTitle)}${strong(props.jornadaTitle)}.`)}
    ${props.renewed ? paragraph(RENEWED_TEXT) : ""}
    ${props.purchasedProduct ? paragraph(`Sua matrícula corresponde à compra de ${strong(props.purchasedProduct)}, realizada pela Hotmart. O acesso aos Simulados acontece pelo EstudoTOP Simulados.`) : ""}
    <div style="margin:0 0 22px;padding:20px 20px 12px;border-radius:18px;background:#fff7ed;border:1px solid #fed7aa;">
      ${rows}
    </div>
    ${needsPassword
      ? paragraph(PASSWORD_TEXT)
      : `${paragraph(LOGIN_TEXT)}<ol style="margin:0 0 22px;padding-left:22px;font-size:15px;line-height:1.8;color:#334155;">${LOGIN_STEPS.map((step) => `<li>${step}</li>`).join("")}</ol>`}
    <div style="text-align:center;">
      <a href="${props.ctaUrl}" style="display:inline-block;background:#ea580c;color:#fff;text-decoration:none;font-weight:800;border-radius:14px;padding:15px 22px;">${needsPassword ? "DEFINIR MINHA SENHA" : "ACESSAR ESTUDOTOP SIMULADOS"}</a>
    </div>
    ${needsPassword
      ? `<p style="margin:22px 0 0;font-size:15px;line-height:1.7;color:#334155;">${AFTER_PASSWORD_TEXT}</p>
    <p style="margin:14px 0 0;font-size:13px;line-height:1.6;color:#64748b;">Por segurança, este link vale ${props.linkValidity} e só pode ser usado uma vez. Se ele expirar, <strong>sua matrícula continua confirmada</strong>: na <a href="${props.loginUrl}" style="color:#ea580c;">tela de login</a>, utilize a opção “Esqueci minha senha” com este mesmo e-mail para receber um novo link.</p>`
      : `<p style="margin:22px 0 0;font-size:13px;line-height:1.6;color:#64748b;">${RECOVERY_TEXT}</p>`}
    ${enrollmentSchedule(props.schedule)}
    ${props.schedule.some((item) => item.status === "locked") ? `<p style="margin:14px 0 0;font-size:14px;line-height:1.7;color:#334155;">${RELEASE_MODE_TEXT[props.releaseMode]} ${NOTICE_TEXT}</p>` : ""}
    <p style="margin:22px 0 0;font-size:13px;line-height:1.6;color:#64748b;">${HELP_TEXT}</p>
    <p style="margin:26px 0 0;font-size:15px;line-height:1.7;color:#334155;">Bons estudos!<br /><strong style="color:#0f172a;">Professor Pablo Leonardo</strong><br />EstudoTOP Simulados — Tecnologia a favor da sua aprovação.</p>
    `,
  );
}

function enrollmentPlainText(props: EnrollmentEmailProps, needsPassword: boolean): string {
  const blocks = [
    enrollmentTitle(props.renewed),
    `Olá, ${props.studentName}!`,
    props.accountApproved ? APPROVED_TEXT : "",
    `${enrollmentIntro(props.renewed)} ${jornadaPrefix(props.jornadaTitle)}${props.jornadaTitle}.`,
    props.renewed ? RENEWED_TEXT : "",
    props.purchasedProduct ? `Sua matrícula corresponde à compra de ${props.purchasedProduct}, realizada pela Hotmart. O acesso aos Simulados acontece pelo EstudoTOP Simulados.` : "",
    enrollmentDetails(props).map(([label, value]) => `${label}: ${value}`).join("\n"),
    needsPassword
      ? PASSWORD_TEXT.replace("no botão", "no link")
      : `${LOGIN_TEXT}\n\n${LOGIN_STEPS.map((step, index) => `${index + 1}. ${step.replace("botão", "link")}`).join("\n")}`,
    `${needsPassword ? "DEFINIR MINHA SENHA" : "ACESSAR ESTUDOTOP SIMULADOS"}: ${props.ctaUrl}`,
    needsPassword
      ? `${AFTER_PASSWORD_TEXT}\n\nPor segurança, este link vale ${props.linkValidity} e só pode ser usado uma vez. Se ele expirar, sua matrícula continua confirmada: na tela de login (${props.loginUrl}), utilize a opção “Esqueci minha senha” com este mesmo e-mail para receber um novo link.`
      : RECOVERY_TEXT,
    props.schedule.length ? `Cronograma da sua Jornada:\n${props.schedule.map((item) => `${item.order}. ${item.title} — ${formatDate(item.scheduledReleaseAt)} — ${item.status === "locked" ? "Programado" : statusLabel(item.status)}`).join("\n")}` : "",
    props.schedule.some((item) => item.status === "locked") ? `${RELEASE_MODE_TEXT[props.releaseMode]} ${NOTICE_TEXT}` : "",
    HELP_TEXT,
    "Bons estudos!\nProfessor Pablo Leonardo\nEstudoTOP Simulados — Tecnologia a favor da sua aprovação.",
  ];
  return blocks.filter(Boolean).join("\n\n");
}

/** Confirmação de matrícula para quem já tem senha própria. */
export function approvedStudentJornadaConsolidatedTemplate(props: EnrollmentEmailProps): string {
  return enrollmentTemplate(props, false);
}

/** Confirmação de matrícula para quem ainda precisa definir a primeira senha. */
export function pendingStudentJornadaConsolidatedTemplate(props: EnrollmentEmailProps): string {
  return enrollmentTemplate(props, true);
}

export function approvedStudentJornadaConsolidatedPlainText(props: EnrollmentEmailProps): string {
  return enrollmentPlainText(props, false);
}

export function pendingStudentJornadaConsolidatedPlainText(props: EnrollmentEmailProps): string {
  return enrollmentPlainText(props, true);
}

export function simuladoReleasedTemplate(params: ReleasedParams): string {
  const greeting = params.studentName ? `Olá, ${escapeHtml(params.studentName)}!` : "Olá!";

  const scheduleSection = params.schedule?.length
    ? `<h2 style="font-size:18px;margin:26px 0 12px;color:#0f172a;">Cronograma da sua jornada</h2>${scheduleTable(params.schedule)}`
    : "";

  return shell(
    "Novo simulado disponível!",
    `O simulado ${params.simuladoTitle} foi liberado na Jornada ${params.jornadaTitle}.`,
    `
      <p style="margin:0 0 18px;font-size:16px;line-height:1.65;">${greeting}</p>
      <p style="margin:0 0 18px;font-size:15px;line-height:1.7;color:#334155;">Temos uma novidade para você! 🎯</p>
      <p style="margin:0 0 10px;font-size:15px;line-height:1.7;color:#334155;">O simulado:</p>
      <div style="margin:0 0 18px;padding:18px;border-radius:18px;background:#fff7ed;border:1px solid #fed7aa;text-align:center;">
        <p style="margin:0;font-size:18px;font-weight:900;color:#0f172a;">📚 ${escapeHtml(params.simuladoTitle)}</p>
        <p style="margin:6px 0 0;color:#64748b;font-size:13px;">Simulado ${params.position} de ${params.total || params.position}</p>
      </div>
      <p style="margin:0 0 10px;font-size:15px;line-height:1.7;color:#334155;">pertencente à jornada:</p>
      <div style="margin:0 0 18px;padding:18px;border-radius:18px;background:#0f172a;color:#fff;text-align:center;">
        <p style="margin:0;font-size:18px;font-weight:900;">🚀 ${escapeHtml(params.jornadaTitle)}</p>
      </div>
      <p style="margin:0 0 18px;font-size:15px;line-height:1.7;color:#334155;">acaba de ser liberado em sua área do aluno.</p>
      <p style="margin:0 0 18px;font-size:15px;line-height:1.7;color:#334155;">Este é mais um passo importante dentro da sua preparação e uma excelente oportunidade para testar seus conhecimentos, identificar pontos de melhoria e acompanhar sua evolução.</p>
      <p style="margin:0 0 18px;font-size:15px;line-height:1.7;color:#334155;">Lembre-se de que os simulados fazem parte de um planejamento pensado para ajudá-lo(a) a chegar cada vez mais preparado(a) ao dia da prova.</p>
      <p style="margin:0 0 18px;font-size:15px;line-height:1.7;color:#334155;">📌 Todas as informações sobre sua jornada, simulados disponíveis, cronograma, resultados e relatórios de desempenho podem ser consultadas diretamente na plataforma.</p>
      <div style="margin-top:24px;text-align:center;">
        <a href="${params.simuladoUrl}" style="display:inline-block;background:#ea580c;color:#fff;text-decoration:none;font-weight:800;border-radius:14px;padding:15px 22px;">Acessar simulado liberado</a>
      </div>
      <div style="margin:22px 0 0;padding:14px;border-radius:14px;background:#f8fafc;border:1px solid #e2e8f0;color:#64748b;font-size:13px;text-align:center;">
        Acesso à Jornada até: <strong style="color:#0f172a;">${formatDate(params.expiresAt)}</strong>
      </div>
      ${scheduleSection}
    `,
  );
}

export function simuladoReleasedPlainText(params: ReleasedParams): string {
  const greeting = params.studentName ? `Olá, ${params.studentName}!` : "Olá!";
  const schedule = params.schedule?.length
    ? `

Cronograma da jornada:
${params.schedule
        .map((item) => `${item.order}. ${item.title} — ${statusLabel(item.status)} — previsão: ${formatDate(item.scheduledReleaseAt)}${item.releasedAt ? ` — liberado em: ${formatDate(item.releasedAt.slice(0, 10))}` : ""}`)
        .join("\n")}`
    : "";

  return `${greeting}

Temos uma novidade para você! 🎯

O simulado:

📚 ${params.simuladoTitle}

pertencente à jornada:

🚀 ${params.jornadaTitle}

acaba de ser liberado em sua área do aluno.

Este é mais um passo importante dentro da sua preparação e uma excelente oportunidade para testar seus conhecimentos, identificar pontos de melhoria e acompanhar sua evolução.

Lembre-se de que os simulados fazem parte de um planejamento pensado para ajudá-lo(a) a chegar cada vez mais preparado(a) ao dia da prova.

📌 Todas as informações sobre sua jornada, simulados disponíveis, cronograma, resultados e relatórios de desempenho podem ser consultadas diretamente na plataforma.

Acesse sua área do aluno e confira o novo conteúdo liberado para você.

Desejamos uma excelente prova e muito sucesso em sua preparação!

Conte sempre conosco.

Equipe EstudoTOP

Link do simulado: ${params.simuladoUrl}
Acesso à Jornada até: ${formatDate(params.expiresAt)}${schedule}`;
}
