export type RequestCategory = "maintenance" | "complaint";
export type RequestStatus = "pending" | "in_progress" | "resolved";

export interface MaintenanceRequestRecord {
  id: string;
  tenant_id: string;
  unit_id: string;
  category: RequestCategory;
  subject: string;
  description: string;
  status: RequestStatus;
  created_at?: string | null;
  tenant_name?: string;
  property_title?: string;
  unit_name?: string;
}

export const REQUEST_STATUS_LABELS: Record<RequestStatus, string> = {
  pending: "Pending",
  in_progress: "In Progress",
  resolved: "Resolved",
};

export const REQUEST_CATEGORY_LABELS: Record<RequestCategory, string> = {
  maintenance: "Maintenance",
  complaint: "Complaint",
};

export function isRequestStatus(value: unknown): value is RequestStatus {
  return (
    value === "pending" || value === "in_progress" || value === "resolved"
  );
}

export function isRequestCategory(value: unknown): value is RequestCategory {
  return value === "maintenance" || value === "complaint";
}
