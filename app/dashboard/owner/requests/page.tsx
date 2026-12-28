import { Suspense } from "react";
import { requireRole } from "@/lib/auth/server";
import { loadRequestsForActor } from "@/lib/requests/data";
import { RequestsManager } from "@/components/requests/requests-manager";

async function OwnerRequestsContent() {
  const profile = await requireRole("owner");
  const { requests, error } = await loadRequestsForActor("owner", profile.id);

  if (error) {
    return (
      <div className="rounded-md border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive">
        Failed to load requests: {error}
      </div>
    );
  }

  return (
    <RequestsManager
      title="Tenant Requests"
      subtitle="View and resolve complaints and maintenance requests across all your properties."
      requests={requests}
    />
  );
}

export default function OwnerRequestsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-9 w-56 animate-pulse rounded-md bg-muted" />
          <div className="h-64 w-full animate-pulse rounded-lg bg-muted" />
        </div>
      }
    >
      <OwnerRequestsContent />
    </Suspense>
  );
}
