export function isApprovedStudentForPasswordRecovery(
  student: { status?: string | null; approved_at?: string | null } | null,
  profile: { role?: string | null; is_active?: boolean | null } | null,
  createdByHotmartPurchase = false,
) {
  const authorized = Boolean(student?.approved_at) || createdByHotmartPurchase;
  return Boolean(student?.status === "active" && authorized && profile?.role === "student" && profile.is_active);
}
