import { Suspense } from "react";
import { requireRole } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { TenantsManager } from "@/components/owner/tenants-manager";
import {
  isLeaseStatus,
  type LeaseStatus,
  type PropertyOption,
  type TenantRecord,
  type VacantUnitOption,
} from "@/lib/types/tenant";

async function TenantsContent() {
  const profile = await requireRole("owner");
  const supabase = await createClient();

  // Fetch all properties belonging to this owner
  const { data: propertyRows, error: propError } = await supabase
    .from("properties")
    .select("id, title")
    .eq("owner_id", profile.id)
    .order("title", { ascending: true });

  if (propError) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold tracking-tight">Tenants</h1>
        <div className="rounded-md border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          Failed to load properties: {propError.message}
        </div>
      </div>
    );
  }

  const properties: PropertyOption[] = (propertyRows ?? []).map((p) => ({
    id: p.id,
    title: p.title,
  }));

  if (properties.length === 0) {
    return <TenantsManager tenants={[]} properties={[]} vacantUnits={[]} />;
  }

  const propertyIds = properties.map((p) => p.id);
  const propertyTitleMap = new Map(properties.map((p) => [p.id, p.title]));

  // Fetch all units across the owner's properties
  const { data: unitRows, error: unitError } = await supabase
    .from("units")
    .select("id, property_id, unit_name, base_rent, status")
    .in("property_id", propertyIds)
    .order("unit_name", { ascending: true });

  if (unitError) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold tracking-tight">Tenants</h1>
        <div className="rounded-md border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          Failed to load units: {unitError.message}
        </div>
      </div>
    );
  }

  const allUnits = unitRows ?? [];
  const unitMap = new Map(allUnits.map((u) => [u.id, u]));
  const unitIds = allUnits.map((u) => u.id);

  const vacantUnits: VacantUnitOption[] = allUnits
    .filter((u) => u.status === "vacant")
    .map((u) => ({
      id: u.id,
      property_id: u.property_id,
      unit_name: u.unit_name,
      base_rent: Number(u.base_rent ?? 0),
    }));

  if (unitIds.length === 0) {
    return (
      <TenantsManager
        tenants={[]}
        properties={properties}
        vacantUnits={vacantUnits}
      />
    );
  }

  // Fetch tenant records for those units
  const { data: tenantRows, error: tenantError } = await supabase
    .from("tenants")
    .select("id, user_id, unit_id, move_in_date, lease_status")
    .in("unit_id", unitIds)
    .order("move_in_date", { ascending: false });

  if (tenantError) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold tracking-tight">Tenants</h1>
        <div className="rounded-md border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          Failed to load tenants: {tenantError.message}
        </div>
      </div>
    );
  }

  const userIds = Array.from(
    new Set(
      (tenantRows ?? [])
        .map((t) => t.user_id)
        .filter((id): id is string => Boolean(id)),
    ),
  );

  const profileMap = new Map<
    string,
    { name: string | null; phone: string | null; email: string | null }
  >();

  if (userIds.length > 0) {
    const admin = getSupabaseAdmin();
    const profileClient = admin ?? supabase;

    const { data: profileRows, error: profErr } = await profileClient
      .from("profiles")
      .select("id, name, phone, email")
      .in("id", userIds);

    if (profErr) {
      const { data: legacyRows } = await profileClient
        .from("profiles")
        .select("id, name, phone")
        .in("id", userIds);

      for (const row of legacyRows ?? []) {
        profileMap.set(row.id, {
          name: row.name ?? null,
          phone: row.phone ?? null,
          email: null,
        });
      }
    } else {
      for (const row of profileRows ?? []) {
        profileMap.set(row.id, {
          name: row.name ?? null,
          phone: row.phone ?? null,
          email: (row.email as string | null) ?? null,
        });
      }
    }

    if (admin) {
      await Promise.all(
        userIds.map(async (uid) => {
          const existing = profileMap.get(uid);
          if (existing?.email) return;
          const { data } = await admin.auth.admin.getUserById(uid);
          if (data?.user?.email) {
            profileMap.set(uid, {
              name: existing?.name ?? null,
              phone: existing?.phone ?? null,
              email: data.user.email,
            });
          }
        }),
      );
    }
  }

  const tenants: TenantRecord[] = (tenantRows ?? []).map((t) => {
    const unit = unitMap.get(t.unit_id);
    const propertyId = unit?.property_id ?? "";
    const linkedProfile = t.user_id ? profileMap.get(t.user_id) : undefined;
    const leaseStatus: LeaseStatus = isLeaseStatus(t.lease_status)
      ? t.lease_status
      : "pending";

    return {
      id: t.id,
      user_id: t.user_id ?? null,
      unit_id: t.unit_id,
      move_in_date: t.move_in_date ?? null,
      lease_status: leaseStatus,
      tenant_name: linkedProfile?.name ?? null,
      tenant_phone: linkedProfile?.phone ?? null,
      tenant_email: linkedProfile?.email ?? null,
      unit_name: unit?.unit_name ?? "Unknown Unit",
      base_rent: Number(unit?.base_rent ?? 0),
      unit_status: unit?.status ?? "vacant",
      property_id: propertyId,
      property_title: propertyTitleMap.get(propertyId) ?? "Unknown Property",
    };
  });

  return (
    <TenantsManager
      tenants={tenants}
      properties={properties}
      vacantUnits={vacantUnits}
    />
  );
}

export default function OwnerTenantsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-9 w-48 animate-pulse rounded-md bg-muted" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="h-20 animate-pulse rounded-lg bg-muted" />
            <div className="h-20 animate-pulse rounded-lg bg-muted" />
            <div className="h-20 animate-pulse rounded-lg bg-muted" />
            <div className="h-20 animate-pulse rounded-lg bg-muted" />
          </div>
          <div className="h-56 animate-pulse rounded-lg bg-muted" />
        </div>
      }
    >
      <TenantsContent />
    </Suspense>
  );
}
