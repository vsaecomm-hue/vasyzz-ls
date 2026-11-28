"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useTransition } from "react";
import { Check, Eye, Pencil, Plus, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { SheetButton } from "@/components/ui/sheet-button";
import { useToast } from "@/components/ui/toast";
import { useActionForm } from "@/hooks/use-action-form";
import { cn } from "@/lib/cn";
import { logEnglishSession, reviewVocab, saveJournal, saveVocab, setMastered } from "./actions";
import { ACTIVITY_LABEL } from "./types";

const TABS = [
  { href: "/english", label: "Práctica" },
  { href: "/english/vocab", label: "Vocabulario" },
  { href: "/english/journal", label: "Diario" },
];

export function EnglishTabs() {
  const path = usePathname();
  return (
    <nav aria-label="Secciones de English" className="mb-4 flex gap-1.5">
      {TABS.map((t) => {
        const active = t.href === "/english" ? path === "/english" : path.startsWith(t.href);
        return (
          <Link key={t.href} href={t.href} aria-current={active ? "page" : undefined} className={cn("flex h-9 flex-1 items-center justify-center rounded-full text-sm font-medium transition-colors", active ? "bg-fg text-bg" : "border border-line text-silver hover:text-fg")}>
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

function SessionForm({ today, onDone }: { today: string; onDone: () => void }) {
  const { onSubmit, pending, fieldErrors: e } = useActionForm(logEnglishSession, { onSuccess: onDone });
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 pb-2">
      <div className="grid grid-cols-4 gap-2">
        {[15, 20, 30, 45].map((m) => (
          <label key={m} className="cursor-pointer">
            <input type="radio" name="minutes_preset" value={m} className="peer sr-only" onChange={(ev) => { const f = ev.currentTarget.form; const i = f?.elements.namedItem("minutes") as HTMLInputElement | null; if (i) i.value = String(m); }} />
            <span className="grid h-11 place-items-center rounded-xl border border-line text-sm font-medium text-silver peer-checked:border-fg peer-checked:bg-fg peer-checked:text-bg">{m} min</span>
          </label>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Minutos" error={e.minutes}><Input name="minutes" inputMode="numeric" required /></Field>
        <Field label="Actividad"><Select name="activity" defaultValue="listening">{Object.entries(ACTIVITY_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></Field>
      </div>
      <Field label="Fecha" error={e.day}><Input name="day" type="date" defaultValue={today} max={today} required /></Field>
      <Field label="Qué hiciste" error={e.note}><Textarea name="note" maxLength={1000} className="min-h-16" placeholder="Opcional: podcast, serie, clase…" /></Field>
      <Button type="submit" pending={pending}>Guardar práctica</Button>
    </form>
  );
}
export function NewSessionButton({ today, primary }: { today: string; primary?: boolean }) {
  return <SheetButton title="Práctica de inglés" label="Registrar práctica" icon={<Plus className="size-4" aria-hidden />} variant={primary ? "primary" : "secondary"} size={primary ? "md" : "sm"} className={primary ? "w-full" : undefined}>{(close) => <SessionForm today={today} onDone={close} />}</SheetButton>;
}

// ---------------------------------------------------------------------------
export type Vocab = { id: string; term: string; meaning: string | null; example: string | null; mastered: boolean; next_review_on: string | null; review_step: number };

function VocabForm({ word, onDone }: { word?: Vocab; onDone: () => void }) {
  const { onSubmit, pending, fieldErrors: e } = useActionForm(saveVocab, { onSuccess: onDone });
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 pb-2">
      {word && <input type="hidden" name="id" value={word.id} />}
      <Field label="Palabra o expresión" error={e.term}><Input name="term" defaultValue={word?.term ?? ""} required maxLength={120} autoFocus autoCapitalize="none" lang="en" /></Field>
      <Field label="Significado" error={e.meaning}><Input name="meaning" defaultValue={word?.meaning ?? ""} maxLength={500} /></Field>
      <Field label="Ejemplo" error={e.example}><Textarea name="example" defaultValue={word?.example ?? ""} maxLength={500} className="min-h-16" lang="en" /></Field>
      <Button type="submit" pending={pending}>{word ? "Guardar" : "Añadir palabra"}</Button>
    </form>
  );
}
export function NewVocabButton() {
  return <SheetButton title="Nueva palabra" label="Palabra" icon={<Plus className="size-4" aria-hidden />}>{(close) => <VocabForm onDone={close} />}</SheetButton>;
}
export function EditVocabButton({ word }: { word: Vocab }) {
  return <SheetButton title="Editar palabra" label="" ariaLabel={`Editar ${word.term}`} icon={<Pencil className="size-4" />} variant="ghost" size="icon">{(close) => <VocabForm word={word} onDone={close} />}</SheetButton>;
}

export function MasteredToggle({ word }: { word: Vocab }) {
  const [pending, start] = useTransition();
  const toast = useToast();
  return (
    <Button variant="ghost" size="icon" pending={pending} aria-label={word.mastered ? `Volver a repasar ${word.term}` : `Marcar ${word.term} como dominada`} onClick={() => start(async () => {
      const r = await setMastered(word.id, !word.mastered);
      if (r) toast(r.ok ? "success" : "error", r.message);
    })}>
      {!pending && (word.mastered ? <RotateCcw className="size-4" /> : <Check className="size-4" />)}
    </Button>
  );
}

/** Flashcard review of words that are due today. */
export function ReviewDeck({ words }: { words: Vocab[] }) {
  // Freeze today's deck: each answer refreshes server data (the due list
  // shrinks), which must not shift the card being reviewed.
  const [deck] = useState(words);
  const [i, setI] = useState(0);
  const [shown, setShown] = useState(false);
  const [pending, start] = useTransition();
  const toast = useToast();
  const w = deck[i];
  if (!w) return <p className="text-sm text-dim">{deck.length ? "¡Repaso de hoy terminado!" : "No tienes palabras pendientes de repaso hoy."}</p>;
  const answer = (knew: boolean) => start(async () => {
    const r = await reviewVocab(w.id, knew);
    if (r && !r.ok) toast("error", r.message);
    else if (r?.message.includes("dominada")) toast("success", r.message);
    setShown(false);
    setI((x) => x + 1);
  });
  return (
    <div className="flex flex-col gap-3" aria-live="polite">
      <p className="text-xs text-dim">{i + 1} de {deck.length}</p>
      <div className="grid min-h-36 place-items-center rounded-2xl border border-line bg-card-hi p-4 text-center">
        <div>
          <p className="text-2xl font-semibold" lang="en">{w.term}</p>
          {shown && (
            <>
              <p className="mt-2 text-[15px] text-silver">{w.meaning || "Sin significado guardado"}</p>
              {w.example && <p className="mt-1 text-sm italic text-dim" lang="en">“{w.example}”</p>}
            </>
          )}
        </div>
      </div>
      {!shown ? (
        <Button variant="secondary" onClick={() => setShown(true)}><Eye className="size-4" aria-hidden /> Mostrar significado</Button>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" pending={pending} onClick={() => answer(false)}><X className="size-4" aria-hidden /> No lo sabía</Button>
          <Button pending={pending} onClick={() => answer(true)}><Check className="size-4" aria-hidden /> Lo sabía</Button>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
export type Journal = { id: string; entry_on: string; title: string | null; body: string };

function JournalForm({ entry, today, onDone }: { entry?: Journal; today: string; onDone: () => void }) {
  const { onSubmit, pending, fieldErrors: e } = useActionForm(saveJournal, { onSuccess: onDone });
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 pb-2">
      {entry && <input type="hidden" name="id" value={entry.id} />}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Fecha" error={e.entry_on}><Input name="entry_on" type="date" defaultValue={entry?.entry_on ?? today} max={today} required /></Field>
        <Field label="Título" error={e.title}><Input name="title" defaultValue={entry?.title ?? ""} maxLength={160} /></Field>
      </div>
      <Field label="Entrada (en inglés)" error={e.body}><Textarea name="body" defaultValue={entry?.body ?? ""} required maxLength={20000} className="min-h-48" lang="en" spellCheck /></Field>
      <Button type="submit" pending={pending}>Guardar entrada</Button>
    </form>
  );
}
export function NewJournalButton({ today }: { today: string }) {
  return <SheetButton title="Nueva entrada" label="Entrada" icon={<Plus className="size-4" aria-hidden />}>{(close) => <JournalForm today={today} onDone={close} />}</SheetButton>;
}
export function EditJournalButton({ entry, today }: { entry: Journal; today: string }) {
  return <SheetButton title="Editar entrada" label="" ariaLabel={`Editar entrada del ${entry.entry_on}`} icon={<Pencil className="size-4" />} variant="ghost" size="icon">{(close) => <JournalForm entry={entry} today={today} onDone={close} />}</SheetButton>;
}
