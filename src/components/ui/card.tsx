import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";

export function Card({ className, ...props }: ComponentProps<"section">) {
  return (
    <section
      className={cn("rounded-[var(--radius-card)] border border-line bg-card p-4", className)}
      {...props}
    />
  );
}

/** Card header: small uppercase label, optional icon and link to the module. */
export function CardHeader({
  title,
  icon,
  href,
  action,
}: {
  title: string;
  icon?: ReactNode;
  href?: string;
  action?: ReactNode;
}) {
  const label = (
    <span className="flex min-w-0 items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-silver">
      {icon && <span className="shrink-0">{icon}</span>}
      <span className="truncate">{title}</span>
    </span>
  );
  return (
    <div className="mb-3 flex min-h-6 items-center justify-between gap-2">
      {href ? (
        <Link href={href} className="group -m-1 flex min-w-0 items-center gap-1 rounded-lg p-1">
          {label}
          <ChevronRight className="size-3.5 shrink-0 text-dim transition-transform group-hover:translate-x-0.5" aria-hidden />
        </Link>
      ) : (
        label
      )}
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-2 mt-6 flex items-center justify-between px-1">
      <h2 className="text-[13px] font-semibold uppercase tracking-[0.14em] text-silver">{children}</h2>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
