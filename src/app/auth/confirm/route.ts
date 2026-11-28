import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Landing route for links in Supabase auth emails. Supports both formats:
 *  - PKCE (default with @supabase/ssr): Supabase verifies the email and
 *    redirects here with `?code=…`, which we exchange for a session.
 *  - token_hash (custom email templates): `?token_hash=…&type=…`.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const target = request.nextUrl.clone();
  target.search = "";

  const supabase = await createClient();
  let ok = false;
  if (code) {
    ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  } else if (tokenHash && type) {
    ok = !(await supabase.auth.verifyOtp({ type, token_hash: tokenHash })).error;
  }

  if (ok) {
    target.pathname = "/";
    return NextResponse.redirect(target);
  }
  target.pathname = "/login";
  if (code && !searchParams.get("error_code")) {
    // With PKCE, Supabase has already verified the email before redirecting
    // here. The exchange fails only when the link is opened in a different
    // browser (no verifier cookie): the account is confirmed, so just sign in.
    target.searchParams.set("confirmed", "1");
  } else {
    target.searchParams.set("error", "confirm");
  }
  return NextResponse.redirect(target);
}
