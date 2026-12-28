"use server";

import { revalidatePath } from "next/cache";
import { createClient as createAdminClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { isLeaseStatus, type LeaseStatus } from "@/lib/types/tenant";

export interface TenantActionResult {
  success: boolean;
  error?: string;
  message?: string;
}

function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    return null;
  }

  return createAdminClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

async function getAuthenticatedOwner() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { supabase, user: null, error: "You must be logged in." };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profileError || !profile || profile.role !== "owner") {
    return {
      supabase,
      user: null,
      error: "Only owners can manage tenants.",
    };
  }

  return { supabase, user, error: null };
}

export async function assignTenantAction(input: {
  unit_id: string;
  name: string;
  phone: string;
  tenant_email: string;
  password: string;
  move_in_date: string;
}): Promise<TenantActionResult> {
  const { supabase, user, error: authError } = await getAuthenticatedOwner();
  if (authError || !user) {
    return { success: false, error: authError ?? "Unauthorized" };
  }

  const name = input.name.trim();
  const phone = input.phone.trim();
  const email = input.tenant_email.trim().toLowerCase();
  const password = input.password;

  if (!input.unit_id) {
    return { success: false, error: "Please select a vacant unit." };
  }
  if (!name) {
    return { success: false, error: "Tenant full name is required." };
  }
  if (!phone) {
    return { success: false, error: "Tenant phone number is required." };
  }
  if (!email) {
    return { success: false, error: "Tenant email is required." };
  }
  if (!input.move_in_date) {
    return { success: false, error: "Move-in date is required." };
  }

  // Verify the unit belongs to one of the owner's properties and is vacant
  const { data: unit, error: unitError } = await supabase
    .from("units")
    .select("id, property_id, status, properties!inner(owner_id)")
    .eq("id", input.unit_id)
    .eq("properties.owner_id", user.id)
    .maybeSingle();

  if (unitError || !unit) {
    return {
      success: false,
      error:
        unitError?.message ||
        "Selected unit was not found or does not belong to you.",
    };
  }

  if (unit.status !== "vacant") {
    return {
      success: false,
      error: "This unit is no longer vacant. Please select a vacant unit.",
    };
  }

  const supabaseAdmin = getSupabaseAdmin();
  if (!supabaseAdmin) {
    return {
      success: false,
      error:
        "Server is missing SUPABASE_SERVICE_ROLE_KEY. Please add it to your environment variables (.env.local) and restart the server.",
    };
  }

  let tenantUserId: string | null = null;
  let reusedExistingAccount = false;

  // Check if a tenant profile already exists for this email
  const { data: existingProfile, error: existingProfileError } =
    await supabaseAdmin
      .from("profiles")
      .select("id, role")
      .eq("email", email)
      .maybeSingle();

  if (!existingProfileError && existingProfile) {
    if (existingProfile.role !== "tenant") {
      return {
        success: false,
        error: `The email "${email}" is already registered with the "${existingProfile.role}" role and cannot be assigned as a tenant.`,
      };
    }
    tenantUserId = existingProfile.id as string;
    reusedExistingAccount = true;
  }

  if (!tenantUserId) {
    if (!password || password.length < 6) {
      return {
        success: false,
        error:
          "Please provide an initial password of at least 6 characters for the new tenant account.",
      };
    }

    const { data: createdAuth, error: createUserError } =
      await supabaseAdmin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          name,
          phone,
          role: "tenant",
        },
      });

    if (createUserError) {
      // Fallback: if email already exists in Auth even when profiles.email wasn't matched
      const { data: listData } = await supabaseAdmin.auth.admin.listUsers();
      const matchedUser = listData?.users?.find(
        (u) => u.email?.toLowerCase() === email,
      );

      if (matchedUser) {
        const { data: matchedProfile } = await supabaseAdmin
          .from("profiles")
          .select("id, role")
          .eq("id", matchedUser.id)
          .maybeSingle();

        if (matchedProfile && matchedProfile.role !== "tenant") {
          return {
            success: false,
            error: `The email "${email}" is already registered with the "${matchedProfile.role}" role and cannot be assigned as a tenant.`,
          };
        }

        tenantUserId = matchedUser.id;
        reusedExistingAccount = true;
      } else {
        return {
          success: false,
          error: `Could not create tenant account: ${createUserError.message}`,
        };
      }
    } else if (createdAuth?.user?.id) {
      tenantUserId = createdAuth.user.id;
    }
  }

  if (!tenantUserId) {
    return {
      success: false,
      error: "Failed to resolve a user ID for this tenant.",
    };
  }

  const { error: insertError } = await supabase.from("tenants").insert({
    user_id: tenantUserId,
    unit_id: input.unit_id,
    move_in_date: input.move_in_date,
    lease_status: "active",
  });

  if (insertError) {
    return { success: false, error: insertError.message };
  }

  // Automatically mark unit as occupied
  const { error: unitUpdateError } = await supabase
    .from("units")
    .update({ status: "occupied" })
    .eq("id", input.unit_id);

  if (unitUpdateError) {
    revalidatePath("/dashboard/owner/tenants");
    return {
      success: false,
      error: `Tenant was assigned, but failed to update unit status to occupied: ${unitUpdateError.message}`,
    };
  }

  revalidatePath("/dashboard/owner/tenants");
  revalidatePath(`/dashboard/owner/properties/${unit.property_id}`);
  revalidatePath("/dashboard/owner/properties");

  return {
    success: true,
    message: reusedExistingAccount
      ? `Linked existing tenant account (${email}) and marked unit as occupied.`
      : `Created tenant account (${email}) and marked unit as occupied.`,
  };
}

export async function updateLeaseStatusAction(input: {
  tenant_id: string;
  lease_status: LeaseStatus;
}): Promise<TenantActionResult> {
  const { supabase, user, error: authError } = await getAuthenticatedOwner();
  if (authError || !user) {
    return { success: false, error: authError ?? "Unauthorized" };
  }

  if (!input.tenant_id) {
    return { success: false, error: "Tenant ID is required." };
  }
  if (!isLeaseStatus(input.lease_status)) {
    return { success: false, error: "Invalid lease status." };
  }

  // Verify ownership through unit -> property
  const { data: tenant, error: fetchError } = await supabase
    .from("tenants")
    .select("id, unit_id, units!inner(property_id, properties!inner(owner_id))")
    .eq("id", input.tenant_id)
    .eq("units.properties.owner_id", user.id)
    .maybeSingle();

  if (fetchError || !tenant) {
    return {
      success: false,
      error:
        fetchError?.message ||
        "Tenant record not found or you do not have access to it.",
    };
  }

  const { error: updateError } = await supabase
    .from("tenants")
    .update({ lease_status: input.lease_status })
    .eq("id", input.tenant_id);

  if (updateError) {
    return { success: false, error: updateError.message };
  }

  // Sync unit status automatically on terminate / activate
  if (input.lease_status === "terminated") {
    const { error: unitError } = await supabase
      .from("units")
      .update({ status: "vacant" })
      .eq("id", tenant.unit_id);

    if (unitError) {
      revalidatePath("/dashboard/owner/tenants");
      return {
        success: false,
        error: `Lease marked terminated, but failed to set unit back to vacant: ${unitError.message}`,
      };
    }
  } else if (input.lease_status === "active") {
    const { error: unitError } = await supabase
      .from("units")
      .update({ status: "occupied" })
      .eq("id", tenant.unit_id);

    if (unitError) {
      revalidatePath("/dashboard/owner/tenants");
      return {
        success: false,
        error: `Lease marked active, but failed to set unit to occupied: ${unitError.message}`,
      };
    }
  }

  revalidatePath("/dashboard/owner/tenants");
  revalidatePath("/dashboard/owner/properties");
  return { success: true };
}

export async function deleteTenantAction(
  tenantId: string,
): Promise<TenantActionResult> {
  const { supabase, user, error: authError } = await getAuthenticatedOwner();
  if (authError || !user) {
    return { success: false, error: authError ?? "Unauthorized" };
  }

  if (!tenantId) {
    return { success: false, error: "Tenant ID is required." };
  }

  const { data: tenant, error: fetchError } = await supabase
    .from("tenants")
    .select(
      "id, unit_id, lease_status, units!inner(property_id, properties!inner(owner_id))",
    )
    .eq("id", tenantId)
    .eq("units.properties.owner_id", user.id)
    .maybeSingle();

  if (fetchError || !tenant) {
    return {
      success: false,
      error:
        fetchError?.message ||
        "Tenant record not found or you do not have access to it.",
    };
  }

  const { error: deleteError } = await supabase
    .from("tenants")
    .delete()
    .eq("id", tenantId);

  if (deleteError) {
    return { success: false, error: deleteError.message };
  }

  // If the deleted tenant had an active lease, free up the unit
  if (tenant.lease_status === "active") {
    await supabase
      .from("units")
      .update({ status: "vacant" })
      .eq("id", tenant.unit_id);
  }

  revalidatePath("/dashboard/owner/tenants");
  revalidatePath("/dashboard/owner/properties");
  return { success: true };
}
