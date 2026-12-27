import { Suspense } from "react";
import { requireRole } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";
import { PropertiesManager } from "@/components/owner/properties-manager";
import type { PropertyRecord, PropertyType } from "@/lib/types/property";

async function PropertiesContent() {
  const profile = await requireRole("owner");
  const supabase = await createClient();

  const { data: rows, error } = await supabase
    .from("properties")
    .select(
      "id, owner_id, caretaker_id, title, property_type, address, details, units(id)",
    )
    .eq("owner_id", profile.id)
    .order("title", { ascending: true });

  if (error) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold tracking-tight">Properties</h1>
        <div className="rounded-md border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          Failed to load properties: {error.message}
        </div>
      </div>
    );
  }

  const caretakerIds = Array.from(
    new Set(
      (rows ?? [])
        .map((row) => row.caretaker_id)
        .filter((id): id is string => Boolean(id)),
    ),
  );

  const caretakerMap = new Map<
    string,
    { name: string | null; phone: string | null }
  >();

  if (caretakerIds.length > 0) {
    const { data: caretakers } = await supabase
      .from("profiles")
      .select("id, name, phone")
      .in("id", caretakerIds);

    for (const c of caretakers ?? []) {
      caretakerMap.set(c.id, { name: c.name ?? null, phone: c.phone ?? null });
    }
  }

  const properties: PropertyRecord[] = (rows ?? []).map((row) => {
    const caretaker = row.caretaker_id
      ? caretakerMap.get(row.caretaker_id)
      : undefined;
    return {
      id: row.id,
      owner_id: row.owner_id,
      caretaker_id: row.caretaker_id,
      title: row.title,
      property_type: (row.property_type === "plot"
        ? "plot"
        : "flat") as PropertyType,
      address: row.address,
      details: row.details ?? null,
      caretaker_name: caretaker?.name ?? null,
      caretaker_phone: caretaker?.phone ?? null,
      unit_count: Array.isArray(row.units) ? row.units.length : 0,
    };
  });

  return <PropertiesManager properties={properties} />;
}

export default function OwnerPropertiesPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-9 w-48 animate-pulse rounded-md bg-muted" />
          <div className="grid gap-4 md:grid-cols-2">
            <div className="h-44 animate-pulse rounded-lg bg-muted" />
            <div className="h-44 animate-pulse rounded-lg bg-muted" />
          </div>
        </div>
      }
    >
      <PropertiesContent />
    </Suspense>
  );
}
