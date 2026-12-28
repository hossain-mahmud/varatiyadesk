"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { MessageSquareWarning, Wrench } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  REQUEST_CATEGORY_LABELS,
  REQUEST_STATUS_LABELS,
  type MaintenanceRequestRecord,
  type RequestStatus,
} from "@/lib/types/request";
import { updateRequestStatusAction } from "@/app/dashboard/requests/actions";

interface RequestsManagerProps {
  title: string;
  subtitle: string;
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

export function RequestsManager({
  title,
  subtitle,
  requests,
}: RequestsManagerProps) {
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return requests.filter((r) => {
      const matchStatus = statusFilter === "all" || r.status === statusFilter;
      const matchCategory =
        categoryFilter === "all" || r.category === categoryFilter;
      return matchStatus && matchCategory;
    });
  }, [requests, statusFilter, categoryFilter]);

  const pendingCount = requests.filter((r) => r.status === "pending").length;
  const inProgressCount = requests.filter(
    (r) => r.status === "in_progress",
  ).length;
  const resolvedCount = requests.filter((r) => r.status === "resolved").length;

  const handleStatusChange = async (
    requestId: string,
    status: RequestStatus,
  ) => {
    setBusyId(requestId);
    setError(null);
    try {
      const result = await updateRequestStatusAction({
        request_id: requestId,
        status,
      });
      if (!result.success) {
        setError(result.error ?? "Failed to update request status.");
        return;
      }
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update status.",
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          {title}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Pending</CardDescription>
            <CardTitle className="text-2xl">{pendingCount}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>In Progress</CardDescription>
            <CardTitle className="text-2xl">{inProgressCount}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Resolved</CardDescription>
            <CardTitle className="text-2xl">{resolvedCount}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-4 pt-6 sm:flex-row sm:items-end">
          <div className="grid gap-1.5 sm:w-48">
            <Label htmlFor="req-status-filter">Status</Label>
            <select
              id="req-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="in_progress">In Progress</option>
              <option value="resolved">Resolved</option>
            </select>
          </div>
          <div className="grid gap-1.5 sm:w-48">
            <Label htmlFor="req-cat-filter">Category</Label>
            <select
              id="req-cat-filter"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <option value="all">All Categories</option>
              <option value="maintenance">Maintenance</option>
              <option value="complaint">Complaint</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {error && (
        <div className="rounded-md border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {filtered.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Wrench className="h-10 w-10 text-muted-foreground/60" />
            <h2 className="mt-4 text-lg font-semibold">No requests found</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Complaints and maintenance requests submitted by tenants will
              appear here.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/50 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Request</th>
                  <th className="px-4 py-3">Tenant &amp; Unit</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Update</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((req) => (
                  <tr
                    key={req.id}
                    className="transition-colors hover:bg-muted/30"
                  >
                    <td className="px-4 py-3 max-w-xs">
                      <p className="font-medium">{req.subject}</p>
                      <p className="text-xs text-muted-foreground line-clamp-2">
                        {req.description}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-medium">
                        {req.tenant_name || "Tenant"}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {req.property_title} &middot; {req.unit_name}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 text-xs">
                        {req.category === "maintenance" ? (
                          <Wrench className="h-3.5 w-3.5 text-muted-foreground" />
                        ) : (
                          <MessageSquareWarning className="h-3.5 w-3.5 text-muted-foreground" />
                        )}
                        {REQUEST_CATEGORY_LABELS[req.category]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                      {formatDate(req.created_at)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={statusBadgeVariant(req.status)}>
                        {REQUEST_STATUS_LABELS[req.status]}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <select
                        value={req.status}
                        disabled={busyId === req.id}
                        onChange={(e) =>
                          handleStatusChange(
                            req.id,
                            e.target.value as RequestStatus,
                          )
                        }
                        aria-label={`Update status for ${req.subject}`}
                        className="h-8 rounded-md border border-input bg-background px-2 text-xs text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50"
                      >
                        <option value="pending">Pending</option>
                        <option value="in_progress">In Progress</option>
                        <option value="resolved">Resolved</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
