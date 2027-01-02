import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/server/authGuard";
import { createSupabaseAdminClient } from "@/lib/server/supabaseAdmin";
import { logActivity } from "@/lib/logging/activity-log";
import { logSystemError } from "@/lib/logging/error-log";
import { applyJornadaRights, CONCURRENT_CHANGE_MESSAGE, isAdministrativeRestriction, loadEnrollment, MAX_WRITE_ATTEMPTS, pauseBeforeRetry, updateRightTerms, writeEnrollment, type Enrollment } from "@/app/lib/server/hotmart/accessRights";

const conflict = () => NextResponse.json({ ok: false, message: CONCURRENT_CHANGE_MESSAGE }, { status: 409 });

/**
 * A decisão do Admin fica registrada na matrícula: pagamento, compra ou aviso antigo da Hotmart não a desfaz.
 * Se a situação mudar durante a gravação, ela é relida; `false` quando a nova situação não admite a decisão.
 */
async function decideEnrollment(supabase: ReturnType<typeof createSupabaseAdminClient>, enrollmentId: string, values: Record<string, unknown>, allowed: (current: Enrollment) => boolean) {
  for (let attempt = 0; attempt < MAX_WRITE_ATTEMPTS; attempt += 1) {
    if (attempt) await pauseBeforeRetry(attempt);
    const current = await loadEnrollment(supabase, enrollmentId);
    if (!current || !allowed(current)) return false;
    if (await writeEnrollment(supabase, current, values)) return true;
  }
  return false;
}

const restriction = (status: "cancelled" | "paused", reason: string) => ({ status, commercial_block_reason: reason, commercial_blocked_at: new Date().toISOString() });

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string; studentId: string }> },
) {
  const admin = await requireAdmin(request);
  if (admin instanceof NextResponse) return admin;

  const { id: jornadaId, studentId } = await params;
  try {
    const body = await request.json();
    const action = String(body.action || "").trim();

    const supabase = createSupabaseAdminClient();

    const { data: sj, error: sjErr } = await supabase
      .from("student_jornadas")
      .select("id, status, expires_at, student_id, commercial_block_reason, commercial_blocked_at")
      .eq("jornada_id", jornadaId)
      .eq("student_id", studentId)
      .single();

    if (sjErr || !sj) {
      return NextResponse.json({ ok: false, message: "Matrícula não encontrada." }, { status: 404 });
    }

    const { data: jornada } = await supabase
      .from("jornadas")
      .select("id, title")
      .eq("id", jornadaId)
      .single();

    const jornadaTitle = jornada?.title ?? jornadaId;
    const restrictedByAdmin = isAdministrativeRestriction(sj.status, sj.commercial_block_reason);

    if (action === "cancel") {
      if (sj.status === "cancelled" && restrictedByAdmin) {
        return NextResponse.json({ ok: false, message: "Matrícula já está cancelada." }, { status: 400 });
      }

      if (!await decideEnrollment(supabase, sj.id, restriction("cancelled", "admin_cancelled"), () => true)) return conflict();

      await supabase.from("student_activity_log").insert({
        student_id: sj.student_id,
        event_type: "jornada_cancelled",
        description: `Matrícula cancelada na jornada "${jornadaTitle}"`,
        details: { jornada_id: jornadaId, jornada_title: jornadaTitle },
        performed_by_name: "Admin",
      });

      await logActivity({
        request,
        actorType: "admin",
        actorName: "Admin",
        action: "jornada_cancelled",
        entityType: "student_jornada",
        entityId: sj.id,
        metadata: { student_id: sj.student_id, jornada_id: jornadaId, jornada_title: jornadaTitle, previous_status: sj.status },
      });

      return NextResponse.json({ ok: true, message: "Matrícula cancelada com sucesso." });
    }

    if (action === "pause") {
      if (sj.status === "cancelled") {
        return NextResponse.json({ ok: false, message: "Matrícula cancelada não pode ser pausada." }, { status: 400 });
      }
      if (sj.status === "paused" && restrictedByAdmin) {
        return NextResponse.json({ ok: false, message: "Matrícula já está pausada." }, { status: 400 });
      }

      if (!await decideEnrollment(supabase, sj.id, restriction("paused", "admin_paused"), (current) => current.status !== "cancelled")) return conflict();

      await supabase.from("student_activity_log").insert({
        student_id: sj.student_id,
        event_type: "jornada_paused",
        description: `Matrícula pausada na jornada "${jornadaTitle}"`,
        details: { jornada_id: jornadaId, jornada_title: jornadaTitle, previous_status: sj.status },
        performed_by_name: "Admin",
      });

      await logActivity({
        request,
        actorType: "admin",
        actorName: "Admin",
        action: "jornada_paused",
        entityType: "student_jornada",
        entityId: sj.id,
        metadata: { student_id: sj.student_id, jornada_id: jornadaId, jornada_title: jornadaTitle, previous_status: sj.status },
      });

      return NextResponse.json({ ok: true, message: "Matrícula pausada com sucesso." });
    }

    if (action === "resume") {
      if (sj.status !== "paused") {
        return NextResponse.json({ ok: false, message: "Apenas matrículas pausadas podem ser reativadas." }, { status: 400 });
      }

      // Retirada a pausa do Admin, o acesso segue os direitos válidos. Sobre uma suspensão financeira, vale a decisão do Admin.
      let resumedStatus = "active";
      if (restrictedByAdmin) {
        const { outcome, enrollment } = await applyJornadaRights(supabase, sj.id, { liftRestriction: sj });
        if (outcome === "admin_restricted") return conflict();
        resumedStatus = enrollment.status;
      } else if (!await decideEnrollment(supabase, sj.id, { status: "active", commercial_block_reason: null, commercial_blocked_at: null }, (current) => current.status === "paused" && current.commercial_block_reason === sj.commercial_block_reason)) {
        return conflict();
      }

      await supabase.from("student_activity_log").insert({
        student_id: sj.student_id,
        event_type: "jornada_resumed",
        description: `Matrícula reativada na jornada "${jornadaTitle}"`,
        details: { jornada_id: jornadaId, jornada_title: jornadaTitle },
        performed_by_name: "Admin",
      });

      await logActivity({
        request,
        actorType: "admin",
        actorName: "Admin",
        action: "jornada_resumed",
        entityType: "student_jornada",
        entityId: sj.id,
        metadata: { student_id: sj.student_id, jornada_id: jornadaId, jornada_title: jornadaTitle, previous_status: sj.status },
      });

      return NextResponse.json({ ok: true, message: resumedStatus === "active" ? "Matrícula reativada com sucesso." : "Pausa administrativa retirada. O acesso continua bloqueado pela situação financeira da compra na Hotmart." });
    }

    if (action === "add_days") {
      const days = Number(body.days);
      if (!Number.isInteger(days) || days <= 0) {
        return NextResponse.json(
          { ok: false, message: "Informe um número de dias válido (inteiro positivo)." },
          { status: 400 },
        );
      }

      const { previous, enrollment } = await updateRightTerms(supabase, sj.id, { addDays: days }, admin.id);
      // Reembolso ou cancelamento concluído durante a extensão: os dias não devolvem o acesso encerrado.
      if (previous.status === "active" && enrollment.status !== "active") return conflict();
      const oldExpiresAt = previous.expires_at;
      const newExpiresAt = enrollment.expires_at;

      await supabase.from("student_activity_log").insert({
        student_id: sj.student_id,
        event_type: "access_extended",
        description: `Prazo de acesso estendido em ${days} dia(s) na jornada "${jornadaTitle}"`,
        details: {
          jornada_id: jornadaId,
          jornada_title: jornadaTitle,
          days_added: days,
          old_expires_at: oldExpiresAt,
          new_expires_at: newExpiresAt,
        },
        performed_by_name: "Admin",
      });

      await logActivity({
        request,
        actorType: "admin",
        actorName: "Admin",
        action: "jornada_access_extended",
        entityType: "student_jornada",
        entityId: sj.id,
        metadata: { student_id: sj.student_id, jornada_id: jornadaId, jornada_title: jornadaTitle, days_added: days, old_expires_at: oldExpiresAt, new_expires_at: newExpiresAt },
      });

      return NextResponse.json({
        ok: true,
        expires_at: newExpiresAt,
        message: `Acesso estendido até ${new Intl.DateTimeFormat("pt-BR").format(new Date(newExpiresAt + "T00:00:00"))}.`,
      });
    }

    return NextResponse.json({ ok: false, message: "Ação inválida." }, { status: 400 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro inesperado.";
    await logSystemError({
      request,
      source: "jornada_student_action_api",
      actorType: "admin",
      errorMessage: message,
      safeDetails: { jornadaId, studentId },
      severity: "error",
    });
    return NextResponse.json(
      { ok: false, message: "Não foi possível concluir a ação na matrícula. Atualize a página e confira a situação antes de tentar novamente." },
      { status: 500 },
    );
  }
}
