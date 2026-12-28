import { Suspense } from "react";
import Link from "next/link";
import { requireRole } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { UnitsManager } from "@/components/owner/units-manager";
import {
  normalizeDefaultUtilities,
  type PropertyRecord,
  type PropertyType,
  type UnitRecord,
  type UnitStatus,
} from "@/lib/types/property";

interface PropertyDetailsPageProps {
  params: Promise<{ id: string }>;
}

async function PropertyDetailsContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const profile = await requireRole("owner");
  const supabase = await createClient();

  const { data: row, error: propError } = await supabase
    .from("properties")
    .select("id, owner_id, caretaker_id, title, property_type, address, details")
    .eq("id", id)
    .eq("owner_id", profile.id)
    .maybeSingle();

  if (propError) {
    return (
      <div className="space-y-4">
        <div className="rounded-md border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          Failed to load property: {propError.message}
        </div>
        <Button asChild variant="outline">
          <Link href="/dashboard/owner/properties">Back to Properties</Link>
        </Button>
      </div>
    );
  }

  if (!row) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold tracking-tight">Property not found</h1>
        <p className="text-sm text-muted-foreground">
          This property does not exist or you do not have permission to view it.
        </p>
        <Button asChild variant="outline">
          <Link href="/dashboard/owner/properties">Back to Properties</Link>
        </Button>
      </div>
    );
  }

  let caretakerName: string | null = null;
  let caretakerPhone: string | null = null;
  if (row.caretaker_id) {
    const { data: caretaker } = await supabase
      .from("profiles")
      .select("name, phone")
      .eq("id", row.caretaker_id)
      .maybeSingle();
    caretakerName = caretaker?.name ?? null;
    caretakerPhone = caretaker?.phone ?? null;
  }

  const { data: unitRows, error: unitError } = await supabase
    .from("units")
    .select("id, property_id, unit_name, base_rent, status, default_utilities")
    .eq("property_id", row.id)
    .order("unit_name", { ascending: true });

  if (unitError) {
    return (
      <div className="space-y-4">
        <div className="rounded-md border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          Failed to load units: {unitError.message}
        </div>
        <Button asChild variant="outline">
          <Link href="/dashboard/owner/properties">Back to Properties</Link>
        </Button>
      </div>
    );
  }

  const property: PropertyRecord = {
    id: row.id,
    owner_id: row.owner_id,
    caretaker_id: row.caretaker_id,
    title: row.title,
    property_type: (row.property_type === "plot"
      ? "plot"
      : "flat") as PropertyType,
    address: row.address,
    details: row.details ?? null,
    caretaker_name: caretakerName,
    caretaker_phone: caretakerPhone,
  };

  const units: UnitRecord[] = (unitRows ?? []).map((u) => ({
    id: u.id,
    property_id: u.property_id,
    unit_name: u.unit_name,
    base_rent: Number(u.base_rent ?? 0),
    status: (["occupied", "vacant", "maintenance"].includes(u.status)
      ? u.status
      : "vacant") as UnitStatus,
    default_utilities: normalizeDefaultUtilities(u.default_utilities),
  }));

  return <UnitsManager property={property} units={units} />;
}

export default function PropertyDetailsPage({
  params,
}: PropertyDetailsPageProps) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-36 animate-pulse rounded-md bg-muted" />
          <div className="h-36 w-full animate-pulse rounded-lg bg-muted" />
          <div className="h-48 w-full animate-pulse rounded-lg bg-muted" />
        </div>
      }
    >
      <PropertyDetailsContent params={params} />
    </Suspense>
  );
}
