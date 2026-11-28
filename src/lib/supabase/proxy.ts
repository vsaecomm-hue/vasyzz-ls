import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { authCookieOptions, supabaseEnv } from "@/lib/env";

// Routes reachable without a session. /api/cron and /api/ingest authenticate
// with their own secrets; /offline is a static page with no personal data.
const PUBLIC_PATHS = ["/login", "/auth", "/offline", "/api/cron", "/api/ingest"];
const MFA_PATH = "/login/mfa";

const supabaseOrigin = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").origin;
  } catch {
    return "";
  }
})();
const isDev = process.env.NODE_ENV !== "production";
const https = (process.env.NEXT_PUBLIC_SITE_URL ?? "").startsWith("https://");

/** Per-request Content-Security-Policy with a nonce: no inline script runs unless Next.js marked it. */
export function buildCsp(nonce: string) {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${supabaseOrigin}`.trim(),
    "font-src 'self'",
    `connect-src 'self' ${supabaseOrigin} ${supabaseOrigin.replace(/^http/, "ws")}`.trim(),
    "worker-src 'self'",
    "manifest-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
    ...(https ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}

/**
 * Refreshes the Supabase session cookie on every request, redirects
 * unauthenticated visitors to /login and accounts with 2FA that have not
 * entered their code yet to /login/mfa. Authorization of the data itself is
 * enforced by RLS in the database (including 2FA) — this is the first, not the
 * only, gate.
 */
export async function updateSession(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = buildCsp(nonce);
  const forwardHeaders = () => {
    const h = new Headers(request.headers);
    h.set("x-nonce", nonce);
    h.set("Content-Security-Policy", csp);
    return h;
  };
  let response = NextResponse.next({ request: { headers: forwardHeaders() } });
  const { url, key } = supabaseEnv();

  const supabase = createServerClient(url, key, {
    cookieOptions: authCookieOptions,
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request: { headers: forwardHeaders() } });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });

  // Validates the JWT (signature + expiry). Must run before anything else.
  const { data } = await supabase.auth.getClaims();
  const isAuthed = Boolean(data?.claims?.sub);
  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC_PATHS.some((p) => path === p || path.startsWith(`${p}/`));
  const finish = (res: NextResponse) => {
    res.headers.set("Content-Security-Policy", csp);
    res.headers.set("Cache-Control", "private, no-store");
    return res;
  };

  if (!isAuthed && !isPublic) {
    if (path.startsWith("/api/")) return finish(NextResponse.json({ error: "unauthorized" }, { status: 401 }));
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = path !== "/" ? `?next=${encodeURIComponent(path)}` : "";
    return finish(copyCookies(response, NextResponse.redirect(loginUrl)));
  }

  if (isAuthed) {
    // aal1 session on an account with a verified factor → code still required.
    // The JWT was verified by getClaims() above; the factor list read from the
    // session cookie only decides which screen to show (the database enforces
    // 2FA itself), so the library's "unverified user object" warning does not
    // apply here and would otherwise be logged on every request.
    (supabase.auth as unknown as { suppressGetSessionWarning: boolean }).suppressGetSessionWarning = true;
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    const needsMfa = aal?.currentLevel === "aal1" && aal.nextLevel === "aal2";
    if (needsMfa && path !== MFA_PATH && !path.startsWith("/auth/")) {
      if (path.startsWith("/api/")) return finish(NextResponse.json({ error: "mfa_required" }, { status: 401 }));
      const mfaUrl = request.nextUrl.clone();
      mfaUrl.pathname = MFA_PATH;
      mfaUrl.search = path !== "/" && path !== "/login" ? `?next=${encodeURIComponent(path)}` : "";
      return finish(copyCookies(response, NextResponse.redirect(mfaUrl)));
    }
    if (!needsMfa && (path === "/login" || path === MFA_PATH)) {
      const home = request.nextUrl.clone();
      home.pathname = "/";
      home.search = "";
      return finish(copyCookies(response, NextResponse.redirect(home)));
    }
  }

  return finish(response);
}

function copyCookies(from: NextResponse, to: NextResponse) {
  from.cookies.getAll().forEach((c) => to.cookies.set(c));
  return to;
}
