"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { LayoutGrid, Plus, Search } from "lucide-react";
import { useQuickAdd } from "@/features/logging/quick-add";
import { GlobalSearch } from "@/features/search/global-search";

export function PageHeader({ eyebrow, title, children }: { eyebrow?: string; title: string; children?: ReactNode }) {
  const { open } = useQuickAdd();
  const [searchOpen, setSearchOpen] = useState(false);

  return (
    <header className="pb-4 pt-2">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          {eyebrow && <p className="text-[13px] font-medium leading-snug text-silver">{eyebrow}</p>}
          <h1 className="truncate text-[24px] font-semibold leading-tight tracking-tight min-[360px]:text-[28px]">{title}</h1>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="grid size-10 place-items-center rounded-full border border-line bg-card text-silver transition-colors hover:text-fg"
            aria-label="Buscar"
          >
            <Search className="size-[18px]" />
          </button>
          <Link
            href="/more"
            className="grid size-10 place-items-center rounded-full border border-line bg-card text-silver transition-colors hover:text-fg"
            aria-label="Más módulos y ajustes"
          >
            <LayoutGrid className="size-[18px]" />
          </Link>
          <button
            type="button"
            onClick={() => open("menu")}
            className="grid size-10 place-items-center rounded-full bg-fg text-bg transition-transform active:scale-95"
            aria-label="Añadir registro"
          >
            <Plus className="size-5" strokeWidth={2.5} />
          </button>
        </div>
      </div>
      {children}
      <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
    </header>
  );
}
