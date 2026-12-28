import { Suspense } from "react";
import { requireRole } from "@/lib/auth/server";
import { loadNoticesPageData } from "@/lib/notifications/data";
import { NoticesManager } from "@/components/notifications/notices-manager";

async function OwnerNoticesContent() {
  const profile = await requireRole("owner");
  const { properties, sentNotices, error } = await loadNoticesPageData(
    "owner",
    profile.id,
  );

  if (error) {
    return (
      <div className="rounded-md border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive">
        Failed to load notices: {error}
      </div>
    );
  }

  return (
    <NoticesManager
      role="owner"
      properties={properties}
      sentNotices={sentNotices}
    />
  );
}

export default function OwnerNoticesPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-9 w-56 animate-pulse rounded-md bg-muted" />
          <div className="h-64 w-full animate-pulse rounded-lg bg-muted" />
        </div>
      }
    >
      <OwnerNoticesContent />
    </Suspense>
  );
}
