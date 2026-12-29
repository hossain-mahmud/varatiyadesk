import type { SupabaseClient } from "@supabase/supabase-js";
import type { NotificationType } from "@/lib/types/notification";

export interface InsertNotificationInput {
  user_id: string;
  sender_id: string | null;
  property_id?: string | number | null;
  type: NotificationType;
  title: string;
  message: string;
  link?: string | null;
}

/**
 * Inserts one or more notification rows. Never throws so secondary notification
 * errors do not break primary billing or request workflows.
 */
export async function insertNotifications(
  supabase: SupabaseClient,
  items: InsertNotificationInput[],
): Promise<void> {
  const rows = items
    .filter((item) => Boolean(item.user_id))
    .map((item) => ({
      user_id: item.user_id,
      sender_id: item.sender_id ?? null,
      property_id: item.property_id ?? null,
      type: item.type,
      title: item.title,
      message: item.message,
      link: item.link ?? null,
      is_read: false,
    }));

  if (rows.length === 0) return;

  try {
    await supabase.from("notifications").insert(rows);
  } catch {
    // Gracefully ignore notification errors to avoid blocking primary flows
  }
}
