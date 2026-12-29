import Link from "next/link";
import { Suspense } from "react";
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
  AlertCircle,
  Banknote,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  FileText,
  Home,
  KeyRound,
  Receipt,
  Sparkles,
  Wrench,
} from "lucide-react";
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

function getDhakaGreeting(): string {
  const hour = Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Dhaka",
      hour: "2-digit",
      hour12: false,
    }).format(new Date()),
  );
  if (hour < 12) return "Good Morning";
  if (hour < 17) return "Good Afternoon";
  return "Good Evening";
}

function getDisplayName(name: string | null | undefined, email: string | null | undefined): string {
  const trimmed = name?.trim();
  if (trimmed) return trimmed;
  if (email?.toLowerCase().startsWith("kamal.demo@")) return "Md. Kamal Hossain";
  if (email) {
    const local = email.split("@")[0]?.replace(/[._-]+/g, " ") ?? "";
    return local.replace(/\b\w/g, (c) => c.toUpperCase()) || "Resident";
  }
  return "Resident";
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

  const greeting = getDhakaGreeting();
  const displayName = getDisplayName(profile.name, profile.email);
  const totalDue = invoices.reduce(
    (sum, inv) => sum + Math.max(0, inv.total_billed - inv.amount_paid),
    0,
  );
  const openRequestsCount = requests.filter(
    (req) => req.status !== "resolved",
  ).length;
  const latestInvoice = invoices[0] ?? null;

  return (
    <div className="space-y-8">
      {/* Hero Greeting Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-card via-card to-muted/50 p-6 shadow-sm sm:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-background/80 px-3 py-1 text-xs font-medium text-muted-foreground">
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              <span>VaratiyaDesk Resident Portal</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {greeting}, {displayName}!
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
              Here is a clear snapshot of your apartment lease, monthly rent &amp;
              utility statements, and active maintenance tickets.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Badge
              variant="secondary"
              className="gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium"
            >
              <Building2 className="h-3.5 w-3.5" />
              {propertyTitle}
            </Badge>
            <Badge
              variant="outline"
              className="gap-1.5 rounded-full bg-background/70 px-3.5 py-1.5 text-xs font-medium capitalize"
            >
              <Home className="h-3.5 w-3.5" />
              Unit {unitName} &middot; {tenantRecord?.lease_status ?? "Active"}
            </Badge>
          </div>
        </div>
      </section>

      {/* KPI Cards */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="border-border/80 transition-colors hover:border-primary/40">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Outstanding Balance
            </CardTitle>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <AlertCircle className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold tabular-nums">
              {tenantRecord ? formatBDT(totalDue) : "—"}
            </p>
            <CardDescription className="mt-1">
              {totalDue === 0 && tenantRecord
                ? "All recorded bills are settled"
                : latestInvoice
                  ? `Latest cycle: ${latestInvoice.billing_month}`
                  : "No pending dues"}
            </CardDescription>
          </CardContent>
        </Card>

        <Card className="border-border/80 transition-colors hover:border-primary/40">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Monthly Base Rent
            </CardTitle>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <Banknote className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold tabular-nums">
              {tenantRecord ? formatBDT(baseRent) : "—"}
            </p>
            <CardDescription className="mt-1">
              Excludes variable utility meters
            </CardDescription>
          </CardContent>
        </Card>

        <Card className="border-border/80 transition-colors hover:border-primary/40">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Assigned Residence
            </CardTitle>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Receipt className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <p className="truncate text-xl font-bold">{unitName}</p>
            <CardDescription className="mt-1 truncate">
              {propertyTitle}
            </CardDescription>
          </CardContent>
        </Card>

        <Card className="border-border/80 transition-colors hover:border-primary/40">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Lease Start &amp; Tickets
            </CardTitle>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted text-foreground">
              <CalendarDays className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold">
              {formatDate(tenantRecord?.move_in_date ?? null)}
            </p>
            <CardDescription className="mt-1 flex items-center gap-1.5">
              <Wrench className="h-3.5 w-3.5" />
              {openRequestsCount} open request{openRequestsCount === 1 ? "" : "s"}
            </CardDescription>
          </CardContent>
        </Card>
      </section>

      {/* Monthly Invoices */}
      <Card className="overflow-hidden border-border/80">
        <CardHeader className="border-b border-border/60 bg-muted/20">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-background">
                <FileText className="h-4 w-4 text-primary" />
              </div>
              <div>
                <CardTitle className="text-lg">Monthly Invoices</CardTitle>
                <CardDescription>
                  Itemized rent &amp; utility statements ready to view or print.
                </CardDescription>
              </div>
            </div>
            {invoices.length > 0 && (
              <Badge variant="outline" className="rounded-full text-xs">
                {invoices.length} statement{invoices.length === 1 ? "" : "s"}
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="p-4 sm:p-6">
          {!tenantRecord || invoices.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-muted/20 px-4 py-10 text-center">
              <p className="text-sm font-medium">No monthly invoices yet</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Once your building generates a monthly bill, it will appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {invoices.map((inv) => {
                const due = Math.max(0, inv.total_billed - inv.amount_paid);
                return (
                  <div
                    key={inv.id}
                    className="flex flex-col gap-4 rounded-xl border border-border/80 bg-card p-4 transition-colors hover:bg-muted/30 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-base font-semibold tabular-nums">
                          {inv.billing_month}
                        </p>
                        <Badge
                          variant={
                            inv.status === "paid"
                              ? "default"
                              : inv.status === "partial"
                                ? "secondary"
                                : "destructive"
                          }
                          className="gap-1 capitalize"
                        >
                          {inv.status === "paid" ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : (
                            <Clock className="h-3 w-3" />
                          )}
                          {inv.status}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        Rent {formatBDT(inv.base_rent)} + Utilities{" "}
                        {formatBDT(inv.utility_total)} ={" "}
                        <strong className="text-foreground">
                          {formatBDT(inv.total_billed)}
                        </strong>{" "}
                        &middot; Paid{" "}
                        <span className="text-emerald-600 dark:text-emerald-400">
                          {formatBDT(inv.amount_paid)}
                        </span>
                        {due > 0 && (
                          <>
                            {" "}
                            &middot; Due{" "}
                            <span className="font-medium text-amber-600 dark:text-amber-400">
                              {formatBDT(due)}
                            </span>
                          </>
                        )}
                      </p>
                    </div>

                    <Button asChild size="sm" variant="outline" className="shrink-0">
                      <Link
                        href={`/dashboard/invoice/${tenantRecord.id}/${inv.billing_month}`}
                      >
                        <FileText className="mr-1.5 h-3.5 w-3.5" />
                        View / Print Invoice
                      </Link>
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Complaints, Maintenance & Account Security */}
      <div className="grid gap-6 lg:grid-cols-12">
        {tenantRecord && (
          <div className={tenantRecord ? "lg:col-span-7" : "lg:col-span-12"}>
            <TenantRequestsCard
              tenantId={tenantRecord.id}
              unitId={tenantRecord.unit_id}
              requests={requests}
            />
          </div>
        )}
        <div className={tenantRecord ? "lg:col-span-5" : "lg:col-span-12"}>
          <Card className="border-border/80">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-muted-foreground" />
                <CardTitle className="text-base">Account Security</CardTitle>
              </div>
              <CardDescription>
                Update your password anytime to keep your resident account safe.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              <ChangePasswordCard userEmail={profile.email} />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function TenantDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <div className="h-32 w-full animate-pulse rounded-2xl bg-muted" />
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="h-28 animate-pulse rounded-xl bg-muted" />
            <div className="h-28 animate-pulse rounded-xl bg-muted" />
            <div className="h-28 animate-pulse rounded-xl bg-muted" />
            <div className="h-28 animate-pulse rounded-xl bg-muted" />
          </div>
          <div className="h-60 w-full animate-pulse rounded-xl bg-muted" />
        </div>
      }
    >
      <TenantDashboardContent />
    </Suspense>
  );
}
