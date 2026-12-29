import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Home } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { fetchProfileWithStatus } from "@/lib/auth/server";
import {
  getCaretakerAssignedPropertyIds,
  parsePropertyId,
} from "@/lib/auth/caretaker-scope";
import { isUserRole, getDashboardPath } from "@/lib/auth/roles";
import { formatBDT } from "@/lib/types/property";
import { isRentPaymentStatus, isUtilityBillStatus } from "@/lib/types/billing";
import { getUtilityIcon } from "@/lib/utils/utility-icon";
import { BrandLogo } from "@/components/brand-logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PrintInvoiceButton } from "@/components/billing/print-invoice-button";

interface InvoicePageProps {
  params: Promise<{ tenantId: string; month: string }>;
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

async function InvoiceContent({
  params,
}: {
  params: Promise<{ tenantId: string; month: string }>;
}) {
  const { tenantId, month } = await params;
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/auth/login");
  }

  const { profile: viewerProfile } = await fetchProfileWithStatus(
    supabase,
    user.id,
  );

  if (!viewerProfile || !isUserRole(viewerProfile.role)) {
    redirect("/auth/error?error=Unable+to+verify+account+role");
  }

  if (viewerProfile.status !== "active") {
    await supabase.auth.signOut();
    redirect(`/auth/login?reason=${encodeURIComponent(viewerProfile.status)}`);
  }

  const backHref =
    viewerProfile.role === "owner"
      ? "/dashboard/owner/billing"
      : viewerProfile.role === "caretaker"
        ? "/dashboard/caretaker/billing"
        : getDashboardPath(viewerProfile.role);

  // Fetch tenant record
  const { data: tenant, error: tenantError } = await supabase
    .from("tenants")
    .select("id, user_id, unit_id, move_in_date, lease_status")
    .eq("id", tenantId)
    .maybeSingle();

  if (tenantError || !tenant) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 space-y-4">
        <h1 className="text-2xl font-bold">Invoice not found</h1>
        <p className="text-sm text-muted-foreground">
          {tenantError?.message ||
            "This invoice does not exist or you do not have access to view it."}
        </p>
        <Button asChild variant="outline">
          <Link href={backHref}>Back to Dashboard</Link>
        </Button>
      </div>
    );
  }

  // Fetch unit
  const { data: unit } = await supabase
    .from("units")
    .select("id, property_id, unit_name, base_rent")
    .eq("id", tenant.unit_id)
    .maybeSingle();

  if (!unit) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 space-y-4">
        <h1 className="text-2xl font-bold">Unit not found</h1>
        <Button asChild variant="outline">
          <Link href={backHref}>Back to Dashboard</Link>
        </Button>
      </div>
    );
  }

  // Fetch property
  const { data: property } = await supabase
    .from("properties")
    .select("id, owner_id, caretaker_id, title, address")
    .eq("id", unit.property_id)
    .maybeSingle();

  if (!property) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 space-y-4">
        <h1 className="text-2xl font-bold">Property not found</h1>
        <Button asChild variant="outline">
          <Link href={backHref}>Back to Dashboard</Link>
        </Button>
      </div>
    );
  }

  // Authorization check: Owner, assigned Caretaker (via join table or legacy col), or the specific Tenant
  const isOwner = property.owner_id === user.id;
  const isTenant = tenant.user_id === user.id;
  let isCaretaker = property.caretaker_id === user.id;
  if (!isOwner && !isTenant && !isCaretaker && viewerProfile.role === "caretaker") {
    const assignedIds = await getCaretakerAssignedPropertyIds(supabase, user.id);
    const propId = parsePropertyId(property.id);
    isCaretaker = propId !== null && assignedIds.includes(propId);
  }

  if (!isOwner && !isCaretaker && !isTenant) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 space-y-4">
        <h1 className="text-2xl font-bold">Access denied</h1>
        <p className="text-sm text-muted-foreground">
          You do not have permission to view this monthly invoice.
        </p>
        <Button asChild variant="outline">
          <Link href={backHref}>Back to Dashboard</Link>
        </Button>
      </div>
    );
  }

  // Fetch tenant profile details
  let tenantName = "Tenant";
  let tenantPhone: string | null = null;
  if (tenant.user_id) {
    const { data: tp } = await supabase
      .from("profiles")
      .select("name, phone")
      .eq("id", tenant.user_id)
      .maybeSingle();
    tenantName = tp?.name || "Tenant";
    tenantPhone = tp?.phone ?? null;
  }

  // Fetch rent payment for this month
  const { data: rentPayment } = await supabase
    .from("rent_payments")
    .select("id, amount_due, amount_paid, payment_date, status")
    .eq("tenant_id", tenant.id)
    .eq("billing_month", month)
    .maybeSingle();

  // Fetch utility bills for this unit & month
  const { data: utilityRows } = await supabase
    .from("utility_bills")
    .select("id, bill_type, amount, status")
    .eq("unit_id", unit.id)
    .eq("billing_month", month)
    .order("bill_type", { ascending: true });

  const baseRent = rentPayment
    ? Number(rentPayment.amount_due ?? 0)
    : Number(unit.base_rent ?? 0);
  const amountPaid = rentPayment ? Number(rentPayment.amount_paid ?? 0) : 0;
  const utilities = (utilityRows ?? []).map((u) => ({
    id: u.id,
    bill_type: u.bill_type,
    amount: Number(u.amount ?? 0),
    status: isUtilityBillStatus(u.status) ? u.status : "unpaid",
  }));
  const utilityTotal = utilities.reduce((s, u) => s + u.amount, 0);
  const subtotal = baseRent + utilityTotal;
  const balanceDue = Math.max(0, subtotal - amountPaid);
  const status =
    rentPayment && isRentPaymentStatus(rentPayment.status)
      ? rentPayment.status
      : "unpaid";

  const shortRef = `VD-${month.replace("-", "")}-${String(tenant.id).padStart(4, "0")}`;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 print:max-w-none print:p-0">
      {/* Action Bar (hidden when printing) */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Button asChild variant="outline" size="sm">
          <Link href={backHref}>
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Back
          </Link>
        </Button>
        <PrintInvoiceButton />
      </div>

      {/* Printable Invoice Sheet */}
      <div className="rounded-xl border border-border bg-card p-6 shadow-sm sm:p-10 print:rounded-none print:border-0 print:bg-white print:text-black print:shadow-none">
        {/* Header */}
        <div className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1.5">
            <BrandLogo height={34} />
            <p className="text-xs text-muted-foreground print:text-neutral-500">
              Rental &amp; Property Management &middot; Dhaka, Bangladesh
            </p>
          </div>
          <div className="sm:text-right">
            <h1 className="text-xl font-bold uppercase tracking-wider">
              Monthly Invoice
            </h1>
            <p className="mt-1 text-xs text-muted-foreground print:text-neutral-600">
              Invoice #: <span className="font-mono">{shortRef}</span>
            </p>
            <p className="text-sm font-medium">
              Billing Month: <span className="tabular-nums">{month}</span>
            </p>
            <div className="mt-2 sm:flex sm:justify-end">
              <Badge
                variant={
                  status === "paid"
                    ? "default"
                    : status === "partial"
                      ? "secondary"
                      : "destructive"
                }
                className="uppercase tracking-wide"
              >
                {status}
              </Badge>
            </div>
          </div>
        </div>

        {/* Property & Tenant Details */}
        <div className="grid gap-6 border-b border-border py-6 sm:grid-cols-2">
          <div className="space-y-1 text-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Property &amp; Unit
            </p>
            <p className="font-semibold">{property.title}</p>
            <p className="text-muted-foreground print:text-neutral-600">
              Unit: <strong className="text-foreground print:text-black">{unit.unit_name}</strong>
            </p>
            <p className="text-muted-foreground print:text-neutral-600">
              {property.address}
            </p>
          </div>
          <div className="space-y-1 text-sm sm:text-right">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Billed To
            </p>
            <p className="font-semibold">{tenantName}</p>
            {tenantPhone && (
              <p className="text-muted-foreground print:text-neutral-600">
                Phone: {tenantPhone}
              </p>
            )}
            <p className="text-muted-foreground print:text-neutral-600">
              Payment Date: {formatDate(rentPayment?.payment_date ?? null)}
            </p>
          </div>
        </div>

        {/* Itemized Table */}
        <div className="py-6">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <th className="py-2.5">Description</th>
                <th className="py-2.5">Status</th>
                <th className="py-2.5 text-right">Amount (BDT)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              <tr>
                <td className="py-3 font-medium">
                  <span className="inline-flex items-center gap-2">
                    <Home className="h-4 w-4 text-muted-foreground" />
                    Base Rent ({unit.unit_name})
                  </span>
                </td>
                <td className="py-3 text-xs capitalize text-muted-foreground">
                  {status}
                </td>
                <td className="py-3 text-right font-medium tabular-nums">
                  {formatBDT(baseRent)}
                </td>
              </tr>

              {utilities.map((util) => {
                const Icon = getUtilityIcon(util.bill_type);
                return (
                  <tr key={util.id}>
                    <td className="py-3">
                      <span className="inline-flex items-center gap-2">
                        <Icon className="h-4 w-4 text-muted-foreground" />
                        {util.bill_type}
                      </span>
                    </td>
                    <td className="py-3 text-xs capitalize text-muted-foreground">
                      {util.status}
                    </td>
                    <td className="py-3 text-right tabular-nums">
                      {formatBDT(util.amount)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Totals */}
        <div className="flex justify-end border-t border-border pt-6">
          <div className="w-full max-w-xs space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Subtotal (Total Billed)</span>
              <span className="font-medium tabular-nums">
                {formatBDT(subtotal)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Paid Amount</span>
              <span className="font-medium tabular-nums text-emerald-700 dark:text-emerald-400 print:text-black">
                {formatBDT(amountPaid)}
              </span>
            </div>
            <div className="flex justify-between border-t border-border pt-2 text-base font-bold">
              <span>Balance Due</span>
              <span className="tabular-nums">{formatBDT(balanceDue)}</span>
            </div>
          </div>
        </div>

        {/* Footer note */}
        <div className="mt-10 border-t border-border pt-4 text-center text-xs text-muted-foreground print:text-neutral-500">
          Generated by VaratiyaDesk &middot; Thank you for your timely payment.
        </div>
      </div>
    </div>
  );
}

export default function InvoicePage({ params }: InvoicePageProps) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-3xl px-4 py-8">
          <div className="h-96 w-full animate-pulse rounded-xl bg-muted" />
        </div>
      }
    >
      <InvoiceContent params={params} />
    </Suspense>
  );
}
