"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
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
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { success: false, error: "You must be logged in." };
  }

  const title = input.title.trim();
  const message = input.message.trim();
  if (!title) {
    return { success: false, error: "Notice title is required." };
  }
  if (!message) {
    return { success: false, error: "Notice message is required." };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (
    !profile ||
    (profile.role !== "owner" && profile.role !== "caretaker")
  ) {
    return {
      success: false,
      error: "Only owners and caretakers can send notices.",
    };
  }

  const isOwner = profile.role === "owner";
  const filterCol = isOwner ? "owner_id" : "caretaker_id";

  let propQuery = supabase
    .from("properties")
    .select("id, owner_id, title")
    .eq(filterCol, user.id);

  if (input.property_id && input.property_id !== "all") {
    propQuery = propQuery.eq("id", input.property_id);
  }

  const { data: properties, error: propError } = await propQuery;
  if (propError) {
    return { success: false, error: propError.message };
  }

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
    (units ?? []).map((u) => [u.id, u.property_id as string]),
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
