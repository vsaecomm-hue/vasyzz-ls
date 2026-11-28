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
