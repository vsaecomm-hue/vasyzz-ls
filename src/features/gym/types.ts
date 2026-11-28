export const MUSCLES = [
  "chest", "back", "shoulders", "biceps", "triceps", "forearms", "quads", "hamstrings", "glutes", "calves", "abs", "full_body", "cardio", "other",
] as const;
export type Muscle = (typeof MUSCLES)[number];
export const MUSCLE_LABEL: Record<Muscle, string> = {
  chest: "Pecho", back: "Espalda", shoulders: "Hombros", biceps: "Bíceps", triceps: "Tríceps", forearms: "Antebrazos",
  quads: "Cuádriceps", hamstrings: "Femoral", glutes: "Glúteos", calves: "Gemelos", abs: "Abdomen", full_body: "Cuerpo completo",
  cardio: "Cardio", other: "Otro",
};

export const EQUIPMENT = ["barbell", "dumbbell", "machine", "cable", "bodyweight", "kettlebell", "band", "smith", "other"] as const;
export const EQUIPMENT_LABEL: Record<(typeof EQUIPMENT)[number], string> = {
  barbell: "Barra", dumbbell: "Mancuernas", machine: "Máquina", cable: "Polea", bodyweight: "Peso corporal",
  kettlebell: "Kettlebell", band: "Banda", smith: "Multipower", other: "Otro",
};

export const SET_TYPE_LABEL = { warmup: "Calent.", normal: "Normal", dropset: "Drop", failure: "Fallo" } as const;
export type SetType = keyof typeof SET_TYPE_LABEL;

/** Epley estimated 1RM. Only meaningful for 1–12 reps; null otherwise. */
export function e1rm(weight: number, reps: number): number | null {
  if (!(weight > 0) || reps < 1 || reps > 12) return null;
  return Math.round(weight * (1 + reps / 30) * 10) / 10;
}
