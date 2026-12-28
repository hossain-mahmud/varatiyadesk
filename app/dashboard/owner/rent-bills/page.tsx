import { Suspense } from "react";
import { requireRole } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";
import { RentBillsManager } from "@/components/owner/rent-bills-manager";
import type { PropertyOption } from "@/lib/types/tenant";
import {
  isRentPaymentStatus,
  isUtilityBillStatus,
  type RentPaymentRecord,
  type UnitOption,
  type UtilityBillRecord,
} from "@/lib/types/billing";

function getCurrentMonth(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

async function RentBillsContent() {
  const profile = await requireRole("owner");
  const supabase = await createClient();
  const defaultMonth = getCurrentMonth();

  // Fetch owner's properties
  const { data: propertyRows, error: propError } = await supabase
    .from("properties")
    .select("id, title")
    .eq("owner_id", profile.id)
    .order("title", { ascending: true });

  if (propError) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold tracking-tight">
          Rent &amp; Utility Bills
        </h1>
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
    return (
      <RentBillsManager
        defaultMonth={defaultMonth}
        properties={[]}
        units={[]}
        rentPayments={[]}
        utilityBills={[]}
      />
    );
  }

  const propertyIds = properties.map((p) => p.id);
  const propertyTitleMap = new Map(properties.map((p) => [p.id, p.title]));

  // Fetch units across owner's properties
  const { data: unitRows, error: unitError } = await supabase
    .from("units")
    .select("id, property_id, unit_name, base_rent")
    .in("property_id", propertyIds)
    .order("unit_name", { ascending: true });

  if (unitError) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold tracking-tight">
          Rent &amp; Utility Bills
        </h1>
        <div className="rounded-md border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          Failed to load units: {unitError.message}
        </div>
      </div>
    );
  }

  const units: UnitOption[] = (unitRows ?? []).map((u) => ({
    id: u.id,
    property_id: u.property_id,
    unit_name: u.unit_name,
    base_rent: Number(u.base_rent ?? 0),
  }));

  if (units.length === 0) {
    return (
      <RentBillsManager
        defaultMonth={defaultMonth}
        properties={properties}
        units={[]}
        rentPayments={[]}
        utilityBills={[]}
      />
    );
  }

  const unitIds = units.map((u) => u.id);
  const unitMap = new Map(units.map((u) => [u.id, u]));

  // Fetch tenants for owner's units
  const { data: tenantRows } = await supabase
    .from("tenants")
    .select("id, user_id, unit_id")
    .in("unit_id", unitIds);

  const tenants = tenantRows ?? [];
  const tenantIds = tenants.map((t) => t.id);
  const tenantMap = new Map(tenants.map((t) => [t.id, t]));

  const tenantUserIds = Array.from(
    new Set(
      tenants
        .map((t) => t.user_id)
        .filter((id): id is string => Boolean(id)),
    ),
  );

  const profileNameMap = new Map<string, string>();
  if (tenantUserIds.length > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, name")
      .in("id", tenantUserIds);

    for (const p of profiles ?? []) {
      if (p.name) profileNameMap.set(p.id, p.name);
    }
  }

  // Fetch rent payments
  let rentPayments: RentPaymentRecord[] = [];
  if (tenantIds.length > 0) {
    const { data: rentRows } = await supabase
      .from("rent_payments")
      .select(
        "id, tenant_id, billing_month, amount_due, amount_paid, payment_date, status",
      )
      .in("tenant_id", tenantIds)
      .order("billing_month", { ascending: false });

    rentPayments = (rentRows ?? []).map((r) => {
      const tenant = tenantMap.get(r.tenant_id);
      const unit = tenant ? unitMap.get(tenant.unit_id) : undefined;
      const propertyId = unit?.property_id ?? "";
      return {
        id: r.id,
        tenant_id: r.tenant_id,
        billing_month: r.billing_month,
        amount_due: Number(r.amount_due ?? 0),
        amount_paid: Number(r.amount_paid ?? 0),
        payment_date: r.payment_date ?? null,
        status: isRentPaymentStatus(r.status) ? r.status : "unpaid",
        tenant_name:
          (tenant?.user_id && profileNameMap.get(tenant.user_id)) || "Tenant",
        property_id: propertyId,
        property_title: propertyTitleMap.get(propertyId) ?? "Unknown Property",
        unit_name: unit?.unit_name ?? "Unknown Unit",
      };
    });
  }

  // Fetch utility bills
  const { data: billRows } = await supabase
    .from("utility_bills")
    .select("id, unit_id, bill_type, billing_month, amount, status")
    .in("unit_id", unitIds)
    .order("billing_month", { ascending: false });

  const utilityBills: UtilityBillRecord[] = (billRows ?? []).map((b) => {
    const unit = unitMap.get(b.unit_id);
    const propertyId = unit?.property_id ?? "";
    return {
      id: b.id,
      unit_id: b.unit_id,
      bill_type: b.bill_type,
      billing_month: b.billing_month,
      amount: Number(b.amount ?? 0),
      status: isUtilityBillStatus(b.status) ? b.status : "unpaid",
      property_id: propertyId,
      property_title: propertyTitleMap.get(propertyId) ?? "Unknown Property",
      unit_name: unit?.unit_name ?? "Unknown Unit",
    };
  });

  return (
    <RentBillsManager
      defaultMonth={defaultMonth}
      properties={properties}
      units={units}
      rentPayments={rentPayments}
      utilityBills={utilityBills}
    />
  );
}

export default function OwnerRentBillsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-9 w-56 animate-pulse rounded-md bg-muted" />
          <div className="h-24 w-full animate-pulse rounded-lg bg-muted" />
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="h-20 animate-pulse rounded-lg bg-muted" />
            <div className="h-20 animate-pulse rounded-lg bg-muted" />
            <div className="h-20 animate-pulse rounded-lg bg-muted" />
            <div className="h-20 animate-pulse rounded-lg bg-muted" />
          </div>
          <div className="h-56 w-full animate-pulse rounded-lg bg-muted" />
        </div>
      }
    >
      <RentBillsContent />
    </Suspense>
  );
}
