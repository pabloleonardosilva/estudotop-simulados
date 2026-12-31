import { NextResponse } from "next/server";
import { requireEventManager } from "@/lib/server/authGuard";
import { createSupabaseAdminClient } from "@/lib/server/supabaseAdmin";
import { contactBlockReason, validateContactEmail } from "@/lib/eventParticipantContacts";
import { CONTACT_LOG_EVENTS, loadContactTarget, logContact, sendContactEmail } from "@/lib/server/eventParticipantContacts";
import { logSystemError } from "@/app/lib/server/auditLogger";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Contato individual com um participante. O corpo aceita somente canal, assunto
// e mensagem: destinatário informado pelo navegador é ignorado.
export async function POST(request: Request, { params }: { params: Promise<{ id: string; participantId: string }> }) {
  const { id: eventId, participantId } = await params;
  const manager = await requireEventManager(request, eventId);
  if (manager instanceof NextResponse) return manager;

  const body = await request.json().catch(() => null) as { channel?: unknown; subject?: unknown; message?: unknown } | null;
  if (body?.channel !== "email" && body?.channel !== "whatsapp") return NextResponse.json({ ok: false, message: "Canal de contato inválido." }, { status: 400 });

  const operator = { id: manager.actor.id, role: manager.role };
  const supabase = createSupabaseAdminClient();
  try {
    const target = UUID.test(participantId) ? await loadContactTarget(supabase, eventId, participantId) : null;
    if (!target) return NextResponse.json({ ok: false, message: "Participante não encontrado neste Evento." }, { status: 404 });

    if (body.channel === "whatsapp") {
      const blocked = contactBlockReason("whatsapp", target.student);
      if (blocked) return NextResponse.json({ ok: false, message: blocked }, { status: 422 });
      await logContact(CONTACT_LOG_EVENTS.whatsapp, target, operator, request, { channel: "whatsapp", outcome: "conversation_opened" });
      return NextResponse.json({ ok: true, message: "Abertura da conversa registrada." });
    }

    const input = validateContactEmail(body);
    if (!input.ok) return NextResponse.json({ ok: false, message: input.message }, { status: 400 });
    const result = await sendContactEmail(supabase, { target, operator, subject: input.subject, message: input.message, request });
    if (!result.ok) return NextResponse.json({ ok: false, message: result.message }, { status: result.status });
    return NextResponse.json({ ok: true, message: "E-mail aceito pelo provedor para envio. A entrega ao aluno não é confirmada pelo sistema." });
  } catch (error) {
    void logSystemError({ source: "api.professor.events.contact", error, request, metadata: { event_id: eventId, participant_id: participantId, channel: body.channel } });
    return NextResponse.json({ ok: false, message: "Não foi possível concluir o contato. Tente novamente." }, { status: 500 });
  }
}
