import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabaseEnv } from "@/lib/env";
import type { Database } from "@/types/database";

/**
 * Privileged client (bypasses RLS). Server-only, used ONLY for:
 *  - the reminders cron (reads due reminders of all users),
 *  - Apple Health ingest (resolves a personal token),
 *  - deleting your own account.
 * Returns null when SUPABASE_SECRET_KEY is not configured.
 */
export function createAdminClient() {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) return null;
  const { url } = supabaseEnv();
  return createClient<Database>(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
}
