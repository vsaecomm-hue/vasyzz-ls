"use server";

import { z } from "zod";
import { authedClient } from "@/lib/auth";

export type SearchHit = { id: string; group: string; title: string; subtitle?: string; href: string };

const NAV: { title: string; href: string; keywords: string }[] = [
  { title: "Overview", href: "/", keywords: "inicio home resumen dashboard overview" },
  { title: "Health · Nutrición y salud", href: "/health", keywords: "salud health nutricion comida calorias agua peso" },
  { title: "Gym · Entrenamientos", href: "/gym", keywords: "gym entrenamiento rutina ejercicio pesas" },
  { title: "Finance · Finanzas", href: "/finance", keywords: "finanzas dinero gastos ingresos ahorro bali" },
  { title: "Progress · Tareas", href: "/progress", keywords: "progreso tareas pendientes" },
  { title: "Hábitos y rachas", href: "/progress/habits", keywords: "habitos rachas constancia" },
  { title: "Objetivos", href: "/progress/goals", keywords: "objetivos metas" },
  { title: "Calendario", href: "/progress/calendar", keywords: "calendario eventos agenda" },
  { title: "VSA Trends · Negocio", href: "/business", keywords: "negocio business vsa pedidos ventas publicidad meta tiktok rentabilidad beneficio" },
  { title: "English Tracker", href: "/english", keywords: "ingles english vocabulario diario practica" },
  { title: "Presupuestos", href: "/finance/budgets", keywords: "presupuestos categorias" },
  { title: "Suscripciones", href: "/finance/subscriptions", keywords: "suscripciones spotify shopify cobros" },
  { title: "Ahorro · Huchas", href: "/finance/savings", keywords: "ahorro huchas bali" },
  { title: "Cuerpo · Medidas y fotos", href: "/health/body", keywords: "cuerpo peso medidas fotos imc" },
  { title: "Rutinas de gym", href: "/gym/routines", keywords: "rutinas" },
  { title: "Ajustes", href: "/settings", keywords: "ajustes configuracion perfil objetivos settings exportar" },
  { title: "Más módulos", href: "/more", keywords: "mas menu modulos" },
];

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Searches the user's own records (RLS-scoped) + app sections. */
export async function globalSearch(query: string): Promise<SearchHit[]> {
  const q = z.string().trim().min(2).max(60).safeParse(query);
  if (!q.success) return [];
  const term = q.data;
  const { user, supabase } = await authedClient();
  const { data: prof } = await supabase.from("profiles").select("show_business").eq("user_id", user.id).maybeSingle();
  const business = prof?.show_business ?? false;
  // Escape LIKE wildcards so user input is matched literally.
  const like = `%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

  const [tasks, foods, txns, workouts, vocab, orders] = await Promise.all([
    supabase.from("tasks").select("id, title, status, due_on").ilike("title", like).order("created_at", { ascending: false }).limit(5),
    supabase.from("food_entries").select("id, name, eaten_on, kcal").ilike("name", like).order("eaten_on", { ascending: false }).limit(5),
    supabase.from("transactions").select("id, description, amount, kind, occurred_on").ilike("description", like).order("occurred_on", { ascending: false }).limit(5),
    supabase.from("workouts").select("id, name, performed_on").ilike("name", like).order("performed_on", { ascending: false }).limit(5),
    supabase.from("english_vocab").select("id, term, meaning").ilike("term", like).limit(5),
    business
      ? supabase.from("biz_orders").select("id, order_number, ordered_on, revenue").ilike("order_number", like).order("ordered_on", { ascending: false }).limit(5)
      : Promise.resolve({ data: [] as { id: string; order_number: string | null; ordered_on: string; revenue: number }[] }),
  ]);

  const hits: SearchHit[] = [];
  const nq = norm(term);
  for (const n of NAV) {
    if (!business && n.href === "/business") continue;
    if (norm(n.title).includes(nq) || n.keywords.includes(nq)) hits.push({ id: n.href, group: "Secciones", title: n.title, href: n.href });
  }
  for (const t of tasks.data ?? [])
    hits.push({ id: t.id, group: "Tareas", title: t.title, subtitle: t.status === "done" ? "Completada" : t.due_on ? `Vence ${t.due_on}` : "Pendiente", href: "/progress" });
  for (const f of foods.data ?? [])
    hits.push({ id: f.id, group: "Comidas", title: f.name, subtitle: `${f.eaten_on} · ${Math.round(Number(f.kcal))} kcal`, href: `/health?day=${f.eaten_on}` });
  for (const x of txns.data ?? [])
    hits.push({ id: x.id, group: "Finanzas", title: x.description ?? "Movimiento", subtitle: `${x.occurred_on} · ${x.kind === "expense" ? "−" : "+"}${Number(x.amount).toFixed(2)} €`, href: `/finance/movements?month=${x.occurred_on.slice(0, 7)}` });
  for (const w of workouts.data ?? [])
    hits.push({ id: w.id, group: "Entrenamientos", title: w.name, subtitle: w.performed_on, href: `/gym/workouts/${w.id}` });
  for (const v of vocab.data ?? []) hits.push({ id: v.id, group: "Vocabulario", title: v.term, subtitle: v.meaning ?? undefined, href: "/english/vocab" });
  for (const o of orders.data ?? [])
    hits.push({ id: o.id, group: "Pedidos", title: o.order_number ?? "Pedido", subtitle: `${o.ordered_on} · ${Number(o.revenue).toFixed(2)} €`, href: `/business/orders?month=${o.ordered_on.slice(0, 7)}` });
  return hits;
}
