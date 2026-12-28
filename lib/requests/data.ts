import { createClient } from "@/lib/supabase/server";
import {
  isRequestCategory,
  isRequestStatus,
  type MaintenanceRequestRecord,
} from "@/lib/types/request";

export async function loadRequestsForActor(
  role: "owner" | "caretaker",
  userId: string,
): Promise<{ requests: MaintenanceRequestRecord[]; error: string | null }> {
  const supabase = await createClient();
  const filterCol = role === "owner" ? "owner_id" : "caretaker_id";

  const { data: properties, error: propError } = await supabase
    .from("properties")
    .select("id, title")
    .eq(filterCol, userId);

  if (propError) {
    return { requests: [], error: propError.message };
  }

  const propIds = (properties ?? []).map((p) => p.id);
  if (propIds.length === 0) {
    return { requests: [], error: null };
  }
  const propTitleMap = new Map((properties ?? []).map((p) => [p.id, p.title]));

  const { data: units, error: unitError } = await supabase
    .from("units")
    .select("id, property_id, unit_name")
    .in("property_id", propIds);

  if (unitError) {
    return { requests: [], error: unitError.message };
  }

  const unitIds = (units ?? []).map((u) => u.id);
  if (unitIds.length === 0) {
    return { requests: [], error: null };
  }
  const unitMap = new Map((units ?? []).map((u) => [u.id, u]));

  const { data: reqRows, error: reqError } = await supabase
    .from("requests")
    .select("id, tenant_id, unit_id, category, subject, description, status")
    .in("unit_id", unitIds)
    .order("id", { ascending: false });

  if (reqError) {
    return { requests: [], error: reqError.message };
  }

  const tenantIds = Array.from(
    new Set((reqRows ?? []).map((r) => r.tenant_id).filter(Boolean)),
  );
  const tenantUserMap = new Map<string, string | null>();
  if (tenantIds.length > 0) {
    const { data: tenants } = await supabase
      .from("tenants")
      .select("id, user_id")
      .in("id", tenantIds);
    for (const t of tenants ?? []) {
      tenantUserMap.set(t.id, t.user_id ?? null);
    }
  }

  const userIds = Array.from(
    new Set(
      Array.from(tenantUserMap.values()).filter((id): id is string =>
        Boolean(id),
      ),
    ),
  );
  const profileNameMap = new Map<string, string>();
  if (userIds.length > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, name")
      .in("id", userIds);
    for (const p of profiles ?? []) {
      if (p.name) profileNameMap.set(p.id, p.name);
    }
  }

  const requests: MaintenanceRequestRecord[] = (reqRows ?? []).map((r) => {
    const unit = unitMap.get(r.unit_id);
    const tenantUserId = tenantUserMap.get(r.tenant_id);
    return {
      id: r.id,
      tenant_id: r.tenant_id,
      unit_id: r.unit_id,
      category: isRequestCategory(r.category) ? r.category : "maintenance",
      subject: r.subject,
      description: r.description,
      status: isRequestStatus(r.status) ? r.status : "pending",
      tenant_name:
        (tenantUserId && profileNameMap.get(tenantUserId)) || "Tenant",
      unit_name: unit?.unit_name ?? "Unit",
      property_title:
        (unit && propTitleMap.get(unit.property_id)) || "Property",
    };
  });

  return { requests, error: null };
}
