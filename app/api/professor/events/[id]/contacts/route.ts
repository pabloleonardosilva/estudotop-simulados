import { NextResponse } from "next/server";
import { requireEventManager } from "@/lib/server/authGuard";
import { createSupabaseAdminClient } from "@/lib/server/supabaseAdmin";
import { loadEventContacts } from "@/lib/server/eventParticipantContacts";
import { logSystemError } from "@/app/lib/server/auditLogger";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: eventId } = await params;
  const manager = await requireEventManager(request, eventId);
  if (manager instanceof NextResponse) return manager;
  try {
    const { contacts, counts } = await loadEventContacts(createSupabaseAdminClient(), eventId);
    return NextResponse.json({ ok: true, message: "Participantes carregados.", contacts, counts }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    void logSystemError({ source: "api.professor.events.contacts", error, request, metadata: { event_id: eventId } });
    return NextResponse.json({ ok: false, message: "Não foi possível carregar os participantes do Evento." }, { status: 500 });
  }
}
