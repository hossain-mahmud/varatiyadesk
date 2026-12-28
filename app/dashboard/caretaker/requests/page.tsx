import { Suspense } from "react";
import { requireRole } from "@/lib/auth/server";
import { loadRequestsForActor } from "@/lib/requests/data";
import { RequestsManager } from "@/components/requests/requests-manager";

async function CaretakerRequestsContent() {
  const profile = await requireRole("caretaker");
  const { requests, error } = await loadRequestsForActor(
    "caretaker",
    profile.id,
  );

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
      subtitle="Manage complaints and maintenance requests across your assigned properties."
      requests={requests}
    />
  );
}

export default function CaretakerRequestsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-9 w-56 animate-pulse rounded-md bg-muted" />
          <div className="h-64 w-full animate-pulse rounded-lg bg-muted" />
        </div>
      }
    >
      <CaretakerRequestsContent />
    </Suspense>
  );
}
