import Link from "next/link";
import {
  Apple, Briefcase, CheckSquare, Droplet, Dumbbell, Flag, Footprints, Moon, Repeat, Scale, Wallet,
  ArrowDownRight, ArrowUpRight, Minus,
} from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { ProgressBar, ProgressRing } from "@/components/ui/progress";
import { KcalWeekChart, WeightChart } from "@/components/charts/charts";
import { QuickAddButton, QuickAddLink } from "@/features/logging/quick-buttons";
import { TaskCheck } from "@/features/productivity/task-check";
import { formatDuration, formatMoney, formatNumber, formatSignedMoney, pct, toNumber } from "@/lib/format";
import { relativeDay } from "@/lib/dates";
import type { Overview } from "./queries";

type P = { o: Overview; today: string; currency: string };

function Metric({ value, unit, label }: { value: string; unit?: string; label: string }) {
  return (
    <div className="min-w-0">
      <p className="tabular truncate text-xl font-semibold tracking-tight">
        {value}
        {unit && <span className="ml-1 text-sm font-medium text-dim">{unit}</span>}
      </p>
      <p className="truncate text-xs text-dim">{label}</p>
    </div>
  );
}

function SetTarget({ what }: { what: string }) {
  return (
    <Link href="/settings#objetivos" className="-my-2 inline-block py-2 text-xs font-medium text-silver underline decoration-line-hi underline-offset-4">
      Define tu objetivo de {what}
    </Link>
  );
}

// ---------------------------------------------------------------------------
export function NutritionWidget({ o, today }: P) {
  const n = o.nutrition;
  const t = o.targets;
  const kcal = toNumber(n.kcal);
  const target = t?.kcal ?? null;
  const remaining = target ? target - kcal : null;
  const macros = [
    { key: "protein_g", label: "Proteína", value: toNumber(n.protein_g), target: t?.protein_g ?? null, color: "var(--color-protein)" },
    { key: "carbs_g", label: "Carbos", value: toNumber(n.carbs_g), target: t?.carbs_g ?? null, color: "var(--color-carbs)" },
    { key: "fat_g", label: "Grasas", value: toNumber(n.fat_g), target: t?.fat_g ?? null, color: "var(--color-fat)" },
  ];

  return (
    <Card>
      <CardHeader title="Nutrición" icon={<Apple className="size-3.5 text-nutrition" />} href="/health" action={<QuickAddButton kind="food" label="Añadir comida" />} />
      <div className="flex items-center gap-5">
        <ProgressRing value={pct(kcal, target)} color="var(--color-nutrition)" label="Calorías consumidas sobre objetivo">
          <div>
            <p className="tabular text-2xl font-semibold leading-none tracking-tight">{formatNumber(kcal)}</p>
            <p className="mt-1 text-[11px] text-dim">{target ? `de ${formatNumber(target)}` : "kcal"}</p>
          </div>
        </ProgressRing>
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          {remaining !== null ? (
            <Metric
              value={formatNumber(Math.abs(remaining))}
              unit="kcal"
              label={remaining >= 0 ? "restantes hoy" : "por encima del objetivo"}
            />
          ) : (
            <SetTarget what="calorías" />
          )}
          {macros.map((m) => (
            <div key={m.key}>
              <div className="mb-1 flex items-baseline justify-between text-xs">
                <span className="flex items-center gap-1.5 text-silver">
                  <span className="size-2 rounded-full" style={{ background: m.color }} aria-hidden />
                  {m.label}
                </span>
                <span className="tabular text-fg">
                  {formatNumber(m.value)}
                  <span className="text-dim">{m.target ? ` / ${m.target} g` : " g"}</span>
                </span>
              </div>
              <ProgressBar value={pct(m.value, m.target)} color={m.color} label={`${m.label} sobre objetivo`} />
            </div>
          ))}
        </div>
      </div>
      <div className="mt-4 border-t border-line pt-3">
        {o.kcal_7d.some((d) => d.kcal > 0) ? (
          <>
            <p className="mb-1 text-xs text-dim">Últimos 7 días{target ? " · línea = objetivo" : ""}</p>
            <KcalWeekChart data={o.kcal_7d} target={target} today={today} />
          </>
        ) : (
          <p className="text-sm text-dim">
            Sin comidas registradas esta semana. <QuickAddLink kind="food">Registrar la primera</QuickAddLink>
          </p>
        )}
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------------------
export function WaterWidget({ o }: P) {
  const ml = toNumber(o.water_ml);
  const target = o.targets?.water_ml ?? null;
  return (
    <Card>
      <CardHeader title="Agua" icon={<Droplet className="size-3.5 text-water" />} href="/health" action={<QuickAddButton kind="water" label="Registrar agua" />} />
      <Metric value={formatNumber(ml / 1000, 2)} unit={target ? `/ ${formatNumber(target / 1000, 1)} L` : "L"} label={target ? `${Math.round(pct(ml, target))} % del objetivo` : "hoy"} />
      <ProgressBar className="mt-3" value={pct(ml, target)} color="var(--color-water)" label="Agua sobre objetivo" />
    </Card>
  );
}

export function ActivityWidget({ o }: P) {
  const a = o.activity;
  const target = o.targets?.steps ?? null;
  const steps = a.steps ?? null;
  return (
    <Card>
      <CardHeader title="Pasos" icon={<Footprints className="size-3.5 text-activity" />} action={<QuickAddButton kind="activity" label="Registrar actividad" />} />
      {steps === null && !a.distance_km && !a.active_kcal ? (
        <p className="text-sm text-dim">Sin datos hoy.</p>
      ) : (
        <>
          <Metric value={formatNumber(steps ?? 0)} label={target ? `de ${formatNumber(target)}` : "pasos"} />
          <ProgressBar className="mt-3" value={pct(steps ?? 0, target)} color="var(--color-activity)" label="Pasos sobre objetivo" />
          <p className="tabular mt-2 truncate text-xs text-dim">
            {[a.distance_km ? `${formatNumber(a.distance_km, 1)} km` : null, a.active_kcal ? `${formatNumber(a.active_kcal)} kcal` : null]
              .filter(Boolean)
              .join(" · ") || " "}
          </p>
        </>
      )}
    </Card>
  );
}

export function SleepWidget({ o, today }: P) {
  const s = o.sleep;
  const targetMin = o.targets?.sleep_hours ? o.targets.sleep_hours * 60 : null;
  return (
    <Card>
      <CardHeader title="Sueño" icon={<Moon className="size-3.5 text-sleep" />} action={<QuickAddButton kind="sleep" label="Registrar sueño" />} />
      {!s ? (
        <p className="text-sm text-dim">Sin registros.</p>
      ) : (
        <>
          <Metric value={formatDuration(s.duration_min)} label={s.night_of === today ? "anoche" : `noche del ${relativeDay(s.night_of, today)}`} />
          <ProgressBar className="mt-3" value={pct(s.duration_min, targetMin)} color="var(--color-sleep)" label="Sueño sobre objetivo" />
          <p className="mt-2 text-xs text-dim">{s.quality ? `Calidad ${s.quality}/5` : "Calidad sin valorar"}</p>
        </>
      )}
    </Card>
  );
}

export function TrainingWidget({ o, today }: P) {
  const t = o.training;
  const target = o.targets?.workouts_per_week ?? null;
  return (
    <Card>
      <CardHeader title="Entrenos" icon={<Dumbbell className="size-3.5 text-activity" />} href="/gym" action={<QuickAddButton kind="workout" label="Registrar entrenamiento" />} />
      <Metric value={`${t.week}${target ? `/${target}` : ""}`} label="esta semana" />
      <ProgressBar className="mt-3" value={pct(t.week, target)} color="var(--color-activity)" label="Entrenos semanales sobre objetivo" />
      <p className="mt-2 truncate text-xs text-dim">
        {t.last ? `Último: ${t.last.name} · ${relativeDay(t.last.performed_on, today)}` : "Aún no hay entrenamientos"}
      </p>
    </Card>
  );
}

export function WeightWidget({ o, today }: P) {
  const w = o.weight;
  const target = o.targets?.target_weight_kg ?? null;
  const delta = w.avg_7d !== null && w.avg_prev_7d !== null ? toNumber(w.avg_7d) - toNumber(w.avg_prev_7d) : null;
  const DeltaIcon = delta === null || Math.abs(delta) < 0.05 ? Minus : delta > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <Card>
      <CardHeader title="Peso" icon={<Scale className="size-3.5 text-silver" />} href="/health" action={<QuickAddButton kind="weight" label="Registrar peso" />} />
      {!w.latest ? (
        <p className="text-sm text-dim">
          Sin registros de peso. <QuickAddLink kind="weight">Registrar ahora</QuickAddLink>
        </p>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-3">
            <Metric value={formatNumber(w.latest.weight_kg, 1)} unit="kg" label={relativeDay(w.latest.measured_on, today)} />
            <Metric value={w.avg_7d !== null ? formatNumber(w.avg_7d, 1) : "—"} unit="kg" label="media 7 días" />
            <div className="min-w-0">
              <p className="tabular flex items-center gap-1 text-xl font-semibold tracking-tight">
                {delta !== null && <DeltaIcon className="size-4 text-silver" aria-hidden />}
                {delta !== null ? formatNumber(Math.abs(delta), 2) : "—"}
                {delta !== null && <span className="text-sm font-medium text-dim">kg</span>}
              </p>
              <p className="truncate text-xs text-dim">{delta === null ? "sin semana previa" : delta > 0 ? "sube vs semana previa" : delta < 0 ? "baja vs semana previa" : "estable"}</p>
            </div>
          </div>
          {w.series.length > 1 && (
            <div className="mt-3 border-t border-line pt-3">
              <p className="mb-1 text-xs text-dim">Últimos 60 días{target ? ` · objetivo ${formatNumber(target, 1)} kg` : ""}</p>
              <WeightChart data={w.series} target={target} />
            </div>
          )}
        </>
      )}
    </Card>
  );
}

export function FinanceWidget({ o, currency }: P) {
  const f = o.finance;
  const balance = toNumber(f.balance);
  return (
    <Card>
      <CardHeader title="Finanzas · este mes" icon={<Wallet className="size-3.5 text-silver" />} href="/finance" action={<QuickAddButton kind="money" label="Añadir gasto o ingreso" />} />
      <p className="tabular text-[28px] font-semibold leading-tight tracking-tight">{formatSignedMoney(balance, currency)}</p>
      <p className="text-xs text-dim">Balance del mes (ingresos − gastos)</p>
      <div className="mt-4 grid grid-cols-3 gap-3 border-t border-line pt-3">
        <Metric value={formatMoney(toNumber(f.income), currency, 0)} label="Ingresos" />
        <Metric value={formatMoney(toNumber(f.expense), currency, 0)} label="Gastos" />
        <Metric value={formatMoney(toNumber(f.savings_total), currency, 0)} label="Ahorrado total" />
      </div>
    </Card>
  );
}

export function TasksWidget({ o, today }: P) {
  const t = o.tasks;
  return (
    <Card>
      <CardHeader
        title={`Tareas · ${t.pending} pendientes`}
        icon={<CheckSquare className="size-3.5 text-silver" />}
        href="/progress"
        action={<QuickAddButton kind="task" label="Crear tarea" />}
      />
      {t.items.length === 0 ? (
        <p className="text-sm text-dim">{t.done_today > 0 ? `Todo hecho · ${t.done_today} completadas hoy.` : "No tienes tareas pendientes."}</p>
      ) : (
        <ul className="-my-1">
          {t.items.map((task) => (
            <li key={task.id} className="flex items-center gap-3 py-2">
              <TaskCheck id={task.id} done={false} title={task.title} />
              <span className="min-w-0 flex-1 truncate text-[15px]">{task.title}</span>
              {task.due_on && (
                <span className={`tabular shrink-0 text-xs ${task.due_on < today ? "text-bad" : "text-dim"}`}>
                  {task.due_on < today ? "Vencida · " : ""}
                  {relativeDay(task.due_on, today)}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export function HabitsWidget({ o }: P) {
  const h = o.habits;
  return (
    <Card>
      <CardHeader title="Hábitos" icon={<Repeat className="size-3.5 text-silver" />} href="/progress/habits" />
      {h.total === 0 ? (
        <p className="text-sm text-dim">Sin hábitos para hoy. <Link href="/progress/habits" className="-my-2 inline-block py-2 font-medium text-fg underline decoration-line-hi underline-offset-4">Crear uno</Link></p>
      ) : (
        <>
          <Metric value={`${h.done}/${h.total}`} label="completados hoy" />
          <ProgressBar className="mt-3" value={pct(h.done, h.total)} label="Hábitos completados hoy" />
        </>
      )}
    </Card>
  );
}

export function GoalsWidget({ o, today }: P) {
  const g = o.goals;
  return (
    <Card>
      <CardHeader title={`Objetivos · ${g.active} activos`} icon={<Flag className="size-3.5 text-silver" />} href="/progress/goals" />
      {g.items.length === 0 ? (
        <p className="text-sm text-dim">Sin objetivos activos. <Link href="/progress/goals" className="-my-2 inline-block py-2 font-medium text-fg underline decoration-line-hi underline-offset-4">Crear uno</Link></p>
      ) : (
        <ul className="flex flex-col gap-3">
          {g.items.map((goal) => (
            <li key={goal.id}>
              <div className="mb-1 flex justify-between gap-2 text-sm">
                <span className="truncate">{goal.title}</span>
                <span className="tabular shrink-0 text-xs text-dim">hasta {relativeDay(goal.period_end, today)}</span>
              </div>
              {goal.target_value ? (
                <ProgressBar value={pct(toNumber(goal.current_value), toNumber(goal.target_value))} label={`Progreso de ${goal.title}`} />
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export function BusinessWidget({ o, currency }: P) {
  const b = o.business;
  const hasData = b.orders > 0 || toNumber(b.ad_spend) > 0;
  return (
    <Card>
      <CardHeader title="VSA Trends · este mes" icon={<Briefcase className="size-3.5 text-silver" />} href="/business" />
      {!hasData ? (
        <p className="text-sm text-dim">Sin pedidos ni gasto publicitario este mes. <Link href="/business/orders" className="-my-2 inline-block py-2 font-medium text-fg underline decoration-line-hi underline-offset-4">Añadir pedidos</Link></p>
      ) : (
        <div className="grid grid-cols-2 gap-x-3 gap-y-4">
          <Metric value={formatMoney(toNumber(b.net_revenue), currency, 0)} label={`Facturación · ${b.orders} pedidos`} />
          <Metric value={formatMoney(toNumber(b.ad_spend), currency, 0)} label="Publicidad" />
          <Metric value={formatMoney(toNumber(b.gross_profit), currency, 0)} label="Beneficio bruto" />
          <Metric value={formatMoney(toNumber(b.net_profit), currency, 0)} label="Beneficio neto" />
        </div>
      )}
    </Card>
  );
}
