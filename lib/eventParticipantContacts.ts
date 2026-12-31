// Regras puras da comunicação individual com participantes de um Evento
// (classificação, telefone, WhatsApp e validação do e-mail). Usadas pelo
// servidor e pela interface: nenhuma das duas reimplementa a regra.

export type ContactGroup = "completed" | "not_started" | "not_completed";
export type ContactTab = "registered" | ContactGroup;
export type ContactSituation = "completed" | "not_started" | "in_progress" | "disqualified" | "admin_terminated" | "expired" | "abandoned" | "without_result";
export type ContactChannel = "email" | "whatsapp";

export type ContactAttempt = {
  id: string;
  student_id: string;
  event_participant_id: string | null;
  status: string;
  attempt_number: number;
  started_at: string | null;
  submitted_at: string | null;
  disqualification_reason: string | null;
  is_preview: boolean;
};
export type ContactResult = { attempt_id: string; display_score: number | null; display_percentage: number | null; percentage: number | null };
export type ContactParticipantSource = {
  id: string;
  student_id: string;
  joined_at: string;
  source: string;
  representative_attempt_id: string | null;
  student: { name: string | null; email: string | null; phone: string | null; status: string | null } | null;
};

export type EventContact = {
  id: string;
  student_id: string;
  name: string;
  email: string;
  phone: string;
  joined_at: string;
  source: string;
  attempts_count: number;
  group: ContactGroup;
  situation: ContactSituation;
  score: number | null;
  percentage: number | null;
  completed_at: string | null;
  email_block_reason: string | null;
  whatsapp_block_reason: string | null;
};

export const CONTACT_SUBJECT_MAX = 150;
export const CONTACT_MESSAGE_MAX = 5000;
export const WHATSAPP_MESSAGE_MAX = 1500;

const INACTIVE_REASON = "Contato indisponível: o cadastro do aluno não está ativo.";

// O cadastro guarda o telefone como texto livre, sem código do país, e exige
// ao menos 10 dígitos. Número sem "+" é tratado como brasileiro (DDD + número);
// estrangeiro só é aceito com "+" ou "00". Não basta testar o prefixo "55": é
// também o DDD de parte do Rio Grande do Sul.
export function normalizeWhatsAppPhone(value: string | null | undefined): string | null {
  const raw = (value || "").trim();
  let digits = raw.replace(/\D/g, "");
  const international = raw.startsWith("+") || digits.startsWith("00");
  if (international) {
    digits = digits.replace(/^00/, "");
    if (!digits.startsWith("55")) return /^[1-9]\d{7,14}$/.test(digits) ? digits : null;
  }
  const national = digits.startsWith("55") && (international || digits.length >= 12) ? digits.slice(2) : digits.replace(/^0/, "");
  return /^[1-9][1-9](9\d{8}|[2-9]\d{7})$/.test(national) ? `55${national}` : null;
}

// O iPad se identifica como Mac; só a tela de toque o diferencia.
function isMobileDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
}

// Não usar wa.me: o redirecionamento dele troca todo emoji por U+FFFD (medido em
// 31/12/2026). Estes são os endereços para os quais ele mesmo encaminha: WhatsApp
// Web no computador e, no celular, o endereço que o aplicativo reconhece.
export function buildWhatsAppLink(phone: string | null | undefined, message: string, mobile = isMobileDevice()): string | null {
  const number = normalizeWhatsAppPhone(phone);
  return number ? `https://${mobile ? "api" : "web"}.whatsapp.com/send/?phone=${number}&text=${encodeURIComponent(message.trim())}` : null;
}

export function isValidContactEmail(value: string | null | undefined): boolean {
  const email = (value || "").trim();
  return email.length <= 254 && /^[^\s@<>(),;:"[\]\\]+@[^\s@<>(),;:"[\]\\]+\.[^\s@<>(),;:"[\]\\.]{2,}$/.test(email);
}

// Mesma restrição já aplicada aos lembretes de Evento: só cadastro ativo.
export function contactBlockReason(channel: ContactChannel, student: { email: string | null; phone: string | null; status: string | null } | null): string | null {
  if (student?.status !== "active") return INACTIVE_REASON;
  if (channel === "email") {
    if (!student.email?.trim()) return "O aluno não possui e-mail cadastrado.";
    return isValidContactEmail(student.email) ? null : "O e-mail cadastrado do aluno é inválido.";
  }
  if (!student.phone?.trim()) return "O aluno não possui telefone cadastrado.";
  return normalizeWhatsAppPhone(student.phone) ? null : "O telefone cadastrado do aluno é inválido para o WhatsApp.";
}

export function validateContactEmail(input: { subject?: unknown; message?: unknown }): { ok: true; subject: string; message: string } | { ok: false; message: string } {
  if (typeof input.subject !== "string" || typeof input.message !== "string") return { ok: false, message: "Informe o assunto e a mensagem." };
  // Assunto em linha única: quebra de linha não pode chegar ao cabeçalho do e-mail.
  const subject = input.subject.replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ").trim();
  const message = input.message.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").trim();
  if (!subject) return { ok: false, message: "Informe o assunto do e-mail." };
  if (!message) return { ok: false, message: "Escreva a mensagem do e-mail." };
  if (subject.length > CONTACT_SUBJECT_MAX) return { ok: false, message: `O assunto deve ter até ${CONTACT_SUBJECT_MAX} caracteres.` };
  if (message.length > CONTACT_MESSAGE_MAX) return { ok: false, message: `A mensagem deve ter até ${CONTACT_MESSAGE_MAX} caracteres.` };
  return { ok: true, subject, message };
}

const time = (value: string | null) => (value ? new Date(value).getTime() : 0);

function situationOf(attempt: ContactAttempt): ContactSituation {
  if (attempt.status === "disqualified") return attempt.disqualification_reason === "admin_terminated" ? "admin_terminated" : "disqualified";
  if (attempt.status === "in_progress" || attempt.status === "expired" || attempt.status === "abandoned") return attempt.status;
  return "without_result";
}

// Conclusão válida = tentativa real "completed" com simulado_results. Inclui o
// encerramento por tempo, que também grava "completed". counts_toward_limit
// não participa da regra. A nota exibida é sempre a da tentativa oficial.
export function buildEventContacts(participants: ContactParticipantSource[], attempts: ContactAttempt[], results: ContactResult[]): EventContact[] {
  const resultByAttempt = new Map(results.map((result) => [result.attempt_id, result]));
  const byParticipant = new Map<string, ContactAttempt[]>();
  const byStudentWithoutLink = new Map<string, ContactAttempt[]>();
  for (const attempt of attempts) {
    const [map, key] = attempt.event_participant_id ? [byParticipant, attempt.event_participant_id] : [byStudentWithoutLink, attempt.student_id];
    const list = map.get(key);
    if (list) list.push(attempt); else map.set(key, [attempt]);
  }

  return participants.map((participant) => {
    const linked = byParticipant.get(participant.id) || [];
    const real = [...linked, ...(byStudentWithoutLink.get(participant.student_id) || [])].filter((attempt) => !attempt.is_preview);
    const completed = real
      .filter((attempt) => attempt.status === "completed" && resultByAttempt.has(attempt.id))
      .sort((a, b) => time(a.submitted_at) - time(b.submitted_at) || a.attempt_number - b.attempt_number);
    const official = completed.find((attempt) => attempt.id === participant.representative_attempt_id) || null;
    const result = official ? resultByAttempt.get(official.id) || null : null;
    const latest = [...real].sort((a, b) => time(b.started_at) - time(a.started_at) || b.attempt_number - a.attempt_number)[0];
    const group: ContactGroup = completed.length ? "completed" : real.length ? "not_completed" : "not_started";
    return {
      id: participant.id,
      student_id: participant.student_id,
      name: participant.student?.name || "Aluno",
      email: participant.student?.email || "",
      phone: participant.student?.phone || "",
      joined_at: participant.joined_at,
      source: participant.source,
      attempts_count: linked.length,
      group,
      situation: group === "not_completed" ? situationOf(latest) : group,
      score: result?.display_score ?? null,
      percentage: result?.display_percentage ?? result?.percentage ?? null,
      completed_at: (official || completed[0])?.submitted_at ?? null,
      email_block_reason: contactBlockReason("email", participant.student),
      whatsapp_block_reason: contactBlockReason("whatsapp", participant.student),
    };
  });
}

export function countEventContacts(contacts: Pick<EventContact, "group">[]): Record<ContactTab, number> {
  const counts = { registered: contacts.length, completed: 0, not_started: 0, not_completed: 0 };
  for (const contact of contacts) counts[contact.group]++;
  return counts;
}

const searchable = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export type ContactSort = "name" | "score" | "completed_at";
export function selectEventContacts(contacts: EventContact[], options: { tab: ContactTab; search: string; sort: ContactSort }): EventContact[] {
  const term = searchable(options.search.trim());
  const byName = (a: EventContact, b: EventContact) => a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" }) || a.email.localeCompare(b.email, "pt-BR") || a.id.localeCompare(b.id);
  return contacts
    .filter((contact) => (options.tab === "registered" || contact.group === options.tab) && (!term || searchable(contact.name).includes(term) || searchable(contact.email).includes(term)))
    .sort((a, b) => {
      if (options.sort === "score") return (b.score ?? -Infinity) === (a.score ?? -Infinity) ? byName(a, b) : (b.score ?? -Infinity) - (a.score ?? -Infinity);
      if (options.sort === "completed_at") return time(b.completed_at) - time(a.completed_at) || byName(a, b);
      return byName(a, b);
    });
}
