"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { Loader2, Search } from "lucide-react";
import { Sheet } from "@/components/ui/sheet";
import { globalSearch, type SearchHit } from "./actions";

export function GlobalSearch({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Buscar">
      <SearchBody onNavigate={onClose} />
    </Sheet>
  );
}

function SearchBody({ onNavigate }: { onNavigate: () => void }) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<SearchHit[] | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    const t = setTimeout(() => {
      startTransition(async () => {
        try {
          setHits(await globalSearch(term));
        } catch {
          setHits([]);
        }
      });
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const visible = q.trim().length >= 2 ? hits : null;
  // Manual grouping (Object.groupBy needs iOS 17.4+).
  const groups: [string, SearchHit[]][] = [];
  for (const h of visible ?? []) {
    const g = groups.find(([name]) => name === h.group);
    if (g) g[1].push(h);
    else groups.push([h.group, [h]]);
  }

  return (
    <div className="flex min-h-[50dvh] flex-col gap-4 pb-2">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-dim" aria-hidden />
        <input
          autoFocus
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Tareas, comidas, gastos, entrenamientos…"
          className="h-12 w-full rounded-xl border border-line bg-bg/60 pl-10 pr-10 text-fg outline-none placeholder:text-dim focus:border-silver/60"
          aria-label="Buscar en tus datos"
        />
        {pending && <Loader2 className="absolute right-3.5 top-1/2 size-4 -translate-y-1/2 animate-spin text-dim" aria-hidden />}
      </div>

      {visible === null && <p className="px-1 text-sm text-dim">Escribe al menos 2 caracteres. Solo se buscan tus propios registros.</p>}
      {visible && visible.length === 0 && !pending && <p className="px-1 text-sm text-dim">Sin resultados para «{q.trim()}».</p>}

      {groups.map(([group, items]) => (
        <div key={group}>
          <p className="mb-1.5 px-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-dim">{group}</p>
          <ul className="overflow-hidden rounded-2xl border border-line">
            {items.map((h) => (
              <li key={`${h.group}-${h.id}`} className="border-b border-line last:border-0">
                <Link href={h.href} onClick={onNavigate} className="flex flex-col px-4 py-3 hover:bg-card-hi">
                  <span className="truncate text-[15px]">{h.title}</span>
                  {h.subtitle && <span className="tabular text-xs text-dim">{h.subtitle}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
