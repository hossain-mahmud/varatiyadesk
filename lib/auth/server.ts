import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  getDashboardPath,
  isUserRole,
  normalizeAccountStatus,
  type AccountStatus,
  type UserRole,
} from "@/lib/auth/roles";

export interface UserProfile {
  id: string;
  name: string | null;
  phone: string | null;
  role: UserRole;
  status: AccountStatus;
  email: string | null;
}

export async function fetchProfileWithStatus(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
): Promise<{
  profile: {
    id: string;
    name: string | null;
    phone: string | null;
    role: string;
    status: AccountStatus;
  } | null;
  error: string | null;
}> {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, name, phone, role, status")
    .eq("id", userId)
    .single();

  if (error) {
    // Graceful fallback if the status column migration hasn't been applied yet
    if (
      error.code === "42703" ||
      error.message?.toLowerCase().includes("status")
    ) {
      const { data: legacy, error: legacyError } = await supabase
        .from("profiles")
        .select("id, name, phone, role")
        .eq("id", userId)
        .single();
      if (legacyError || !legacy) {
        return { profile: null, error: legacyError?.message ?? "Profile not found" };
      }
      return {
        profile: {
          id: legacy.id as string,
          name: (legacy.name as string | null) ?? null,
          phone: (legacy.phone as string | null) ?? null,
          role: legacy.role as string,
          status: "active",
        },
        error: null,
      };
    }
    return { profile: null, error: error.message };
  }

  if (!data) {
    return { profile: null, error: "Profile not found" };
  }

  return {
    profile: {
      id: data.id as string,
      name: (data.name as string | null) ?? null,
      phone: (data.phone as string | null) ?? null,
      role: data.role as string,
      status: normalizeAccountStatus(data.status),
    },
    error: null,
  };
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

  const { profile, error: profileError } = await fetchProfileWithStatus(
    supabase,
    user.id,
  );

  if (profileError || !profile || !isUserRole(profile.role)) {
    redirect("/auth/error?error=Unable+to+verify+account+role");
  }

  if (profile.status !== "active") {
    await supabase.auth.signOut();
    redirect(`/auth/login?reason=${encodeURIComponent(profile.status)}`);
  }

  if (profile.role !== expectedRole) {
    redirect(getDashboardPath(profile.role));
  }

  return {
    id: profile.id,
    name: profile.name ?? null,
    phone: profile.phone ?? null,
    role: profile.role,
    status: profile.status,
    email: user.email ?? null,
  };
}

/**
 * Authenticates the current user and verifies their account is active.
 * Intended for Server Actions and Route Handlers.
 */
export async function requireActiveSession(
  allowedRoles?: readonly UserRole[],
): Promise<{
  supabase: Awaited<ReturnType<typeof createClient>>;
  userId: string | null;
  email: string | null;
  role: UserRole | null;
  error: string | null;
}> {
  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return {
      supabase,
      userId: null,
      email: null,
      role: null,
      error: "You must be logged in.",
    };
  }

  const { profile, error: profileError } = await fetchProfileWithStatus(
    supabase,
    user.id,
  );

  if (profileError || !profile || !isUserRole(profile.role)) {
    return {
      supabase,
      userId: null,
      email: null,
      role: null,
      error: "Unable to verify account role.",
    };
  }

  if (profile.status !== "active") {
    return {
      supabase,
      userId: null,
      email: null,
      role: null,
      error:
        profile.status === "on_hold"
          ? "Your account is currently on hold."
          : "Your account access has been revoked.",
    };
  }

  if (allowedRoles && !allowedRoles.includes(profile.role)) {
    return {
      supabase,
      userId: null,
      email: null,
      role: null,
      error: "You do not have permission to perform this action.",
    };
  }

  return {
    supabase,
    userId: user.id,
    email: user.email ?? null,
    role: profile.role,
    error: null,
  };
}
