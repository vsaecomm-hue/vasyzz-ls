"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

const TABS = [
  { href: "/gym", label: "Entrenos" },
  { href: "/gym/routines", label: "Rutinas" },
  { href: "/gym/exercises", label: "Ejercicios" },
];

export function GymTabs() {
  const path = usePathname();
  return (
    <nav aria-label="Secciones de Gym" className="mb-4 flex gap-1.5">
      {TABS.map((t) => {
        const active = t.href === "/gym" ? path === "/gym" || path.startsWith("/gym/workouts") : path.startsWith(t.href);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={cn("flex h-9 flex-1 items-center justify-center rounded-full text-sm font-medium transition-colors", active ? "bg-fg text-bg" : "border border-line text-silver hover:text-fg")}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
