import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { Target } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { QuickActionsRow } from "@/features/logging/quick-buttons";
import { getOverview, type Overview, type WidgetKey } from "@/features/overview/queries";
import {
  ActivityWidget, BusinessWidget, FinanceWidget, GoalsWidget, HabitsWidget, NutritionWidget,
  SleepWidget, TasksWidget, TrainingWidget, WaterWidget, WeightWidget,
} from "@/features/overview/widgets";
import { formatCompactDate, greeting, hourInTz } from "@/lib/dates";

export const metadata: Metadata = { title: "Overview" };

type WidgetProps = { o: Overview; today: string; currency: string };
const WIDGETS: Record<WidgetKey, { render: (p: WidgetProps) => ReactNode; half?: boolean }> = {
  nutrition: { render: (p) => <NutritionWidget {...p} /> },
  water: { render: (p) => <WaterWidget {...p} />, half: true },
  activity: { render: (p) => <ActivityWidget {...p} />, half: true },
  training: { render: (p) => <TrainingWidget {...p} />, half: true },
  sleep: { render: (p) => <SleepWidget {...p} />, half: true },
  weight: { render: (p) => <WeightWidget {...p} /> },
  finance: { render: (p) => <FinanceWidget {...p} /> },
  tasks: { render: (p) => <TasksWidget {...p} /> },
  habits: { render: (p) => <HabitsWidget {...p} />, half: true },
  goals: { render: (p) => <GoalsWidget {...p} />, half: true },
  business: { render: (p) => <BusinessWidget {...p} /> },
};

export default async function OverviewPage() {
  const { overview: o, ctx } = await getOverview();
  const name = o.profile?.display_name;
  const props: WidgetProps = { o, today: ctx.today, currency: ctx.currency };
  const visible = o.widgets.filter((w) => w.visible && w.key in WIDGETS && (w.key !== "business" || ctx.showBusiness));
  const hasTargets = Object.values(o.targets ?? {}).some((v) => v !== null);

  return (
    <>
      <PageHeader
        eyebrow={`${formatCompactDate(ctx.today)}${name ? ` · ${greeting(hourInTz(ctx.tz))}` : ""}`}
        title={name ?? greeting(hourInTz(ctx.tz))}
      />
      <QuickActionsRow />
      {!hasTargets && (
        <Link
          href="/settings#objetivos"
          className="mt-4 flex items-center gap-3 rounded-[var(--radius-card)] border border-line-hi bg-card-hi p-4 transition-colors hover:border-silver/40"
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-fg text-bg">
            <Target className="size-5" aria-hidden />
          </span>
          <span className="min-w-0">
            <span className="block text-[15px] font-semibold">Define tus objetivos</span>
            <span className="block text-xs text-silver">Calorías, macros, agua, pasos, sueño, peso… Sin ellos no hay progreso que medir.</span>
          </span>
        </Link>
      )}
      <div className="mt-4 grid grid-flow-row-dense grid-cols-2 gap-3">
        {visible.map((w) => (
          <div key={w.key} className={WIDGETS[w.key].half ? "col-span-1 min-w-0" : "col-span-2 min-w-0"}>
            {WIDGETS[w.key].render(props)}
          </div>
        ))}
      </div>
      {visible.length === 0 && (
        <p className="mt-8 text-center text-sm text-dim">Has ocultado todas las tarjetas. Actívalas en Ajustes.</p>
      )}
    </>
  );
}
