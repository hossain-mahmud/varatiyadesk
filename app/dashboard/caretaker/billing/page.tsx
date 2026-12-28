import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireRole } from "@/lib/auth/server";
import { loadBillingData } from "@/lib/billing/data";
import { Button } from "@/components/ui/button";
import { BillingManager } from "@/components/billing/billing-manager";

async function CaretakerBillingContent() {
  const profile = await requireRole("caretaker");
  const { data, error } = await loadBillingData("caretaker", profile.id);

  if (error || !data) {
    return (
      <div className="rounded-md border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive">
        Failed to load billing data: {error || "Unknown error"}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link href="/dashboard/caretaker">
          <ArrowLeft className="mr-1.5 h-4 w-4" />
          Back to Caretaker Dashboard
        </Link>
      </Button>
      <BillingManager
        title="Billing & Invoices"
        subtitle="Manage monthly invoices, variable utility bills, and receive payments for your assigned properties."
        data={data}
      />
    </div>
  );
}

export default function CaretakerBillingPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-9 w-56 animate-pulse rounded-md bg-muted" />
          <div className="h-24 w-full animate-pulse rounded-lg bg-muted" />
          <div className="h-64 w-full animate-pulse rounded-lg bg-muted" />
        </div>
      }
    >
      <CaretakerBillingContent />
    </Suspense>
  );
}
