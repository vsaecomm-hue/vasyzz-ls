import type { Metadata } from "next";
import Link from "next/link";
import { Camera, Ruler, Scale } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { List, Row } from "@/components/ui/list";
import { WeightTrend } from "@/components/charts/charts";
import { HealthTabs } from "@/features/health/health-tabs";
import { DeleteButton } from "@/features/logging/delete-button";
import { QuickAddButton, QuickAddLink } from "@/features/logging/quick-buttons";
import { MeasurementsButton, PhotoGallery, PhotoUploadButton, type Photo } from "@/features/body/body-forms";
import { MEASURE_FIELDS } from "@/features/body/fields";
import { getUserContext } from "@/features/profile/queries";
import { addDays, formatShortDate, relativeDay } from "@/lib/dates";
import { cn } from "@/lib/cn";
import { formatNumber, toNumber } from "@/lib/format";

export const metadata: Metadata = { title: "Cuerpo" };

const RANGES = { "90": "3 meses", "180": "6 meses", "365": "1 año" } as const;
type Range = keyof typeof RANGES;

export default async function BodyPage({ searchParams }: PageProps<"/health/body">) {
  const { supabase, today, profile } = await getUserContext();
  const sp = await searchParams;
  const range: Range = typeof sp.w === "string" && sp.w in RANGES ? (sp.w as Range) : "90";
  const from = addDays(today, -(Number(range) - 1) - 6); // 6 extra days to seed the rolling average

  const [{ data: weights }, { data: targets }, { data: weekly }, { data: measures }, { data: photos }] = await Promise.all([
    supabase.from("body_weights").select("id, measured_on, weight_kg, body_fat_pct").gte("measured_on", from).lte("measured_on", today).order("measured_on"),
    supabase.from("user_targets").select("target_weight_kg").maybeSingle(),
    supabase.from("v_weight_weekly").select("week_start, avg_weight_kg, weigh_ins").order("week_start", { ascending: false }).limit(8),
    supabase.from("body_measurements").select("*").order("measured_on", { ascending: false }).limit(60),
    supabase.from("progress_photos").select("id, taken_on, pose, storage_path").order("taken_on", { ascending: false }).limit(60),
  ]);

  // Rolling 7-day average computed only from real weigh-ins.
  const ws = (weights ?? []).map((w) => ({ ...w, kg: toNumber(w.weight_kg) }));
  const series = ws
    .filter((w) => w.measured_on >= addDays(today, -(Number(range) - 1)))
    .map((w) => {
      const win = ws.filter((x) => x.measured_on > addDays(w.measured_on, -7) && x.measured_on <= w.measured_on);
      return { day: w.measured_on, weight: w.kg, avg7: Math.round((win.reduce((a, x) => a + x.kg, 0) / win.length) * 100) / 100 };
    });
  const latest = ws.at(-1) ?? null;
  const avg7 = series.at(-1)?.avg7 ?? null;
  const base = series.find((s) => s.day >= addDays(today, -30));
  const delta30 = avg7 !== null && base && base.day !== series.at(-1)?.day ? avg7 - base.avg7 : null;
  const target = targets?.target_weight_kg ? toNumber(targets.target_weight_kg) : null;
  const height = profile?.height_cm ? toNumber(profile.height_cm) : null;
  const bmi = latest && height ? latest.kg / (height / 100) ** 2 : null;

  // Measurements comparison (?a=&b= dates; defaults: oldest vs latest).
  const ms = measures ?? [];
  const pick = (d: unknown) => ms.find((m) => m.measured_on === d);
  const mB = pick(sp.b) ?? ms[0];
  const mA = pick(sp.a) ?? (ms.length > 1 ? ms[ms.length - 1] : undefined);
  const lastValues = ms[0] ? Object.fromEntries(MEASURE_FIELDS.map((f) => [f.name, ms[0][f.name as keyof (typeof ms)[0]] as number | null])) : undefined;

  // Short-lived signed URLs: the bucket is private.
  const paths = (photos ?? []).map((p) => p.storage_path);
  const signed = paths.length ? (await supabase.storage.from("progress-photos").createSignedUrls(paths, 3600)).data ?? [] : [];
  const gallery: Photo[] = (photos ?? []).map((p, i) => ({ id: p.id, url: signed[i]?.signedUrl ?? null, taken_on: p.taken_on, pose: p.pose }));
  const labels = Object.fromEntries((photos ?? []).map((p) => [p.id, formatShortDate(p.taken_on)]));

  return (
    <>
      <PageHeader eyebrow="Body tracker" title="Cuerpo" />
      <HealthTabs />
      <div className="flex flex-col gap-3">
        <Card>
          <CardHeader title="Peso" icon={<Scale className="size-3.5" />} action={<QuickAddButton kind="weight" label="Registrar peso" />} />
          {!latest ? (
            <p className="text-sm text-dim">Sin pesajes en este periodo. <QuickAddLink kind="weight">Registrar peso</QuickAddLink></p>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <p className="tabular text-2xl font-semibold">{formatNumber(latest.kg, 1)}<span className="text-sm text-dim"> kg</span></p>
                  <p className="text-xs text-dim">{relativeDay(latest.measured_on, today)}</p>
                </div>
                <div>
                  <p className="tabular text-2xl font-semibold">{formatNumber(avg7, 1)}<span className="text-sm text-dim"> kg</span></p>
                  <p className="text-xs text-dim">media 7 días</p>
                </div>
                <div>
                  <p className="tabular text-2xl font-semibold">{delta30 === null ? "—" : `${delta30 > 0 ? "+" : delta30 < 0 ? "−" : ""}${formatNumber(Math.abs(delta30), 1)}`}</p>
                  <p className="text-xs text-dim">{delta30 === null ? "sin datos de hace 30 d" : "kg en 30 días"}</p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-silver">
                {target ? <span>Objetivo {formatNumber(target, 1)} kg · {avg7 !== null ? `${formatNumber(Math.abs(avg7 - target), 1)} kg ${avg7 > target ? "por bajar" : avg7 < target ? "por subir" : "¡alcanzado!"}` : ""}</span> : <Link href="/settings#objetivos" className="underline decoration-line-hi underline-offset-4">Define tu peso objetivo</Link>}
                {bmi ? <span>IMC {formatNumber(bmi, 1)} (orientativo)</span> : <Link href="/settings" className="underline decoration-line-hi underline-offset-4">Añade tu altura para ver el IMC</Link>}
              </div>
              <div className="mt-4 flex gap-1.5" role="tablist" aria-label="Periodo">
                {(Object.keys(RANGES) as Range[]).map((r) => (
                  <Link key={r} href={`/health/body?w=${r}`} role="tab" aria-selected={r === range} className={cn("flex h-8 flex-1 items-center justify-center rounded-lg text-xs font-medium", r === range ? "bg-fg text-bg" : "border border-line text-silver")}>
                    {RANGES[r]}
                  </Link>
                ))}
              </div>
              <div className="mt-3">{series.length > 1 ? <WeightTrend data={series} target={target} /> : <p className="text-sm text-dim">Registra al menos dos pesajes para ver la gráfica.</p>}</div>
            </>
          )}
        </Card>

        {!!weekly?.length && (
          <Card>
            <CardHeader title="Media semanal" />
            <List>
              {weekly.map((w, i) => {
                const prev = weekly[i + 1];
                const d = prev ? toNumber(w.avg_weight_kg) - toNumber(prev.avg_weight_kg) : null;
                return (
                  <Row
                    key={w.week_start}
                    title={`Semana del ${formatShortDate(w.week_start!)}`}
                    meta={`${w.weigh_ins} ${w.weigh_ins === 1 ? "pesaje" : "pesajes"}`}
                    value={<>{formatNumber(toNumber(w.avg_weight_kg), 2)} kg{d !== null && <span className="ml-2 text-xs text-dim">{d > 0 ? "+" : d < 0 ? "−" : "±"}{formatNumber(Math.abs(d), 2)}</span>}</>}
                  />
                );
              })}
            </List>
          </Card>
        )}

        {ws.length > 0 && (
          <Card>
            <CardHeader title="Pesajes" />
            <List>
              {[...ws].reverse().slice(0, 10).map((w) => (
                <Row key={w.id} title={`${formatNumber(w.kg, 2)} kg`} meta={`${relativeDay(w.measured_on, today)}${w.body_fat_pct ? ` · ${formatNumber(toNumber(w.body_fat_pct), 1)} % grasa` : ""}`} action={<DeleteButton table="body_weights" id={w.id} label={`peso del ${w.measured_on}`} />} />
              ))}
            </List>
          </Card>
        )}

        <Card>
          <CardHeader title="Medidas" icon={<Ruler className="size-3.5" />} action={<MeasurementsButton today={today} last={lastValues} />} />
          {!mB ? (
            <p className="text-sm text-dim">Sin medidas todavía.</p>
          ) : (
            <>
              {ms.length > 1 && (
                <form className="mb-3 grid grid-cols-2 gap-2" method="get">
                  <input type="hidden" name="w" value={range} />
                  {[{ n: "a", v: mA?.measured_on, l: "Desde" }, { n: "b", v: mB.measured_on, l: "Hasta" }].map((s) => (
                    <label key={s.n} className="flex flex-col gap-1 text-xs text-silver">
                      {s.l}
                      <select name={s.n} defaultValue={s.v} className="h-10 rounded-lg border border-line bg-bg/60 px-2 text-fg">
                        {ms.map((m) => <option key={m.id} value={m.measured_on}>{formatShortDate(m.measured_on)}</option>)}
                      </select>
                    </label>
                  ))}
                  <button type="submit" className="col-span-2 h-9 rounded-lg border border-line text-sm text-silver hover:text-fg">Comparar</button>
                </form>
              )}
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-wider text-dim">
                    <th className="py-1 font-medium">cm</th>
                    {mA && <th className="py-1 text-right font-medium">{formatShortDate(mA.measured_on)}</th>}
                    <th className="py-1 text-right font-medium">{formatShortDate(mB.measured_on)}</th>
                    {mA && <th className="py-1 text-right font-medium">Cambio</th>}
                  </tr>
                </thead>
                <tbody className="tabular divide-y divide-line">
                  {MEASURE_FIELDS.map((f) => {
                    const a = mA ? (mA[f.name as keyof typeof mA] as number | null) : null;
                    const b = mB[f.name as keyof typeof mB] as number | null;
                    if (a === null && b === null) return null;
                    const d = a !== null && b !== null ? toNumber(b) - toNumber(a) : null;
                    return (
                      <tr key={f.name}>
                        <td className="py-2 text-silver">{f.label}</td>
                        {mA && <td className="py-2 text-right">{a !== null ? formatNumber(toNumber(a), 1) : "—"}</td>}
                        <td className="py-2 text-right">{b !== null ? formatNumber(toNumber(b), 1) : "—"}</td>
                        {mA && <td className="py-2 text-right text-silver">{d === null ? "—" : `${d > 0 ? "+" : d < 0 ? "−" : "±"}${formatNumber(Math.abs(d), 1)}`}</td>}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <div className="mt-3 flex justify-end">
                <DeleteButton table="body_measurements" id={mB.id} label={`medidas del ${mB.measured_on}`} />
              </div>
            </>
          )}
        </Card>

        <Card>
          <CardHeader title="Fotos de progreso" icon={<Camera className="size-3.5" />} action={<PhotoUploadButton today={today} />} />
          {gallery.length === 0 ? <p className="text-sm text-dim">Sin fotos. Se guardan en privado y solo tú puedes verlas.</p> : <PhotoGallery photos={gallery} labelFor={labels} />}
        </Card>
      </div>
    </>
  );
}
