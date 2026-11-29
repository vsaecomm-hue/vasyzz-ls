// Turns get_period_stats() JSON into labelled rows. Shared by the Stats page,
// the printable report and the CSV export so all three always agree.

export type PeriodStats = {
  from: string; to: string; days: number;
  nutrition: { days_logged: number; avg_kcal: number | null; avg_protein_g: number | null; avg_carbs_g: number | null; avg_fat_g: number | null; total_kcal: number };
  training: { workouts: number; training_days: number; work_sets: number; volume_kg: number; cardio_minutes: number; cardio_km: number };
  activity: { days_with_steps: number; avg_steps: number | null; total_steps: number; total_km: number };
  weight: { weigh_ins: number; first_kg: number | null; last_kg: number | null; first_on: string | null; last_on: string | null; change_kg: number | null; avg_kg: number | null };
  sleep: { nights: number; avg_minutes: number | null; avg_quality: number | null };
  water: { days_logged: number; avg_ml: number | null };
  finance: { income: number; expense: number; savings_net: number; top_expense_categories: { category: string; amount: number }[] };
  business: { orders: number; net_revenue: number; gross_profit: number; ad_spend: number; other_expenses: number; net_profit: number };
  productivity: { tasks_done: number; tasks_created: number; habit_checkins: number; goals_completed: number };
  english: { minutes: number; sessions: number; days: number; new_words: number };
};

export type Fmt = "int" | "dec1" | "dec2" | "money" | "min" | "kcal" | "g" | "kg";
export type MetricRow = { key: string; label: string; now: number | null; prev: number | null; fmt: Fmt; note?: string };
export type MetricSection = { key: string; title: string; href: string; rows: MetricRow[]; empty: boolean };

const n = (v: unknown): number | null => (v === null || v === undefined || v === "" ? null : Number(v));

export function buildSections(s: PeriodStats, p: PeriodStats, opts: { business?: boolean } = {}): MetricSection[] {
  const row = (key: string, label: string, now: unknown, prev: unknown, fmt: Fmt, note?: string): MetricRow => ({ key, label, now: n(now), prev: n(prev), fmt, note });
  const sections: Omit<MetricSection, "empty">[] = [
    {
      key: "nutrition", title: "Nutrición", href: "/health/stats",
      rows: [
        row("days_logged", "Días con comidas registradas", s.nutrition.days_logged, p.nutrition.days_logged, "int"),
        row("avg_kcal", "Calorías medias", s.nutrition.avg_kcal, p.nutrition.avg_kcal, "kcal", "por día registrado"),
        row("avg_protein", "Proteína media", s.nutrition.avg_protein_g, p.nutrition.avg_protein_g, "g", "por día registrado"),
        row("avg_carbs", "Carbohidratos medios", s.nutrition.avg_carbs_g, p.nutrition.avg_carbs_g, "g"),
        row("avg_fat", "Grasas medias", s.nutrition.avg_fat_g, p.nutrition.avg_fat_g, "g"),
      ],
    },
    {
      key: "training", title: "Entrenamiento", href: "/gym",
      rows: [
        row("workouts", "Entrenamientos", s.training.workouts, p.training.workouts, "int"),
        row("work_sets", "Series efectivas", s.training.work_sets, p.training.work_sets, "int"),
        row("volume", "Volumen total", s.training.volume_kg, p.training.volume_kg, "kg"),
        row("cardio", "Cardio", s.training.cardio_minutes, p.training.cardio_minutes, "min"),
      ],
    },
    {
      key: "activity", title: "Actividad", href: "/health/activity",
      rows: [
        row("avg_steps", "Pasos medios", s.activity.avg_steps, p.activity.avg_steps, "int", `${s.activity.days_with_steps} días con registro`),
        row("total_km", "Distancia (pasos)", s.activity.total_km, p.activity.total_km, "dec1", "km"),
      ],
    },
    {
      key: "weight", title: "Peso", href: "/health/body",
      rows: [
        row("last", "Último peso", s.weight.last_kg, p.weight.last_kg, "kg"),
        row("avg", "Peso medio", s.weight.avg_kg, p.weight.avg_kg, "kg"),
        row("change", "Cambio en el periodo", s.weight.change_kg, p.weight.change_kg, "kg", `${s.weight.weigh_ins} pesajes`),
      ],
    },
    {
      key: "sleep", title: "Descanso", href: "/health",
      rows: [
        row("sleep", "Sueño medio", s.sleep.avg_minutes, p.sleep.avg_minutes, "min", `${s.sleep.nights} noches`),
        row("quality", "Calidad media", s.sleep.avg_quality, p.sleep.avg_quality, "dec1", "sobre 5"),
        row("water", "Agua media", s.water.avg_ml, p.water.avg_ml, "int", "ml por día registrado"),
      ],
    },
    {
      key: "finance", title: "Finanzas", href: "/finance",
      rows: [
        row("income", "Ingresos", s.finance.income, p.finance.income, "money"),
        row("expense", "Gastos", s.finance.expense, p.finance.expense, "money"),
        row("balance", "Balance", Number(s.finance.income) - Number(s.finance.expense), Number(p.finance.income) - Number(p.finance.expense), "money"),
        row("savings", "Ahorro a huchas", s.finance.savings_net, p.finance.savings_net, "money"),
      ],
    },
    {
      key: "business", title: "VSA Trends", href: "/business",
      rows: [
        row("orders", "Pedidos", s.business.orders, p.business.orders, "int"),
        row("revenue", "Facturación neta", s.business.net_revenue, p.business.net_revenue, "money"),
        row("gross", "Beneficio bruto", s.business.gross_profit, p.business.gross_profit, "money"),
        row("ads", "Publicidad", s.business.ad_spend, p.business.ad_spend, "money"),
        row("net", "Beneficio neto", s.business.net_profit, p.business.net_profit, "money"),
      ],
    },
    {
      key: "productivity", title: "Productividad y hábitos", href: "/progress",
      rows: [
        row("tasks_done", "Tareas completadas", s.productivity.tasks_done, p.productivity.tasks_done, "int"),
        row("habit_checkins", "Hábitos marcados", s.productivity.habit_checkins, p.productivity.habit_checkins, "int"),
        row("goals_completed", "Objetivos cumplidos", s.productivity.goals_completed, p.productivity.goals_completed, "int"),
      ],
    },
    {
      key: "english", title: "Inglés", href: "/english",
      rows: [
        row("minutes", "Minutos practicados", s.english.minutes, p.english.minutes, "int"),
        row("days", "Días con práctica", s.english.days, p.english.days, "int"),
        row("new_words", "Palabras nuevas", s.english.new_words, p.english.new_words, "int"),
      ],
    },
  ];
  // A section is "empty" when neither period has any data in it.
  return sections.filter((sec) => sec.key !== "business" || opts.business !== false).map((sec) => ({ ...sec, empty: sec.rows.every((r) => (r.now ?? 0) === 0 && (r.prev ?? 0) === 0) }));
}

export function formatMetric(v: number | null, fmt: Fmt, currency = "EUR"): string {
  if (v === null || Number.isNaN(v)) return "—";
  const nf = (o: Intl.NumberFormatOptions) => new Intl.NumberFormat("es-ES", { useGrouping: "always", ...o }).format(v);
  switch (fmt) {
    case "money": return nf({ style: "currency", currency, maximumFractionDigits: 2, minimumFractionDigits: 2 });
    case "kcal": return `${nf({ maximumFractionDigits: 0 })} kcal`;
    case "g": return `${nf({ maximumFractionDigits: 1 })} g`;
    case "kg": return `${nf({ maximumFractionDigits: 2 })} kg`;
    case "min": { const h = Math.floor(v / 60); const m = Math.round(v % 60); return h ? `${h} h${m ? ` ${m} min` : ""}` : `${m} min`; }
    case "dec1": return nf({ maximumFractionDigits: 1 });
    case "dec2": return nf({ maximumFractionDigits: 2 });
    default: return nf({ maximumFractionDigits: 0 });
  }
}
