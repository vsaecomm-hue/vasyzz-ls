"use server";

import { z } from "zod";
import { authedClient } from "@/lib/auth";

export type SearchHit = { id: string; group: string; title: string; subtitle?: string; href: string };

const NAV: { title: string; href: string; keywords: string }[] = [
  { title: "Overview", href: "/", keywords: "inicio home resumen dashboard overview" },
  { title: "Health · Nutrición y salud", href: "/health", keywords: "salud health nutricion comida calorias agua peso" },
  { title: "Gym · Entrenamientos", href: "/gym", keywords: "gym entrenamiento rutina ejercicio pesas" },
  { title: "Finance · Finanzas", href: "/finance", keywords: "finanzas dinero gastos ingresos ahorro bali" },
  { title: "Progress · Tareas y objetivos", href: "/progress", keywords: "progreso tareas objetivos habitos" },
  { title: "Ajustes", href: "/settings", keywords: "ajustes configuracion perfil objetivos settings exportar" },
  { title: "Más módulos", href: "/more", keywords: "mas menu modulos negocio ingles english business" },
];

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Searches the user's own records (RLS-scoped) + app sections. */
export async function globalSearch(query: string): Promise<SearchHit[]> {
  const q = z.string().trim().min(2).max(60).safeParse(query);
  if (!q.success) return [];
  const term = q.data;
  const { supabase } = await authedClient();
  // Escape LIKE wildcards so user input is matched literally.
  const like = `%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

  const [tasks, foods, txns, workouts] = await Promise.all([
    supabase.from("tasks").select("id, title, status, due_on").ilike("title", like).order("created_at", { ascending: false }).limit(5),
    supabase.from("food_entries").select("id, name, eaten_on, kcal").ilike("name", like).order("eaten_on", { ascending: false }).limit(5),
    supabase.from("transactions").select("id, description, amount, kind, occurred_on").ilike("description", like).order("occurred_on", { ascending: false }).limit(5),
    supabase.from("workouts").select("id, name, performed_on").ilike("name", like).order("performed_on", { ascending: false }).limit(5),
  ]);

  const hits: SearchHit[] = [];
  const nq = norm(term);
  for (const n of NAV) {
    if (norm(n.title).includes(nq) || n.keywords.includes(nq)) hits.push({ id: n.href, group: "Secciones", title: n.title, href: n.href });
  }
  for (const t of tasks.data ?? [])
    hits.push({ id: t.id, group: "Tareas", title: t.title, subtitle: t.status === "done" ? "Completada" : t.due_on ? `Vence ${t.due_on}` : "Pendiente", href: "/progress" });
  for (const f of foods.data ?? [])
    hits.push({ id: f.id, group: "Comidas", title: f.name, subtitle: `${f.eaten_on} · ${Math.round(Number(f.kcal))} kcal`, href: `/health?day=${f.eaten_on}` });
  for (const x of txns.data ?? [])
    hits.push({ id: x.id, group: "Finanzas", title: x.description ?? "Movimiento", subtitle: `${x.occurred_on} · ${x.kind === "expense" ? "−" : "+"}${Number(x.amount).toFixed(2)} €`, href: `/finance?month=${x.occurred_on.slice(0, 7)}` });
  for (const w of workouts.data ?? [])
    hits.push({ id: w.id, group: "Entrenamientos", title: w.name, subtitle: w.performed_on, href: "/gym" });
  return hits;
}
