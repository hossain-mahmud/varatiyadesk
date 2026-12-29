import Link from "next/link";
import { Suspense } from "react";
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
  Calendar,
  ClipboardList,
  MapPin,
  Receipt,
  ShieldCheck,
  Sparkles,
  Users,
  Wrench,
} from "lucide-react";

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

function getCaretakerDisplayName(
  name: string | null | undefined,
  email: string | null | undefined,
): string {
  const trimmed = name?.trim();
  if (trimmed) return trimmed;
  if (email?.toLowerCase().startsWith("rahimmia@")) return "Rahim Mia";
  if (email) {
    const local = email.split("@")[0]?.replace(/[._-]+/g, " ") ?? "";
    return local.replace(/\b\w/g, (c) => c.toUpperCase()) || "Caretaker";
  }
  return "Caretaker";
}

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
            s +
            Math.max(0, Number(r.amount_due ?? 0) - Number(r.amount_paid ?? 0)),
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

  const greeting = getDhakaGreeting();
  const displayName = getCaretakerDisplayName(profile.name, profile.email);

  return (
    <div className="space-y-8">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-card via-card to-muted/50 p-6 shadow-sm sm:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-background/80 px-3 py-1 text-xs font-medium text-muted-foreground">
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              <span>VaratiyaDesk Operations Desk</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {greeting}, {displayName}!
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
              Monitor rent collections, meter readings, and tenant maintenance
              requests across your assigned Dhaka buildings.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Badge
              variant="secondary"
              className="gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium"
            >
              <Calendar className="h-3.5 w-3.5" />
              Cycle: {currentMonth}
            </Badge>
            <Badge
              variant="outline"
              className="gap-1.5 rounded-full bg-background/70 px-3.5 py-1.5 text-xs font-medium"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              Scoped Caretaker
            </Badge>
          </div>
        </div>
      </section>

      {/* KPI Strip */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="border-border/80 transition-colors hover:border-primary/40">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Assigned Properties
            </CardTitle>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Building2 className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold tabular-nums">{propIds.length}</p>
            <CardDescription className="mt-1">
              Buildings under your care
            </CardDescription>
          </CardContent>
        </Card>

        <Card className="border-border/80 transition-colors hover:border-primary/40">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Active Tenants
            </CardTitle>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <Users className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold tabular-nums">
              {activeTenantsCount}
            </p>
            <CardDescription className="mt-1">
              Current occupied leases
            </CardDescription>
          </CardContent>
        </Card>

        <Card className="border-border/80 transition-colors hover:border-primary/40">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Pending Collections
            </CardTitle>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <Receipt className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold tabular-nums">
              {formatBDT(pendingCollection)}
            </p>
            <CardDescription className="mt-1">
              Due for {currentMonth}
            </CardDescription>
          </CardContent>
        </Card>

        <Card className="border-border/80 transition-colors hover:border-primary/40">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Unresolved Requests
            </CardTitle>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400">
              <ClipboardList className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold tabular-nums">
              {unresolvedRequestsCount}
            </p>
            <CardDescription className="mt-1">
              Pending &amp; in progress
            </CardDescription>
          </CardContent>
        </Card>
      </section>

      {/* Primary Action Cards */}
      <section className="grid gap-5 md:grid-cols-2">
        <Card className="flex flex-col justify-between border-border/80 transition-colors hover:border-primary/40">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Receipt className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-lg">Billing &amp; Collection</CardTitle>
                <CardDescription>
                  Monthly invoices, meter entries &amp; rent receipts
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm leading-relaxed text-muted-foreground">
              Generate monthly invoices, enter variable utility bills, and
              receive tenant payments on site.
            </p>
            <Button asChild className="w-full sm:w-auto">
              <Link href="/dashboard/caretaker/billing">
                Open Billing
                <ArrowRight className="ml-1.5 h-4 w-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card className="flex flex-col justify-between border-border/80 transition-colors hover:border-primary/40">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                <Wrench className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-lg">Maintenance Requests</CardTitle>
                <CardDescription>
                  Complaints, repairs &amp; status updates
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm leading-relaxed text-muted-foreground">
              Review complaints and maintenance issues submitted by tenants and
              update their status smoothly.
            </p>
            <Button asChild variant="outline" className="w-full sm:w-auto">
              <Link href="/dashboard/caretaker/requests">
                View Requests
                <ArrowRight className="ml-1.5 h-4 w-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>
      </section>

      {/* Assigned Properties */}
      <Card className="overflow-hidden border-border/80">
        <CardHeader className="border-b border-border/60 bg-muted/20">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-lg">Your Assigned Properties</CardTitle>
              <CardDescription>
                Your access to billing, invoices, and maintenance requests is
                scoped exclusively to these properties.
              </CardDescription>
            </div>
            {assignedProperties.length > 0 && (
              <Badge variant="outline" className="rounded-full text-xs">
                {assignedProperties.length} building
                {assignedProperties.length === 1 ? "" : "s"}
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="p-4 sm:p-6">
          {assignedProperties.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-muted/20 px-4 py-10 text-center">
              <p className="text-sm font-medium">No properties assigned yet</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Contact your building owner to get assigned to a building.
              </p>
            </div>
          ) : (
            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {assignedProperties.map((prop) => (
                <div
                  key={prop.id}
                  className="rounded-xl border border-border/80 bg-card p-4 transition-colors hover:bg-muted/30"
                >
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/60 text-foreground">
                      <Building2 className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">
                        {prop.title}
                      </p>
                      <p className="mt-1 flex items-start gap-1 text-xs text-muted-foreground">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span className="line-clamp-2">{prop.address}</span>
                      </p>
                    </div>
                  </div>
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
        <div className="space-y-6">
          <div className="h-32 w-full animate-pulse rounded-2xl bg-muted" />
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="h-28 animate-pulse rounded-xl bg-muted" />
            <div className="h-28 animate-pulse rounded-xl bg-muted" />
            <div className="h-28 animate-pulse rounded-xl bg-muted" />
            <div className="h-28 animate-pulse rounded-xl bg-muted" />
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="h-40 animate-pulse rounded-xl bg-muted" />
            <div className="h-40 animate-pulse rounded-xl bg-muted" />
          </div>
        </div>
      }
    >
      <CaretakerDashboardContent />
    </Suspense>
  );
}
