"use server";

import { revalidatePath } from "next/cache";
import { requireActiveSession } from "@/lib/auth/server";
import { getAuthorizedProperties } from "@/lib/auth/caretaker-scope";
import type { InsertNotificationInput } from "@/lib/notifications/server";

export interface NoticeActionResult {
  success: boolean;
  error?: string;
  message?: string;
}

export async function sendNoticeAction(input: {
  property_id: string;
  title: string;
  message: string;
}): Promise<NoticeActionResult> {
  const title = input.title.trim();
  const message = input.message.trim();
  if (!title) {
    return { success: false, error: "Notice title is required." };
  }
  if (!message) {
    return { success: false, error: "Notice message is required." };
  }

  const session = await requireActiveSession(["owner", "caretaker"]);
  if (
    session.error ||
    !session.userId ||
    (session.role !== "owner" && session.role !== "caretaker")
  ) {
    return {
      success: false,
      error: session.error ?? "Only owners and caretakers can send notices.",
    };
  }
  const { supabase, userId, role } = session;
  const user = { id: userId };
  const isOwner = role === "owner";

  const { properties: authorizedProps, error: propError } =
    await getAuthorizedProperties(supabase, role, userId);
  if (propError) {
    return { success: false, error: propError };
  }

  const properties =
    input.property_id && input.property_id !== "all"
      ? authorizedProps.filter(
          (p) => String(p.id) === String(input.property_id),
        )
      : authorizedProps;

  if (!properties || properties.length === 0) {
    return {
      success: false,
      error: "No matching property found for your account.",
    };
  }

  const propIds = properties.map((p) => p.id);
  const { data: units, error: unitError } = await supabase
    .from("units")
    .select("id, property_id")
    .in("property_id", propIds);

  if (unitError) {
    return { success: false, error: unitError.message };
  }

  const unitPropMap = new Map(
    (units ?? []).map((u) => [u.id, Number(u.property_id)]),
  );
  const unitIds = (units ?? []).map((u) => u.id);

  const notificationsToInsert: InsertNotificationInput[] = [];
  const seenRecipients = new Set<string>();

  if (unitIds.length > 0) {
    const { data: tenants, error: tenantError } = await supabase
      .from("tenants")
      .select("user_id, unit_id")
      .in("unit_id", unitIds)
      .eq("lease_status", "active");

    if (tenantError) {
      return { success: false, error: tenantError.message };
    }

    for (const t of tenants ?? []) {
      if (!t.user_id || seenRecipients.has(t.user_id)) continue;
      seenRecipients.add(t.user_id);
      notificationsToInsert.push({
        user_id: t.user_id,
        sender_id: user.id,
        property_id: unitPropMap.get(t.unit_id) ?? propIds[0],
        type: "announcement",
        title,
        message,
        link: "/dashboard/tenant",
      });
    }
  }

  // If Caretaker sends the notice, also notify the Property's owner_id
  if (!isOwner) {
    for (const p of properties) {
      if (p.owner_id && !seenRecipients.has(p.owner_id)) {
        seenRecipients.add(p.owner_id);
        notificationsToInsert.push({
          user_id: p.owner_id,
          sender_id: user.id,
          property_id: p.id,
          type: "announcement",
          title,
          message,
          link: "/dashboard/owner/notices",
        });
      }
    }
  }

  if (notificationsToInsert.length === 0) {
    return {
      success: false,
      error: "No active tenants found in the selected property.",
    };
  }

  const { error: insertError } = await supabase
    .from("notifications")
    .insert(
      notificationsToInsert.map((n) => ({
        user_id: n.user_id,
        sender_id: n.sender_id,
        property_id: n.property_id,
        type: n.type,
        title: n.title,
        message: n.message,
        link: n.link,
        is_read: false,
      })),
    );

  if (insertError) {
    return { success: false, error: insertError.message };
  }

  revalidatePath("/dashboard/owner/notices");
  revalidatePath("/dashboard/caretaker/notices");
  revalidatePath("/dashboard/tenant");

  return {
    success: true,
    message: `Notice sent to ${notificationsToInsert.length} recipient${notificationsToInsert.length === 1 ? "" : "s"}.`,
  };
}
