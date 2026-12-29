import Link from "next/link";
import { requireRole } from "@/lib/auth/server";
import { getCaretakerAssignedPropertyIds } from "@/lib/auth/caretaker-scope";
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
  ClipboardList,
  Receipt,
  Users,
} from "lucide-react";
import { Suspense } from "react";

async function CaretakerDashboardContent() {
  const profile = await requireRole("caretaker");
  const supabase = await createClient();
  const currentMonth = getCurrentBillingMonth();

  const propIds = await getCaretakerAssignedPropertyIds(supabase, profile.id);
  let assignedProperties: { id: string; title: string; address: string }[] = [];
  if (propIds.length > 0) {
    const { data: propRows } = await supabase
      .from("properties")
      .select("id, title, address")
      .in("id", propIds)
      .order("title", { ascending: true });
    assignedProperties = (propRows ?? []).map((p) => ({
      id: p.id as string,
      title: p.title as string,
      address: p.address as string,
    }));
  }

  let activeTenantsCount = 0;
  let pendingCollection = 0;
  let unresolvedRequestsCount = 0;

  if (propIds.length > 0) {
    const { data: units } = await supabase
      .from("units")
      .select("id")
      .in("property_id", propIds);
    const unitIds = (units ?? []).map((u) => u.id);

    if (unitIds.length > 0) {
      const [{ data: tenants }, { data: reqs }] = await Promise.all([
        supabase
          .from("tenants")
          .select("id")
          .in("unit_id", unitIds)
          .eq("lease_status", "active"),
        supabase
          .from("requests")
          .select("id")
          .in("unit_id", unitIds)
          .neq("status", "resolved"),
      ]);

      activeTenantsCount = (tenants ?? []).length;
      unresolvedRequestsCount = (reqs ?? []).length;

      const tenantIds = (tenants ?? []).map((t) => t.id);
      if (tenantIds.length > 0) {
        const [{ data: rents }, { data: bills }] = await Promise.all([
          supabase
            .from("rent_payments")
            .select("amount_due, amount_paid")
            .in("tenant_id", tenantIds)
            .eq("billing_month", currentMonth),
          supabase
            .from("utility_bills")
            .select("amount")
            .in("unit_id", unitIds)
            .eq("billing_month", currentMonth)
            .eq("status", "unpaid"),
        ]);

        const rentDue = (rents ?? []).reduce(
          (s, r) =>
            s + Math.max(0, Number(r.amount_due ?? 0) - Number(r.amount_paid ?? 0)),
          0,
        );
        const utilityDue = (bills ?? []).reduce(
          (s, b) => s + Number(b.amount ?? 0),
          0,
        );
        pendingCollection = rentDue + utilityDue;
      }
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Caretaker Overview
          </h1>
          <Badge variant="secondary">Caretaker</Badge>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Welcome back, {profile.name || profile.email}. Here&apos;s what needs
          attention across your assigned buildings.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">
              Assigned Properties
            </CardTitle>
            <Building2 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{propIds.length}</p>
            <CardDescription>Buildings under your care</CardDescription>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">
              Active Tenants
            </CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{activeTenantsCount}</p>
            <CardDescription>Current occupied leases</CardDescription>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">
              Pending Collections
            </CardTitle>
            <Receipt className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold tabular-nums">
              {formatBDT(pendingCollection)}
            </p>
            <CardDescription>Due for {currentMonth}</CardDescription>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">
              Unresolved Requests
            </CardTitle>
            <ClipboardList className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{unresolvedRequestsCount}</p>
            <CardDescription>Pending &amp; in progress</CardDescription>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Billing &amp; Collection</CardTitle>
            <CardDescription>
              Generate monthly invoices, enter variable utility bills, and
              receive tenant payments.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <Link href="/dashboard/caretaker/billing">
                Open Billing
                <ArrowRight className="ml-1.5 h-4 w-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Maintenance Requests</CardTitle>
            <CardDescription>
              Review complaints and maintenance issues submitted by tenants and
              update their status.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline">
              <Link href="/dashboard/caretaker/requests">
                View Requests
                <ArrowRight className="ml-1.5 h-4 w-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Your Assigned Properties</CardTitle>
          <CardDescription>
            Your access to billing, invoices, and maintenance requests is scoped
            exclusively to these properties.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {assignedProperties.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No properties are currently assigned to your account. Contact your
              building owner to get assigned.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {assignedProperties.map((prop) => (
                <div
                  key={prop.id}
                  className="rounded-lg border border-border bg-muted/20 p-3"
                >
                  <p className="font-medium text-sm">{prop.title}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {prop.address}
                  </p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function CaretakerDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-56 animate-pulse rounded-md bg-muted" />
          <div className="h-32 w-full animate-pulse rounded-lg bg-muted" />
        </div>
      }
    >
      <CaretakerDashboardContent />
    </Suspense>
  );
}
