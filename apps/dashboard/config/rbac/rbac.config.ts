export type UserRole = "manager" | "qc" | "uploader" | "sbap";

export function canAccessMenu(
  role: UserRole | undefined,
  allowedRoles: UserRole[],
): boolean {
  if (!role) return false;
  return allowedRoles.includes(role);
}
