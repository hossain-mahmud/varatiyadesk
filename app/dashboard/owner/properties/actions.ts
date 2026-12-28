"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type {
  DefaultUtilityItem,
  PropertyType,
  UnitStatus,
} from "@/lib/types/property";

export interface ActionResult {
  success: boolean;
  error?: string;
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
      error: "Only owners can manage properties and units.",
    };
  }

  return { supabase, user, error: null };
}

async function resolveCaretakerId(
  supabase: Awaited<ReturnType<typeof createClient>>,
  caretakerEmail: string,
): Promise<{ caretakerId: string | null; error: string | null }> {
  const email = caretakerEmail.trim();
  if (!email) {
    return { caretakerId: null, error: null };
  }

  const { data, error } = await supabase
    .from("profiles")
    .select("id")
    .eq("email", email)
    .eq("role", "caretaker")
    .maybeSingle();

  if (error) {
    return {
      caretakerId: null,
      error: `Could not look up caretaker by email: ${error.message}`,
    };
  }

  if (!data) {
    return {
      caretakerId: null,
      error: `No caretaker account found with email "${email}".`,
    };
  }

  return { caretakerId: data.id as string, error: null };
}

export async function createPropertyAction(input: {
  title: string;
  property_type: PropertyType;
  address: string;
  details: string;
  caretaker_email: string;
}): Promise<ActionResult> {
  const { supabase, user, error: authError } = await getAuthenticatedOwner();
  if (authError || !user) {
    return { success: false, error: authError ?? "Unauthorized" };
  }

  const title = input.title.trim();
  const address = input.address.trim();
  const details = input.details.trim();
  const property_type = input.property_type;

  if (!title) {
    return { success: false, error: "Property title is required." };
  }
  if (!address) {
    return { success: false, error: "Property address is required." };
  }
  if (property_type !== "flat" && property_type !== "plot") {
    return { success: false, error: "Invalid property type." };
  }

  const { caretakerId, error: caretakerError } = await resolveCaretakerId(
    supabase,
    input.caretaker_email,
  );
  if (caretakerError) {
    return { success: false, error: caretakerError };
  }

  const { data: createdProperty, error: insertError } = await supabase
    .from("properties")
    .insert({
      owner_id: user.id,
      caretaker_id: caretakerId,
      title,
      property_type,
      address,
      details: details || null,
    })
    .select("id")
    .single();

  if (insertError || !createdProperty) {
    return {
      success: false,
      error: insertError?.message || "Failed to create property.",
    };
  }

  // Automatically create 1 default unit when a plot property is created
  if (property_type === "plot") {
    const { error: unitError } = await supabase.from("units").insert({
      property_id: createdProperty.id,
      unit_name: "Main Plot",
      base_rent: 0,
      status: "vacant",
    });

    if (unitError) {
      revalidatePath("/dashboard/owner/properties");
      return {
        success: false,
        error: `Property was created, but failed to add the default "Main Plot" unit: ${unitError.message}`,
      };
    }
  }

  revalidatePath("/dashboard/owner/properties");
  revalidatePath("/dashboard/owner");
  return { success: true };
}

export async function updatePropertyAction(input: {
  id: string;
  title: string;
  property_type: PropertyType;
  address: string;
  details: string;
  caretaker_email: string;
  clear_caretaker?: boolean;
}): Promise<ActionResult> {
  const { supabase, user, error: authError } = await getAuthenticatedOwner();
  if (authError || !user) {
    return { success: false, error: authError ?? "Unauthorized" };
  }

  const title = input.title.trim();
  const address = input.address.trim();
  const details = input.details.trim();
  const property_type = input.property_type;

  if (!input.id) {
    return { success: false, error: "Property ID is required." };
  }
  if (!title) {
    return { success: false, error: "Property title is required." };
  }
  if (!address) {
    return { success: false, error: "Property address is required." };
  }
  if (property_type !== "flat" && property_type !== "plot") {
    return { success: false, error: "Invalid property type." };
  }

  const updatePayload: {
    title: string;
    property_type: PropertyType;
    address: string;
    details: string | null;
    caretaker_id?: string | null;
  } = {
    title,
    property_type,
    address,
    details: details || null,
  };

  if (input.clear_caretaker) {
    updatePayload.caretaker_id = null;
  } else if (input.caretaker_email.trim()) {
    const { caretakerId, error: caretakerError } = await resolveCaretakerId(
      supabase,
      input.caretaker_email,
    );
    if (caretakerError) {
      return { success: false, error: caretakerError };
    }
    updatePayload.caretaker_id = caretakerId;
  }

  const { error: updateError } = await supabase
    .from("properties")
    .update(updatePayload)
    .eq("id", input.id)
    .eq("owner_id", user.id);

  if (updateError) {
    return { success: false, error: updateError.message };
  }

  revalidatePath("/dashboard/owner/properties");
  revalidatePath(`/dashboard/owner/properties/${input.id}`);
  return { success: true };
}

export async function deletePropertyAction(
  propertyId: string,
): Promise<ActionResult> {
  const { supabase, user, error: authError } = await getAuthenticatedOwner();
  if (authError || !user) {
    return { success: false, error: authError ?? "Unauthorized" };
  }

  if (!propertyId) {
    return { success: false, error: "Property ID is required." };
  }

  const { error: deleteError } = await supabase
    .from("properties")
    .delete()
    .eq("id", propertyId)
    .eq("owner_id", user.id);

  if (deleteError) {
    return { success: false, error: deleteError.message };
  }

  revalidatePath("/dashboard/owner/properties");
  revalidatePath("/dashboard/owner");
  return { success: true };
}

export async function createUnitAction(input: {
  property_id: string;
  unit_name: string;
  base_rent: number;
  status: UnitStatus;
  default_utilities?: DefaultUtilityItem[];
}): Promise<ActionResult> {
  const { supabase, user, error: authError } = await getAuthenticatedOwner();
  if (authError || !user) {
    return { success: false, error: authError ?? "Unauthorized" };
  }

  const unitName = input.unit_name.trim();
  const baseRent = Number(input.base_rent);
  if (!unitName) {
    return { success: false, error: "Unit name is required." };
  }
  if (!Number.isFinite(baseRent) || baseRent < 0) {
    return { success: false, error: "Base rent must be 0 or greater." };
  }
  if (!["occupied", "vacant", "maintenance"].includes(input.status)) {
    return { success: false, error: "Invalid unit status." };
  }

  const defaultUtilities = (input.default_utilities ?? [])
    .map((u) => ({
      bill_type: u.bill_type.trim(),
      amount: Number(u.amount) || 0,
      is_variable: Boolean(u.is_variable),
    }))
    .filter((u) => u.bill_type.length > 0);

  // Verify owner owns this property
  const { data: property, error: propError } = await supabase
    .from("properties")
    .select("id")
    .eq("id", input.property_id)
    .eq("owner_id", user.id)
    .single();

  if (propError || !property) {
    return {
      success: false,
      error: "Property not found or you do not have access to it.",
    };
  }

  const { error: insertError } = await supabase.from("units").insert({
    property_id: input.property_id,
    unit_name: unitName,
    base_rent: baseRent,
    status: input.status,
    default_utilities: defaultUtilities,
  });

  if (insertError) {
    return { success: false, error: insertError.message };
  }

  revalidatePath(`/dashboard/owner/properties/${input.property_id}`);
  revalidatePath("/dashboard/owner/properties");
  return { success: true };
}

export async function updateUnitAction(input: {
  id: string;
  property_id: string;
  unit_name: string;
  base_rent: number;
  status: UnitStatus;
  default_utilities?: DefaultUtilityItem[];
}): Promise<ActionResult> {
  const { supabase, user, error: authError } = await getAuthenticatedOwner();
  if (authError || !user) {
    return { success: false, error: authError ?? "Unauthorized" };
  }

  const unitName = input.unit_name.trim();
  const baseRent = Number(input.base_rent);
  if (!unitName) {
    return { success: false, error: "Unit name is required." };
  }
  if (!Number.isFinite(baseRent) || baseRent < 0) {
    return { success: false, error: "Base rent must be 0 or greater." };
  }
  if (!["occupied", "vacant", "maintenance"].includes(input.status)) {
    return { success: false, error: "Invalid unit status." };
  }

  const defaultUtilities = (input.default_utilities ?? [])
    .map((u) => ({
      bill_type: u.bill_type.trim(),
      amount: Number(u.amount) || 0,
      is_variable: Boolean(u.is_variable),
    }))
    .filter((u) => u.bill_type.length > 0);

  // Verify owner owns this property
  const { data: property, error: propError } = await supabase
    .from("properties")
    .select("id")
    .eq("id", input.property_id)
    .eq("owner_id", user.id)
    .single();

  if (propError || !property) {
    return {
      success: false,
      error: "Property not found or you do not have access to it.",
    };
  }

  const { error: updateError } = await supabase
    .from("units")
    .update({
      unit_name: unitName,
      base_rent: baseRent,
      status: input.status,
      default_utilities: defaultUtilities,
    })
    .eq("id", input.id)
    .eq("property_id", input.property_id);

  if (updateError) {
    return { success: false, error: updateError.message };
  }

  revalidatePath(`/dashboard/owner/properties/${input.property_id}`);
  return { success: true };
}

export async function deleteUnitAction(
  unitId: string,
  propertyId: string,
): Promise<ActionResult> {
  const { supabase, user, error: authError } = await getAuthenticatedOwner();
  if (authError || !user) {
    return { success: false, error: authError ?? "Unauthorized" };
  }

  const { data: property, error: propError } = await supabase
    .from("properties")
    .select("id")
    .eq("id", propertyId)
    .eq("owner_id", user.id)
    .single();

  if (propError || !property) {
    return {
      success: false,
      error: "Property not found or you do not have access to it.",
    };
  }

  const { error: deleteError } = await supabase
    .from("units")
    .delete()
    .eq("id", unitId)
    .eq("property_id", propertyId);

  if (deleteError) {
    return { success: false, error: deleteError.message };
  }

  revalidatePath(`/dashboard/owner/properties/${propertyId}`);
  revalidatePath("/dashboard/owner/properties");
  return { success: true };
}
