export type UserRole = "owner" | "caretaker" | "tenant";
export type AccountStatus = "active" | "on_hold" | "removed";

export const USER_ROLES: readonly UserRole[] = [
  "owner",
  "caretaker",
  "tenant",
] as const;

export const ACCOUNT_STATUSES: readonly AccountStatus[] = [
  "active",
  "on_hold",
  "removed",
] as const;

export const ROLE_LABELS: Record<UserRole, string> = {
  owner: "Owner",
  caretaker: "Caretaker",
  tenant: "Tenant",
};

export const ACCOUNT_STATUS_LABELS: Record<AccountStatus, string> = {
  active: "Active",
  on_hold: "On Hold",
  removed: "Removed",
};

export function isUserRole(value: unknown): value is UserRole {
  return (
    typeof value === "string" &&
    (USER_ROLES as readonly string[]).includes(value)
  );
}

export function isAccountStatus(value: unknown): value is AccountStatus {
  return (
    typeof value === "string" &&
    (ACCOUNT_STATUSES as readonly string[]).includes(value)
  );
}

export function normalizeAccountStatus(value: unknown): AccountStatus {
  if (value === "on_hold" || value === "suspended") return "on_hold";
  if (value === "removed" || value === "revoked" || value === "inactive") {
    return "removed";
  }
  return "active";
}

export function getDashboardPath(role: UserRole): string {
  return `/dashboard/${role}`;
}

export function getAccountBlockedMessage(status: AccountStatus): string {
  if (status === "on_hold") {
    return "Your account is currently on hold. Please contact your building owner or administrator.";
  }
  if (status === "removed") {
    return "Your access has been revoked. Please contact your building owner or administrator.";
  }
  return "Your account is not active. Please contact your administrator.";
}
