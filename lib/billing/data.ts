import { createClient } from "@/lib/supabase/server";
import type { PropertyOption } from "@/lib/types/tenant";
import {
  isRentPaymentStatus,
  isUtilityBillStatus,
  type RentPaymentStatus,
  type UnitOption,
  type UtilityBillRecord,
} from "@/lib/types/billing";

export interface UnifiedInvoiceRow {
  payment_id: string | null;
  tenant_id: string;
  tenant_name: string;
  tenant_phone: string | null;
  property_id: string;
  property_title: string;
  unit_id: string;
  unit_name: string;
  billing_month: string;
  base_rent: number;
  utility_bills: UtilityBillRecord[];
  utility_total: number;
  total_billed: number;
  amount_paid: number;
  balance_due: number;
  payment_date: string | null;
  status: RentPaymentStatus;
}

export interface BillingPageData {
  defaultMonth: string;
  properties: PropertyOption[];
  units: UnitOption[];
  utilityBills: UtilityBillRecord[];
  rentRows: {
    id: string;
    tenant_id: string;
    billing_month: string;
    amount_due: number;
    amount_paid: number;
    payment_date: string | null;
    status: RentPaymentStatus;
  }[];
  activeTenants: {
    id: string;
    user_id: string | null;
    unit_id: string;
    tenant_name: string;
    tenant_phone: string | null;
  }[];
}

export function getCurrentBillingMonth(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

export async function loadBillingData(
  role: "owner" | "caretaker",
  userId: string,
): Promise<{ data: BillingPageData | null; error: string | null }> {
  const supabase = await createClient();
  const defaultMonth = getCurrentBillingMonth();

  const filterCol = role === "owner" ? "owner_id" : "caretaker_id";
  const { data: propertyRows, error: propError } = await supabase
    .from("properties")
    .select("id, title")
    .eq(filterCol, userId)
    .order("title", { ascending: true });

  if (propError) {
    return { data: null, error: propError.message };
  }

  const properties: PropertyOption[] = (propertyRows ?? []).map((p) => ({
    id: p.id,
    title: p.title,
  }));

  if (properties.length === 0) {
    return {
      data: {
        defaultMonth,
        properties: [],
        units: [],
        utilityBills: [],
        rentRows: [],
        activeTenants: [],
      },
      error: null,
    };
  }

  const propertyIds = properties.map((p) => p.id);
  const propertyTitleMap = new Map(properties.map((p) => [p.id, p.title]));

  const { data: unitRows, error: unitError } = await supabase
    .from("units")
    .select("id, property_id, unit_name, base_rent")
    .in("property_id", propertyIds)
    .order("unit_name", { ascending: true });

  if (unitError) {
    return { data: null, error: unitError.message };
  }

  const units: UnitOption[] = (unitRows ?? []).map((u) => ({
    id: u.id,
    property_id: u.property_id,
    unit_name: u.unit_name,
    base_rent: Number(u.base_rent ?? 0),
  }));

  if (units.length === 0) {
    return {
      data: {
        defaultMonth,
        properties,
        units: [],
        utilityBills: [],
        rentRows: [],
        activeTenants: [],
      },
      error: null,
    };
  }

  const unitIds = units.map((u) => u.id);
  const unitMap = new Map(units.map((u) => [u.id, u]));

  const { data: tenantRows, error: tenantError } = await supabase
    .from("tenants")
    .select("id, user_id, unit_id, lease_status")
    .in("unit_id", unitIds);

  if (tenantError) {
    return { data: null, error: tenantError.message };
  }

  const allTenants = tenantRows ?? [];
  const tenantIds = allTenants.map((t) => t.id);

  const userIds = Array.from(
    new Set(
      allTenants
        .map((t) => t.user_id)
        .filter((id): id is string => Boolean(id)),
    ),
  );

  const profileMap = new Map<
    string,
    { name: string | null; phone: string | null }
  >();
  if (userIds.length > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, name, phone")
      .in("id", userIds);

    for (const p of profiles ?? []) {
      profileMap.set(p.id, { name: p.name ?? null, phone: p.phone ?? null });
    }
  }

  const activeTenants = allTenants.map((t) => {
    const prof = t.user_id ? profileMap.get(t.user_id) : undefined;
    return {
      id: t.id,
      user_id: t.user_id ?? null,
      unit_id: t.unit_id,
      tenant_name: prof?.name || "Tenant",
      tenant_phone: prof?.phone ?? null,
    };
  });

  let rentRows: BillingPageData["rentRows"] = [];
  if (tenantIds.length > 0) {
    const { data: rawRents, error: rentError } = await supabase
      .from("rent_payments")
      .select(
        "id, tenant_id, billing_month, amount_due, amount_paid, payment_date, status",
      )
      .in("tenant_id", tenantIds)
      .order("billing_month", { ascending: false });

    if (rentError) {
      return { data: null, error: rentError.message };
    }

    rentRows = (rawRents ?? []).map((r) => ({
      id: r.id,
      tenant_id: r.tenant_id,
      billing_month: r.billing_month,
      amount_due: Number(r.amount_due ?? 0),
      amount_paid: Number(r.amount_paid ?? 0),
      payment_date: r.payment_date ?? null,
      status: isRentPaymentStatus(r.status) ? r.status : "unpaid",
    }));
  }

  const { data: rawBills, error: billError } = await supabase
    .from("utility_bills")
    .select("id, unit_id, bill_type, billing_month, amount, status")
    .in("unit_id", unitIds)
    .order("billing_month", { ascending: false });

  if (billError) {
    return { data: null, error: billError.message };
  }

  const utilityBills: UtilityBillRecord[] = (rawBills ?? []).map((b) => {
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

  return {
    data: {
      defaultMonth,
      properties,
      units,
      utilityBills,
      rentRows,
      activeTenants,
    },
    error: null,
  };
}
