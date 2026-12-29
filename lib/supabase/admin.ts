import { createClient as createSupabaseAdminClient } from "@supabase/supabase-js";

/**
 * Creates a server-only Supabase admin client using SUPABASE_SERVICE_ROLE_KEY.
 * Returns null if the required environment variables are not configured.
 */
export function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    return null;
  }

  return createSupabaseAdminClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

export const MISSING_SERVICE_ROLE_ERROR =
  "Server is missing SUPABASE_SERVICE_ROLE_KEY. Please add it to your environment variables (.env.local) and restart the server.";
