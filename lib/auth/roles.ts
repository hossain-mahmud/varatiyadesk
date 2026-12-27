export type UserRole = "owner" | "caretaker" | "tenant";

export const USER_ROLES: readonly UserRole[] = [
  "owner",
  "caretaker",
  "tenant",
] as const;

export const ROLE_LABELS: Record<UserRole, string> = {
  owner: "Owner",
  caretaker: "Caretaker",
  tenant: "Tenant",
};

export function isUserRole(value: unknown): value is UserRole {
  return (
    typeof value === "string" &&
    (USER_ROLES as readonly string[]).includes(value)
  );
}

export function getDashboardPath(role: UserRole): string {
  return `/dashboard/${role}`;
}
