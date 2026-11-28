import type { Metadata } from "next";
import { BellRing, Pill } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { PeriodNav } from "@/components/ui/list";
import { HealthTabs } from "@/features/health/health-tabs";
import { DeleteButton } from "@/features/logging/delete-button";
import { getUserContext } from "@/features/profile/queries";
import { EditSupplementButton, NewSupplementButton, TakeButton } from "@/features/supplements/components";
import { SUPPLEMENT_UNITS, type Supplement } from "@/features/supplements/types";
import { addDays, formatLongDate, formatShortDate, formatWeekday } from "@/lib/dates";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Suplementos" };

export default async function SupplementsPage({ searchParams }: PageProps<"/health/supplements">) {
  const { supabase, today } = await getUserContext();
  const sp = await searchParams;
  const requested = typeof sp.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.day) ? sp.day : today;
  const day = requested > today ? today : requested;
  const from = addDays(day, -6);

  const [{ data: rows }, { data: logs }, { data: reminders }] = await Promise.all([
    supabase.from("supplements").select("id, name, default_amount, unit, schedule_time, active").order("active", { ascending: false }).order("schedule_time", { nullsFirst: false }).order("name"),
    supabase.from("supplement_logs").select("supplement_id, day, amount, unit, taken_at").gte("day", from).lte("day", day),
    supabase.from("reminders").select("entity_id").eq("entity_type", "supplement").eq("enabled", true),
  ]);
  const remindSet = new Set((reminders ?? []).map((r) => r.entity_id));
  const list: Supplement[] = (rows ?? []).map((s) => ({ ...s, default_amount: Number(s.default_amount), unit: s.unit as Supplement["unit"], remind: remindSet.has(s.id) }));
  const active = list.filter((s) => s.active);
  const inactive = list.filter((s) => !s.active);
  const countOn = (id: string, d: string) => (logs ?? []).filter((l) => l.supplement_id === id && l.day === d).length;
  const days = Array.from({ length: 7 }, (_, i) => addDays(from, i));
  const takenToday = active.filter((s) => countOn(s.id, day) > 0).length;
  const unit = (u: string) => SUPPLEMENT_UNITS[u as keyof typeof SUPPLEMENT_UNITS] ?? u;

  return (
    <>
      <PageHeader eyebrow="Health" title="Suplementos" />
      <HealthTabs />
      <PeriodNav
        label={day === today ? `Hoy · ${formatShortDate(day)}` : formatLongDate(day)}
        prevHref={`/health/supplements?day=${addDays(day, -1)}`}
        nextHref={day < today ? `/health/supplements?day=${addDays(day, 1)}` : null}
      />
      <div className="flex flex-col gap-3">
        <Card>
          <CardHeader title={active.length ? `${takenToday} de ${active.length} tomados` : "Suplementos"} icon={<Pill className="size-3.5" />} action={<NewSupplementButton />} />
          {active.length === 0 ? (
            <p className="text-sm text-dim">Añade los suplementos que tomas (dosis y hora) y márcalos cada día con un toque. Si quieres, te aviso a la hora con una notificación.</p>
          ) : (
            <ul className="divide-y divide-line">
              {active.map((s) => (
                <li key={s.id} className="flex min-h-16 items-center gap-2 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-medium">{s.name}</p>
                    <p className="tabular flex items-center gap-1.5 text-xs text-dim">
                      {String(s.default_amount).replace(".", ",")} {unit(s.unit)}
                      {s.schedule_time && <> · {s.schedule_time.slice(0, 5)}</>}
                      {s.remind && <BellRing className="size-3 text-silver" aria-label="Con recordatorio" />}
                    </p>
                  </div>
                  <EditSupplementButton s={s} />
                  <TakeButton s={s} day={day} takenCount={countOn(s.id, day)} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        {active.length > 0 && (
          <Card>
            <CardHeader title="Últimos 7 días" />
            <table className="w-full table-fixed text-center text-xs">
              <thead>
                <tr className="text-dim">
                  <th className="w-[38%] pb-2 text-left font-medium"><span className="sr-only">Suplemento</span></th>
                  {days.map((d) => <th key={d} className="pb-2 font-medium" scope="col">{formatWeekday(d).slice(0, 2)}</th>)}
                </tr>
              </thead>
              <tbody>
                {active.map((s) => (
                  <tr key={s.id}>
                    <th scope="row" className="truncate py-1.5 pr-2 text-left text-[13px] font-normal text-silver">{s.name}</th>
                    {days.map((d) => {
                      const n = countOn(s.id, d);
                      return (
                        <td key={d} className="py-1.5">
                          <span className={cn("mx-auto grid size-6 place-items-center rounded-full text-[10px] font-semibold", n ? "bg-good/20 text-good" : "bg-card-hi text-dim")} aria-label={`${formatLongDate(d)}: ${n ? `${n} toma${n > 1 ? "s" : ""}` : "sin tomar"}`}>
                            {n ? "✓" : "·"}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-xs text-dim">
              Constancia: {Math.round((active.reduce((a, s) => a + days.filter((d) => countOn(s.id, d) > 0).length, 0) / (active.length * 7)) * 100)} % de días con toma.
            </p>
          </Card>
        )}

        {inactive.length > 0 && (
          <Card>
            <CardHeader title="Ya no los tomo" />
            <ul className="divide-y divide-line">
              {inactive.map((s) => (
                <li key={s.id} className="flex min-h-12 items-center gap-2 py-2 text-dim">
                  <span className="min-w-0 flex-1 truncate text-[15px]">{s.name}</span>
                  <EditSupplementButton s={s} />
                  <DeleteButton table="supplements" id={s.id} label={s.name} />
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </>
  );
}
