import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Resolves all property IDs assigned to a caretaker via the `caretaker_properties`
 * join table and legacy `properties.caretaker_id` column (deduplicated).
 */
export async function getCaretakerAssignedPropertyIds(
  supabase: SupabaseClient,
  caretakerId: string,
): Promise<string[]> {
  const idSet = new Set<string>();

  const [{ data: joinRows, error: joinError }, { data: legacyRows }] =
    await Promise.all([
      supabase
        .from("caretaker_properties")
        .select("property_id")
        .eq("caretaker_id", caretakerId),
      supabase
        .from("properties")
        .select("id")
        .eq("caretaker_id", caretakerId),
    ]);

  if (!joinError && joinRows) {
    for (const row of joinRows) {
      if (row.property_id) idSet.add(row.property_id as string);
    }
  }

  for (const row of legacyRows ?? []) {
    if (row.id) idSet.add(row.id as string);
  }

  return Array.from(idSet);
}

/**
 * Checks whether an actor (owner or caretaker) is authorized to access a property.
 */
export async function getAuthorizedPropertyIds(
  supabase: SupabaseClient,
  role: "owner" | "caretaker",
  userId: string,
): Promise<string[]> {
  if (role === "owner") {
    const { data: rows } = await supabase
      .from("properties")
      .select("id")
      .eq("owner_id", userId);
    return (rows ?? []).map((r) => r.id as string);
  }

  return getCaretakerAssignedPropertyIds(supabase, userId);
}

/**
 * Loads properties (id, title) scoped to the actor.
 */
export async function getAuthorizedProperties(
  supabase: SupabaseClient,
  role: "owner" | "caretaker",
  userId: string,
): Promise<{
  properties: { id: string; title: string; owner_id?: string | null }[];
  error: string | null;
}> {
  if (role === "owner") {
    const { data, error } = await supabase
      .from("properties")
      .select("id, title, owner_id")
      .eq("owner_id", userId)
      .order("title", { ascending: true });

    if (error) return { properties: [], error: error.message };
    return {
      properties: (data ?? []).map((p) => ({
        id: p.id as string,
        title: p.title as string,
        owner_id: (p.owner_id as string | null) ?? null,
      })),
      error: null,
    };
  }

  const assignedIds = await getCaretakerAssignedPropertyIds(supabase, userId);
  if (assignedIds.length === 0) {
    return { properties: [], error: null };
  }

  const { data, error } = await supabase
    .from("properties")
    .select("id, title, owner_id")
    .in("id", assignedIds)
    .order("title", { ascending: true });

  if (error) return { properties: [], error: error.message };
  return {
    properties: (data ?? []).map((p) => ({
      id: p.id as string,
      title: p.title as string,
      owner_id: (p.owner_id as string | null) ?? null,
    })),
    error: null,
  };
}
