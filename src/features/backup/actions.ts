"use server";

import { createHash, randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { authedClient } from "@/lib/auth";
import { type ActionResult, fail, handleError, ok } from "@/lib/actions";

/** Creates a personal token for the Apple Health Shortcut. Shown once; only its hash is stored. */
export async function createIngestToken(name: string): Promise<ActionResult> {
  const n = z.string().trim().min(1).max(60).safeParse(name || "iPhone");
  if (!n.success) return fail("Nombre no válido");
  try {
    const { user, supabase } = await authedClient();
    const { count } = await supabase.from("ingest_tokens").select("id", { count: "exact", head: true });
    if ((count ?? 0) >= 5) return fail("Máximo 5 tokens. Revoca alguno antes de crear otro.");
    const token = `vls_${randomBytes(32).toString("base64url")}`;
    const hash = createHash("sha256").update(token, "utf8").digest("hex");
    const { error } = await supabase.from("ingest_tokens").insert({ user_id: user.id, name: n.data, token_hash: `\\x${hash}`, prefix: token.slice(0, 10) });
    if (error) throw error;
    revalidatePath("/settings/data");
    return ok("Token creado. Cópialo ahora: no se volverá a mostrar.", { token });
  } catch (e) {
    return handleError(e);
  }
}
