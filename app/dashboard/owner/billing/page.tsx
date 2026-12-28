import { Suspense } from "react";
import { requireRole } from "@/lib/auth/server";
import { loadBillingData } from "@/lib/billing/data";
import { BillingManager } from "@/components/billing/billing-manager";

async function OwnerBillingContent() {
  const profile = await requireRole("owner");
  const { data, error } = await loadBillingData("owner", profile.id);

  if (error || !data) {
    return (
      <div className="rounded-md border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive">
        Failed to load billing data: {error || "Unknown error"}
      </div>
    );
  }

  return (
    <BillingManager
      title="Billing & Reports"
      subtitle="Generate unified monthly invoices (rent + default utilities), record payments, and view dues across your properties."
      data={data}
    />
  );
}

export default function OwnerBillingPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-9 w-56 animate-pulse rounded-md bg-muted" />
          <div className="h-24 w-full animate-pulse rounded-lg bg-muted" />
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="h-24 animate-pulse rounded-lg bg-muted" />
            <div className="h-24 animate-pulse rounded-lg bg-muted" />
            <div className="h-24 animate-pulse rounded-lg bg-muted" />
          </div>
          <div className="h-64 w-full animate-pulse rounded-lg bg-muted" />
        </div>
      }
    >
      <OwnerBillingContent />
    </Suspense>
  );
}
