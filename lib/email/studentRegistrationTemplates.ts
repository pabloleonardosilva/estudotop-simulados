import { shell } from "@/app/lib/email/jornadaEmailTemplates";

type PublicRegistrationCodeEmailProps = {
  studentName: string;
  code: string;
  expiresInMinutes: number;
};

type AdminInviteEmailProps = {
  studentName: string;
  email: string;
  confirmUrl: string;
  expiresInHours: number;
};

type EventContinueRegistrationEmailProps = {
  eventName: string;
  continueUrl: string;
};

type EventReminderEmailProps = {
  eventName: string;
  startsAtLabel: string;
  professorNames: string[];
  eventUrl: string;
};

type EventEnrollmentEmailProps = {
  studentName: string;
  eventName: string;
  startsAtLabel: string;
  endsAtLabel: string;
  questionCount: number | null;
  timeLimitMinutes: number | null | undefined;
  needsPassword: boolean;
  ctaUrl: string;
  eventUrl: string;
  linkValidity: string;
  purchasedProduct?: string;
};

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

export function publicRegistrationCodeTemplate({
  studentName,
  code,
  expiresInMinutes,
}: PublicRegistrationCodeEmailProps) {
  return shell(
    "Confirme seu cadastro",
    `Use o código abaixo para confirmar seu cadastro no EstudoTOP.`,
    `
    <p style="margin:0 0 18px;font-size:16px;line-height:1.65;">Olá, <strong>${escapeHtml(studentName)}</strong>!</p>
    <p style="margin:0 0 20px;font-size:15px;line-height:1.7;color:#334155;">Use o código abaixo para confirmar seu cadastro na plataforma EstudoTOP Simulados.</p>
    <div style="margin:22px 0;padding:22px;border-radius:18px;background:#fff7ed;border:1px solid #fed7aa;text-align:center;">
      <div style="font-size:12px;text-transform:uppercase;letter-spacing:0.16em;color:#ea580c;font-weight:800;">Código de confirmação</div>
      <div style="margin:10px 0 0;font-size:36px;letter-spacing:8px;font-weight:900;color:#0f172a;">${code}</div>
    </div>
    <p style="margin:0;font-size:14px;line-height:1.7;color:#64748b;">Este código expira em ${expiresInMinutes} minutos. Não compartilhe este código com ninguém.</p>
    <p style="margin:18px 0 0;font-size:15px;line-height:1.7;color:#334155;">Depois da confirmação, seu cadastro ficará registrado para análise da equipe EstudoTOP.</p>
    `,
  );
}

export function adminInviteConfirmationTemplate({
  studentName,
  email,
  confirmUrl,
  expiresInHours,
}: AdminInviteEmailProps) {
  return shell(
    "Confirme seu acesso",
    "Seu acesso à plataforma EstudoTOP Simulados foi criado.",
    `
    <p style="margin:0 0 20px;font-size:15px;line-height:1.7;color:#334155;">Olá, <strong style="color:#0f172a;">${escapeHtml(studentName)}</strong>. Seu acesso à plataforma EstudoTOP Simulados foi criado. Para ativar o cadastro, confirme pelo botão abaixo.</p>
    <div style="margin:0 0 22px;padding:20px;border-radius:18px;background:#fff7ed;border:1px solid #fed7aa;">
      <p style="margin:0 0 12px;font-size:12px;text-transform:uppercase;letter-spacing:0.14em;color:#ea580c;font-weight:800;">Confirmação do cadastro</p>
      <p style="margin:0;font-size:15px;line-height:1.7;color:#334155;"><strong style="color:#0f172a;">E-mail:</strong> ${escapeHtml(email)}<br />Depois da confirmação e liberação, você receberá um link para definir sua senha pessoal.</p>
    </div>
    <div style="text-align:center;">
      <a href="${confirmUrl}" style="display:inline-block;background:#ea580c;color:#fff;text-decoration:none;font-weight:800;border-radius:14px;padding:15px 22px;">Confirmar meu cadastro</a>
    </div>
    <p style="margin:22px 0 0;font-size:12px;line-height:1.6;color:#64748b;">Este link expira em ${expiresInHours} horas. Se o botão não funcionar, copie e cole este endereço no navegador:<br /><span style="word-break:break-all;">${confirmUrl}</span></p>
    `,
  );
}

export function eventContinueRegistrationTemplate({ eventName, continueUrl }: EventContinueRegistrationEmailProps) {
  const safeEventName = escapeHtml(eventName);
  return shell(
    "Continue sua inscrição no Evento",
    `Continue sua inscrição no Evento ${eventName}.`,
    `
    <p style="margin:0 0 20px;font-size:15px;line-height:1.7;color:#334155;">Recebemos uma solicitação para participar do Evento <strong style="color:#0f172a;">${safeEventName}</strong>.</p>
    <p style="margin:0 0 24px;font-size:15px;line-height:1.7;color:#334155;">Clique no botão abaixo para continuar seu cadastro no EstudoTOP.</p>
    <div style="text-align:center;">
      <a href="${continueUrl}" style="display:inline-block;background:#ea580c;color:#fff;text-decoration:none;font-weight:800;border-radius:14px;padding:15px 22px;">Continuar cadastro</a>
    </div>
    <p style="margin:22px 0 0;font-size:13px;line-height:1.6;color:#64748b;">Por segurança, este link possui validade limitada. Se o botão não funcionar, copie e cole este endereço no navegador:<br /><span style="word-break:break-all;">${continueUrl}</span></p>
    `,
  );
}

export function eventContinueRegistrationPlainText({ eventName, continueUrl }: EventContinueRegistrationEmailProps) {
  return `Continue sua inscrição no Evento ${eventName}

Recebemos uma solicitação para participar do Evento ${eventName}. Acesse o link abaixo para continuar seu cadastro no EstudoTOP.

${continueUrl}

Por segurança, este link possui validade limitada.

EstudoTOP Simulados`;
}

function durationLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} minuto${minutes === 1 ? "" : "s"}`;
  const hours = Math.floor(minutes / 60);
  return `${hours} hora${hours === 1 ? "" : "s"}${minutes % 60 ? ` e ${durationLabel(minutes % 60)}` : ""}`;
}

function enrollmentDetails({ eventName, startsAtLabel, endsAtLabel, questionCount, timeLimitMinutes }: EventEnrollmentEmailProps): Array<[string, string]> {
  return [
    ["Evento", eventName],
    ["Início", startsAtLabel],
    ["Encerramento", endsAtLabel],
    ...(questionCount ? [["Questões", String(questionCount)] as [string, string]] : []),
    ...(timeLimitMinutes === undefined ? [] : [["Duração do Simulado", timeLimitMinutes ? durationLabel(timeLimitMinutes) : "Sem limite de tempo"] as [string, string]]),
  ];
}

const ENROLLMENT_LOGIN_TEXT = "Você já possui uma conta no EstudoTOP Simulados. Para acessar seu Simulado, basta entrar na plataforma utilizando seu e-mail e a senha que você já cadastrou.";
const ENROLLMENT_LOGIN_STEPS = ["Clique no botão abaixo.", "Entre utilizando seu e-mail e sua senha.", "No menu, clique em Eventos.", "Localize o Evento e acesse seu Simulado."];
const ENROLLMENT_RECOVERY_TEXT = "Não lembra sua senha? Na tela de login, clique em “Esqueci minha senha” para criar uma nova.";
const ENROLLMENT_PASSWORD_TEXT = "Sua inscrição já está confirmada! Como você ainda não definiu sua senha de acesso à plataforma, clique no botão abaixo para criar sua senha. Depois, faça login e acesse a opção Eventos.";

export function eventEnrollmentTemplate(props: EventEnrollmentEmailProps) {
  const { studentName, eventName, needsPassword, ctaUrl, eventUrl, linkValidity, purchasedProduct } = props;
  const paragraph = (content: string) => `<p style="margin:0 0 20px;font-size:15px;line-height:1.7;color:#334155;">${content}</p>`;
  const rows = enrollmentDetails(props).map(([label, value]) => `<p style="margin:0 0 8px;font-size:15px;line-height:1.6;color:#334155;"><strong style="color:#0f172a;">${label}:</strong> ${escapeHtml(value)}</p>`).join("");
  return shell(
    "Sua inscrição está confirmada!",
    `Sua inscrição no Evento ${eventName} foi realizada com sucesso.`,
    `
    ${paragraph(`Olá, <strong style="color:#0f172a;">${escapeHtml(studentName)}</strong>!`)}
    ${paragraph(`Sua inscrição no Evento <strong style="color:#0f172a;">${escapeHtml(eventName)}</strong> foi realizada com sucesso.`)}
    ${purchasedProduct ? paragraph(`Ela corresponde à sua compra de <strong style="color:#0f172a;">${escapeHtml(purchasedProduct)}</strong> pela Hotmart. O acesso acontece pelo EstudoTOP Simulados, e não pela área da Hotmart.`) : ""}
    <div style="margin:0 0 22px;padding:20px 20px 12px;border-radius:18px;background:#fff7ed;border:1px solid #fed7aa;">
      ${rows}
      <p style="margin:0 0 8px;font-size:12px;color:#64748b;">Datas no horário de Brasília.</p>
    </div>
    ${needsPassword
      ? paragraph(ENROLLMENT_PASSWORD_TEXT)
      : `${paragraph(ENROLLMENT_LOGIN_TEXT)}<ol style="margin:0 0 22px;padding-left:22px;font-size:15px;line-height:1.8;color:#334155;">${ENROLLMENT_LOGIN_STEPS.map((step) => `<li>${step}</li>`).join("")}</ol>`}
    <div style="text-align:center;">
      <a href="${ctaUrl}" style="display:inline-block;background:#ea580c;color:#fff;text-decoration:none;font-weight:800;border-radius:14px;padding:15px 22px;">${needsPassword ? "DEFINIR MINHA SENHA" : "ACESSAR ESTUDOTOP SIMULADOS"}</a>
    </div>
    <p style="margin:22px 0 0;font-size:13px;line-height:1.6;color:#64748b;">${needsPassword
      ? `Por segurança, este link vale ${linkValidity} e só pode ser usado uma vez. Se ele expirar, <strong>sua inscrição continua confirmada</strong>: para receber um novo link, informe este mesmo e-mail na <a href="${eventUrl}" style="color:#ea580c;">página do Evento</a> enquanto as inscrições estiverem abertas ou use “Esqueci minha senha” na tela de login.`
      : ENROLLMENT_RECOVERY_TEXT}</p>
    <p style="margin:26px 0 0;font-size:15px;line-height:1.7;color:#334155;">Bons estudos!<br /><strong style="color:#0f172a;">Professor Pablo Leonardo</strong><br />EstudoTOP Simulados — Tecnologia a favor da sua aprovação.</p>
    `,
  );
}

export function eventEnrollmentPlainText(props: EventEnrollmentEmailProps) {
  const { studentName, eventName, needsPassword, ctaUrl, eventUrl, linkValidity, purchasedProduct } = props;
  return `Sua inscrição está confirmada!

Olá, ${studentName}!

Sua inscrição no Evento ${eventName} foi realizada com sucesso.
${purchasedProduct ? `\nEla corresponde à sua compra de ${purchasedProduct} pela Hotmart. O acesso acontece pelo EstudoTOP Simulados, e não pela área da Hotmart.\n` : ""}
${enrollmentDetails(props).map(([label, value]) => `${label}: ${value}`).join("\n")}
Datas no horário de Brasília.

${needsPassword ? ENROLLMENT_PASSWORD_TEXT : `${ENROLLMENT_LOGIN_TEXT}\n\n${ENROLLMENT_LOGIN_STEPS.map((step, index) => `${index + 1}. ${step.replace("botão", "link")}`).join("\n")}`}

${needsPassword ? "DEFINIR MINHA SENHA" : "ACESSAR ESTUDOTOP SIMULADOS"}: ${ctaUrl}

${needsPassword
    ? `Por segurança, este link vale ${linkValidity} e só pode ser usado uma vez. Se ele expirar, sua inscrição continua confirmada: para receber um novo link, informe este mesmo e-mail na página do Evento (${eventUrl}) enquanto as inscrições estiverem abertas ou use "Esqueci minha senha" na tela de login.`
    : ENROLLMENT_RECOVERY_TEXT}

Bons estudos!
Professor Pablo Leonardo
EstudoTOP Simulados — Tecnologia a favor da sua aprovação.`;
}

export function eventReminderTemplate({ eventName, startsAtLabel, professorNames, eventUrl }: EventReminderEmailProps) {
  const safeEventName = escapeHtml(eventName);
  const professorLine = professorNames.length
    ? `<p style="margin:0 0 20px;font-size:14px;line-height:1.7;color:#64748b;">${professorNames.length > 1 ? "Professores" : "Professor"}: ${escapeHtml(professorNames.join(", "))}</p>`
    : "";
  return shell(
    "Seu Evento está chegando",
    `O Evento ${eventName} começa em breve.`,
    `
    <p style="margin:0 0 20px;font-size:15px;line-height:1.7;color:#334155;">O Evento <strong style="color:#0f172a;">${safeEventName}</strong> está chegando.</p>
    <div style="margin:0 0 22px;padding:20px;border-radius:18px;background:#fff7ed;border:1px solid #fed7aa;text-align:center;">
      <p style="margin:0 0 8px;font-size:12px;text-transform:uppercase;letter-spacing:0.14em;color:#ea580c;font-weight:800;">Início</p>
      <p style="margin:0;font-size:20px;font-weight:900;color:#0f172a;">${escapeHtml(startsAtLabel)}</p>
      <p style="margin:6px 0 0;font-size:12px;color:#64748b;">Horário de Brasília</p>
    </div>
    ${professorLine}
    <p style="margin:0 0 24px;font-size:15px;line-height:1.7;color:#334155;">Recomendamos entrar com alguns minutos de antecedência para evitar imprevistos de última hora.</p>
    <div style="text-align:center;">
      <a href="${eventUrl}" style="display:inline-block;background:#ea580c;color:#fff;text-decoration:none;font-weight:800;border-radius:14px;padding:15px 22px;">Ver meu Evento</a>
    </div>
    `,
  );
}

export function eventReminderPlainText({ eventName, startsAtLabel, professorNames, eventUrl }: EventReminderEmailProps) {
  const professorLine = professorNames.length ? `\n${professorNames.length > 1 ? "Professores" : "Professor"}: ${professorNames.join(", ")}\n` : "";
  return `Seu Evento está chegando

O Evento ${eventName} começa em breve.

Início: ${startsAtLabel} (Horário de Brasília)
${professorLine}
Recomendamos entrar com alguns minutos de antecedência.

${eventUrl}

EstudoTOP Simulados`;
}

// Mesmo lembrete em texto do WhatsApp. {primeiro_nome} é trocado por destinatário.
export function eventReminderWhatsAppText({ eventName, startsAtLabel, endsAtLabel, professorNames, eventUrl }: EventReminderEmailProps & { endsAtLabel: string }) {
  const plain = (value: string) => value.replace(/[\s*]+/g, " ").trim();
  const professorLine = professorNames.length ? `🎓 *${professorNames.length > 1 ? "Professores" : "Professor"}:* ${plain(professorNames.join(", "))}\n` : "";
  return `🦉 *ESTUDOTOP SIMULADOS*

Olá, {primeiro_nome}! Tudo bem?

Passando para lembrar que você está inscrito(a) no nosso evento:

🎯 *${plain(eventName)}*

📅 *Início:* ${startsAtLabel}
⏰ *Término:* ${endsAtLabel}
_Horário de Brasília_
${professorLine}
Recomendamos entrar com alguns minutos de antecedência para evitar imprevistos de última hora.

Não deixe de participar! Essa é uma excelente oportunidade para avaliar seus conhecimentos e melhorar sua preparação.

🔗 *Acesse o seu simulado:*
${eventUrl}

Bons estudos e sucesso! 🚀

*Equipe EstudoTOP*`;
}
