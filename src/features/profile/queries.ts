import "server-only";
import { cache } from "react";
import { authedClient, requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_TZ, todayISO } from "@/lib/dates";

/** Per-request user context for pages: user, RLS client, profile and "today" in the user's TZ. */
export const getUserContext = cache(async () => {
  const user = await requireUser();
  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, timezone, currency, height_cm, birth_date, sex, unit_system, locale")
    .eq("user_id", user.id)
    .maybeSingle();
  const tz = profile?.timezone ?? DEFAULT_TZ;
  return {
    user,
    supabase,
    profile,
    tz,
    currency: profile?.currency ?? "EUR",
    today: todayISO(tz),
  };
});

/** Same, for Server Actions (no redirect; throws if unauthenticated). */
export async function getActionContext() {
  const { user, supabase } = await authedClient();
  const { data: profile } = await supabase.from("profiles").select("timezone").eq("user_id", user.id).maybeSingle();
  const tz = profile?.timezone ?? DEFAULT_TZ;
  return { user, supabase, tz, today: todayISO(tz) };
}
