import Link from "next/link";
import { requireRole } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";
import { formatBDT } from "@/lib/types/property";
import { getCurrentBillingMonth } from "@/lib/billing/data";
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
  ArrowRight,
  Building2,
  DoorOpen,
  Megaphone,
  Plus,
  Receipt,
  Wrench,
} from "lucide-react";
import { Suspense } from "react";

async function OwnerDashboardContent() {
  const profile = await requireRole("owner");
  const supabase = await createClient();
  const currentMonth = getCurrentBillingMonth();

  const { data: properties } = await supabase
    .from("properties")
    .select("id, title")
    .eq("owner_id", profile.id);

  const propIds = (properties ?? []).map((p) => p.id);
  let occupiedUnits = 0;
  let vacantUnits = 0;
  let collectedThisMonth = 0;
  let dueThisMonth = 0;
  let pendingRequestsCount = 0;
  let recentRequests: {
    id: string;
    subject: string;
    category: string;
    status: string;
  }[] = [];
  let dueInvoices: {
    id: string;
    tenant_id: string;
    billing_month: string;
    balance: number;
    status: string;
  }[] = [];

  if (propIds.length > 0) {
    const { data: units } = await supabase
      .from("units")
      .select("id, status")
      .in("property_id", propIds);

    const allUnits = units ?? [];
    occupiedUnits = allUnits.filter((u) => u.status === "occupied").length;
    vacantUnits = allUnits.filter((u) => u.status === "vacant").length;
    const unitIds = allUnits.map((u) => u.id);

    if (unitIds.length > 0) {
      const [{ data: tenants }, { data: reqs }] = await Promise.all([
        supabase.from("tenants").select("id").in("unit_id", unitIds),
        supabase
          .from("requests")
          .select("id, subject, category, status")
          .in("unit_id", unitIds)
          .order("id", { ascending: false }),
      ]);

      const allReqs = reqs ?? [];
      pendingRequestsCount = allReqs.filter(
        (r) => r.status === "pending",
      ).length;
      recentRequests = allReqs.slice(0, 4);

      const tenantIds = (tenants ?? []).map((t) => t.id);
      if (tenantIds.length > 0) {
        const { data: rents } = await supabase
          .from("rent_payments")
          .select("id, tenant_id, billing_month, amount_due, amount_paid, status")
          .in("tenant_id", tenantIds)
          .eq("billing_month", currentMonth);

        const allRents = rents ?? [];
        collectedThisMonth = allRents.reduce(
          (s, r) => s + Number(r.amount_paid ?? 0),
          0,
        );
        dueThisMonth = allRents.reduce(
          (s, r) =>
            s +
            Math.max(0, Number(r.amount_due ?? 0) - Number(r.amount_paid ?? 0)),
          0,
        );
        dueInvoices = allRents
          .filter((r) => r.status !== "paid")
          .slice(0, 4)
          .map((r) => ({
            id: r.id,
            tenant_id: r.tenant_id,
            billing_month: r.billing_month,
            balance: Math.max(
              0,
              Number(r.amount_due ?? 0) - Number(r.amount_paid ?? 0),
            ),
            status: r.status,
          }));
      }
    }
  }

  const totalUnits = occupiedUnits + vacantUnits;
  const occupancyRate =
    totalUnits > 0 ? Math.round((occupiedUnits / totalUnits) * 100) : 0;

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Welcome Banner */}
      <section className="rounded-xl border border-border bg-card p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Welcome back, {profile.name || profile.email}
              </h1>
              <Badge variant="secondary">Owner</Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              Here&apos;s your portfolio snapshot for{" "}
              <span className="font-medium text-foreground">{currentMonth}</span>
              .
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button asChild size="sm">
              <Link href="/dashboard/owner/properties">
                <Plus className="mr-1.5 h-4 w-4" />
                Add Property
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href="/dashboard/owner/billing">
                <Receipt className="mr-1.5 h-4 w-4" />
                Generate Invoices
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href="/dashboard/owner/announcements">
                <Megaphone className="mr-1.5 h-4 w-4" />
                Send Notice
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Properties
            </CardTitle>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
              <Building2 className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold tabular-nums">{propIds.length}</p>
            <CardDescription className="mt-1">
              Buildings &amp; plots
            </CardDescription>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Occupancy Rate
            </CardTitle>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <DoorOpen className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold tabular-nums">{occupancyRate}%</p>
            <CardDescription className="mt-1 tabular-nums">
              {occupiedUnits} / {totalUnits} units occupied
              {vacantUnits > 0 ? ` · ${vacantUnits} vacant` : ""}
            </CardDescription>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Monthly Rent ({currentMonth})
            </CardTitle>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <Receipt className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold tabular-nums">
              {formatBDT(collectedThisMonth)}
            </p>
            <CardDescription className="mt-1 tabular-nums">
              Collected &middot; {formatBDT(dueThisMonth)} due
            </CardDescription>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Pending Requests
            </CardTitle>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400">
              <Wrench className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold tabular-nums">
              {pendingRequestsCount}
            </p>
            <CardDescription className="mt-1">Awaiting action</CardDescription>
          </CardContent>
        </Card>
      </div>

      {/* Bottom 2-Column Section */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="flex flex-col shadow-sm">
          <CardHeader className="flex flex-row items-start justify-between gap-3">
            <div>
              <CardTitle className="text-lg">Due Invoices</CardTitle>
              <CardDescription>
                Recent unpaid &amp; partial invoices for {currentMonth}
              </CardDescription>
            </div>
            <Button asChild size="sm" variant="outline" className="shrink-0">
              <Link href="/dashboard/owner/billing">
                View All
                <ArrowRight className="ml-1 h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="flex-1">
            {dueInvoices.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No unpaid invoices for {currentMonth}.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[320px] text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs font-medium text-muted-foreground">
                      <th className="pb-2.5 pr-3">Month</th>
                      <th className="pb-2.5 pr-3">Balance</th>
                      <th className="pb-2.5 pr-3">Status</th>
                      <th className="pb-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {dueInvoices.map((inv) => (
                      <tr key={inv.id}>
                        <td className="whitespace-nowrap py-3 pr-3 font-medium tabular-nums">
                          {inv.billing_month}
                        </td>
                        <td className="whitespace-nowrap py-3 pr-3 tabular-nums">
                          {formatBDT(inv.balance)}
                        </td>
                        <td className="whitespace-nowrap py-3 pr-3">
                          <Badge
                            variant={
                              inv.status === "partial"
                                ? "secondary"
                                : "destructive"
                            }
                            className="capitalize"
                          >
                            {inv.status}
                          </Badge>
                        </td>
                        <td className="whitespace-nowrap py-3 text-right">
                          <Button asChild size="sm" variant="ghost">
                            <Link
                              href={`/dashboard/invoice/${inv.tenant_id}/${inv.billing_month}`}
                            >
                              View Invoice
                            </Link>
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="flex flex-col shadow-sm">
          <CardHeader className="flex flex-row items-start justify-between gap-3">
            <div>
              <CardTitle className="text-lg">Recent Requests</CardTitle>
              <CardDescription>
                Latest complaints &amp; maintenance items
              </CardDescription>
            </div>
            <Button asChild size="sm" variant="outline" className="shrink-0">
              <Link href="/dashboard/owner/requests">
                View All
                <ArrowRight className="ml-1 h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="flex-1">
            {recentRequests.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No maintenance requests yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[320px] text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs font-medium text-muted-foreground">
                      <th className="pb-2.5 pr-3">Subject</th>
                      <th className="pb-2.5 pr-3">Category</th>
                      <th className="pb-2.5 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {recentRequests.map((req) => (
                      <tr key={req.id}>
                        <td className="max-w-[200px] truncate py-3 pr-3 font-medium">
                          {req.subject}
                        </td>
                        <td className="whitespace-nowrap py-3 pr-3 capitalize text-muted-foreground">
                          {req.category}
                        </td>
                        <td className="whitespace-nowrap py-3 text-right">
                          <Badge
                            variant={
                              req.status === "resolved"
                                ? "default"
                                : req.status === "in_progress"
                                  ? "secondary"
                                  : "destructive"
                            }
                            className="shrink-0 capitalize"
                          >
                            {req.status.replace("_", " ")}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function OwnerDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <div className="h-24 w-full animate-pulse rounded-xl bg-muted" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="h-28 animate-pulse rounded-xl bg-muted" />
            <div className="h-28 animate-pulse rounded-xl bg-muted" />
            <div className="h-28 animate-pulse rounded-xl bg-muted" />
            <div className="h-28 animate-pulse rounded-xl bg-muted" />
          </div>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="h-64 animate-pulse rounded-xl bg-muted" />
            <div className="h-64 animate-pulse rounded-xl bg-muted" />
          </div>
        </div>
      }
    >
      <OwnerDashboardContent />
    </Suspense>
  );
}
