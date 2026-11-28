import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export function List({ children }: { children: ReactNode }) {
  return <ul className="divide-y divide-line">{children}</ul>;
}

export function Row({ title, meta, value, action }: { title: ReactNode; meta?: ReactNode; value?: ReactNode; action?: ReactNode }) {
  return (
    <li className="flex min-h-14 items-center gap-3 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px]">{title}</p>
        {meta && <p className="tabular truncate text-xs text-dim">{meta}</p>}
      </div>
      {value && <div className="tabular shrink-0 text-right text-sm font-medium">{value}</div>}
      {action}
    </li>
  );
}

/** Previous / next period navigation with real links (?day= / ?month=). */
export function PeriodNav({ label, prevHref, nextHref }: { label: string; prevHref: string; nextHref: string | null }) {
  const btn = "grid size-10 place-items-center rounded-full border border-line bg-card text-silver hover:text-fg";
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <Link href={prevHref} className={btn} aria-label="Periodo anterior">
        <ChevronLeft className="size-4" />
      </Link>
      <p className="text-[15px] font-semibold">{label}</p>
      {nextHref ? (
        <Link href={nextHref} className={btn} aria-label="Periodo siguiente">
          <ChevronRight className="size-4" />
        </Link>
      ) : (
        <span className={`${btn} opacity-30`} aria-hidden>
          <ChevronRight className="size-4" />
        </span>
      )}
    </div>
  );
}
