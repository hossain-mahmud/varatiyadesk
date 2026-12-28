export type RentPaymentStatus = "paid" | "partial" | "unpaid";
export type UtilityBillStatus = "unpaid" | "paid";

export const DHAKA_UTILITY_TYPES = [
  "DESCO/DPDC Electricity",
  "Titas Gas",
  "WASA Water",
  "Service Charge",
  "Internet/Other",
] as const;

export interface RentPaymentRecord {
  id: string;
  tenant_id: string;
  billing_month: string;
  amount_due: number;
  amount_paid: number;
  payment_date: string | null;
  status: RentPaymentStatus;
  tenant_name: string;
  property_id: string;
  property_title: string;
  unit_name: string;
}

export interface UtilityBillRecord {
  id: string;
  unit_id: string;
  bill_type: string;
  billing_month: string;
  amount: number;
  status: UtilityBillStatus;
  property_id: string;
  property_title: string;
  unit_name: string;
}

export interface UnitOption {
  id: string;
  property_id: string;
  unit_name: string;
  base_rent: number;
}

export function isRentPaymentStatus(
  value: unknown,
): value is RentPaymentStatus {
  return value === "paid" || value === "partial" || value === "unpaid";
}

export function isUtilityBillStatus(
  value: unknown,
): value is UtilityBillStatus {
  return value === "unpaid" || value === "paid";
}

export function computeRentStatus(
  amountDue: number,
  amountPaid: number,
): RentPaymentStatus {
  if (amountPaid >= amountDue && amountDue >= 0) return "paid";
  if (amountPaid > 0 && amountPaid < amountDue) return "partial";
  return "unpaid";
}
