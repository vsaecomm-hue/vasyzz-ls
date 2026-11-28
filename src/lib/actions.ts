import "server-only";
import { z } from "zod";
import { UnauthorizedError } from "@/lib/auth";

/** Uniform result returned by every Server Action (consumed by useActionState). */
export type ActionResult =
  | { ok: true; message: string; at: number; data?: Record<string, unknown> }
  | { ok: false; message: string; fieldErrors?: Record<string, string>; at: number }
  | null;

export const ok = (message: string, data?: Record<string, unknown>): ActionResult => ({ ok: true, message, at: Date.now(), data });

export const fail = (message: string, fieldErrors?: Record<string, string>): ActionResult => ({
  ok: false,
  message,
  fieldErrors,
  at: Date.now(),
});

/** FormData → plain object; empty strings become undefined so optional fields validate. */
export function formToObject(formData: FormData): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {};
  for (const [k, v] of formData.entries()) {
    if (typeof v !== "string") continue;
    const t = v.trim();
    out[k] = t === "" ? undefined : t;
  }
  return out;
}

export function zodFail(error: z.ZodError): ActionResult {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return fail("Revisa los campos marcados.", fieldErrors);
}

/** Maps DB / auth errors to clear messages without leaking internals. */
export function handleError(error: unknown): ActionResult {
  if (error instanceof UnauthorizedError) return fail("Tu sesión ha caducado. Vuelve a iniciar sesión.");
  const e = error as { code?: string; message?: string } | null;
  if (e?.code === "23505") return fail("Ese registro ya existe.");
  if (e?.code === "23514") return fail("Algún valor está fuera de rango.");
  if (e?.code === "42501") return fail("No tienes permiso para esta operación.");
  console.error("[action]", e?.code, e?.message ?? error);
  return fail("No se pudo guardar. Inténtalo de nuevo.");
}

// ---- Reusable zod field schemas (accept "12,5" as 12.5) -------------------
const decimal = z
  .string()
  .transform((s) => s.replace(",", "."))
  .pipe(z.coerce.number({ error: "Número no válido" }));

export const zNum = (min: number, max: number, msg = "Valor fuera de rango") =>
  decimal.pipe(z.number().min(min, msg).max(max, msg));

// `.optional()` (not a union with undefined) so a field that is absent from the
// form — not just empty — is also accepted.
export const zOptNum = (min: number, max: number, msg = "Valor fuera de rango") => zNum(min, max, msg).optional();

export const zDate = z.iso.date({ error: "Fecha no válida" });
export const zClientId = z.uuid({ error: "Solicitud no válida" });
