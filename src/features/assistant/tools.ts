import "server-only";
import { z } from "zod";
import type { ServerClient } from "@/lib/supabase/server";
import type { AITool } from "@/lib/ai/types";

/**
 * Read-only tools for the assistant. They run with the signed-in user's
 * Supabase client, so RLS guarantees they only ever see that user's rows.
 * No tool writes data.
 */

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const date = z.string().regex(ISO, "Formato AAAA-MM-DD");
const range = z
  .object({ desde: date, hasta: date })
  .refine((r) => r.desde <= r.hasta, "desde debe ser anterior a hasta")
  .refine((r) => (Date.parse(r.hasta) - Date.parse(r.desde)) / 86_400_000 <= 1100, "Máximo 3 años");
const rangeSchema = {
  type: "object",
  properties: {
    desde: { type: "string", description: "Fecha inicial AAAA-MM-DD (incluida)" },
    hasta: { type: "string", description: "Fecha final AAAA-MM-DD (incluida)" },
  },
  required: ["desde", "hasta"],
  additionalProperties: false,
};
const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));

export function buildAssistantTools(supabase: ServerClient, today: string, opts: { business?: boolean } = {}): AITool[] {
  const tools: AITool<never>[] = [];
  const add = <I,>(t: AITool<I>) => tools.push(t as unknown as AITool<never>);

  add({
    name: "resumen_dia",
    label: "Consultando el resumen del día",
    description:
      "Resumen de UN día: calorías y macros consumidos frente a objetivos, agua, pasos, sueño, último peso, entrenos (día/semana/mes), finanzas del mes, tareas, hábitos, objetivos activos y negocio del mes. Úsalo para preguntas sobre 'hoy' o un día concreto (p. ej. '¿cuánta proteína me falta?').",
    inputSchema: { type: "object", properties: { fecha: { type: "string", description: "AAAA-MM-DD; por defecto hoy" } }, additionalProperties: false },
    parse: z.object({ fecha: date.optional() }),
    run: async ({ fecha }) => {
      const { data, error } = await supabase.rpc("get_overview", { p_day: fecha ?? today });
      if (error) throw error;
      return data;
    },
  });

  add({
    name: "estadisticas_periodo",
    label: "Calculando estadísticas del periodo",
    description:
      "Totales y medias de un periodo en todos los módulos: nutrición (medias por día registrado), entrenamiento, pasos, peso (primero/último/cambio), sueño, agua, finanzas (ingresos, gastos, ahorro, categorías principales), negocio (facturación neta, beneficio bruto y neto, publicidad), tareas, hábitos e inglés. Úsalo para preguntas de semana, mes, año o comparaciones (llámalo dos veces para comparar).",
    inputSchema: rangeSchema,
    parse: range,
    run: async ({ desde, hasta }) => {
      const { data, error } = await supabase.rpc("get_period_stats", { p_from: desde, p_to: hasta });
      if (error) throw error;
      return data;
    },
  });

  add({
    name: "registros_comida",
    label: "Leyendo tus comidas",
    description: "Alimentos registrados día a día (nombre, comida, gramos, crudo/cocinado, kcal y macros) en un rango de fechas (máx. 31 días).",
    inputSchema: rangeSchema,
    parse: range.refine((r) => (Date.parse(r.hasta) - Date.parse(r.desde)) / 86_400_000 <= 31, "Máximo 31 días"),
    run: async ({ desde, hasta }) => {
      const { data } = await supabase
        .from("food_entries")
        .select("eaten_on, meal, name, grams, state, kcal, protein_g, carbs_g, fat_g")
        .gte("eaten_on", desde).lte("eaten_on", hasta).order("eaten_on").limit(400);
      return { registros: data ?? [], total: data?.length ?? 0 };
    },
  });

  add({
    name: "historial_peso",
    label: "Leyendo tu peso",
    description: "Pesajes (kg, % grasa) y medidas corporales en un rango, con el peso objetivo y la altura del perfil.",
    inputSchema: rangeSchema,
    parse: range,
    run: async ({ desde, hasta }) => {
      const [w, m, t, p] = await Promise.all([
        supabase.from("body_weights").select("measured_on, weight_kg, body_fat_pct").gte("measured_on", desde).lte("measured_on", hasta).order("measured_on"),
        supabase.from("body_measurements").select("*").gte("measured_on", desde).lte("measured_on", hasta).order("measured_on"),
        supabase.from("user_targets").select("target_weight_kg").maybeSingle(),
        supabase.from("profiles").select("height_cm").maybeSingle(),
      ]);
      return {
        pesajes: w.data ?? [],
        medidas: (m.data ?? []).map((row) => {
          const r: Record<string, unknown> = { ...row };
          for (const k of ["id", "user_id", "created_at", "updated_at", "client_id"]) delete r[k];
          return r;
        }),
        peso_objetivo_kg: num(t.data?.target_weight_kg),
        altura_cm: num(p.data?.height_cm),
      };
    },
  });

  add({
    name: "entrenamientos",
    label: "Revisando tus entrenamientos",
    description: "Entrenamientos de un rango con ejercicios y series (peso × reps, tipo). Opcionalmente filtra por nombre de ejercicio para ver su progresión y récords.",
    inputSchema: { ...rangeSchema, properties: { ...rangeSchema.properties, ejercicio: { type: "string", description: "Nombre (o parte) del ejercicio, p. ej. 'press banca'" } } },
    parse: z.object({ desde: date, hasta: date, ejercicio: z.string().max(80).optional() }).refine((r) => r.desde <= r.hasta),
    run: async ({ desde, hasta, ejercicio }) => {
      const { data: workouts } = await supabase
        .from("workouts")
        .select("id, name, performed_on, status, duration_min, workout_sets(set_number, set_type, weight_kg, reps, rpe, exercises(name))")
        .gte("performed_on", desde).lte("performed_on", hasta).order("performed_on").limit(120);
      const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
      const out = (workouts ?? []).map((w) => ({
        fecha: w.performed_on, nombre: w.name, estado: w.status, duracion_min: w.duration_min,
        series: w.workout_sets
          .filter((s) => !ejercicio || norm(s.exercises?.name ?? "").includes(norm(ejercicio)))
          .map((s) => ({ ejercicio: s.exercises?.name, n: s.set_number, tipo: s.set_type, kg: num(s.weight_kg), reps: s.reps, rpe: num(s.rpe) })),
      })).filter((w) => !ejercicio || w.series.length > 0);
      let records = null;
      if (ejercicio) {
        const { data: ex } = await supabase.from("exercises").select("id, name").ilike("name", `%${ejercicio.replace(/[\\%_]/g, (c) => `\\${c}`)}%`).limit(5);
        const ids = (ex ?? []).map((e) => e.id);
        const { data: prs } = ids.length ? await supabase.from("v_exercise_prs").select("exercise_id, max_weight_kg, best_e1rm_kg, sessions, last_performed_on").in("exercise_id", ids) : { data: [] };
        records = (prs ?? []).map((p) => ({ ejercicio: ex?.find((e) => e.id === p.exercise_id)?.name, peso_max_kg: num(p.max_weight_kg), e1rm_kg: num(p.best_e1rm_kg), sesiones: p.sessions, ultima: p.last_performed_on }));
      }
      return { entrenamientos: out, records_historicos: records };
    },
  });

  add({
    name: "finanzas",
    label: "Consultando tus finanzas",
    description: "Movimientos (ingresos/gastos) de un rango con categoría, totales por categoría y presupuesto mensual, saldo de huchas (Bali 2027, etc.) y suscripciones activas.",
    inputSchema: { ...rangeSchema, properties: { ...rangeSchema.properties, tipo: { type: "string", enum: ["income", "expense"] } } },
    parse: z.object({ desde: date, hasta: date, tipo: z.enum(["income", "expense"]).optional() }).refine((r) => r.desde <= r.hasta),
    run: async ({ desde, hasta, tipo }) => {
      let q = supabase.from("transactions").select("occurred_on, kind, amount, description, finance_categories(name, monthly_budget)").gte("occurred_on", desde).lte("occurred_on", hasta).order("occurred_on").limit(300);
      if (tipo) q = q.eq("kind", tipo);
      const [{ data: txns }, { data: pots }, { data: subs }] = await Promise.all([
        q,
        supabase.from("v_savings_balance").select("name, balance, target_amount, target_date"),
        supabase.from("subscriptions").select("name, amount, billing_cycle, next_charge_on").eq("active", true),
      ]);
      const byCat = new Map<string, { kind: string; total: number; presupuesto_mensual: number | null }>();
      for (const t of txns ?? []) {
        const k = `${t.kind}:${t.finance_categories?.name ?? "Sin categoría"}`;
        const cur = byCat.get(k) ?? { kind: t.kind, total: 0, presupuesto_mensual: num(t.finance_categories?.monthly_budget) };
        cur.total = Math.round((cur.total + Number(t.amount)) * 100) / 100;
        byCat.set(k, cur);
      }
      return {
        movimientos: (txns ?? []).map((t) => ({ fecha: t.occurred_on, tipo: t.kind, importe: Number(t.amount), concepto: t.description, categoria: t.finance_categories?.name ?? null })),
        por_categoria: [...byCat.entries()].map(([k, v]) => ({ categoria: k.split(":").slice(1).join(":"), ...v })),
        huchas: (pots ?? []).map((p) => ({ nombre: p.name, saldo: num(p.balance), objetivo: num(p.target_amount), fecha_objetivo: p.target_date })),
        suscripciones_activas: (subs ?? []).map((s) => ({ ...s, amount: Number(s.amount) })),
      };
    },
  });

  add({
    name: "negocio",
    label: "Analizando VSA Trends",
    description:
      "Negocio VSA Trends en un rango: facturación bruta/neta, reembolsos, coste de producto, envíos, comisiones, beneficio bruto, publicidad, otros gastos y beneficio neto; gasto e ingresos atribuidos por plataforma (Meta/TikTok); pedidos. Facturación NO es beneficio.",
    inputSchema: rangeSchema,
    parse: range,
    run: async ({ desde, hasta }) => {
      const [{ data: days }, { data: ads }, { data: orders }] = await Promise.all([
        supabase.from("v_biz_daily").select("*").gte("day", desde).lte("day", hasta),
        supabase.from("biz_ad_spend").select("platform, spend, purchases, attributed_revenue, clicks, impressions").gte("day", desde).lte("day", hasta),
        supabase.from("biz_orders").select("ordered_on, order_number, status, revenue, refunds").gte("ordered_on", desde).lte("ordered_on", hasta).order("ordered_on").limit(200),
      ]);
      const sum = (k: string) => Math.round((days ?? []).reduce((a, r) => a + Number((r as Record<string, unknown>)[k] ?? 0), 0) * 100) / 100;
      const plat = new Map<string, { gasto: number; ingresos_atribuidos: number; compras: number; clics: number; impresiones: number }>();
      for (const a of ads ?? []) {
        const p = plat.get(a.platform) ?? { gasto: 0, ingresos_atribuidos: 0, compras: 0, clics: 0, impresiones: 0 };
        p.gasto += Number(a.spend); p.ingresos_atribuidos += Number(a.attributed_revenue ?? 0); p.compras += a.purchases ?? 0; p.clics += a.clicks ?? 0; p.impresiones += a.impressions ?? 0;
        plat.set(a.platform, p);
      }
      return {
        totales: {
          pedidos: sum("orders"), facturacion_bruta: sum("revenue"), reembolsos: sum("refunds"), facturacion_neta: sum("net_revenue"),
          coste_producto: sum("cogs"), envios: sum("shipping"), comisiones: sum("fees"), beneficio_bruto: sum("gross_profit"),
          publicidad: sum("ad_spend"), otros_gastos: sum("other_expenses"), beneficio_neto: sum("net_profit"),
        },
        publicidad_por_plataforma: Object.fromEntries(plat),
        pedidos: orders ?? [],
      };
    },
  });

  add({
    name: "productividad",
    label: "Revisando tareas, hábitos y objetivos",
    description: "Objetivos (activos, vencidos y cerrados) con su progreso real, tareas pendientes y completadas recientemente, y hábitos con sus registros de los últimos 30 días.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    parse: z.object({}).strict(),
    run: async () => {
      const since = new Date(Date.parse(today) - 30 * 86_400_000).toISOString().slice(0, 10);
      const [g, t, d, h, l] = await Promise.all([
        supabase.from("v_goals").select("title, period, period_start, period_end, target_value, unit, status, metric, progress").order("period_end"),
        supabase.from("tasks").select("title, due_on, priority").eq("status", "todo").order("due_on", { nullsFirst: false }).limit(50),
        supabase.from("tasks").select("title, completed_at").eq("status", "done").order("completed_at", { ascending: false }).limit(20),
        supabase.from("habits").select("id, name, frequency, target_count, days_of_week").eq("archived", false),
        supabase.from("habit_logs").select("habit_id, day, count").gte("day", since),
      ]);
      return {
        objetivos: g.data ?? [],
        tareas_pendientes: t.data ?? [],
        tareas_completadas_recientes: d.data ?? [],
        habitos: (h.data ?? []).map((x) => ({
          nombre: x.name, frecuencia: x.frequency, veces_objetivo: x.target_count, dias_semana: x.days_of_week,
          registros_30d: (l.data ?? []).filter((r) => r.habit_id === x.id).map((r) => ({ dia: r.day, veces: r.count })),
        })),
      };
    },
  });

  add({
    name: "ingles",
    label: "Revisando tu inglés",
    description: "Sesiones de práctica de inglés (minutos y tipo) de un rango, objetivo semanal de minutos y estado del vocabulario (total, dominadas, pendientes de repaso hoy).",
    inputSchema: rangeSchema,
    parse: range,
    run: async ({ desde, hasta }) => {
      const [s, t, v] = await Promise.all([
        supabase.from("english_sessions").select("practiced_on, minutes, activity, note").gte("practiced_on", desde).lte("practiced_on", hasta).order("practiced_on"),
        supabase.from("user_targets").select("english_minutes_week").maybeSingle(),
        supabase.from("english_vocab").select("mastered, next_review_on"),
      ]);
      const vocab = v.data ?? [];
      return {
        sesiones: s.data ?? [],
        objetivo_minutos_semana: t.data?.english_minutes_week ?? null,
        vocabulario: { total: vocab.length, dominadas: vocab.filter((x) => x.mastered).length, pendientes_hoy: vocab.filter((x) => !x.mastered && x.next_review_on && x.next_review_on <= today).length },
      };
    },
  });

  add({
    name: "descanso_y_actividad",
    label: "Revisando sueño y actividad",
    description: "Noches de sueño (duración, calidad, horas), agua por día, pasos/actividad diaria, sesiones de cardio y tomas de suplementos en un rango (máx. 92 días).",
    inputSchema: rangeSchema,
    parse: range.refine((r) => (Date.parse(r.hasta) - Date.parse(r.desde)) / 86_400_000 <= 92, "Máximo 92 días"),
    run: async ({ desde, hasta }) => {
      const [s, w, a, c, sp, sl] = await Promise.all([
        supabase.from("sleep_logs").select("night_of, duration_min, quality, bed_at, wake_at").gte("night_of", desde).lte("night_of", hasta).order("night_of"),
        supabase.from("water_logs").select("day, amount_ml").gte("day", desde).lte("day", hasta),
        supabase.from("activity_days").select("day, steps, distance_km, active_kcal, active_minutes").gte("day", desde).lte("day", hasta).order("day"),
        supabase.from("cardio_sessions").select("day, kind, duration_min, distance_km, kcal, avg_hr, max_hr").gte("day", desde).lte("day", hasta).order("day"),
        supabase.from("supplements").select("id, name, default_amount, unit, active"),
        supabase.from("supplement_logs").select("supplement_id, day, amount, unit").gte("day", desde).lte("day", hasta).order("day"),
      ]);
      const water = new Map<string, number>();
      for (const x of w.data ?? []) water.set(x.day, (water.get(x.day) ?? 0) + x.amount_ml);
      const supName = new Map((sp.data ?? []).map((x) => [x.id, x.name]));
      return {
        sueno: s.data ?? [], agua_ml_por_dia: Object.fromEntries(water), actividad: a.data ?? [], cardio: c.data ?? [],
        suplementos_activos: (sp.data ?? []).filter((x) => x.active).map((x) => ({ nombre: x.name, dosis: Number(x.default_amount), unidad: x.unit })),
        tomas_suplementos: (sl.data ?? []).map((l) => ({ dia: l.day, suplemento: supName.get(l.supplement_id), cantidad: Number(l.amount), unidad: l.unit })),
      };
    },
  });

  const enabled = opts.business === false ? tools.filter((t) => t.name !== "negocio") : tools;
  return enabled as unknown as AITool[];
}
