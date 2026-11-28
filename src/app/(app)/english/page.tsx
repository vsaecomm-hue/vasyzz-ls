import type { Metadata } from "next";
import Link from "next/link";
import { Flame, Languages } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { List, Row } from "@/components/ui/list";
import { ProgressBar } from "@/components/ui/progress";
import { BarTrend } from "@/components/charts/charts";
import { EnglishTabs, NewSessionButton } from "@/features/english/components";
import { ACTIVITY_LABEL } from "@/features/english/types";
import { DeleteButton } from "@/features/logging/delete-button";
import { getUserContext } from "@/features/profile/queries";
import { addDays, formatShortDate, parseISODate, relativeDay } from "@/lib/dates";
import { formatDuration, pct } from "@/lib/format";
import { habitStats } from "@/lib/habits";

export const metadata: Metadata = { title: "English" };

export default async function EnglishPage() {
  const { supabase, today } = await getUserContext();
  const weekStart = addDays(today, 1 - (parseISODate(today).getUTCDay() || 7));
  const [{ data: sessions }, { data: targets }, { count: due }] = await Promise.all([
    supabase.from("english_sessions").select("id, practiced_on, minutes, activity, note").gte("practiced_on", addDays(weekStart, -7 * 52)).order("practiced_on", { ascending: false }).order("created_at", { ascending: false }),
    supabase.from("user_targets").select("english_minutes_week").maybeSingle(),
    supabase.from("english_vocab").select("id", { count: "exact", head: true }).eq("mastered", false).lte("next_review_on", today),
  ]);
  const all = sessions ?? [];
  const week = all.filter((s) => s.practiced_on >= weekStart).reduce((a, s) => a + s.minutes, 0);
  const target = targets?.english_minutes_week ?? null;
  const perDay = new Map<string, number>();
  for (const s of all) perDay.set(s.practiced_on, (perDay.get(s.practiced_on) ?? 0) + s.minutes);
  const first = all.at(-1)?.practiced_on ?? today;
  const streak = habitStats({ frequency: "daily", target_count: 1, days_of_week: null, created_on: first }, perDay, today);
  const weeks = Array.from({ length: 8 }, (_, i) => {
    const ws = addDays(weekStart, -7 * (7 - i));
    const total = all.filter((s) => s.practiced_on >= ws && s.practiced_on <= addDays(ws, 6)).reduce((a, s) => a + s.minutes, 0);
    return { key: ws, label: i === 7 ? "Esta" : formatShortDate(ws).split(" ")[0], title: `Semana del ${formatShortDate(ws)}`, value: total || null };
  });
  const byActivity = new Map<string, number>();
  for (const s of all.filter((x) => x.practiced_on > addDays(today, -30))) byActivity.set(s.activity, (byActivity.get(s.activity) ?? 0) + s.minutes);

  return (
    <>
      <PageHeader eyebrow="English Tracker" title="English" />
      <EnglishTabs />
      <div className="flex flex-col gap-3">
        <Card>
          <CardHeader title="Esta semana" icon={<Languages className="size-3.5" />} />
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="tabular text-[32px] font-semibold leading-none">{week}<span className="text-base text-dim"> min{target ? ` / ${target}` : ""}</span></p>
              <p className="mt-1 text-xs text-dim">{target ? `${Math.round(pct(week, target))} % del objetivo semanal` : <Link href="/settings#objetivos" className="underline decoration-line-hi underline-offset-4">Define tu objetivo semanal</Link>}</p>
            </div>
            <span className="tabular flex items-center gap-1.5 rounded-xl bg-card-hi px-3 py-2 text-sm font-semibold" aria-label={`Racha de ${streak.current} días, mejor ${streak.best}`}>
              <Flame className={streak.current ? "size-4 text-nutrition" : "size-4 text-dim"} aria-hidden /> {streak.current} {streak.current === 1 ? "día" : "días"}
            </span>
          </div>
          {target ? <ProgressBar className="mt-3" value={pct(week, target)} color="var(--color-sleep)" label="Minutos de inglés sobre objetivo semanal" /> : null}
          <div className="mt-4"><NewSessionButton today={today} primary /></div>
          {!!due && <Link href="/english/vocab" className="mt-3 block rounded-xl border border-line px-3 py-2.5 text-sm text-silver hover:text-fg">Tienes {due} {due === 1 ? "palabra" : "palabras"} para repasar hoy →</Link>}
        </Card>

        {all.length > 0 && (
          <Card>
            <CardHeader title="Últimas 8 semanas" />
            <BarTrend data={weeks} target={target} unit="min" color="var(--color-sleep)" ariaLabel="Minutos de inglés por semana" />
            <p className="mt-2 text-xs text-dim">Constancia (30 días): {streak.consistency ?? 0} % de días con práctica · mejor racha {streak.best} días</p>
            {byActivity.size > 0 && (
              <p className="mt-1 text-xs text-dim">Últimos 30 días: {[...byActivity.entries()].sort((a, b) => b[1] - a[1]).map(([k, m]) => `${ACTIVITY_LABEL[k]} ${formatDuration(m)}`).join(" · ")}</p>
            )}
          </Card>
        )}

        <Card>
          <CardHeader title="Historial de sesiones" />
          {all.length === 0 ? <p className="text-sm text-dim">Sin sesiones. Registra lo que practicas cada día para ver tu constancia.</p> : (
            <List>
              {all.slice(0, 30).map((s) => (
                <Row key={s.id} title={`${ACTIVITY_LABEL[s.activity]} · ${formatDuration(s.minutes)}`} meta={[relativeDay(s.practiced_on, today), s.note].filter(Boolean).join(" · ")} action={<DeleteButton table="english_sessions" id={s.id} label="sesión" />} />
              ))}
            </List>
          )}
        </Card>
      </div>
    </>
  );
}
