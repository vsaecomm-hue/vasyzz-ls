export const CARDIO_KINDS = ["walk", "run", "bike", "swim", "elliptical", "rowing", "stairs", "hiit", "other"] as const;
export type CardioKind = (typeof CARDIO_KINDS)[number];
export const CARDIO_LABEL: Record<CardioKind, string> = {
  walk: "Caminar", run: "Correr", bike: "Bici", swim: "Nadar", elliptical: "Elíptica",
  rowing: "Remo", stairs: "Escaleras", hiit: "HIIT", other: "Otro",
};
