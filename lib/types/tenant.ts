export type LeaseStatus = "active" | "pending" | "terminated";

export interface TenantRecord {
  id: string;
  user_id: string | null;
  unit_id: string;
  move_in_date: string | null;
  lease_status: LeaseStatus;
  tenant_name: string | null;
  tenant_phone: string | null;
  tenant_email: string | null;
  unit_name: string;
  base_rent: number;
  unit_status: string;
  property_id: string;
  property_title: string;
}

export interface VacantUnitOption {
  id: string;
  property_id: string;
  unit_name: string;
  base_rent: number;
}

export interface PropertyOption {
  id: string;
  title: string;
}

export const LEASE_STATUS_LABELS: Record<LeaseStatus, string> = {
  active: "Active",
  pending: "Pending",
  terminated: "Terminated",
};

export function isLeaseStatus(value: unknown): value is LeaseStatus {
  return value === "active" || value === "pending" || value === "terminated";
}
