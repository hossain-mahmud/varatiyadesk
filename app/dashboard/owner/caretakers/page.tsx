import { Suspense } from "react";
import { requireRole } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { normalizeAccountStatus } from "@/lib/auth/roles";
import { parsePropertyId } from "@/lib/auth/caretaker-scope";
import type { CaretakerRecord } from "@/lib/types/caretaker";
import type { PropertyOption } from "@/lib/types/tenant";
import { CaretakersManager } from "@/components/owner/caretakers-manager";

async function CaretakersContent() {
  const profile = await requireRole("owner");
  const supabase = await createClient();

  const { data: propertyRows, error: propError } = await supabase
    .from("properties")
    .select("id, title, caretaker_id")
    .eq("owner_id", profile.id)
    .order("title", { ascending: true });

  if (propError) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold tracking-tight">Caretakers</h1>
        <div className="rounded-md border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          Failed to load properties: {propError.message}
        </div>
      </div>
    );
  }

  const properties: PropertyOption[] = (propertyRows ?? []).map((p) => ({
    id: String(p.id),
    title: p.title as string,
  }));
  const propertyIds = (propertyRows ?? [])
    .map((p) => parsePropertyId(p.id))
    .filter((id): id is number => id !== null);
  const propTitleMap = new Map<number, string>();
  for (const p of propertyRows ?? []) {
    const pid = parsePropertyId(p.id);
    if (pid !== null) propTitleMap.set(pid, p.title as string);
  }

  // Map caretakerId -> Set<propertyId (bigint -> number)>
  const assignmentsMap = new Map<string, Set<number>>();
  for (const p of propertyRows ?? []) {
    const pid = parsePropertyId(p.id);
    if (p.caretaker_id && pid !== null) {
      const set =
        assignmentsMap.get(p.caretaker_id as string) ?? new Set<number>();
      set.add(pid);
      assignmentsMap.set(p.caretaker_id as string, set);
    }
  }

  let migrationNeeded = false;
  if (propertyIds.length > 0) {
    const { data: joinRows, error: joinError } = await supabase
      .from("caretaker_properties")
      .select("property_id, caretaker_id")
      .in("property_id", propertyIds);

    if (joinError) {
      migrationNeeded = true;
    } else {
      for (const row of joinRows ?? []) {
        const cid = row.caretaker_id as string;
        const pid = parsePropertyId(row.property_id);
        if (pid === null) continue;
        const set = assignmentsMap.get(cid) ?? new Set<number>();
        set.add(pid);
        assignmentsMap.set(cid, set);
      }
    }
  }

  const caretakerIds = Array.from(assignmentsMap.keys());
  const caretakers: CaretakerRecord[] = [];

  if (caretakerIds.length > 0) {
    const admin = getSupabaseAdmin();
    const client = admin ?? supabase;

    const { data: profileRows, error: profErr } = await client
      .from("profiles")
      .select("id, name, phone, email, status")
      .in("id", caretakerIds);

    let rows: Array<{
      id: string;
      name: string | null;
      phone: string | null;
      email?: string | null;
      status?: string | null;
    }> = [];

    if (profErr) {
      const { data: legacyProfiles } = await client
        .from("profiles")
        .select("id, name, phone")
        .in("id", caretakerIds);
      rows = (legacyProfiles ?? []) as typeof rows;
    } else {
      rows = (profileRows ?? []) as typeof rows;
    }

    // Fetch auth emails when admin client is available and email is missing
    const emailMap = new Map<string, string>();
    if (admin) {
      await Promise.all(
        caretakerIds.map(async (cid) => {
          const { data } = await admin.auth.admin.getUserById(cid);
          if (data?.user?.email) {
            emailMap.set(cid, data.user.email);
          }
        }),
      );
    }

    for (const row of rows) {
      const assignedIds = Array.from(assignmentsMap.get(row.id) ?? []);
      caretakers.push({
        id: row.id,
        name: row.name ?? null,
        phone: row.phone ?? null,
        email: row.email || emailMap.get(row.id) || null,
        status: normalizeAccountStatus(row.status),
        assigned_properties: assignedIds
          .map((pid) => ({
            id: pid,
            title: propTitleMap.get(pid) ?? "Property",
          }))
          .sort((a, b) => a.title.localeCompare(b.title)),
      });
    }
  }

  return (
    <CaretakersManager
      caretakers={caretakers}
      properties={properties}
      migrationNeeded={migrationNeeded}
    />
  );
}

export default function OwnerCaretakersPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-9 w-48 animate-pulse rounded-md bg-muted" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="h-20 animate-pulse rounded-lg bg-muted" />
            <div className="h-20 animate-pulse rounded-lg bg-muted" />
            <div className="h-20 animate-pulse rounded-lg bg-muted" />
          </div>
          <div className="h-56 animate-pulse rounded-lg bg-muted" />
        </div>
      }
    >
      <CaretakersContent />
    </Suspense>
  );
}
