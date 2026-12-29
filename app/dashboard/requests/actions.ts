"use server";

import { revalidatePath } from "next/cache";
import { requireActiveSession } from "@/lib/auth/server";
import { getAuthorizedPropertyIds } from "@/lib/auth/caretaker-scope";
import { createClient } from "@/lib/supabase/server";
import { insertNotifications } from "@/lib/notifications/server";
import {
  isRequestCategory,
  isRequestStatus,
  type RequestCategory,
  type RequestStatus,
} from "@/lib/types/request";

export interface RequestActionResult {
  success: boolean;
  error?: string;
  message?: string;
}

function revalidateRequestPaths() {
  revalidatePath("/dashboard/tenant");
  revalidatePath("/dashboard/caretaker");
  revalidatePath("/dashboard/caretaker/requests");
  revalidatePath("/dashboard/owner");
  revalidatePath("/dashboard/owner/requests");
}

export async function submitRequestAction(input: {
  tenant_id: string;
  unit_id: string;
  category: RequestCategory;
  subject: string;
  description: string;
}): Promise<RequestActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { success: false, error: "You must be logged in." };
  }

  const subject = input.subject.trim();
  const description = input.description.trim();

  if (!subject) {
    return { success: false, error: "Subject is required." };
  }
  if (!description) {
    return { success: false, error: "Description is required." };
  }
  if (!isRequestCategory(input.category)) {
    return { success: false, error: "Invalid request category." };
  }

  // Verify this tenant record belongs to the logged-in user
  const { data: tenant, error: tenantError } = await supabase
    .from("tenants")
    .select("id, unit_id")
    .eq("id", input.tenant_id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (tenantError || !tenant) {
    return {
      success: false,
      error: "Could not verify your active lease for this request.",
    };
  }

  const { error: insertError } = await supabase.from("requests").insert({
    tenant_id: tenant.id,
    unit_id: tenant.unit_id,
    category: input.category,
    subject,
    description,
    status: "pending",
  });

  if (insertError) {
    return { success: false, error: insertError.message };
  }

  // Notify property owner and assigned caretaker (if any)
  const { data: unitInfo } = await supabase
    .from("units")
    .select("unit_name, property_id")
    .eq("id", tenant.unit_id)
    .maybeSingle();

  if (unitInfo) {
    const { data: propInfo } = await supabase
      .from("properties")
      .select("id, owner_id, caretaker_id")
      .eq("id", unitInfo.property_id)
      .maybeSingle();

    if (propInfo) {
      const recipients = [];
      if (propInfo.owner_id) {
        recipients.push({
          user_id: propInfo.owner_id as string,
          sender_id: user.id,
          property_id: propInfo.id as string,
          type: "request" as const,
          title: `New ${input.category === "maintenance" ? "Maintenance Request" : "Complaint"} (${unitInfo.unit_name})`,
          message: subject,
          link: "/dashboard/owner/requests",
        });
      }
      if (propInfo.caretaker_id) {
        recipients.push({
          user_id: propInfo.caretaker_id as string,
          sender_id: user.id,
          property_id: propInfo.id as string,
          type: "request" as const,
          title: `New ${input.category === "maintenance" ? "Maintenance Request" : "Complaint"} (${unitInfo.unit_name})`,
          message: subject,
          link: "/dashboard/caretaker/requests",
        });
      }
      await insertNotifications(supabase, recipients);
    }
  }

  revalidateRequestPaths();
  return {
    success: true,
    message: "Your request has been submitted.",
  };
}

export async function updateRequestStatusAction(input: {
  request_id: string;
  status: RequestStatus;
}): Promise<RequestActionResult> {
  if (!isRequestStatus(input.status)) {
    return { success: false, error: "Invalid status value." };
  }

  const session = await requireActiveSession(["owner", "caretaker"]);
  if (
    session.error ||
    !session.userId ||
    (session.role !== "owner" && session.role !== "caretaker")
  ) {
    return {
      success: false,
      error:
        session.error ?? "Only owners and caretakers can update request status.",
    };
  }
  const { supabase, userId, role } = session;

  const authorizedPropertyIds = await getAuthorizedPropertyIds(
    supabase,
    role,
    userId,
  );
  if (authorizedPropertyIds.length === 0) {
    return {
      success: false,
      error: "Request not found or you do not have access to update it.",
    };
  }

  const { data: reqRow, error: fetchError } = await supabase
    .from("requests")
    .select("id, subject, tenant_id, units!inner(property_id)")
    .eq("id", input.request_id)
    .in("units.property_id", authorizedPropertyIds)
    .maybeSingle();

  if (fetchError || !reqRow) {
    return {
      success: false,
      error:
        fetchError?.message ||
        "Request not found or you do not have access to update it.",
    };
  }

  const { error: updateError } = await supabase
    .from("requests")
    .update({ status: input.status })
    .eq("id", input.request_id);

  if (updateError) {
    return { success: false, error: updateError.message };
  }

  // Notify tenant when status changes to in_progress or resolved
  if (input.status === "in_progress" || input.status === "resolved") {
    const { data: tenantRow } = await supabase
      .from("tenants")
      .select("user_id")
      .eq("id", reqRow.tenant_id)
      .maybeSingle();

    if (tenantRow?.user_id) {
      const unitsObj = Array.isArray(reqRow.units)
        ? reqRow.units[0]
        : reqRow.units;
      await insertNotifications(supabase, [
        {
          user_id: tenantRow.user_id as string,
          sender_id: userId,
          property_id: unitsObj?.property_id ?? null,
          type: "request",
          title: `Request ${input.status === "resolved" ? "Resolved" : "In Progress"}`,
          message: `"${reqRow.subject}" has been marked as ${input.status.replace("_", " ")}.`,
          link: "/dashboard/tenant",
        },
      ]);
    }
  }

  revalidateRequestPaths();
  return { success: true };
}
