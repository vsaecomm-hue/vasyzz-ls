"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

const TABS = [
  { href: "/health", label: "Diario" },
  { href: "/health/foods", label: "Alimentos" },
  { href: "/health/stats", label: "Gráficos" },
  { href: "/health/body", label: "Cuerpo" },
  { href: "/health/activity", label: "Actividad" },
  { href: "/health/supplements", label: "Suplementos" },
];

export function HealthTabs() {
  const path = usePathname();
  return (
    <nav aria-label="Secciones de Health" className="no-scrollbar -mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4">
      {TABS.map((t) => {
        const active = t.href === "/health" ? path === "/health" : path.startsWith(t.href);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex h-9 shrink-0 items-center rounded-full px-4 text-sm font-medium transition-colors",
              active ? "bg-fg text-bg" : "border border-line text-silver hover:text-fg",
            )}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
