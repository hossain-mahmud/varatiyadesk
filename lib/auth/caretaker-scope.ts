import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Normalizes a bigint property ID returned from Postgres/PostgREST or form input
 * into a safe JavaScript number. Returns null for invalid values.
 */
export function parsePropertyId(value: unknown): number | null {
  if (typeof value === "number") {
    return Number.isSafeInteger(value) && value > 0 ? value : null;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!/^\d+$/.test(trimmed)) return null;
    const parsed = Number(trimmed);
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
  }
  return null;
}

/**
 * Resolves all property IDs (bigint -> number) assigned to a caretaker via the
 * `caretaker_properties` join table and legacy `properties.caretaker_id` column (deduplicated).
 */
export async function getCaretakerAssignedPropertyIds(
  supabase: SupabaseClient,
  caretakerId: string,
): Promise<number[]> {
  const idSet = new Set<number>();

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
      const pid = parsePropertyId(row.property_id);
      if (pid !== null) idSet.add(pid);
    }
  }

  for (const row of legacyRows ?? []) {
    const pid = parsePropertyId(row.id);
    if (pid !== null) idSet.add(pid);
  }

  return Array.from(idSet);
}

/**
 * Resolves all property IDs (bigint -> number) authorized for an actor (owner or caretaker).
 */
export async function getAuthorizedPropertyIds(
  supabase: SupabaseClient,
  role: "owner" | "caretaker",
  userId: string,
): Promise<number[]> {
  if (role === "owner") {
    const { data: rows } = await supabase
      .from("properties")
      .select("id")
      .eq("owner_id", userId);
    const ids: number[] = [];
    for (const r of rows ?? []) {
      const pid = parsePropertyId(r.id);
      if (pid !== null) ids.push(pid);
    }
    return ids;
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
  properties: { id: number; title: string; owner_id?: string | null }[];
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
        id: Number(p.id),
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
      id: Number(p.id),
      title: p.title as string,
      owner_id: (p.owner_id as string | null) ?? null,
    })),
    error: null,
  };
}
