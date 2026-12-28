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

  return (
    <div className="space-y-8">
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Owner Overview
          </h1>
          <Badge variant="secondary">Owner</Badge>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Welcome back, {profile.name || profile.email}. Here&apos;s your
          portfolio snapshot for {currentMonth}.
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">
              Total Properties
            </CardTitle>
            <Building2 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{propIds.length}</p>
            <CardDescription>Buildings &amp; plots</CardDescription>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">
              Units Occupancy
            </CardTitle>
            <DoorOpen className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">
              {occupiedUnits} / {occupiedUnits + vacantUnits}
            </p>
            <CardDescription>
              {occupiedUnits} occupied &middot; {vacantUnits} vacant
            </CardDescription>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">
              {currentMonth} Rent
            </CardTitle>
            <Receipt className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold tabular-nums">
              {formatBDT(collectedThisMonth)}
            </p>
            <CardDescription className="tabular-nums">
              Collected &middot; {formatBDT(dueThisMonth)} due
            </CardDescription>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">
              Pending Requests
            </CardTitle>
            <Wrench className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{pendingRequestsCount}</p>
            <CardDescription>Awaiting action</CardDescription>
          </CardContent>
        </Card>
      </div>

      {/* Quick Links Panels */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-lg">Due Invoices</CardTitle>
              <CardDescription>
                Unpaid &amp; partial invoices for {currentMonth}
              </CardDescription>
            </div>
            <Button asChild size="sm" variant="outline">
              <Link href="/dashboard/owner/billing">
                View All
                <ArrowRight className="ml-1 h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {dueInvoices.length === 0 ? (
              <p className="py-4 text-sm text-muted-foreground">
                No unpaid invoices for {currentMonth}.
              </p>
            ) : (
              <div className="divide-y divide-border">
                {dueInvoices.map((inv) => (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between py-2.5 text-sm"
                  >
                    <div>
                      <p className="font-medium tabular-nums">
                        {inv.billing_month}
                      </p>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        Balance: {formatBDT(inv.balance)}
                      </p>
                    </div>
                    <Button asChild size="sm" variant="ghost">
                      <Link
                        href={`/dashboard/invoice/${inv.tenant_id}/${inv.billing_month}`}
                      >
                        View Invoice
                      </Link>
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-lg">Recent Requests</CardTitle>
              <CardDescription>
                Latest complaints &amp; maintenance items
              </CardDescription>
            </div>
            <Button asChild size="sm" variant="outline">
              <Link href="/dashboard/owner/requests">
                View All
                <ArrowRight className="ml-1 h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {recentRequests.length === 0 ? (
              <p className="py-4 text-sm text-muted-foreground">
                No maintenance requests yet.
              </p>
            ) : (
              <div className="divide-y divide-border">
                {recentRequests.map((req) => (
                  <div
                    key={req.id}
                    className="flex items-center justify-between gap-2 py-2.5 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium">{req.subject}</p>
                      <p className="text-xs capitalize text-muted-foreground">
                        {req.category}
                      </p>
                    </div>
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
                  </div>
                ))}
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
        <div className="space-y-4">
          <div className="h-8 w-56 animate-pulse rounded-md bg-muted" />
          <div className="h-32 w-full animate-pulse rounded-lg bg-muted" />
        </div>
      }
    >
      <OwnerDashboardContent />
    </Suspense>
  );
}
