import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { authedClient, requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_TZ, todayISO } from "@/lib/dates";

/** Per-request user context for pages: user, RLS client, profile and "today" in the user's TZ. */
export const getUserContext = cache(async () => {
  const user = await requireUser();
  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, timezone, currency, height_cm, birth_date, sex, unit_system, locale, show_business")
    .eq("user_id", user.id)
    .maybeSingle();
  if (!profile) {
    // Every account has a profile row, so none means the database refused the
    // read: 2FA was enabled (maybe on another device) and this session has not
    // entered a code yet. Confirm against the auth server before redirecting.
    const { data: s } = await supabase.auth.getSession();
    if (s.session) {
      const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel(s.session.access_token);
      if (aal?.currentLevel === "aal1" && aal.nextLevel === "aal2") redirect("/login/mfa");
    }
  }
  const tz = profile?.timezone ?? DEFAULT_TZ;
  return {
    user,
    supabase,
    profile,
    tz,
    currency: profile?.currency ?? "EUR",
    today: todayISO(tz),
    /** VSA Trends module is opt-in per user (Ajustes → Módulos). */
    showBusiness: profile?.show_business ?? false,
  };
});

/** Same, for Server Actions (no redirect; throws if unauthenticated). */
export async function getActionContext() {
  const { user, supabase } = await authedClient();
  const { data: profile } = await supabase.from("profiles").select("timezone").eq("user_id", user.id).maybeSingle();
  const tz = profile?.timezone ?? DEFAULT_TZ;
  return { user, supabase, tz, today: todayISO(tz) };
}
