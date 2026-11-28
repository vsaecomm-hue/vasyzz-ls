export const GOAL_METRICS = ["workouts", "english_minutes", "savings", "steps_total", "tasks_done", "cardio_minutes"] as const;
export type GoalMetric = (typeof GOAL_METRICS)[number];
export const METRIC_LABEL: Record<GoalMetric | "manual", string> = {
  manual: "Manual (lo actualizo yo)",
  workouts: "Entrenos completados (Gym)",
  english_minutes: "Minutos de inglés (English)",
  savings: "Euros ahorrados en huchas (Finance)",
  steps_total: "Pasos totales (Actividad)",
  tasks_done: "Tareas completadas",
  cardio_minutes: "Minutos de cardio (Actividad)",
};
export const PERIOD_LABEL: Record<string, string> = { daily: "Hoy", weekly: "Esta semana", monthly: "Este mes", yearly: "Este año", custom: "Personalizado" };
