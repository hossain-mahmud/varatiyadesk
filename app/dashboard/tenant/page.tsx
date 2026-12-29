import Link from "next/link";
import { requireRole } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";
import { formatBDT } from "@/lib/types/property";
import { isRentPaymentStatus } from "@/lib/types/billing";
import {
  isRequestCategory,
  isRequestStatus,
  type MaintenanceRequestRecord,
} from "@/lib/types/request";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Banknote,
  CalendarDays,
  FileText,
  Home,
  Receipt,
} from "lucide-react";
import { Suspense } from "react";
import { ChangePasswordCard } from "@/components/tenant/change-password-card";
import { TenantRequestsCard } from "@/components/tenant/requests-card";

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

async function TenantDashboardContent() {
  const profile = await requireRole("tenant");
  const supabase = await createClient();

  const { data: tenantRecord } = await supabase
    .from("tenants")
    .select("id, unit_id, move_in_date, lease_status")
    .eq("user_id", profile.id)
    .order("move_in_date", { ascending: false })
    .limit(1)
    .maybeSingle();

  let unitName = "—";
  let propertyTitle = "No active property";
  let baseRent = 0;
  let invoices: {
    id: string;
    billing_month: string;
    base_rent: number;
    utility_total: number;
    total_billed: number;
    amount_paid: number;
    status: "paid" | "partial" | "unpaid";
  }[] = [];
  let requests: MaintenanceRequestRecord[] = [];

  if (tenantRecord) {
    const { data: unitRow } = await supabase
      .from("units")
      .select("unit_name, base_rent, property_id")
      .eq("id", tenantRecord.unit_id)
      .maybeSingle();

    if (unitRow) {
      unitName = unitRow.unit_name;
      baseRent = Number(unitRow.base_rent ?? 0);
      const { data: propRow } = await supabase
        .from("properties")
        .select("title")
        .eq("id", unitRow.property_id)
        .maybeSingle();
      if (propRow) propertyTitle = propRow.title;
    }

    const [{ data: rentRows }, { data: billRows }, { data: reqRows }] =
      await Promise.all([
        supabase
          .from("rent_payments")
          .select("id, billing_month, amount_due, amount_paid, status")
          .eq("tenant_id", tenantRecord.id)
          .order("billing_month", { ascending: false }),
        supabase
          .from("utility_bills")
          .select("billing_month, amount")
          .eq("unit_id", tenantRecord.unit_id),
        supabase
          .from("requests")
          .select(
            "id, tenant_id, unit_id, category, subject, description, status",
          )
          .eq("tenant_id", tenantRecord.id)
          .order("id", { ascending: false }),
      ]);

    const utilitySumByMonth = new Map<string, number>();
    for (const b of billRows ?? []) {
      utilitySumByMonth.set(
        b.billing_month,
        (utilitySumByMonth.get(b.billing_month) ?? 0) + Number(b.amount ?? 0),
      );
    }

    invoices = (rentRows ?? []).map((r) => {
      const rentDue = Number(r.amount_due ?? 0);
      const utilityTotal = utilitySumByMonth.get(r.billing_month) ?? 0;
      return {
        id: r.id,
        billing_month: r.billing_month,
        base_rent: rentDue,
        utility_total: utilityTotal,
        total_billed: rentDue + utilityTotal,
        amount_paid: Number(r.amount_paid ?? 0),
        status: isRentPaymentStatus(r.status) ? r.status : "unpaid",
      };
    });

    requests = (reqRows ?? []).map((r) => ({
      id: r.id,
      tenant_id: r.tenant_id,
      unit_id: r.unit_id,
      category: isRequestCategory(r.category) ? r.category : "maintenance",
      subject: r.subject,
      description: r.description,
      status: isRequestStatus(r.status) ? r.status : "pending",
    }));
  }

  return (
    <div className="space-y-8">
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Tenant Dashboard
          </h1>
          <Badge variant="secondary">Tenant</Badge>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Welcome back, {profile.name || profile.email}. View your unit,
          monthly invoices, and maintenance requests.
        </p>
      </div>

      {/* Lease Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Property</CardTitle>
            <Home className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-lg font-bold leading-tight">{propertyTitle}</p>
            <CardDescription className="mt-0.5">
              Assigned property
            </CardDescription>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Unit Name</CardTitle>
            <Receipt className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{unitName}</p>
            <CardDescription className="capitalize">
              Lease: {tenantRecord?.lease_status ?? "—"}
            </CardDescription>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Base Rent</CardTitle>
            <Banknote className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold tabular-nums">
              {tenantRecord ? formatBDT(baseRent) : "—"}
            </p>
            <CardDescription>Per month (excl. utilities)</CardDescription>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Move-in Date</CardTitle>
            <CalendarDays className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">
              {formatDate(tenantRecord?.move_in_date ?? null)}
            </p>
            <CardDescription>Lease start</CardDescription>
          </CardContent>
        </Card>
      </div>

      {/* Monthly Invoices */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-muted-foreground" />
            <CardTitle className="text-lg">Monthly Invoices</CardTitle>
          </div>
          <CardDescription>
            View and print your itemized monthly rent &amp; utility invoices.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!tenantRecord || invoices.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No monthly invoices have been generated yet.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {invoices.map((inv) => (
                <div
                  key={inv.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="space-y-0.5">
                    <p className="font-semibold tabular-nums">
                      {inv.billing_month}
                    </p>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      Rent {formatBDT(inv.base_rent)} + Utilities{" "}
                      {formatBDT(inv.utility_total)} ={" "}
                      <strong className="text-foreground">
                        {formatBDT(inv.total_billed)}
                      </strong>{" "}
                      &middot; Paid {formatBDT(inv.amount_paid)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        inv.status === "paid"
                          ? "default"
                          : inv.status === "partial"
                            ? "secondary"
                            : "destructive"
                      }
                      className="capitalize"
                    >
                      {inv.status}
                    </Badge>
                    <Button asChild size="sm" variant="outline">
                      <Link
                        href={`/dashboard/invoice/${tenantRecord.id}/${inv.billing_month}`}
                      >
                        <FileText className="mr-1 h-3.5 w-3.5" />
                        View / Print Invoice
                      </Link>
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Complaints & Maintenance Requests */}
      {tenantRecord && (
        <TenantRequestsCard
          tenantId={tenantRecord.id}
          unitId={tenantRecord.unit_id}
          requests={requests}
        />
      )}

      {/* Change Password */}
      <ChangePasswordCard userEmail={profile.email} />
    </div>
  );
}

export default function TenantDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-56 animate-pulse rounded-md bg-muted" />
          <div className="h-32 w-full animate-pulse rounded-lg bg-muted" />
          <div className="h-48 w-full animate-pulse rounded-lg bg-muted" />
        </div>
      }
    >
      <TenantDashboardContent />
    </Suspense>
  );
}
