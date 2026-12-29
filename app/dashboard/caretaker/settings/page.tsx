import { Suspense } from "react";
import { requireRole } from "@/lib/auth/server";
import { ROLE_LABELS } from "@/lib/auth/roles";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ChangePasswordCard } from "@/components/tenant/change-password-card";

async function CaretakerSettingsContent() {
  const profile = await requireRole("caretaker");

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Account Settings
          </h1>
          <Badge variant="secondary">{ROLE_LABELS[profile.role]}</Badge>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Review your profile details and update your login password.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Profile Information</CardTitle>
          <CardDescription>
            Your active caretaker account details on VaratiyaDesk.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 text-sm sm:grid-cols-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Name
            </p>
            <p className="mt-1 font-medium">{profile.name || "—"}</p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Email
            </p>
            <p className="mt-1 font-medium">{profile.email || "—"}</p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Phone
            </p>
            <p className="mt-1 font-medium">{profile.phone || "—"}</p>
          </div>
        </CardContent>
      </Card>

      <ChangePasswordCard userEmail={profile.email} />
    </div>
  );
}

export default function CaretakerSettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-9 w-56 animate-pulse rounded-md bg-muted" />
          <div className="h-36 animate-pulse rounded-lg bg-muted" />
          <div className="h-64 animate-pulse rounded-lg bg-muted" />
        </div>
      }
    >
      <CaretakerSettingsContent />
    </Suspense>
  );
}
