import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Dumbbell, Trophy } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PeriodNav } from "@/components/ui/list";
import { StartWorkoutButton } from "@/features/gym/components";
import { GymTabs } from "@/features/gym/gym-tabs";
import { QuickAddLink } from "@/features/logging/quick-buttons";
import { getUserContext } from "@/features/profile/queries";
import { addDays, formatMonth, monthEnd, parseISODate, relativeDay } from "@/lib/dates";
import { cn } from "@/lib/cn";
import { formatDuration, formatNumber, toNumber } from "@/lib/format";

export const metadata: Metadata = { title: "Gym" };

export default async function GymPage({ searchParams }: PageProps<"/gym">) {
  const { supabase, today } = await getUserContext();
  const sp = await searchParams;
  const current = today.slice(0, 7);
  const month = typeof sp.month === "string" && /^\d{4}-\d{2}$/.test(sp.month) && sp.month <= current ? sp.month : current;
  const from = `${month}-01`;
  const to = monthEnd(from);
  const weekStart = addDays(today, 1 - (parseISODate(today).getUTCDay() || 7));

  const [{ data: active }, { data: monthWorkouts }, { data: recent }, { data: routines }, { data: prs }, { data: targets }] = await Promise.all([
    supabase.from("workouts").select("id, name, started_at").eq("status", "in_progress").limit(1).maybeSingle(),
    supabase.from("workouts").select("performed_on").gte("performed_on", from).lte("performed_on", to),
    supabase.from("workouts").select("id, name, performed_on, duration_min, status, workout_sets(count)").order("performed_on", { ascending: false }).order("created_at", { ascending: false }).limit(20),
    supabase.from("routines").select("id, name, routine_exercises(count)").eq("archived", false).order("position").order("created_at").limit(6),
    supabase.from("v_exercise_prs").select("exercise_id, best_e1rm_kg, max_weight_kg, last_performed_on").order("best_e1rm_kg", { ascending: false, nullsFirst: false }).limit(5),
    supabase.from("user_targets").select("workouts_per_week").maybeSingle(),
  ]);
  const prNames = prs?.length ? (await supabase.from("exercises").select("id, name").in("id", prs.map((p) => p.exercise_id!))).data ?? [] : [];
  const nameOf = new Map(prNames.map((e) => [e.id, e.name]));
  const trainedDays = new Set((monthWorkouts ?? []).map((w) => w.performed_on));
  const week = (recent ?? []).filter((w) => w.performed_on >= weekStart && w.performed_on <= today).length;
  const lastDone = (recent ?? []).find((w) => w.status === "done" && (w.workout_sets?.[0]?.count ?? 0) > 0);

  // Calendar grid (Monday first)
  const first = parseISODate(from);
  const lead = (first.getUTCDay() || 7) - 1;
  const days = Number(to.slice(8));
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`)];
  const prev = addDays(from, -1).slice(0, 7);
  const next = addDays(to, 1).slice(0, 7);

  return (
    <>
      <PageHeader eyebrow="Entrenamiento" title="Gym" />
      <GymTabs />
      <div className="flex flex-col gap-3">
        {active ? (
          <Link href={`/gym/workouts/${active.id}`} className="flex items-center gap-3 rounded-[var(--radius-card)] border border-good/40 bg-good/10 p-4">
            <span className="grid size-10 place-items-center rounded-xl bg-good/20 text-good"><Dumbbell className="size-5" aria-hidden /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold">Entreno en curso · {active.name}</span>
              <span className="block text-xs text-silver">Toca para continuar registrando series</span>
            </span>
            <ChevronRight className="size-4 text-silver" aria-hidden />
          </Link>
        ) : (
          <Card>
            <CardHeader title="Empezar" />
            <div className="flex flex-col gap-2">
              <StartWorkoutButton label="Entreno libre" />
              {lastDone && <StartWorkoutButton variant="secondary" fromWorkoutId={lastDone.id} label={`Repetir «${lastDone.name}»`} />}
              {(routines ?? []).filter((r) => (r.routine_exercises?.[0]?.count ?? 0) > 0).map((r) => (
                <StartWorkoutButton key={r.id} variant="secondary" routineId={r.id} label={`Rutina: ${r.name}`} />
              ))}
            </div>
            {!routines?.length && (
              <p className="mt-3 text-xs text-dim">
                Crea rutinas en <Link href="/gym/routines" className="underline decoration-line-hi underline-offset-4">Rutinas</Link> para empezar con el plan cargado.
              </p>
            )}
          </Card>
        )}

        <div className="grid grid-cols-2 gap-3">
          <Card>
            <p className="tabular text-[28px] font-semibold leading-tight">{week}{targets?.workouts_per_week ? <span className="text-base text-dim"> / {targets.workouts_per_week}</span> : null}</p>
            <p className="text-xs text-dim">entrenos esta semana</p>
          </Card>
          <Card>
            <p className="tabular text-[28px] font-semibold leading-tight">{trainedDays.size}</p>
            <p className="text-xs text-dim">días entrenados en {formatMonth(from).split(" ")[0].toLowerCase()}</p>
          </Card>
        </div>

        <Card>
          <PeriodNav label={formatMonth(from)} prevHref={`/gym?month=${prev}`} nextHref={month < current ? `/gym?month=${next}` : null} />
          <div className="grid grid-cols-7 gap-1 text-center" role="grid" aria-label={`Calendario de entrenos de ${formatMonth(from)}`}>
            {["L", "M", "X", "J", "V", "S", "D"].map((d) => <span key={d} className="pb-1 text-[11px] font-medium text-dim">{d}</span>)}
            {cells.map((d, i) =>
              d ? (
                <span
                  key={d}
                  role="gridcell"
                  aria-label={`${d}${trainedDays.has(d) ? ", entrenado" : ""}`}
                  className={cn(
                    "tabular grid aspect-square place-items-center rounded-lg text-sm",
                    trainedDays.has(d) ? "bg-activity/25 font-semibold text-fg ring-1 ring-activity/60" : "text-silver",
                    d === today && "outline outline-1 outline-fg",
                    d > today && "text-dim/50",
                  )}
                >
                  {Number(d.slice(8))}
                </span>
              ) : <span key={`e${i}`} />,
            )}
          </div>
        </Card>

        {!!prs?.length && (
          <Card>
            <CardHeader title="Récords personales" icon={<Trophy className="size-3.5" />} href="/gym/exercises" />
            <ul className="divide-y divide-line">
              {prs.map((p) => (
                <li key={p.exercise_id}>
                  <Link href={`/gym/exercises/${p.exercise_id}`} className="flex min-h-12 items-center justify-between gap-3 py-2">
                    <span className="truncate text-[15px]">{nameOf.get(p.exercise_id!) ?? "Ejercicio"}</span>
                    <span className="tabular shrink-0 text-right text-sm">
                      <span className="font-semibold">{formatNumber(toNumber(p.max_weight_kg), 1)} kg</span>
                      {p.best_e1rm_kg ? <span className="ml-2 text-xs text-dim">1RM≈{formatNumber(toNumber(p.best_e1rm_kg), 1)}</span> : null}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        )}

        <Card>
          <CardHeader title="Historial" icon={<Dumbbell className="size-3.5 text-activity" />} />
          {!recent?.length ? (
            <EmptyState icon={<Dumbbell className="size-5" />} title="Sin entrenamientos" text="Empieza un entreno arriba o registra uno rápido." action={<QuickAddLink kind="workout">Registro rápido</QuickAddLink>} />
          ) : (
            <ul className="divide-y divide-line">
              {recent.map((w) => (
                <li key={w.id}>
                  <Link href={`/gym/workouts/${w.id}`} className="flex min-h-14 items-center gap-3 py-2">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px]">{w.name}{w.status === "in_progress" ? " · en curso" : ""}</span>
                      <span className="tabular block text-xs text-dim">
                        {relativeDay(w.performed_on, today)} · {w.workout_sets?.[0]?.count ?? 0} series{w.duration_min ? ` · ${formatDuration(w.duration_min)}` : ""}
                      </span>
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-dim" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
