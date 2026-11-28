"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getActionContext } from "@/features/profile/queries";
import { authedClient } from "@/lib/auth";
import { type ActionResult, fail, formToObject, handleError, ok, zClientId, zDate, zNum, zodFail } from "@/lib/actions";
import { addDays } from "@/lib/dates";

const refresh = () => revalidatePath("/", "layout");
const id = z.uuid();

/** Spaced-repetition intervals (days) per step; after the last step a word is mastered. */
const INTERVALS = [1, 3, 7, 14, 30, 90];

const sessionSchema = z.object({
  client_id: zClientId,
  day: zDate,
  minutes: zNum(1, 1440, "Entre 1 y 1440 min").pipe(z.number().int("Minutos enteros")),
  activity: z.enum(["listening", "speaking", "reading", "writing", "vocabulary", "grammar", "class", "app", "other"]),
  note: z.string().max(1000).optional(),
});

export async function logEnglishSession(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = sessionSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFail(parsed.error);
  const v = parsed.data;
  try {
    const { user, supabase, today } = await getActionContext();
    if (v.day > today) return fail("No puedes registrar práctica futura.", { day: "Fecha futura" });
    const { error } = await supabase
      .from("english_sessions")
      .upsert({ user_id: user.id, client_id: v.client_id, practiced_on: v.day, minutes: v.minutes, activity: v.activity, note: v.note ?? null }, { onConflict: "user_id,client_id", ignoreDuplicates: true });
    if (error) throw error;
    refresh();
    return ok(`${v.minutes} min de inglés guardados`);
  } catch (e) {
    return handleError(e);
  }
}

const vocabSchema = z.object({
  id: id.optional(),
  term: z.string().trim().min(1, "Escribe la palabra").max(120),
  meaning: z.string().max(500).optional(),
  example: z.string().max(500).optional(),
});

export async function saveVocab(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = vocabSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFail(parsed.error);
  const { id: vid, ...v } = parsed.data;
  try {
    const { user, supabase, today } = await getActionContext();
    const row = { term: v.term, meaning: v.meaning ?? null, example: v.example ?? null };
    const res = vid
      ? await supabase.from("english_vocab").update(row).eq("id", vid)
      : await supabase.from("english_vocab").insert({ ...row, user_id: user.id, next_review_on: addDays(today, 1), review_step: 0 });
    if (res.error?.code === "23505") return fail("Esa palabra ya está en tu vocabulario.", { term: "Duplicada" });
    if (res.error) throw res.error;
    refresh();
    return ok(vid ? "Palabra actualizada" : `«${v.term}» añadida · primer repaso mañana`);
  } catch (e) {
    return handleError(e);
  }
}

/** Review result: knew → next interval; didn't → back to the first step. */
export async function reviewVocab(vocabId: string, knew: boolean): Promise<ActionResult> {
  if (!id.safeParse(vocabId).success) return fail("Solicitud no válida");
  try {
    const { supabase, today } = await getActionContext();
    const { data: w } = await supabase.from("english_vocab").select("review_step").eq("id", vocabId).maybeSingle();
    if (!w) return fail("La palabra ya no existe.");
    const step = knew ? w.review_step + 1 : 0;
    const mastered = step >= INTERVALS.length;
    const { error } = await supabase
      .from("english_vocab")
      .update({ review_step: Math.min(step, 10), mastered, next_review_on: mastered ? null : addDays(today, INTERVALS[step]) })
      .eq("id", vocabId);
    if (error) throw error;
    refresh();
    return ok(mastered ? "¡Palabra dominada!" : knew ? `Próximo repaso en ${INTERVALS[step]} ${INTERVALS[step] === 1 ? "día" : "días"}` : "La repasarás mañana");
  } catch (e) {
    return handleError(e);
  }
}

export async function setMastered(vocabId: string, mastered: boolean): Promise<ActionResult> {
  if (!id.safeParse(vocabId).success) return fail("Solicitud no válida");
  try {
    const { supabase, today } = await getActionContext();
    const { error } = await supabase
      .from("english_vocab")
      .update(mastered ? { mastered: true, next_review_on: null } : { mastered: false, review_step: 0, next_review_on: addDays(today, 1) })
      .eq("id", vocabId);
    if (error) throw error;
    refresh();
    return ok(mastered ? "Marcada como dominada" : "Vuelve a la cola de repaso");
  } catch (e) {
    return handleError(e);
  }
}

const journalSchema = z.object({
  id: id.optional(),
  entry_on: zDate,
  title: z.string().max(160).optional(),
  body: z.string().trim().min(1, "Escribe algo").max(20000),
});

export async function saveJournal(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = journalSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFail(parsed.error);
  const { id: jid, ...v } = parsed.data;
  try {
    const { user, supabase } = await authedClient();
    const row = { entry_on: v.entry_on, title: v.title ?? null, body: v.body };
    const res = jid ? await supabase.from("english_journal").update(row).eq("id", jid) : await supabase.from("english_journal").insert({ ...row, user_id: user.id });
    if (res.error) throw res.error;
    refresh();
    return ok(jid ? "Entrada actualizada" : "Entrada guardada");
  } catch (e) {
    return handleError(e);
  }
}
