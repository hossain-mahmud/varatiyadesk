import type { AccountStatus } from "@/lib/auth/roles";

export interface CaretakerPropertyRef {
  id: string;
  title: string;
}

export interface CaretakerRecord {
  id: string;
  name: string | null;
  phone: string | null;
  email: string | null;
  status: AccountStatus;
  assigned_properties: CaretakerPropertyRef[];
}
