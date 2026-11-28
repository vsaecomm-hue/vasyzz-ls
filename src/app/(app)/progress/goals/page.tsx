import type { Metadata } from "next";
import { Flag } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, SectionTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { GoalCard, NewGoalButton, ProgressTabs, type GoalView } from "@/features/productivity/components";
import { DeleteButton } from "@/features/logging/delete-button";
import { getUserContext } from "@/features/profile/queries";
import { toNumber } from "@/lib/format";

export const metadata: Metadata = { title: "Objetivos" };

export default async function GoalsPage() {
  const { supabase, today } = await getUserContext();
  const { data } = await supabase.from("v_goals").select("*").order("period_end").order("created_at");
  const goals: GoalView[] = (data ?? []).map((g) => ({
    id: g.id!, title: g.title!, period: g.period!, period_start: g.period_start!, period_end: g.period_end!, area: g.area!,
    target_value: g.target_value === null ? null : toNumber(g.target_value), unit: g.unit, status: g.status!, metric: g.metric, progress: toNumber(g.progress),
  }));
  const active = goals.filter((g) => g.status === "active" && g.period_end >= today);
  const overdue = goals.filter((g) => g.status === "active" && g.period_end < today);
  const closed = goals.filter((g) => g.status !== "active").slice(0, 10);

  return (
    <>
      <PageHeader eyebrow="Productividad" title="Objetivos" />
      <ProgressTabs />
      <div className="mb-3 flex justify-end"><NewGoalButton /></div>
      {goals.length === 0 ? (
        <Card><EmptyState icon={<Flag className="size-5" />} title="Sin objetivos" text="Crea objetivos diarios, semanales o mensuales. Pueden medirse solos con tus datos de Gym, English, Finance o Actividad." /></Card>
      ) : (
        <div className="flex flex-col gap-3">
          {active.map((g) => <GoalCard key={g.id} goal={g} today={today} />)}
          {active.length === 0 && <Card><p className="text-sm text-dim">No tienes objetivos activos.</p></Card>}
          {overdue.length > 0 && <SectionTitle>Vencidos</SectionTitle>}
          {overdue.map((g) => <GoalCard key={g.id} goal={g} today={today} />)}
          {closed.length > 0 && <SectionTitle>Cerrados recientemente</SectionTitle>}
          {closed.map((g) => (
            <div key={g.id} className="relative">
              <GoalCard goal={g} today={today} />
              <div className="absolute right-3 top-3"><DeleteButton table="goals" id={g.id} label={g.title} /></div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
