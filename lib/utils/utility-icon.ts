import {
  Building2,
  Droplets,
  Flame,
  Receipt,
  Wifi,
  Zap,
  type LucideIcon,
} from "lucide-react";

export function getUtilityIcon(billType: string): LucideIcon {
  const lower = billType.toLowerCase();
  if (
    lower.includes("electric") ||
    lower.includes("desco") ||
    lower.includes("dpdc") ||
    lower.includes("power")
  ) {
    return Zap;
  }
  if (lower.includes("gas") || lower.includes("titas")) {
    return Flame;
  }
  if (lower.includes("water") || lower.includes("wasa")) {
    return Droplets;
  }
  if (
    lower.includes("service") ||
    lower.includes("maintenance") ||
    lower.includes("charge") ||
    lower.includes("building")
  ) {
    return Building2;
  }
  if (lower.includes("internet") || lower.includes("wifi")) {
    return Wifi;
  }
  return Receipt;
}
