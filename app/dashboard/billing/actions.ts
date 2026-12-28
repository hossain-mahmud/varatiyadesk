"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { normalizeDefaultUtilities } from "@/lib/types/property";
import { insertNotifications } from "@/lib/notifications/server";
import {
  computeRentStatus,
  isUtilityBillStatus,
  type UtilityBillStatus,
} from "@/lib/types/billing";

export interface UnifiedBillingResult {
  success: boolean;
  error?: string;
  message?: string;
}

type BillingActor =
  | {
      supabase: Awaited<ReturnType<typeof createClient>>;
      userId: string;
      role: "owner" | "caretaker";
      error: null;
    }
  | {
      supabase: Awaited<ReturnType<typeof createClient>>;
      userId: null;
      role: null;
      error: string;
    };

async function getBillingActor(): Promise<BillingActor> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      supabase,
      userId: null,
      role: null,
      error: "You must be logged in.",
    };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (
    profileError ||
    !profile ||
    (profile.role !== "owner" && profile.role !== "caretaker")
  ) {
    return {
      supabase,
      userId: null,
      role: null,
      error: "Only owners and caretakers can manage billing.",
    };
  }

  return {
    supabase,
    userId: user.id,
    role: profile.role,
    error: null,
  };
}

function isValidMonth(month: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(month);
}

function revalidateBillingPaths() {
  revalidatePath("/dashboard/owner/billing");
  revalidatePath("/dashboard/caretaker/billing");
  revalidatePath("/dashboard/owner/rent-bills");
  revalidatePath("/dashboard/tenant");
}

export async function generateMonthlyInvoicesAction(
  billingMonth: string,
): Promise<UnifiedBillingResult> {
  const actor = await getBillingActor();
  if (actor.error || !actor.userId || !actor.role) {
    return { success: false, error: actor.error ?? "Unauthorized" };
  }
  const { supabase, userId, role } = actor;

  const month = billingMonth.trim();
  if (!isValidMonth(month)) {
    return {
      success: false,
      error: "Please select a valid billing month (YYYY-MM).",
    };
  }

  const filterCol = role === "owner" ? "owner_id" : "caretaker_id";
  const { data: properties, error: propError } = await supabase
    .from("properties")
    .select("id")
    .eq(filterCol, userId);

  if (propError) {
    return { success: false, error: propError.message };
  }

  const propertyIds = (properties ?? []).map((p) => p.id);
  if (propertyIds.length === 0) {
    return {
      success: true,
      message: "No properties found for your account.",
    };
  }

  const { data: units, error: unitError } = await supabase
    .from("units")
    .select("id, base_rent, default_utilities")
    .in("property_id", propertyIds);

  if (unitError) {
    return { success: false, error: unitError.message };
  }

  const unitIds = (units ?? []).map((u) => u.id);
  if (unitIds.length === 0) {
    return { success: true, message: "No units found." };
  }

  const unitMap = new Map(
    (units ?? []).map((u) => [
      u.id,
      {
        base_rent: Number(u.base_rent ?? 0),
        default_utilities: normalizeDefaultUtilities(u.default_utilities),
      },
    ]),
  );

  const { data: activeTenants, error: tenantError } = await supabase
    .from("tenants")
    .select("id, user_id, unit_id")
    .in("unit_id", unitIds)
    .eq("lease_status", "active");

  if (tenantError) {
    return { success: false, error: tenantError.message };
  }

  if (!activeTenants || activeTenants.length === 0) {
    return {
      success: true,
      message: "No active tenants found to generate invoices for.",
    };
  }

  const tenantIds = activeTenants.map((t) => t.id);
  const activeUnitIds = Array.from(
    new Set(activeTenants.map((t) => t.unit_id)),
  );

  // Check existing rent_payments for this month
  const { data: existingRents, error: existingRentErr } = await supabase
    .from("rent_payments")
    .select("tenant_id")
    .in("tenant_id", tenantIds)
    .eq("billing_month", month);

  if (existingRentErr) {
    return { success: false, error: existingRentErr.message };
  }
  const existingRentSet = new Set(
    (existingRents ?? []).map((r) => r.tenant_id),
  );

  // Check existing utility_bills for this month
  const { data: existingBills, error: existingBillErr } = await supabase
    .from("utility_bills")
    .select("unit_id, bill_type")
    .in("unit_id", activeUnitIds)
    .eq("billing_month", month);

  if (existingBillErr) {
    return { success: false, error: existingBillErr.message };
  }
  const existingBillSet = new Set(
    (existingBills ?? []).map(
      (b) => `${b.unit_id}::${String(b.bill_type).toLowerCase()}`,
    ),
  );

  const rentInserts: {
    tenant_id: string;
    billing_month: string;
    amount_due: number;
    amount_paid: number;
    payment_date: null;
    status: string;
  }[] = [];

  const billInserts: {
    unit_id: string;
    bill_type: string;
    billing_month: string;
    amount: number;
    status: string;
  }[] = [];

  for (const tenant of activeTenants) {
    const unitInfo = unitMap.get(tenant.unit_id);
    if (!unitInfo) continue;

    if (!existingRentSet.has(tenant.id)) {
      rentInserts.push({
        tenant_id: tenant.id,
        billing_month: month,
        amount_due: unitInfo.base_rent,
        amount_paid: 0,
        payment_date: null,
        status: "unpaid",
      });
    }

    for (const util of unitInfo.default_utilities) {
      const key = `${tenant.unit_id}::${util.bill_type.toLowerCase()}`;
      if (!existingBillSet.has(key)) {
        existingBillSet.add(key);
        billInserts.push({
          unit_id: tenant.unit_id,
          bill_type: util.bill_type,
          billing_month: month,
          amount: Number(util.amount || 0),
          status: "unpaid",
        });
      }
    }
  }

  if (rentInserts.length > 0) {
    const { error } = await supabase.from("rent_payments").insert(rentInserts);
    if (error) {
      return { success: false, error: error.message };
    }

    // Notify tenants whose new monthly invoices were generated
    const newlyInvoicedTenantIds = new Set(
      rentInserts.map((r) => r.tenant_id),
    );
    await insertNotifications(
      supabase,
      activeTenants
        .filter((t) => newlyInvoicedTenantIds.has(t.id) && t.user_id)
        .map((t) => ({
          user_id: t.user_id as string,
          sender_id: userId,
          type: "billing",
          title: `Monthly Invoice Ready (${month})`,
          message: `Your rent & utility invoice for ${month} has been generated.`,
          link: `/dashboard/invoice/${t.id}/${month}`,
        })),
    );
  }

  if (billInserts.length > 0) {
    const { error } = await supabase.from("utility_bills").insert(billInserts);
    if (error) {
      revalidateBillingPaths();
      return {
        success: false,
        error: `Rent invoices created, but failed to insert default utilities: ${error.message}`,
      };
    }
  }

  revalidateBillingPaths();

  if (rentInserts.length === 0 && billInserts.length === 0) {
    return {
      success: true,
      message: `All active tenants already have invoices and default utilities for ${month}.`,
    };
  }

  return {
    success: true,
    message: `Generated ${rentInserts.length} rent invoice(s) and ${billInserts.length} utility bill item(s) for ${month}.`,
  };
}

export async function receiveInvoicePaymentAction(input: {
  payment_id: string;
  unit_id: string;
  billing_month: string;
  amount_paid: number;
  payment_date: string;
}): Promise<UnifiedBillingResult> {
  const actor = await getBillingActor();
  if (actor.error || !actor.userId || !actor.role) {
    return { success: false, error: actor.error ?? "Unauthorized" };
  }
  const { supabase, userId, role } = actor;

  const amountPaid = Number(input.amount_paid);
  if (!Number.isFinite(amountPaid) || amountPaid < 0) {
    return {
      success: false,
      error: "Amount paid must be a valid non-negative number.",
    };
  }

  const filterCol =
    role === "owner"
      ? "tenants.units.properties.owner_id"
      : "tenants.units.properties.caretaker_id";

  const { data: payment, error: fetchError } = await supabase
    .from("rent_payments")
    .select(
      "id, tenant_id, amount_due, tenants!inner(id, user_id, unit_id, units!inner(property_id, properties!inner(owner_id, caretaker_id)))",
    )
    .eq("id", input.payment_id)
    .eq(filterCol, userId)
    .maybeSingle();

  if (fetchError || !payment) {
    return {
      success: false,
      error:
        fetchError?.message ||
        "Invoice not found or you do not have access to it.",
    };
  }

  // Sum utility bills for this unit & month
  const { data: bills } = await supabase
    .from("utility_bills")
    .select("amount")
    .eq("unit_id", input.unit_id)
    .eq("billing_month", input.billing_month);

  const utilityTotal = (bills ?? []).reduce(
    (sum, b) => sum + Number(b.amount ?? 0),
    0,
  );
  const totalDue = Number(payment.amount_due ?? 0) + utilityTotal;
  const status = computeRentStatus(totalDue, amountPaid);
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

  // When invoice is fully settled, mark all utility bills for that unit & month as paid
  if (status === "paid" && (bills ?? []).length > 0) {
    const { error: billUpdateErr } = await supabase
      .from("utility_bills")
      .update({ status: "paid" })
      .eq("unit_id", input.unit_id)
      .eq("billing_month", input.billing_month);

    if (billUpdateErr) {
      revalidateBillingPaths();
      return {
        success: false,
        error: `Payment saved, but failed to mark utility bills as paid: ${billUpdateErr.message}`,
      };
    }
  }

  // Notify tenant that payment was recorded
  const tenantJoin = payment.tenants as
    | { id: string; user_id?: string | null; units?: { property_id?: string } | { property_id?: string }[] }
    | { id: string; user_id?: string | null; units?: { property_id?: string } | { property_id?: string }[] }[];
  const tenantObj = Array.isArray(tenantJoin) ? tenantJoin[0] : tenantJoin;
  if (tenantObj?.user_id) {
    const unitsObj = Array.isArray(tenantObj.units)
      ? tenantObj.units[0]
      : tenantObj.units;
    await insertNotifications(supabase, [
      {
        user_id: tenantObj.user_id,
        sender_id: userId,
        property_id: unitsObj?.property_id ?? null,
        type: "payment",
        title:
          status === "paid"
            ? `Payment Received (${input.billing_month})`
            : `Partial Payment Recorded (${input.billing_month})`,
        message: `Your payment of ৳${amountPaid.toLocaleString("en-BD")} for ${input.billing_month} has been recorded. Status: ${status}.`,
        link: `/dashboard/invoice/${payment.tenant_id}/${input.billing_month}`,
      },
    ]);
  }

  revalidateBillingPaths();
  return {
    success: true,
    message:
      status === "paid"
        ? "Payment received! Invoice and utility bills marked as paid."
        : `Payment recorded. Invoice status updated to "${status}".`,
  };
}

export async function upsertUtilityBillAction(input: {
  bill_id?: string;
  unit_id: string;
  bill_type: string;
  billing_month: string;
  amount: number;
  status: UtilityBillStatus;
}): Promise<UnifiedBillingResult> {
  const actor = await getBillingActor();
  if (actor.error || !actor.userId || !actor.role) {
    return { success: false, error: actor.error ?? "Unauthorized" };
  }
  const { supabase, userId, role } = actor;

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

  const filterCol =
    role === "owner" ? "properties.owner_id" : "properties.caretaker_id";
  const { data: unit, error: unitError } = await supabase
    .from("units")
    .select("id, properties!inner(owner_id, caretaker_id)")
    .eq("id", input.unit_id)
    .eq(filterCol, userId)
    .maybeSingle();

  if (unitError || !unit) {
    return {
      success: false,
      error:
        unitError?.message ||
        "Unit not found or you do not have access to it.",
    };
  }

  if (input.bill_id) {
    const { error } = await supabase
      .from("utility_bills")
      .update({
        bill_type: billType,
        billing_month: billingMonth,
        amount,
        status: input.status,
      })
      .eq("id", input.bill_id)
      .eq("unit_id", input.unit_id);

    if (error) {
      return { success: false, error: error.message };
    }
    revalidateBillingPaths();
    return { success: true, message: `Updated ${billType} bill.` };
  }

  const { error } = await supabase.from("utility_bills").insert({
    unit_id: input.unit_id,
    bill_type: billType,
    billing_month: billingMonth,
    amount,
    status: input.status,
  });

  if (error) {
    return { success: false, error: error.message };
  }

  revalidateBillingPaths();
  return {
    success: true,
    message: `Added ${billType} bill for ${billingMonth}.`,
  };
}

export async function deleteBillingUtilityAction(
  billId: string,
): Promise<UnifiedBillingResult> {
  const actor = await getBillingActor();
  if (actor.error || !actor.userId || !actor.role) {
    return { success: false, error: actor.error ?? "Unauthorized" };
  }
  const { supabase, userId, role } = actor;

  const filterCol =
    role === "owner"
      ? "units.properties.owner_id"
      : "units.properties.caretaker_id";

  const { data: bill, error: fetchError } = await supabase
    .from("utility_bills")
    .select("id, units!inner(properties!inner(owner_id, caretaker_id))")
    .eq("id", billId)
    .eq(filterCol, userId)
    .maybeSingle();

  if (fetchError || !bill) {
    return {
      success: false,
      error:
        fetchError?.message ||
        "Utility bill not found or you do not have access to it.",
    };
  }

  const { error } = await supabase
    .from("utility_bills")
    .delete()
    .eq("id", billId);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidateBillingPaths();
  return { success: true };
}
