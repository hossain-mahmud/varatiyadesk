"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Megaphone, Send, Users } from "lucide-react";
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
import type { PropertyOption } from "@/lib/types/tenant";
import type { SentNoticeItem } from "@/lib/types/notification";
import { sendNoticeAction } from "@/app/dashboard/notifications/actions";

interface NoticesManagerProps {
  role: "owner" | "caretaker";
  properties: PropertyOption[];
  sentNotices: SentNoticeItem[];
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function NoticesManager({
  role,
  properties,
  sentNotices,
}: NoticesManagerProps) {
  const router = useRouter();
  const [propertyId, setPropertyId] = useState(
    role === "owner" ? "all" : (properties[0]?.id ?? ""),
  );
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSending(true);
    setError(null);
    setSuccess(null);

    try {
      const result = await sendNoticeAction({
        property_id: propertyId,
        title,
        message,
      });
      if (!result.success) {
        setError(result.error ?? "Failed to send notice.");
        return;
      }
      setTitle("");
      setMessage("");
      setSuccess(result.message ?? "Notice sent successfully.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send notice.");
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Notices &amp; Announcements
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {role === "owner"
            ? "Broadcast important updates to active tenants across your properties."
            : "Send announcements to active tenants in your assigned properties. The property owner will also be notified."}
        </p>
      </div>

      {/* Composer Card */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Megaphone className="h-5 w-5 text-muted-foreground" />
            <CardTitle className="text-lg">
              Send Notice / Announcement
            </CardTitle>
          </div>
          <CardDescription>
            Recipients will see this notice immediately inside their
            notification bell.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {properties.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No properties available to send notices to yet.
            </p>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-2 sm:max-w-sm">
                <Label htmlFor="notice-property">Target Property</Label>
                <select
                  id="notice-property"
                  value={propertyId}
                  onChange={(e) => setPropertyId(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  {role === "owner" && (
                    <option value="all">All My Properties</option>
                  )}
                  {properties.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid gap-2">
                <Label htmlFor="notice-title">Notice Title</Label>
                <Input
                  id="notice-title"
                  placeholder="e.g., Water tank cleaning scheduled tomorrow"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="notice-message">Message</Label>
                <textarea
                  id="notice-message"
                  rows={4}
                  placeholder="Write the full announcement details here..."
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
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

              <Button type="submit" disabled={isSending}>
                <Send className="mr-1.5 h-4 w-4" />
                {isSending ? "Sending..." : "Send Notice"}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>

      {/* Sent Notices History */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Sent Notices</CardTitle>
          <CardDescription>
            History of announcements you have previously sent.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {sentNotices.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              You haven&apos;t sent any notices yet.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {sentNotices.map((notice) => (
                <div key={notice.key} className="space-y-1.5 py-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold">{notice.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatDateTime(notice.created_at)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary">{notice.property_title}</Badge>
                      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                        <Users className="h-3.5 w-3.5" />
                        {notice.recipient_count}
                      </span>
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground whitespace-pre-line">
                    {notice.message}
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
