"use client";

import { Bar, BarChart, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatShortDate, formatWeekday } from "@/lib/dates";
import { formatNumber } from "@/lib/format";

const axisTick = { fill: "var(--color-dim)", fontSize: 11 };

function TooltipBox({ title, value }: { title: string; value: string }) {
  return (
    <div className="rounded-xl border border-line-hi bg-card-hi px-3 py-2 text-xs shadow-xl shadow-black/40">
      <p className="text-dim">{title}</p>
      <p className="tabular text-sm font-semibold text-fg">{value}</p>
    </div>
  );
}

/** Single-series daily calories with the target as a dashed reference line. */
export function KcalWeekChart({ data, target, today }: { data: { day: string; kcal: number }[]; target: number | null; today: string }) {
  return (
    <div className="h-36 w-full" role="img" aria-label={`Calorías de los últimos 7 días: ${data.map((d) => `${formatWeekday(d.day)} ${d.kcal}`).join(", ")}`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 0, left: 0, bottom: 0 }} barCategoryGap="28%">
          <XAxis
            dataKey="day"
            tickFormatter={(d: string) => (d === today ? "Hoy" : formatWeekday(d))}
            tick={axisTick}
            axisLine={false}
            tickLine={false}
            interval={0}
          />
          <YAxis hide domain={[0, (max: number) => Math.max(max, target ?? 0) * 1.1 || 100]} />
          <Tooltip
            cursor={{ fill: "rgb(255 255 255 / 0.04)" }}
            content={({ active, payload }) =>
              active && payload?.[0] ? (
                <TooltipBox title={formatShortDate(String(payload[0].payload.day))} value={`${formatNumber(Number(payload[0].value))} kcal`} />
              ) : null
            }
          />
          {target ? <ReferenceLine y={target} stroke="var(--color-silver)" strokeDasharray="4 4" strokeOpacity={0.6} /> : null}
          <Bar dataKey="kcal" fill="var(--color-nutrition)" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Body-weight trend (single series, 2px line, markers on hover only). */
export function WeightChart({ data, target }: { data: { day: string; weight_kg: number }[]; target: number | null }) {
  const values = data.map((d) => Number(d.weight_kg));
  const lo = Math.min(...values, target ?? Infinity);
  const hi = Math.max(...values, target ?? -Infinity);
  const pad = Math.max(0.5, (hi - lo) * 0.15);
  return (
    <div className="h-32 w-full" role="img" aria-label={`Evolución del peso: ${data.length} registros, de ${values[0]} a ${values.at(-1)} kg`}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
          <XAxis
            dataKey="day"
            tickFormatter={(d: string) => formatShortDate(d)}
            tick={axisTick}
            axisLine={false}
            tickLine={false}
            minTickGap={40}
          />
          <YAxis hide domain={[lo - pad, hi + pad]} />
          <Tooltip
            cursor={{ stroke: "var(--color-line-hi)", strokeWidth: 1 }}
            content={({ active, payload }) =>
              active && payload?.[0] ? (
                <TooltipBox title={formatShortDate(String(payload[0].payload.day))} value={`${formatNumber(Number(payload[0].value), 2)} kg`} />
              ) : null
            }
          />
          {target ? <ReferenceLine y={target} stroke="var(--color-silver)" strokeDasharray="4 4" strokeOpacity={0.6} /> : null}
          <Line
            type="monotone"
            dataKey="weight_kg"
            stroke="var(--color-fg)"
            strokeWidth={2}
            dot={data.length === 1 ? { r: 4, fill: "var(--color-fg)", stroke: "var(--color-card)", strokeWidth: 2 } : false}
            activeDot={{ r: 5, fill: "var(--color-fg)", stroke: "var(--color-card)", strokeWidth: 2 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/**
 * Generic single-series bar trend. `labels` are pre-formatted on the server so
 * the chart stays dumb; `target` draws a dashed reference line.
 */
export function BarTrend({
  data,
  target,
  unit,
  color = "var(--color-nutrition)",
  height = 160,
  ariaLabel,
}: {
  data: { key: string; label: string; title: string; value: number | null }[];
  target?: number | null;
  unit: string;
  color?: string;
  height?: number;
  ariaLabel: string;
}) {
  const max = Math.max(0, ...data.map((d) => d.value ?? 0), target ?? 0);
  return (
    <div className="w-full" style={{ height }} role="img" aria-label={ariaLabel}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 0, left: 0, bottom: 0 }} barCategoryGap={data.length > 20 ? "18%" : "28%"}>
          <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} interval={data.length > 14 ? Math.ceil(data.length / 7) - 1 : 0} />
          <YAxis hide domain={[0, max * 1.1 || 100]} />
          <Tooltip
            cursor={{ fill: "rgb(255 255 255 / 0.04)" }}
            content={({ active, payload }) =>
              active && payload?.[0] ? (
                <TooltipBox
                  title={String(payload[0].payload.title)}
                  value={payload[0].value === null || payload[0].value === undefined ? "Sin registros" : `${formatNumber(Number(payload[0].value))} ${unit}`}
                />
              ) : null
            }
          />
          {target ? <ReferenceLine y={target} stroke="var(--color-silver)" strokeDasharray="4 4" strokeOpacity={0.6} /> : null}
          <Bar dataKey="value" fill={color} radius={[4, 4, 0, 0]} maxBarSize={26} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Weight: daily weigh-ins (thin, muted) + 7-day rolling average (primary). */
export function WeightTrend({
  data,
  target,
}: {
  data: { day: string; weight: number | null; avg7: number | null }[];
  target: number | null;
}) {
  const vals = data.flatMap((d) => [d.weight, d.avg7]).filter((v): v is number => v !== null);
  const lo = Math.min(...vals, target ?? Infinity);
  const hi = Math.max(...vals, target ?? -Infinity);
  const pad = Math.max(0.5, (hi - lo) * 0.12);
  return (
    <div>
      <div className="mb-2 flex gap-4 text-xs text-silver" aria-hidden>
        <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded bg-fg" />Media 7 días</span>
        <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded bg-dim" />Pesaje diario</span>
        {target ? <span className="flex items-center gap-1.5"><span className="w-4 border-t border-dashed border-silver" />Objetivo</span> : null}
      </div>
      <div className="h-44 w-full" role="img" aria-label={`Evolución del peso: ${vals.length ? `de ${vals[0]} a ${vals.at(-1)} kg` : "sin datos"}`}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
            <XAxis dataKey="day" tickFormatter={(d: string) => formatShortDate(d)} tick={axisTick} axisLine={false} tickLine={false} minTickGap={40} />
            <YAxis hide domain={[lo - pad, hi + pad]} />
            <Tooltip
              cursor={{ stroke: "var(--color-line-hi)", strokeWidth: 1 }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const p = payload[0].payload as { day: string; weight: number | null; avg7: number | null };
                return (
                  <div className="rounded-xl border border-line-hi bg-card-hi px-3 py-2 text-xs shadow-xl shadow-black/40">
                    <p className="text-dim">{formatShortDate(p.day)}</p>
                    <p className="tabular text-fg">Pesaje: {p.weight !== null ? `${formatNumber(p.weight, 2)} kg` : "—"}</p>
                    <p className="tabular font-semibold text-fg">Media 7 d: {p.avg7 !== null ? `${formatNumber(p.avg7, 2)} kg` : "—"}</p>
                  </div>
                );
              }}
            />
            {target ? <ReferenceLine y={target} stroke="var(--color-silver)" strokeDasharray="4 4" strokeOpacity={0.6} /> : null}
            <Line type="monotone" dataKey="weight" stroke="var(--color-dim)" strokeWidth={1.5} connectNulls dot={{ r: 2.5, fill: "var(--color-dim)", strokeWidth: 0 }} activeDot={{ r: 4 }} />
            <Line type="monotone" dataKey="avg7" stroke="var(--color-fg)" strokeWidth={2} connectNulls dot={false} activeDot={{ r: 5, fill: "var(--color-fg)", stroke: "var(--color-card)", strokeWidth: 2 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/** Exercise progression: best estimated 1RM and top working weight per session (same unit → one axis). */
export function ProgressionChart({ data }: { data: { day: string; e1rm: number | null; top: number | null }[] }) {
  const vals = data.flatMap((d) => [d.e1rm, d.top]).filter((v): v is number => v !== null);
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  const pad = Math.max(1, (hi - lo) * 0.15);
  return (
    <div>
      <div className="mb-2 flex gap-4 text-xs text-silver" aria-hidden>
        <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded bg-fg" />1RM estimado</span>
        <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded" style={{ background: "var(--color-activity)" }} />Peso máximo</span>
      </div>
      <div className="h-48 w-full" role="img" aria-label={`Progresión: ${data.length} sesiones, 1RM estimado de ${data[0]?.e1rm ?? "—"} a ${data.at(-1)?.e1rm ?? "—"} kg`}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
            <XAxis dataKey="day" tickFormatter={(d: string) => formatShortDate(d)} tick={axisTick} axisLine={false} tickLine={false} minTickGap={36} />
            <YAxis hide domain={[lo - pad, hi + pad]} />
            <Tooltip
              cursor={{ stroke: "var(--color-line-hi)", strokeWidth: 1 }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const p = payload[0].payload as { day: string; e1rm: number | null; top: number | null };
                return (
                  <div className="rounded-xl border border-line-hi bg-card-hi px-3 py-2 text-xs shadow-xl shadow-black/40">
                    <p className="text-dim">{formatShortDate(p.day)}</p>
                    <p className="tabular font-semibold text-fg">1RM≈ {p.e1rm !== null ? `${formatNumber(p.e1rm, 1)} kg` : "—"}</p>
                    <p className="tabular text-fg">Peso máx.: {p.top !== null ? `${formatNumber(p.top, 1)} kg` : "—"}</p>
                  </div>
                );
              }}
            />
            <Line type="monotone" dataKey="top" stroke="var(--color-activity)" strokeWidth={2} connectNulls dot={{ r: 3, fill: "var(--color-activity)", strokeWidth: 0 }} />
            <Line type="monotone" dataKey="e1rm" stroke="var(--color-fg)" strokeWidth={2} connectNulls dot={{ r: 3, fill: "var(--color-fg)", strokeWidth: 0 }} activeDot={{ r: 5, stroke: "var(--color-card)", strokeWidth: 2 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/** Income vs expense per month: two series, same unit → grouped bars, one axis, legend. */
export function IncomeExpenseChart({ data, currency = "EUR", aLabel = "Ingresos", bLabel = "Gastos", showBalance = true }: { data: { key: string; label: string; title: string; income: number; expense: number }[]; currency?: string; aLabel?: string; bLabel?: string; showBalance?: boolean }) {
  const money = (n: number) => new Intl.NumberFormat("es-ES", { style: "currency", currency, maximumFractionDigits: 0 }).format(n);
  return (
    <div>
      <div className="mb-2 flex gap-4 text-xs text-silver" aria-hidden>
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: "var(--color-water)" }} />{aLabel}</span>
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: "var(--color-nutrition)" }} />{bLabel}</span>
      </div>
      <div className="h-48 w-full" role="img" aria-label={`${aLabel} y ${bLabel.toLowerCase()}: ${data.map((d) => `${d.title} ${money(d.income)} / ${money(d.expense)}`).join("; ")}`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 0, left: 0, bottom: 0 }} barGap={2} barCategoryGap="24%">
            <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} interval={0} />
            <YAxis hide domain={[(min: number) => Math.min(0, min), "auto"]} />
            <ReferenceLine y={0} stroke="var(--color-line-hi)" />
            <Tooltip
              cursor={{ fill: "rgb(255 255 255 / 0.04)" }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const p = payload[0].payload as { title: string; income: number; expense: number };
                return (
                  <div className="rounded-xl border border-line-hi bg-card-hi px-3 py-2 text-xs shadow-xl shadow-black/40">
                    <p className="text-dim">{p.title}</p>
                    <p className="tabular text-fg">{aLabel}: {money(p.income)}</p>
                    <p className="tabular text-fg">{bLabel}: {money(p.expense)}</p>
                    {showBalance && <p className="tabular font-semibold text-fg">Balance: {money(p.income - p.expense)}</p>}
                  </div>
                );
              }}
            />
            <Bar dataKey="income" fill="var(--color-water)" radius={[4, 4, 0, 0]} maxBarSize={18} />
            <Bar dataKey="expense" fill="var(--color-nutrition)" radius={[4, 4, 0, 0]} maxBarSize={18} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/** Single-series line (e.g. cumulative savings). */
export function LineTrend({ data, unit, ariaLabel, target }: { data: { key: string; label: string; title: string; value: number }[]; unit: string; ariaLabel: string; target?: number | null }) {
  const vals = data.map((d) => d.value);
  const lo = Math.min(0, ...vals);
  const hi = Math.max(...vals, target ?? 0);
  return (
    <div className="h-40 w-full" role="img" aria-label={ariaLabel}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
          <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} interval={0} />
          <YAxis hide domain={[lo, hi * 1.1 || 1]} />
          <Tooltip
            cursor={{ stroke: "var(--color-line-hi)", strokeWidth: 1 }}
            content={({ active, payload }) => (active && payload?.[0] ? <TooltipBox title={String(payload[0].payload.title)} value={`${formatNumber(Number(payload[0].value), 2)} ${unit}`} /> : null)}
          />
          {target ? <ReferenceLine y={target} stroke="var(--color-silver)" strokeDasharray="4 4" strokeOpacity={0.6} /> : null}
          <Line type="monotone" dataKey="value" stroke="var(--color-fg)" strokeWidth={2} dot={{ r: 3, fill: "var(--color-fg)", strokeWidth: 0 }} activeDot={{ r: 5, stroke: "var(--color-card)", strokeWidth: 2 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
