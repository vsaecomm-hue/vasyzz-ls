// Shared (server + client) list of body measurements, in display order.
export const MEASURE_FIELDS: { name: string; label: string }[] = [
  { name: "waist_cm", label: "Cintura" }, { name: "chest_cm", label: "Pecho" }, { name: "hips_cm", label: "Cadera" },
  { name: "shoulders_cm", label: "Hombros" }, { name: "neck_cm", label: "Cuello" }, { name: "arm_l_cm", label: "Brazo izq." },
  { name: "arm_r_cm", label: "Brazo dcho." }, { name: "thigh_l_cm", label: "Muslo izq." }, { name: "thigh_r_cm", label: "Muslo dcho." },
  { name: "calf_cm", label: "Gemelo" },
];
