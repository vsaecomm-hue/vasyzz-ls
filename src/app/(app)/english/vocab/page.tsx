import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { EditVocabButton, EnglishTabs, MasteredToggle, NewVocabButton, ReviewDeck, type Vocab } from "@/features/english/components";
import { DeleteButton } from "@/features/logging/delete-button";
import { getUserContext } from "@/features/profile/queries";
import { relativeDay } from "@/lib/dates";

export const metadata: Metadata = { title: "Vocabulario" };

export default async function VocabPage() {
  const { supabase, today } = await getUserContext();
  const { data } = await supabase.from("english_vocab").select("id, term, meaning, example, mastered, next_review_on, review_step").order("created_at", { ascending: false });
  const words: Vocab[] = data ?? [];
  const due = words.filter((w) => !w.mastered && w.next_review_on && w.next_review_on <= today);
  const mastered = words.filter((w) => w.mastered).length;
  return (
    <>
      <PageHeader eyebrow={`${words.length} palabras · ${mastered} dominadas`} title="Vocabulario" />
      <EnglishTabs />
      <div className="flex flex-col gap-3">
        <Card>
          <CardHeader title={`Repaso de hoy · ${due.length}`} />
          <ReviewDeck words={due} />
        </Card>
        <Card>
          <CardHeader title="Todas" action={<NewVocabButton />} />
          {words.length === 0 ? <p className="text-sm text-dim">Añade palabras nuevas: se programan para repasarlas mañana, en 3, 7, 14, 30 y 90 días.</p> : (
            <ul className="divide-y divide-line">
              {words.map((w) => (
                <li key={w.id} className="flex min-h-14 items-center gap-1 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px]" lang="en">{w.term}{w.mastered ? " ✓" : ""}</p>
                    <p className="truncate text-xs text-dim">{[w.meaning, w.mastered ? "dominada" : w.next_review_on ? `repaso ${relativeDay(w.next_review_on, today)}` : null].filter(Boolean).join(" · ")}</p>
                  </div>
                  <MasteredToggle word={w} />
                  <EditVocabButton word={w} />
                  <DeleteButton table="english_vocab" id={w.id} label={w.term} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
