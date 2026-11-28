"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { type ActionResult, fail, ok, zodFail } from "@/lib/actions";

const credentials = z.object({
  email: z.email({ error: "Email no válido" }).max(254).transform((s) => s.toLowerCase()),
  password: z.string().min(8, "Mínimo 8 caracteres").max(72),
});

/** Only allow same-origin relative redirects (prevents open redirects). */
function safeNext(next: FormDataEntryValue | null): string {
  const s = typeof next === "string" ? next : "";
  return s.startsWith("/") && !s.startsWith("//") && !s.startsWith("/\\") ? s : "/";
}

export async function signIn(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = credentials.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) return zodFail(parsed.error);
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    if (error.code === "email_not_confirmed") return fail("Confirma tu email antes de entrar (revisa tu bandeja).");
    // Same message for wrong email or password: avoids account enumeration.
    return fail("Email o contraseña incorrectos.");
  }
  const next = safeNext(formData.get("next"));
  // Accounts with 2FA: the password only gives an aal1 session; ask for the code.
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.currentLevel === "aal1" && aal.nextLevel === "aal2") {
    redirect(next === "/" ? "/login/mfa" : `/login/mfa?next=${encodeURIComponent(next)}`);
  }
  redirect(next);
}

const signUpSchema = credentials.extend({
  display_name: z.string().trim().min(1, "¿Cómo te llamas?").max(60),
});

export async function signUp(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = signUpSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    display_name: formData.get("display_name"),
  });
  if (!parsed.success) return zodFail(parsed.error);

  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? (await headers()).get("origin") ?? "";
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { display_name: parsed.data.display_name },
      emailRedirectTo: `${origin}/auth/confirm`,
    },
  });
  if (error) {
    if (error.code === "weak_password") return fail("Contraseña demasiado débil.", { password: "Usa una más larga o variada" });
    if (error.code === "signup_disabled") return fail("El registro está cerrado: esta es una app privada.");
    if (error.status === 500 || error.code === "unexpected_failure") {
      // The DB allowlist trigger rejects emails that are not authorised.
      return fail("Este email no está autorizado para registrarse en VASYZZ LS.");
    }
    return fail("No se pudo crear la cuenta. Inténtalo de nuevo.");
  }
  if (data.session) redirect("/");
  return ok("Cuenta creada. Revisa tu email para confirmarla y después inicia sesión.");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
