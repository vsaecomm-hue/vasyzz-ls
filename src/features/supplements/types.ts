export const SUPPLEMENT_UNITS = { g: "g", mg: "mg", mcg: "mcg", ml: "ml", caps: "cápsulas", tab: "comprimidos", scoop: "cacitos", ui: "UI" } as const;
export type SupplementUnit = keyof typeof SUPPLEMENT_UNITS;
export type Supplement = { id: string; name: string; default_amount: number; unit: SupplementUnit; schedule_time: string | null; active: boolean; remind: boolean };
