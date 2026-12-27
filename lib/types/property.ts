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

export interface UnitRecord {
  id: string;
  property_id: string;
  unit_name: string;
  base_rent: number;
  status: UnitStatus;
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
