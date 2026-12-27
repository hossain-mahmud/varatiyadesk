import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  getDashboardPath,
  isUserRole,
  type UserRole,
} from "@/lib/auth/roles";

export interface UserProfile {
  id: string;
  name: string | null;
  phone: string | null;
  role: UserRole;
  email: string | null;
}

export async function requireRole(expectedRole: UserRole): Promise<UserProfile> {
  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    redirect("/auth/login");
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, name, phone, role")
    .eq("id", user.id)
    .single();

  if (profileError || !profile || !isUserRole(profile.role)) {
    redirect("/auth/error?error=Unable+to+verify+account+role");
  }

  if (profile.role !== expectedRole) {
    redirect(getDashboardPath(profile.role));
  }

  return {
    id: profile.id,
    name: profile.name ?? null,
    phone: profile.phone ?? null,
    role: profile.role,
    email: user.email ?? null,
  };
}
