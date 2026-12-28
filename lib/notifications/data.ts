import { createClient } from "@/lib/supabase/server";
import type { PropertyOption } from "@/lib/types/tenant";
import type { SentNoticeItem } from "@/lib/types/notification";

export async function loadNoticesPageData(
  role: "owner" | "caretaker",
  userId: string,
): Promise<{
  properties: PropertyOption[];
  sentNotices: SentNoticeItem[];
  error: string | null;
}> {
  const supabase = await createClient();
  const filterCol = role === "owner" ? "owner_id" : "caretaker_id";

  const { data: propRows, error: propError } = await supabase
    .from("properties")
    .select("id, title")
    .eq(filterCol, userId)
    .order("title", { ascending: true });

  if (propError) {
    return { properties: [], sentNotices: [], error: propError.message };
  }

  const properties: PropertyOption[] = (propRows ?? []).map((p) => ({
    id: p.id,
    title: p.title,
  }));
  const propTitleMap = new Map(properties.map((p) => [p.id, p.title]));

  // Load sent announcements created by this user
  const { data: sentRows, error: sentError } = await supabase
    .from("notifications")
    .select("id, property_id, title, message, created_at")
    .eq("sender_id", userId)
    .eq("type", "announcement")
    .order("created_at", { ascending: false })
    .limit(100);

  if (sentError) {
    return { properties, sentNotices: [], error: sentError.message };
  }

  // Group rows belonging to the same broadcast (same title + message + minute)
  const grouped = new Map<string, SentNoticeItem>();
  for (const row of sentRows ?? []) {
    const minuteBucket = String(row.created_at ?? "").slice(0, 16);
    const key = `${row.title}::${row.message}::${minuteBucket}`;
    const existing = grouped.get(key);
    if (existing) {
      existing.recipient_count += 1;
      if (
        row.property_id &&
        existing.property_id &&
        existing.property_id !== row.property_id
      ) {
        existing.property_title = "Multiple Properties";
      }
    } else {
      grouped.set(key, {
        key,
        title: row.title,
        message: row.message,
        property_id: row.property_id ?? null,
        property_title:
          (row.property_id && propTitleMap.get(row.property_id)) ||
          "All Properties",
        recipient_count: 1,
        created_at: row.created_at,
      });
    }
  }

  return {
    properties,
    sentNotices: Array.from(grouped.values()),
    error: null,
  };
}
