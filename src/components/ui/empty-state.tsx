import type { ReactNode } from "react";

export function EmptyState({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
      {icon && <div className="mb-1 grid size-12 place-items-center rounded-2xl bg-card-hi text-silver">{icon}</div>}
      <p className="text-[15px] font-semibold">{title}</p>
      {text && <p className="max-w-72 text-sm text-dim">{text}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-2xl bg-card ${className}`} aria-hidden />;
}
