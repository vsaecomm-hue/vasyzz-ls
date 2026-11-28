import type { Metadata } from "next";
import Link from "next/link";
import { MessageSquare } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { DeleteButton } from "@/features/logging/delete-button";
import { getUserContext } from "@/features/profile/queries";
import { formatDateSmart } from "@/lib/dates";

export const metadata: Metadata = { title: "Historial del asistente" };

export default async function AssistantHistoryPage() {
  const { supabase, today, tz: timezone } = await getUserContext();
  const { data } = await supabase.from("ai_conversations").select("id, title, updated_at").order("updated_at", { ascending: false }).limit(200);
  const day = (ts: string) => new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(new Date(ts));
  return (
    <>
      <PageHeader eyebrow="Asistente" title="Historial" />
      <Card className="p-0">
        <div className="px-4 pt-4"><CardHeader title={`${data?.length ?? 0} conversaciones`} /></div>
        {!data?.length && <p className="px-4 pb-4 text-sm text-dim">Aún no has hablado con el asistente. <Link href="/assistant" className="text-fg underline">Empieza una conversación</Link>.</p>}
        <ul className="divide-y divide-line">
          {(data ?? []).map((c) => (
            <li key={c.id} className="flex items-center gap-2 pr-3">
              <Link href={`/assistant?c=${c.id}`} className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3.5 hover:bg-card-hi">
                <MessageSquare className="size-4 shrink-0 text-dim" aria-hidden />
                <span className="min-w-0">
                  <span className="block truncate text-[15px]">{c.title || "Sin título"}</span>
                  <span className="block text-xs text-dim">{formatDateSmart(day(c.updated_at), today)}</span>
                </span>
              </Link>
              <DeleteButton table="ai_conversations" id={c.id} label={`conversación «${c.title ?? ""}»`} />
            </li>
          ))}
        </ul>
      </Card>
      <p className="mt-3 px-1 text-xs text-dim">Las conversaciones se guardan solo en tu base de datos. Al eliminar una se borran también todos sus mensajes.</p>
    </>
  );
}
