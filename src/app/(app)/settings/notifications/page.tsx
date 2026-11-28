import type { Metadata } from "next";
import Link from "next/link";
import { Bell, CalendarClock } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { DeleteButton } from "@/features/logging/delete-button";
import { getUserContext } from "@/features/profile/queries";
import { DeviceIcon, NewReminderButton, PushToggle, ReminderSwitch } from "@/features/reminders/components";
import { formatDateSmart } from "@/lib/dates";

export const metadata: Metadata = { title: "Notificaciones" };

const KIND: Record<string, { label: string; href?: string }> = {
  supplement: { label: "Suplemento", href: "/health/supplements" },
  habit: { label: "Hábito", href: "/progress/habits" },
  task: { label: "Tarea", href: "/progress" },
  water: { label: "Agua" },
  custom: { label: "Personalizado" },
};
const DOW = ["L", "M", "X", "J", "V", "S", "D"];

export default async function NotificationsPage() {
  const { supabase, today, tz } = await getUserContext();
  const [{ data: devices }, { data: reminders }, { data: recent }] = await Promise.all([
    supabase.from("push_subscriptions").select("id, device, created_at, last_used_at").order("created_at"),
    supabase.from("reminders").select("id, entity_type, title, remind_time, remind_at, days_of_week, enabled").order("remind_time", { nullsFirst: false }),
    supabase.from("reminder_deliveries").select("sent_at").order("sent_at", { ascending: false }).limit(1),
  ]);
  const day = (ts: string) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date(ts));

  return (
    <>
      <PageHeader eyebrow="Ajustes" title="Notificaciones" />
      <div className="flex flex-col gap-3">
        <Card>
          <CardHeader title="Este dispositivo" icon={<Bell className="size-3.5" />} />
          <PushToggle deviceCount={devices?.length ?? 0} />
          {(devices?.length ?? 0) > 0 && (
            <ul className="mt-3 divide-y divide-line border-t border-line">
              {devices!.map((d) => (
                <li key={d.id} className="flex min-h-12 items-center gap-3 py-2">
                  <DeviceIcon />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px]">{d.device ?? "Dispositivo"}</span>
                    <span className="block text-xs text-dim">
                      Desde {formatDateSmart(day(d.created_at), today)}
                      {d.last_used_at ? ` · último aviso ${formatDateSmart(day(d.last_used_at), today)}` : ""}
                    </span>
                  </span>
                  <DeleteButton table="push_subscriptions" id={d.id} label={`dispositivo ${d.device ?? ""}`} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title="Recordatorios" icon={<CalendarClock className="size-3.5" />} action={<NewReminderButton />} />
          {!reminders?.length ? (
            <p className="text-sm text-dim">
              No tienes recordatorios. Puedes crearlos aquí (agua o personalizados) o al editar un{" "}
              <Link href="/health/supplements" className="text-fg underline">suplemento</Link> o un{" "}
              <Link href="/progress/habits" className="text-fg underline">hábito</Link>. Si ya lo has hecho ese día, no te aviso.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {reminders.map((r) => {
                const k = KIND[r.entity_type] ?? KIND.custom;
                const when = r.remind_time ? r.remind_time.slice(0, 5) : r.remind_at ? new Date(r.remind_at).toLocaleString("es-ES", { timeZone: tz, dateStyle: "short", timeStyle: "short" }) : "";
                const days = r.days_of_week?.length ? r.days_of_week.map((d) => DOW[d - 1]).join(" ") : "Todos los días";
                return (
                  <li key={r.id} className="flex min-h-14 items-center gap-2 py-2">
                    <span className="tabular w-12 shrink-0 text-[15px] font-semibold">{when}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px]">{r.title}</span>
                      <span className="block truncate text-xs text-dim">{k.label} · {r.remind_time ? days : "Una vez"}</span>
                    </span>
                    <ReminderSwitch id={r.id} enabled={r.enabled} label={r.title} />
                    {(r.entity_type === "water" || r.entity_type === "custom") && <DeleteButton table="reminders" id={r.id} label={`recordatorio ${r.title}`} />}
                  </li>
                );
              })}
            </ul>
          )}
          <p className="mt-3 text-xs text-dim">
            Se comprueban cada 5 minutos en tu zona horaria ({tz}).
            {recent?.[0] ? ` Último aviso enviado: ${formatDateSmart(day(recent[0].sent_at), today)}.` : ""}
          </p>
        </Card>
      </div>
    </>
  );
}
