"use client";

import type { ReactNode } from "react";
import { Plus } from "lucide-react";
import { cn } from "@/lib/cn";
import { QUICK_ACTIONS, useQuickAdd, type QuickKind } from "./quick-add";

/** Horizontal row of quick-log shortcuts on the Overview. */
export function QuickActionsRow() {
  const { open } = useQuickAdd();
  return (
    <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
      {QUICK_ACTIONS.map(({ kind, label, icon: Icon, color }) => (
        <button
          key={kind}
          type="button"
          onClick={() => open(kind)}
          className="flex h-11 shrink-0 items-center gap-2 rounded-full border border-line bg-card pl-3 pr-4 text-sm font-medium transition-transform active:scale-95"
        >
          <Icon className="size-4" style={{ color }} aria-hidden />
          {label}
        </button>
      ))}
    </div>
  );
}

/** Small "+" button inside a card that opens a specific quick form. */
export function QuickAddButton({ kind, label, className }: { kind: QuickKind; label: string; className?: string }) {
  const { open } = useQuickAdd();
  return (
    <button
      type="button"
      onClick={() => open(kind)}
      aria-label={label}
      className={cn("grid size-8 shrink-0 place-items-center rounded-full bg-card-hi text-silver transition-colors hover:text-fg active:scale-95", className)}
    >
      <Plus className="size-4" aria-hidden />
    </button>
  );
}

export function QuickAddLink({ kind, children }: { kind: QuickKind; children: ReactNode }) {
  const { open } = useQuickAdd();
  return (
    <button type="button" onClick={() => open(kind)} className="-my-2 inline-block py-2 font-medium text-fg underline decoration-line-hi underline-offset-4 hover:decoration-silver">
      {children}
    </button>
  );
}
