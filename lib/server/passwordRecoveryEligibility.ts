import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isApprovedStudentForPasswordRecovery } from "@/lib/auth/passwordRecoveryPolicy";

type RecoveryLookup = { userId: string; email?: never } | { userId?: never; email: string };

export async function getApprovedStudentForPasswordRecovery(supabase: SupabaseClient, lookup: RecoveryLookup) {
  let studentQuery = supabase.from("students").select("id, email, status, approved_at");
  studentQuery = lookup.userId
    ? studentQuery.eq("id", lookup.userId)
    : studentQuery.eq("email", lookup.email!.trim().toLowerCase());
  const { data: student, error: studentError } = await studentQuery.maybeSingle();
  if (studentError || !student) return null;

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, role, is_active")
    .eq("id", student.id)
    .maybeSingle();
  if (profileError) return null;

  // Contas criadas por compra Hotmart nascem ativas, sem approved_at. A prova é o
  // histórico gravado pelo processador: students.origin também pode ser "Hotmart" em
  // cadastro manual, que continua exigindo aprovação.
  let createdByHotmartPurchase = false;
  if (student.status === "active" && !student.approved_at) {
    const { data: creation } = await supabase
      .from("hotmart_history")
      .select("id")
      .eq("student_id", student.id)
      .eq("action", "student_created")
      .eq("actor_type", "hotmart")
      .limit(1)
      .maybeSingle();
    createdByHotmartPurchase = Boolean(creation);
  }
  if (!isApprovedStudentForPasswordRecovery(student, profile, createdByHotmartPurchase)) return null;

  return student;
}
