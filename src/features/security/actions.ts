"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient as createPlainClient } from "@supabase/supabase-js";
import { z } from "zod";
import { authedClient } from "@/lib/auth";
import { supabaseEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { type ActionResult, fail, ok } from "@/lib/actions";

const code = z.string().trim().regex(/^\d{6}$/, "El código tiene 6 dígitos");

function safeNext(next: unknown): string {
  const s = typeof next === "string" ? next : "";
  return s.startsWith("/") && !s.startsWith("//") && !s.startsWith("/\\") ? s : "/";
}

/** Step 1 of enabling 2FA: creates an (unverified) TOTP factor and returns its QR. */
export async function startTotpEnrollment(): Promise<ActionResult> {
  try {
    const { supabase } = await authedClient();
    const { data: factors } = await supabase.auth.mfa.listFactors();
    if (factors?.totp?.some((f) => f.status === "verified")) return fail("La verificación en dos pasos ya está activada.");
    // Remove half-finished enrollments so they never pile up.
    for (const f of factors?.all ?? []) if (f.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: f.id });
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: `VASYZZ LS ${new Date().toISOString().slice(0, 10)}` });
    if (error || !data) return fail("No se pudo iniciar la configuración de 2FA.");
    return ok("Escanea el código", { factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
  } catch {
    return fail("Tu sesión ha caducado. Vuelve a iniciar sesión.");
  }
}

/** Step 2: verifies the first code. The session is upgraded to aal2. */
export async function confirmTotpEnrollment(factorId: string, input: string): Promise<ActionResult> {
  const c = code.safeParse(input);
  if (!c.success || !z.uuid().safeParse(factorId).success) return fail("El código tiene 6 dígitos.");
  const { supabase } = await authedClient();
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: c.data });
  if (error) return fail("Código incorrecto o caducado. Prueba con el siguiente.");
  revalidatePath("/", "layout");
  return ok("Verificación en dos pasos activada");
}

export async function disableTotp(input: string): Promise<ActionResult> {
  const c = code.safeParse(input);
  if (!c.success) return fail("El código tiene 6 dígitos.");
  const { supabase } = await authedClient();
  const { data: factors } = await supabase.auth.mfa.listFactors();
  const totp = factors?.totp?.find((f) => f.status === "verified");
  if (!totp) return fail("La verificación en dos pasos no está activada.");
  const { error: vErr } = await supabase.auth.mfa.challengeAndVerify({ factorId: totp.id, code: c.data });
  if (vErr) return fail("Código incorrecto.");
  const { error } = await supabase.auth.mfa.unenroll({ factorId: totp.id });
  if (error) return fail("No se pudo desactivar. Inténtalo de nuevo.");
  await supabase.auth.refreshSession();
  revalidatePath("/", "layout");
  return ok("Verificación en dos pasos desactivada");
}

/** Login step 2 for accounts with 2FA. */
export async function verifyMfaLogin(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const c = code.safeParse(formData.get("code"));
  if (!c.success) return fail("Revisa el código.", { code: "El código tiene 6 dígitos" });
  const supabase = await createClient();
  const { data: factors, error: lErr } = await supabase.auth.mfa.listFactors();
  if (lErr) redirect("/login");
  const totp = factors?.totp?.find((f) => f.status === "verified");
  if (!totp) redirect(safeNext(formData.get("next")));
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: totp.id, code: c.data });
  if (error) return fail("Código incorrecto o caducado.", { code: "Código incorrecto" });
  redirect(safeNext(formData.get("next")));
}

/**
 * Permanently deletes the account and ALL its data (every table cascades from
 * auth.users) plus the progress photos in Storage. Requires typing ELIMINAR
 * and the current password.
 */
export async function deleteAccount(_: ActionResult, formData: FormData): Promise<ActionResult> {
  if (formData.get("confirm") !== "ELIMINAR") return fail("Escribe ELIMINAR para confirmar.", { confirm: "Escribe ELIMINAR en mayúsculas" });
  const password = String(formData.get("password") ?? "");
  if (!password) return fail("Introduce tu contraseña.", { password: "Obligatoria" });

  const admin = createAdminClient();
  if (!admin) return fail("El borrado de cuenta no está disponible: falta SUPABASE_SECRET_KEY en el servidor.");

  let user;
  try {
    ({ user } = await authedClient());
  } catch {
    return fail("Tu sesión ha caducado. Vuelve a iniciar sesión.");
  }
  if (!user.email) return fail("No se pudo verificar tu identidad.");

  // Re-authenticate with a throwaway client (does not touch the current session cookies).
  const { url, key } = supabaseEnv();
  const check = createPlainClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error: pwErr } = await check.auth.signInWithPassword({ email: user.email, password });
  if (pwErr) return fail("Contraseña incorrecta.", { password: "Contraseña incorrecta" });
  await check.auth.signOut({ scope: "local" }).catch(() => {});

  // Storage objects are not linked by foreign key: remove the photos first.
  const bucket = admin.storage.from("progress-photos");
  for (;;) {
    const { data: files } = await bucket.list(user.id, { limit: 100 });
    if (!files?.length) break;
    const { error } = await bucket.remove(files.map((f) => `${user.id}/${f.name}`));
    if (error) return fail("No se pudieron borrar tus fotos. No se ha eliminado nada más; inténtalo de nuevo.");
  }

  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) {
    console.error("[delete-account]", error.message);
    return fail("No se pudo eliminar la cuenta. Inténtalo de nuevo.");
  }
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" }).catch(() => {});
  redirect("/login?deleted=1");
}
