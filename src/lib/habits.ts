// Habit streak & consistency maths (pure; unit-tested).
// Dates are ISO strings (YYYY-MM-DD) in the user's timezone.

export type HabitDef = { frequency: "daily" | "weekly"; target_count: number; days_of_week: number[] | null; created_on: string };
export type HabitStats = { current: number; best: number; consistency: number | null; doneToday: boolean; scheduledToday: boolean };

const d = (iso: string) => new Date(`${iso}T12:00:00Z`);
const iso = (x: Date) => x.toISOString().slice(0, 10);
const addDays = (s: string, n: number) => { const x = d(s); x.setUTCDate(x.getUTCDate() + n); return iso(x); };
const isoDow = (s: string) => d(s).getUTCDay() || 7; // 1 = Monday … 7 = Sunday
const weekStart = (s: string) => addDays(s, 1 - isoDow(s));

function scheduled(h: HabitDef, day: string) {
  return h.frequency === "weekly" || !h.days_of_week?.length || h.days_of_week.includes(isoDow(day));
}

/**
 * counts: day → times done that day.
 * Daily: a streak is consecutive *scheduled* days reaching target; today does
 * not break the streak until it's over. Weekly: consecutive weeks reaching target.
 */
export function habitStats(h: HabitDef, counts: Map<string, number>, today: string, windowDays = 30): HabitStats {
  const doneOn = (day: string) => (counts.get(day) ?? 0) >= h.target_count;

  if (h.frequency === "weekly") {
    const weekTotal = (ws: string) => Array.from({ length: 7 }, (_, i) => counts.get(addDays(ws, i)) ?? 0).reduce((a, b) => a + b, 0);
    const thisWeek = weekStart(today);
    const firstWeek = weekStart(h.created_on);
    const weeks: string[] = [];
    for (let w = thisWeek; w >= firstWeek && weeks.length < 260; w = addDays(w, -7)) weeks.push(w);
    const met = weeks.map((w) => weekTotal(w) >= h.target_count);
    let current = met[0] ? 1 : 0;
    for (let i = 1; i < met.length && met[i]; i++) current++;
    if (!met[0]) { current = 0; for (let i = 1; i < met.length && met[i]; i++) current++; }
    let best = 0, run = 0;
    for (const m of [...met].reverse()) { run = m ? run + 1 : 0; best = Math.max(best, run); }
    const past = met.slice(1, 1 + Math.ceil(windowDays / 7));
    return {
      current, best,
      consistency: past.length ? Math.round((past.filter(Boolean).length / past.length) * 100) : null,
      doneToday: (counts.get(today) ?? 0) > 0,
      scheduledToday: true,
    };
  }

  // Daily
  const days: string[] = [];
  for (let day = today; day >= h.created_on && days.length < 1000; day = addDays(day, -1)) if (scheduled(h, day)) days.push(day);
  let current = 0;
  for (const [i, day] of days.entries()) {
    if (doneOn(day)) current++;
    else if (i === 0 && day === today) continue; // today still in progress
    else break;
  }
  let best = 0, run = 0;
  for (const day of [...days].reverse()) { run = doneOn(day) ? run + 1 : 0; best = Math.max(best, run); }
  const window = days.filter((day) => day > addDays(today, -windowDays) && day !== today);
  return {
    current, best,
    consistency: window.length ? Math.round((window.filter(doneOn).length / window.length) * 100) : null,
    doneToday: doneOn(today),
    scheduledToday: scheduled(h, today),
  };
}
