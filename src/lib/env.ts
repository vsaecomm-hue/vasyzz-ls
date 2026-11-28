// Public env vars must be referenced literally so Next.js can inline them.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export function supabaseEnv() {
  if (!url || !key) {
    throw new Error(
      "Faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. Copia .env.example a .env.local y rellénalas.",
    );
  }
  return { url, key };
}

/**
 * Session cookie hardening: `Secure` whenever the app is served over HTTPS
 * (production). Left off for plain-http local testing (e.g. iPhone on LAN).
 */
export const authCookieOptions = {
  secure: (process.env.NEXT_PUBLIC_SITE_URL ?? "").startsWith("https://"),
  sameSite: "lax" as const,
  path: "/",
};
