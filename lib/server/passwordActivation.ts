import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

type StudentActivation = { outcome: "released" | "restricted" } | { outcome: "failed"; error: unknown };

/**
 * Conclui a definição da senha própria do aluno. Definir senha nunca autoriza a
 * conta: ela só sai de "pending" quando o chamador comprova autorização anterior
 * (Admin ou compra Hotmart). Inativa e bloqueada nunca mudam de situação aqui.
 */
export async function releaseStudentAfterPassword(supabase: SupabaseClient, studentId: string, pendingAuthorized: boolean): Promise<StudentActivation> {
  if (pendingAuthorized) {
    const { error } = await supabase.from("students").update({ status: "active" }).eq("id", studentId).eq("status", "pending");
    if (error) return { outcome: "failed", error };
  }

  const { error: profileError } = await supabase.from("profiles").update({ must_change_password: false, is_active: true }).eq("id", studentId);
  if (profileError) return { outcome: "failed", error: profileError };

  // Bloqueio ou inativação feitos pelo Admin durante a operação prevalecem.
  const { data: student, error: studentError } = await supabase.from("students").select("status").eq("id", studentId).maybeSingle();
  if (studentError) return { outcome: "failed", error: studentError };
  if (student?.status === "active") return { outcome: "released" };

  const { error: restoreError } = await supabase.from("profiles").update({ is_active: false }).eq("id", studentId);
  return restoreError ? { outcome: "failed", error: restoreError } : { outcome: "restricted" };
}
