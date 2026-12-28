"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  computeRentStatus,
  isUtilityBillStatus,
  type UtilityBillStatus,
} from "@/lib/types/billing";

export interface BillingActionResult {
  success: boolean;
  error?: string;
  message?: string;
}

async function getAuthenticatedOwner() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { supabase, user: null, error: "You must be logged in." };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profileError || !profile || profile.role !== "owner") {
    return {
      supabase,
      user: null,
      error: "Only owners can manage rent and utility bills.",
    };
  }

  return { supabase, user, error: null };
}

function isValidMonth(month: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(month);
}

export async function generateMonthlyRentAction(
  billingMonth: string,
): Promise<BillingActionResult> {
  const { supabase, user, error: authError } = await getAuthenticatedOwner();
  if (authError || !user) {
    return { success: false, error: authError ?? "Unauthorized" };
  }

  const month = billingMonth.trim();
  if (!isValidMonth(month)) {
    return {
      success: false,
      error: "Please select a valid billing month (YYYY-MM).",
    };
  }

  // Get owner's properties
  const { data: properties, error: propError } = await supabase
    .from("properties")
    .select("id")
    .eq("owner_id", user.id);

  if (propError) {
    return { success: false, error: propError.message };
  }

  const propertyIds = (properties ?? []).map((p) => p.id);
  if (propertyIds.length === 0) {
    return {
      success: false,
      error: "No properties found. Add a property and active tenant first.",
    };
  }

  // Get units for owner's properties
  const { data: units, error: unitError } = await supabase
    .from("units")
    .select("id, base_rent")
    .in("property_id", propertyIds);

  if (unitError) {
    return { success: false, error: unitError.message };
  }

  const unitIds = (units ?? []).map((u) => u.id);
  if (unitIds.length === 0) {
    return {
      success: false,
      error: "No units found across your properties.",
    };
  }

  const baseRentMap = new Map(
    (units ?? []).map((u) => [u.id, Number(u.base_rent ?? 0)]),
  );

  // Get active tenants for those units
  const { data: activeTenants, error: tenantError } = await supabase
    .from("tenants")
    .select("id, unit_id")
    .in("unit_id", unitIds)
    .eq("lease_status", "active");

  if (tenantError) {
    return { success: false, error: tenantError.message };
  }

  if (!activeTenants || activeTenants.length === 0) {
    return {
      success: true,
      message: "No active tenants found to generate rent for.",
    };
  }

  const activeTenantIds = activeTenants.map((t) => t.id);

  // Check existing rent records for this month
  const { data: existingRows, error: existingError } = await supabase
    .from("rent_payments")
    .select("tenant_id")
    .in("tenant_id", activeTenantIds)
    .eq("billing_month", month);

  if (existingError) {
    return { success: false, error: existingError.message };
  }

  const existingSet = new Set((existingRows ?? []).map((r) => r.tenant_id));

  const newRows = activeTenants
    .filter((t) => !existingSet.has(t.id))
    .map((t) => ({
      tenant_id: t.id,
      billing_month: month,
      amount_due: baseRentMap.get(t.unit_id) ?? 0,
      amount_paid: 0,
      payment_date: null,
      status: "unpaid",
    }));

  if (newRows.length === 0) {
    return {
      success: true,
      message: `All active tenants already have rent records for ${month}.`,
    };
  }

  const { error: insertError } = await supabase
    .from("rent_payments")
    .insert(newRows);

  if (insertError) {
    return { success: false, error: insertError.message };
  }

  revalidatePath("/dashboard/owner/rent-bills");
  return {
    success: true,
    message: `Generated ${newRows.length} rent record${newRows.length === 1 ? "" : "s"} for ${month}.`,
  };
}

export async function recordRentPaymentAction(input: {
  payment_id: string;
  amount_paid: number;
  payment_date: string;
}): Promise<BillingActionResult> {
  const { supabase, user, error: authError } = await getAuthenticatedOwner();
  if (authError || !user) {
    return { success: false, error: authError ?? "Unauthorized" };
  }

  const amountPaid = Number(input.amount_paid);
  if (!input.payment_id) {
    return { success: false, error: "Payment record ID is required." };
  }
  if (!Number.isFinite(amountPaid) || amountPaid < 0) {
    return {
      success: false,
      error: "Amount paid must be a valid number (0 or greater).",
    };
  }

  // Verify ownership through tenant -> unit -> property
  const { data: payment, error: fetchError } = await supabase
    .from("rent_payments")
    .select(
      "id, amount_due, tenants!inner(unit_id, units!inner(property_id, properties!inner(owner_id)))",
    )
    .eq("id", input.payment_id)
    .eq("tenants.units.properties.owner_id", user.id)
    .maybeSingle();

  if (fetchError || !payment) {
    return {
      success: false,
      error:
        fetchError?.message ||
        "Rent record not found or you do not have access to it.",
    };
  }

  const amountDue = Number(payment.amount_due ?? 0);
  const status = computeRentStatus(amountDue, amountPaid);
  const paymentDate = amountPaid > 0 ? input.payment_date || null : null;

  const { error: updateError } = await supabase
    .from("rent_payments")
    .update({
      amount_paid: amountPaid,
      payment_date: paymentDate,
      status,
    })
    .eq("id", input.payment_id);

  if (updateError) {
    return { success: false, error: updateError.message };
  }

  revalidatePath("/dashboard/owner/rent-bills");
  return {
    success: true,
    message: `Payment recorded. Status updated to "${status}".`,
  };
}

export async function createUtilityBillAction(input: {
  unit_id: string;
  bill_type: string;
  billing_month: string;
  amount: number;
  status: UtilityBillStatus;
}): Promise<BillingActionResult> {
  const { supabase, user, error: authError } = await getAuthenticatedOwner();
  if (authError || !user) {
    return { success: false, error: authError ?? "Unauthorized" };
  }

  const billType = input.bill_type.trim();
  const billingMonth = input.billing_month.trim();
  const amount = Number(input.amount);

  if (!input.unit_id) {
    return { success: false, error: "Please select a unit." };
  }
  if (!billType) {
    return { success: false, error: "Bill type is required." };
  }
  if (!isValidMonth(billingMonth)) {
    return {
      success: false,
      error: "Please enter a valid billing month (YYYY-MM).",
    };
  }
  if (!Number.isFinite(amount) || amount < 0) {
    return { success: false, error: "Amount must be 0 or greater." };
  }
  if (!isUtilityBillStatus(input.status)) {
    return { success: false, error: "Invalid bill status." };
  }

  // Verify owner owns this unit
  const { data: unit, error: unitError } = await supabase
    .from("units")
    .select("id, properties!inner(owner_id)")
    .eq("id", input.unit_id)
    .eq("properties.owner_id", user.id)
    .maybeSingle();

  if (unitError || !unit) {
    return {
      success: false,
      error:
        unitError?.message ||
        "Selected unit not found or you do not have access to it.",
    };
  }

  const { error: insertError } = await supabase.from("utility_bills").insert({
    unit_id: input.unit_id,
    bill_type: billType,
    billing_month: billingMonth,
    amount,
    status: input.status,
  });

  if (insertError) {
    return { success: false, error: insertError.message };
  }

  revalidatePath("/dashboard/owner/rent-bills");
  return {
    success: true,
    message: `Added ${billType} bill for ${billingMonth}.`,
  };
}

export async function toggleUtilityBillStatusAction(input: {
  bill_id: string;
  current_status: UtilityBillStatus;
}): Promise<BillingActionResult> {
  const { supabase, user, error: authError } = await getAuthenticatedOwner();
  if (authError || !user) {
    return { success: false, error: authError ?? "Unauthorized" };
  }

  const nextStatus: UtilityBillStatus =
    input.current_status === "paid" ? "unpaid" : "paid";

  const { data: bill, error: fetchError } = await supabase
    .from("utility_bills")
    .select("id, units!inner(properties!inner(owner_id))")
    .eq("id", input.bill_id)
    .eq("units.properties.owner_id", user.id)
    .maybeSingle();

  if (fetchError || !bill) {
    return {
      success: false,
      error:
        fetchError?.message ||
        "Utility bill not found or you do not have access to it.",
    };
  }

  const { error: updateError } = await supabase
    .from("utility_bills")
    .update({ status: nextStatus })
    .eq("id", input.bill_id);

  if (updateError) {
    return { success: false, error: updateError.message };
  }

  revalidatePath("/dashboard/owner/rent-bills");
  return { success: true };
}

export async function deleteUtilityBillAction(
  billId: string,
): Promise<BillingActionResult> {
  const { supabase, user, error: authError } = await getAuthenticatedOwner();
  if (authError || !user) {
    return { success: false, error: authError ?? "Unauthorized" };
  }

  const { data: bill, error: fetchError } = await supabase
    .from("utility_bills")
    .select("id, units!inner(properties!inner(owner_id))")
    .eq("id", billId)
    .eq("units.properties.owner_id", user.id)
    .maybeSingle();

  if (fetchError || !bill) {
    return {
      success: false,
      error:
        fetchError?.message ||
        "Utility bill not found or you do not have access to it.",
    };
  }

  const { error: deleteError } = await supabase
    .from("utility_bills")
    .delete()
    .eq("id", billId);

  if (deleteError) {
    return { success: false, error: deleteError.message };
  }

  revalidatePath("/dashboard/owner/rent-bills");
  return { success: true };
}
