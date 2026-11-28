"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Dumbbell, HeartPulse, House, TrendingUp, Wallet } from "lucide-react";
import { cn } from "@/lib/cn";

const ITEMS = [
  { href: "/", label: "Home", icon: House },
  { href: "/health", label: "Health", icon: HeartPulse },
  { href: "/gym", label: "Gym", icon: Dumbbell },
  { href: "/finance", label: "Finance", icon: Wallet },
  { href: "/progress", label: "Progress", icon: TrendingUp },
] as const;

export function BottomNav() {
  const path = usePathname();
  return (
    <nav
      aria-label="Navegación principal"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line/80 bg-bg/85 backdrop-blur-xl"
      style={{ paddingBottom: "var(--safe-bottom)" }}
    >
      <ul className="mx-auto flex max-w-2xl items-stretch justify-around px-2">
        {ITEMS.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? path === "/" : path.startsWith(href) || (href === "/progress" && path.startsWith("/stats"));
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-16 flex-col items-center justify-center gap-1 text-[10.5px] font-medium tracking-wide transition-colors",
                  active ? "text-fg" : "text-dim hover:text-silver",
                )}
              >
                <span className={cn("grid h-7 w-12 place-items-center rounded-full transition-colors", active && "bg-card-hi")}>
                  <Icon className="size-5" strokeWidth={active ? 2.2 : 1.8} aria-hidden />
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
