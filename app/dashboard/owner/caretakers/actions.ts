"use server";

import { revalidatePath } from "next/cache";
import { requireActiveSession } from "@/lib/auth/server";
import { parsePropertyId } from "@/lib/auth/caretaker-scope";
import { getSupabaseAdmin, MISSING_SERVICE_ROLE_ERROR } from "@/lib/supabase/admin";
import { normalizeAccountStatus, type AccountStatus } from "@/lib/auth/roles";

export interface CaretakerActionResult {
  success: boolean;
  error?: string;
  message?: string;
}

const BAN_FOREVER = "876000h"; // ~100 years

function revalidateCaretakerPaths() {
  revalidatePath("/dashboard/owner/caretakers");
  revalidatePath("/dashboard/owner/properties");
  revalidatePath("/dashboard/owner");
  revalidatePath("/dashboard/caretaker");
}

async function verifyOwnerOwnsProperties(
  supabase: Awaited<ReturnType<typeof requireActiveSession>>["supabase"],
  ownerId: string,
  propertyIds: Array<number | string>,
): Promise<{ validIds: number[]; error: string | null }> {
  const uniqueIds = Array.from(
    new Set(
      propertyIds
        .map((id) => parsePropertyId(id))
        .filter((id): id is number => id !== null),
    ),
  );
  if (propertyIds.length > 0 && uniqueIds.length === 0) {
    return { validIds: [], error: "Invalid property ID(s) provided." };
  }
  if (uniqueIds.length === 0) {
    return { validIds: [], error: null };
  }

  const { data: ownedRows, error } = await supabase
    .from("properties")
    .select("id")
    .eq("owner_id", ownerId)
    .in("id", uniqueIds);

  if (error) {
    return { validIds: [], error: error.message };
  }

  const ownedSet = new Set(
    (ownedRows ?? [])
      .map((r) => parsePropertyId(r.id))
      .filter((id): id is number => id !== null),
  );
  const unauthorized = uniqueIds.filter((id) => !ownedSet.has(id));
  if (unauthorized.length > 0) {
    return {
      validIds: [],
      error: "You can only assign caretakers to properties that you own.",
    };
  }

  return { validIds: uniqueIds, error: null };
}

export async function createAndAssignCaretakerAction(input: {
  name: string;
  phone: string;
  email: string;
  password: string;
  property_ids: Array<number | string>;
}): Promise<CaretakerActionResult> {
  const session = await requireActiveSession(["owner"]);
  if (session.error || !session.userId) {
    return { success: false, error: session.error ?? "Unauthorized" };
  }
  const { supabase, userId: ownerId } = session;

  const name = input.name.trim();
  const phone = input.phone.trim();
  const email = input.email.trim().toLowerCase();
  const password = input.password;

  if (!name) return { success: false, error: "Caretaker full name is required." };
  if (!phone) return { success: false, error: "Caretaker phone number is required." };
  if (!email || !email.includes("@")) {
    return { success: false, error: "A valid caretaker email is required." };
  }
  if (!Array.isArray(input.property_ids) || input.property_ids.length === 0) {
    return {
      success: false,
      error: "Please select at least one property to assign.",
    };
  }

  const { validIds, error: ownershipError } = await verifyOwnerOwnsProperties(
    supabase,
    ownerId,
    input.property_ids,
  );
  if (ownershipError) {
    return { success: false, error: ownershipError };
  }

  const supabaseAdmin = getSupabaseAdmin();
  if (!supabaseAdmin) {
    return { success: false, error: MISSING_SERVICE_ROLE_ERROR };
  }

  let caretakerId: string | null = null;
  let reusedExisting = false;

  // Check if profile already exists for this email
  const { data: existingProfile } = await supabaseAdmin
    .from("profiles")
    .select("id, role, status")
    .eq("email", email)
    .maybeSingle();

  if (existingProfile) {
    if (existingProfile.role !== "caretaker") {
      return {
        success: false,
        error: `The email "${email}" is already registered with the "${existingProfile.role}" role and cannot be assigned as a caretaker.`,
      };
    }
    caretakerId = existingProfile.id as string;
    reusedExisting = true;
  }

  if (!caretakerId) {
    if (!password || password.length < 6) {
      return {
        success: false,
        error:
          "Please provide an initial password of at least 6 characters for the new caretaker account.",
      };
    }

    const { data: createdAuth, error: createError } =
      await supabaseAdmin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          name,
          phone,
          role: "caretaker",
        },
      });

    if (createError) {
      // Fallback: check Auth user list if profile didn't have email populated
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

        if (matchedProfile && matchedProfile.role !== "caretaker") {
          return {
            success: false,
            error: `The email "${email}" is already registered with the "${matchedProfile.role}" role and cannot be assigned as a caretaker.`,
          };
        }

        caretakerId = matchedUser.id;
        reusedExisting = true;
      } else {
        return {
          success: false,
          error: `Could not create caretaker account: ${createError.message}`,
        };
      }
    } else if (createdAuth?.user?.id) {
      caretakerId = createdAuth.user.id;
    }
  }

  if (!caretakerId) {
    return {
      success: false,
      error: "Failed to resolve a user ID for this caretaker.",
    };
  }

  // If reusing an existing caretaker, ensure they aren't actively assigned to another owner's property
  if (reusedExisting) {
    const { data: otherAssignments } = await supabaseAdmin
      .from("caretaker_properties")
      .select("property_id, properties!inner(owner_id)")
      .eq("caretaker_id", caretakerId)
      .neq("properties.owner_id", ownerId);

    if (otherAssignments && otherAssignments.length > 0) {
      return {
        success: false,
        error:
          "This caretaker email is already assigned to another owner's property.",
      };
    }

    // Ensure auth user is unbanned when re-activated/linked
    await supabaseAdmin.auth.admin.updateUserById(caretakerId, {
      ban_duration: "none",
      ...(password && password.length >= 6 ? { password } : {}),
      user_metadata: { name, phone, role: "caretaker" },
    });
  }

  // Upsert profile with active status and metadata
  const profilePayload: Record<string, unknown> = {
    id: caretakerId,
    name,
    phone,
    email,
    role: "caretaker",
    status: "active",
  };

  const { error: upsertProfileError } = await supabaseAdmin
    .from("profiles")
    .upsert(profilePayload, { onConflict: "id" });

  if (upsertProfileError) {
    // Fallback if status/email columns aren't migrated yet
    await supabaseAdmin
      .from("profiles")
      .upsert(
        { id: caretakerId, name, phone, role: "caretaker" },
        { onConflict: "id" },
      );
  }

  // Insert assignments into caretaker_properties join table
  const joinRows = validIds.map((propertyId) => ({
    property_id: propertyId,
    caretaker_id: caretakerId as string,
    assigned_by: ownerId,
  }));

  const { error: joinError } = await supabaseAdmin
    .from("caretaker_properties")
    .upsert(joinRows, { onConflict: "property_id,caretaker_id" });

  if (joinError) {
    return {
      success: false,
      error: `Caretaker account was created, but failed to save property assignments (did you run the SQL migration?): ${joinError.message}`,
    };
  }

  // Keep legacy properties.caretaker_id in sync where unset
  await supabaseAdmin
    .from("properties")
    .update({ caretaker_id: caretakerId })
    .in("id", validIds)
    .eq("owner_id", ownerId)
    .is("caretaker_id", null);

  revalidateCaretakerPaths();
  return {
    success: true,
    message: reusedExisting
      ? `Linked caretaker (${email}) to ${validIds.length} propert${validIds.length === 1 ? "y" : "ies"}.`
      : `Created caretaker account (${email}) and assigned to ${validIds.length} propert${validIds.length === 1 ? "y" : "ies"}.`,
  };
}

export async function updateCaretakerAction(input: {
  caretaker_id: string;
  name: string;
  phone: string;
  email?: string;
  new_password?: string;
  property_ids: Array<number | string>;
}): Promise<CaretakerActionResult> {
  const session = await requireActiveSession(["owner"]);
  if (session.error || !session.userId) {
    return { success: false, error: session.error ?? "Unauthorized" };
  }
  const { supabase, userId: ownerId } = session;

  if (!input.caretaker_id) {
    return { success: false, error: "Caretaker ID is required." };
  }

  const name = input.name.trim();
  const phone = input.phone.trim();
  const email = input.email?.trim().toLowerCase() ?? "";
  const newPassword = input.new_password ?? "";

  if (!name) return { success: false, error: "Name is required." };
  if (!phone) return { success: false, error: "Phone number is required." };
  if (email && !email.includes("@")) {
    return { success: false, error: "Please enter a valid email address." };
  }
  if (newPassword && newPassword.length < 6) {
    return {
      success: false,
      error: "New password must be at least 6 characters long.",
    };
  }

  const { validIds, error: ownershipError } = await verifyOwnerOwnsProperties(
    supabase,
    ownerId,
    input.property_ids,
  );
  if (ownershipError) {
    return { success: false, error: ownershipError };
  }

  const supabaseAdmin = getSupabaseAdmin();
  if (!supabaseAdmin) {
    return { success: false, error: MISSING_SERVICE_ROLE_ERROR };
  }

  // Verify caretaker belongs to this owner (has assignment on one of owner's properties)
  const { data: ownerProps } = await supabase
    .from("properties")
    .select("id")
    .eq("owner_id", ownerId);
  const ownerPropIds = (ownerProps ?? [])
    .map((p) => parsePropertyId(p.id))
    .filter((id): id is number => id !== null);

  const { data: targetProfile } = await supabaseAdmin
    .from("profiles")
    .select("id, role")
    .eq("id", input.caretaker_id)
    .maybeSingle();

  if (!targetProfile || targetProfile.role !== "caretaker") {
    return { success: false, error: "Caretaker account not found." };
  }

  if (ownerPropIds.length > 0) {
    const [{ data: joinCheck }, { data: legacyCheck }] = await Promise.all([
      supabaseAdmin
        .from("caretaker_properties")
        .select("id")
        .eq("caretaker_id", input.caretaker_id)
        .in("property_id", ownerPropIds)
        .limit(1),
      supabaseAdmin
        .from("properties")
        .select("id")
        .eq("caretaker_id", input.caretaker_id)
        .eq("owner_id", ownerId)
        .limit(1),
    ]);

    if (
      (!joinCheck || joinCheck.length === 0) &&
      (!legacyCheck || legacyCheck.length === 0)
    ) {
      return {
        success: false,
        error: "You do not have permission to edit this caretaker.",
      };
    }
  }

  // Update auth email/password if provided
  const authUpdate: {
    email?: string;
    email_confirm?: boolean;
    password?: string;
    user_metadata?: Record<string, unknown>;
  } = {
    user_metadata: { name, phone, role: "caretaker" },
  };
  if (email) {
    authUpdate.email = email;
    authUpdate.email_confirm = true;
  }
  if (newPassword) {
    authUpdate.password = newPassword;
  }

  const { error: authUpdateError } =
    await supabaseAdmin.auth.admin.updateUserById(
      input.caretaker_id,
      authUpdate,
    );
  if (authUpdateError) {
    return {
      success: false,
      error: `Failed to update login credentials: ${authUpdateError.message}`,
    };
  }

  // Update profile
  const profileUpdate: Record<string, unknown> = { name, phone };
  if (email) profileUpdate.email = email;
  const { error: profileError } = await supabaseAdmin
    .from("profiles")
    .update(profileUpdate)
    .eq("id", input.caretaker_id);

  if (profileError) {
    await supabaseAdmin
      .from("profiles")
      .update({ name, phone })
      .eq("id", input.caretaker_id);
  }

  // Replace caretaker_properties assignments for THIS owner's properties only
  if (ownerPropIds.length > 0) {
    await supabaseAdmin
      .from("caretaker_properties")
      .delete()
      .eq("caretaker_id", input.caretaker_id)
      .in("property_id", ownerPropIds);

    // Clear legacy caretaker_id on unselected properties owned by this owner
    const unselectedIds = ownerPropIds.filter((id) => !validIds.includes(id));
    if (unselectedIds.length > 0) {
      await supabaseAdmin
        .from("properties")
        .update({ caretaker_id: null })
        .eq("owner_id", ownerId)
        .eq("caretaker_id", input.caretaker_id)
        .in("id", unselectedIds);
    }
  }

  if (validIds.length > 0) {
    const { error: insertJoinError } = await supabaseAdmin
      .from("caretaker_properties")
      .upsert(
        validIds.map((propertyId) => ({
          property_id: propertyId,
          caretaker_id: input.caretaker_id,
          assigned_by: ownerId,
        })),
        { onConflict: "property_id,caretaker_id" },
      );

    if (insertJoinError) {
      return {
        success: false,
        error: `Profile updated, but failed to sync property assignments: ${insertJoinError.message}`,
      };
    }

    await supabaseAdmin
      .from("properties")
      .update({ caretaker_id: input.caretaker_id })
      .in("id", validIds)
      .eq("owner_id", ownerId)
      .is("caretaker_id", null);
  }

  revalidateCaretakerPaths();
  return {
    success: true,
    message: "Caretaker details and property assignments updated.",
  };
}

export async function setCaretakerStatusAction(input: {
  caretaker_id: string;
  status: AccountStatus;
}): Promise<CaretakerActionResult> {
  const session = await requireActiveSession(["owner"]);
  if (session.error || !session.userId) {
    return { success: false, error: session.error ?? "Unauthorized" };
  }
  const { supabase, userId: ownerId } = session;

  if (!input.caretaker_id) {
    return { success: false, error: "Caretaker ID is required." };
  }
  const targetStatus = normalizeAccountStatus(input.status);

  const supabaseAdmin = getSupabaseAdmin();
  if (!supabaseAdmin) {
    return { success: false, error: MISSING_SERVICE_ROLE_ERROR };
  }

  // Verify caretaker is associated with this owner's properties
  const { data: ownerProps } = await supabase
    .from("properties")
    .select("id")
    .eq("owner_id", ownerId);
  const ownerPropIds = (ownerProps ?? [])
    .map((p) => parsePropertyId(p.id))
    .filter((id): id is number => id !== null);

  if (ownerPropIds.length === 0) {
    return { success: false, error: "No owned properties found." };
  }

  const [{ data: joinCheck }, { data: legacyCheck }] = await Promise.all([
    supabaseAdmin
      .from("caretaker_properties")
      .select("id")
      .eq("caretaker_id", input.caretaker_id)
      .in("property_id", ownerPropIds)
      .limit(1),
    supabaseAdmin
      .from("properties")
      .select("id")
      .eq("caretaker_id", input.caretaker_id)
      .eq("owner_id", ownerId)
      .limit(1),
  ]);

  if (
    (!joinCheck || joinCheck.length === 0) &&
    (!legacyCheck || legacyCheck.length === 0)
  ) {
    return {
      success: false,
      error: "Caretaker not found under your properties.",
    };
  }

  const { data: targetProfile } = await supabaseAdmin
    .from("profiles")
    .select("role")
    .eq("id", input.caretaker_id)
    .maybeSingle();

  if (!targetProfile || targetProfile.role !== "caretaker") {
    return { success: false, error: "Only caretaker accounts can be managed here." };
  }

  // Update profile status
  const { error: statusError } = await supabaseAdmin
    .from("profiles")
    .update({ status: targetStatus })
    .eq("id", input.caretaker_id);

  if (statusError) {
    return {
      success: false,
      error: `Failed to update status (ensure SQL migration has been run): ${statusError.message}`,
    };
  }

  if (targetStatus === "on_hold") {
    await supabaseAdmin.auth.admin.updateUserById(input.caretaker_id, {
      ban_duration: BAN_FOREVER,
    });
  } else if (targetStatus === "active") {
    await supabaseAdmin.auth.admin.updateUserById(input.caretaker_id, {
      ban_duration: "none",
    });
  } else if (targetStatus === "removed") {
    // Unlink from all of THIS owner's properties
    await supabaseAdmin
      .from("caretaker_properties")
      .delete()
      .eq("caretaker_id", input.caretaker_id)
      .in("property_id", ownerPropIds);

    await supabaseAdmin
      .from("properties")
      .update({ caretaker_id: null })
      .eq("caretaker_id", input.caretaker_id)
      .eq("owner_id", ownerId);

    // Disable auth sign-in immediately
    await supabaseAdmin.auth.admin.updateUserById(input.caretaker_id, {
      ban_duration: BAN_FOREVER,
    });
  }

  revalidateCaretakerPaths();
  return {
    success: true,
    message:
      targetStatus === "on_hold"
        ? "Caretaker account placed on hold and sign-in blocked."
        : targetStatus === "removed"
          ? "Caretaker access revoked and unassigned from your properties."
          : "Caretaker account reactivated.",
  };
}
