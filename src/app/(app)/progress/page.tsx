import type { Metadata } from "next";
import { CheckSquare } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { DeleteButton } from "@/features/logging/delete-button";
import { QuickAddButton, QuickAddLink } from "@/features/logging/quick-buttons";
import { TaskCheck } from "@/features/productivity/task-check";
import { getUserContext } from "@/features/profile/queries";
import { relativeDay } from "@/lib/dates";

export const metadata: Metadata = { title: "Progress" };

const PRIORITY = { 1: "Alta", 2: "Media", 3: "Baja" } as const;

export default async function ProgressPage() {
  const { supabase, today } = await getUserContext();
  const [{ data: pending }, { data: done }] = await Promise.all([
    supabase.from("tasks").select("id, title, due_on, priority").eq("status", "todo").order("due_on", { ascending: true, nullsFirst: false }).order("priority").order("created_at"),
    supabase.from("tasks").select("id, title, completed_at").eq("status", "done").order("completed_at", { ascending: false }).limit(15),
  ]);

  return (
    <>
      <PageHeader eyebrow="Productividad" title="Progress" />
      <div className="flex flex-col gap-3">
        <Card>
          <CardHeader title={`Pendientes · ${pending?.length ?? 0}`} icon={<CheckSquare className="size-3.5 text-silver" />} action={<QuickAddButton kind="task" label="Crear tarea" />} />
          {!pending?.length ? (
            <EmptyState title="Nada pendiente" text="Crea tareas para organizar tu día." action={<QuickAddLink kind="task">Nueva tarea</QuickAddLink>} />
          ) : (
            <ul className="divide-y divide-line">
              {pending.map((t) => (
                <li key={t.id} className="flex min-h-14 items-center gap-3 py-2">
                  <TaskCheck id={t.id} done={false} title={t.title} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px]">{t.title}</p>
                    <p className={`tabular text-xs ${t.due_on && t.due_on < today ? "text-bad" : "text-dim"}`}>
                      {PRIORITY[t.priority as 1 | 2 | 3]}
                      {t.due_on ? ` · ${t.due_on < today ? "vencida " : ""}${relativeDay(t.due_on, today)}` : ""}
                    </p>
                  </div>
                  <DeleteButton table="tasks" id={t.id} label={t.title} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        {!!done?.length && (
          <Card>
            <CardHeader title="Completadas recientemente" />
            <ul className="divide-y divide-line">
              {done.map((t) => (
                <li key={t.id} className="flex min-h-12 items-center gap-3 py-2">
                  <TaskCheck id={t.id} done title={t.title} />
                  <p className="min-w-0 flex-1 truncate text-[15px] text-dim line-through decoration-line-hi">{t.title}</p>
                  <DeleteButton table="tasks" id={t.id} label={t.title} />
                </li>
              ))}
            </ul>
          </Card>
        )}
        <p className="px-1 text-xs text-dim">Hábitos y rachas, objetivos por periodo, calendario e inglés: Fase 3. Estadísticas: Fase 4.</p>
      </div>
    </>
  );
}
