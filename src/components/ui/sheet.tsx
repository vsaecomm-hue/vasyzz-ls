"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

/**
 * Bottom sheet on mobile, centred panel on desktop. Built on <dialog>
 * for focus trapping, Escape-to-close and screen-reader semantics.
 */
export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      aria-label={title}
      className="m-0 mt-auto max-h-[92dvh] w-full max-w-none animate-sheet-up overflow-hidden rounded-t-[28px] border border-b-0 border-line bg-card p-0 text-fg sm:m-auto sm:max-w-lg sm:rounded-[28px] sm:border-b sm:animate-fade-in"
    >
      {open && (
        <div className="flex max-h-[92dvh] flex-col">
          <div className="flex items-center justify-between px-5 pb-2 pt-3">
            <div className="absolute left-1/2 top-2 h-1 w-10 -translate-x-1/2 rounded-full bg-line-hi sm:hidden" aria-hidden />
            <h2 className="pt-3 text-lg font-semibold tracking-tight">{title}</h2>
            <button
              type="button"
              onClick={onClose}
              className="mt-2 grid size-9 place-items-center rounded-full bg-card-hi text-silver hover:text-fg"
              aria-label="Cerrar"
            >
              <X className="size-4" />
            </button>
          </div>
          <div className="overflow-y-auto px-5 pt-2" style={{ paddingBottom: "calc(var(--safe-bottom) + 20px)" }}>
            {children}
          </div>
        </div>
      )}
    </dialog>
  );
}
