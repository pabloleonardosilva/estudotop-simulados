import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/server/authGuard";
import { createSupabaseAdminClient } from "@/lib/server/supabaseAdmin";
import { loadReminderHistory } from "@/lib/server/eventReminderHistory";
import { logSystemError } from "@/app/lib/server/auditLogger";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(request);
  if (admin instanceof NextResponse) return admin;
  const { id } = await params;
  try {
    const history = await loadReminderHistory(createSupabaseAdminClient(), id);
    return NextResponse.json({ ok: true, message: "Histórico carregado.", ...history }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    void logSystemError({ source: "api.admin.events.reminder_history", error, request, metadata: { event_id: id } });
    return NextResponse.json({ ok: false, message: "Não foi possível carregar o histórico de lembretes." }, { status: 500 });
  }
}
