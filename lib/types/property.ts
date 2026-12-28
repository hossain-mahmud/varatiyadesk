export type PropertyType = "flat" | "plot";
export type UnitStatus = "occupied" | "vacant" | "maintenance";

export interface PropertyRecord {
  id: string;
  owner_id: string;
  caretaker_id: string | null;
  title: string;
  property_type: PropertyType;
  address: string;
  details: string | null;
  caretaker_name?: string | null;
  caretaker_phone?: string | null;
  caretaker_email?: string | null;
  unit_count?: number;
}

export interface DefaultUtilityItem {
  bill_type: string;
  amount: number;
  is_variable?: boolean;
}

export interface UnitRecord {
  id: string;
  property_id: string;
  unit_name: string;
  base_rent: number;
  status: UnitStatus;
  default_utilities: DefaultUtilityItem[];
}

export function normalizeDefaultUtilities(
  raw: unknown,
): DefaultUtilityItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> =>
      Boolean(item && typeof item === "object"),
    )
    .map((item) => ({
      bill_type: String(item.bill_type ?? item.name ?? "").trim(),
      amount: Number(item.amount ?? 0),
      is_variable: Boolean(item.is_variable),
    }))
    .filter((item) => item.bill_type.length > 0);
}

export const PROPERTY_TYPE_LABELS: Record<PropertyType, string> = {
  flat: "Flat / Building",
  plot: "Plot / Land",
};

export const UNIT_STATUS_LABELS: Record<UnitStatus, string> = {
  occupied: "Occupied",
  vacant: "Vacant",
  maintenance: "Maintenance",
};

export function formatBDT(amount: number): string {
  return `৳${Number(amount || 0).toLocaleString("en-BD")}`;
}
