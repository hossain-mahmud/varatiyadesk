"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MessageSquareWarning, Send, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  REQUEST_CATEGORY_LABELS,
  REQUEST_STATUS_LABELS,
  type MaintenanceRequestRecord,
  type RequestCategory,
  type RequestStatus,
} from "@/lib/types/request";
import { submitRequestAction } from "@/app/dashboard/requests/actions";

interface TenantRequestsCardProps {
  tenantId: string;
  unitId: string;
  requests: MaintenanceRequestRecord[];
}

function statusBadgeVariant(
  status: RequestStatus,
): "default" | "secondary" | "destructive" {
  if (status === "resolved") return "default";
  if (status === "in_progress") return "secondary";
  return "destructive";
}

function formatDate(dateStr?: string | null): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function TenantRequestsCard({
  tenantId,
  unitId,
  requests,
}: TenantRequestsCardProps) {
  const router = useRouter();
  const [category, setCategory] = useState<RequestCategory>("maintenance");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);
    setSuccess(null);

    try {
      const result = await submitRequestAction({
        tenant_id: tenantId,
        unit_id: unitId,
        category,
        subject,
        description,
      });

      if (!result.success) {
        setError(result.error ?? "Failed to submit request.");
        return;
      }

      setSubject("");
      setDescription("");
      setSuccess(result.message ?? "Your request has been submitted.");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to submit request.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Wrench className="h-5 w-5 text-muted-foreground" />
            <CardTitle className="text-lg">
              Submit Complaint / Maintenance Request
            </CardTitle>
          </div>
          <CardDescription>
            Report plumbing, electrical, or building issues directly to your
            caretaker and owner.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-2">
              <Label htmlFor="req-category">Category</Label>
              <select
                id="req-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as RequestCategory)}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-base text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring md:text-sm"
              >
                <option value="maintenance">Maintenance</option>
                <option value="complaint">Complaint</option>
              </select>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="req-subject">Subject</Label>
              <Input
                id="req-subject"
                placeholder="e.g., Kitchen sink pipe leaking"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="req-description">Description</Label>
              <textarea
                id="req-description"
                rows={3}
                placeholder="Describe the issue and best time to visit..."
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-base text-foreground shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring md:text-sm"
              />
            </div>

            {error && (
              <p className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </p>
            )}

            {success && (
              <p className="rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-300">
                {success}
              </p>
            )}

            <Button type="submit" disabled={isSubmitting}>
              <Send className="mr-1.5 h-4 w-4" />
              {isSubmitting ? "Submitting..." : "Submit Request"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <MessageSquareWarning className="h-5 w-5 text-muted-foreground" />
            <CardTitle className="text-lg">My Submitted Requests</CardTitle>
          </div>
          <CardDescription>
            Track the status of your maintenance requests and complaints.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {requests.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              You haven&apos;t submitted any requests yet.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {requests.map((req) => (
                <div key={req.id} className="space-y-1.5 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium leading-snug">{req.subject}</p>
                      <p className="text-xs text-muted-foreground">
                        {REQUEST_CATEGORY_LABELS[req.category]}
                        {req.created_at ? ` · ${formatDate(req.created_at)}` : ""}
                      </p>
                    </div>
                    <Badge
                      variant={statusBadgeVariant(req.status)}
                      className="shrink-0"
                    >
                      {REQUEST_STATUS_LABELS[req.status]}
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground line-clamp-2">
                    {req.description}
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
