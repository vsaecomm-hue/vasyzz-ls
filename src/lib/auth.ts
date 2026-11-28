import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type SessionUser = { id: string; email: string | null };

/**
 * Data Access Layer entry point. Verifies the JWT (getClaims validates the
 * signature) once per request and returns a narrow user object.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) return null;
  return { id: data.claims.sub, email: (data.claims.email as string | undefined) ?? null };
});

/** For pages: redirects to /login when there is no valid session. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
}

/**
 * For Server Actions / Route Handlers: they are reachable by direct POST,
 * so each one re-checks auth and gets a client bound to that user.
 */
export async function authedClient() {
  const user = await getSessionUser();
  if (!user) throw new UnauthorizedError();
  const supabase = await createClient();
  return { user, supabase };
}

export class UnauthorizedError extends Error {
  constructor() {
    super("No autorizado");
  }
}
