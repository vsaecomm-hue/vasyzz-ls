import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { EditJournalButton, EnglishTabs, NewJournalButton } from "@/features/english/components";
import { DeleteButton } from "@/features/logging/delete-button";
import { getUserContext } from "@/features/profile/queries";
import { formatLongDate } from "@/lib/dates";

export const metadata: Metadata = { title: "Diario de inglés" };

export default async function JournalPage() {
  const { supabase, today } = await getUserContext();
  const { data } = await supabase.from("english_journal").select("id, entry_on, title, body").order("entry_on", { ascending: false }).order("created_at", { ascending: false }).limit(100);
  return (
    <>
      <PageHeader eyebrow="English" title="Diario" />
      <EnglishTabs />
      <div className="flex flex-col gap-3">
        <Card>
          <CardHeader title={`${data?.length ?? 0} entradas`} action={<NewJournalButton today={today} />} />
          {!data?.length && <p className="text-sm text-dim">Escribe unas líneas en inglés sobre tu día. Es una de las formas más eficaces de practicar writing.</p>}
        </Card>
        {(data ?? []).map((j) => (
          <Card key={j.id}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs text-dim">{formatLongDate(j.entry_on)}</p>
                {j.title && <h2 className="truncate text-[17px] font-semibold" lang="en">{j.title}</h2>}
              </div>
              <div className="flex shrink-0"><EditJournalButton entry={j} today={today} /><DeleteButton table="english_journal" id={j.id} label={`entrada del ${j.entry_on}`} /></div>
            </div>
            <p className="mt-2 whitespace-pre-wrap text-[15px] leading-relaxed text-silver" lang="en">{j.body}</p>
            <p className="tabular mt-2 text-[11px] text-dim">{j.body.trim().split(/\s+/).length} palabras</p>
          </Card>
        ))}
      </div>
    </>
  );
}
