import type { Metadata } from "next";
import Link from "next/link";
import {
  BarChart3, Bot, Briefcase, ChevronRight, Dumbbell, HeartPulse, Languages, LogOut, Pill, Settings,
  TrendingUp, Wallet,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { signOut } from "@/features/auth/actions";

export const metadata: Metadata = { title: "Más" };

const AVAILABLE = [
  { href: "/health", label: "Health", desc: "Nutrición, cuerpo, actividad, sueño", icon: HeartPulse },
  { href: "/gym", label: "Gym", desc: "Entrenos, rutinas, récords", icon: Dumbbell },
  { href: "/finance", label: "Finance", desc: "Movimientos, presupuestos, suscripciones, ahorro", icon: Wallet },
  { href: "/progress", label: "Progress", desc: "Tareas, hábitos, objetivos, calendario", icon: TrendingUp },
  { href: "/business", label: "Business · VSA Trends", desc: "Pedidos, publicidad, rentabilidad", icon: Briefcase },
  { href: "/english", label: "English Tracker", desc: "Práctica, vocabulario, diario", icon: Languages },
  { href: "/assistant", label: "Asistente IA", desc: "Pregunta sobre tus propios datos", icon: Bot },
  { href: "/stats", label: "Estadísticas e informes", desc: "Periodos, comparativas, exportar", icon: BarChart3 },
  { href: "/settings", label: "Ajustes", desc: "Perfil, objetivos, dashboard, exportar", icon: Settings },
];

// Shown as roadmap — intentionally not links until each phase ships.
const UPCOMING = [
  { label: "Suplementos y recordatorios", phase: "Fase 5", icon: Pill },
];

export default function MorePage() {
  return (
    <>
      <PageHeader eyebrow="VASYZZ LS" title="Más" />
      <Card className="p-0">
        <ul className="divide-y divide-line">
          {AVAILABLE.map(({ href, label, desc, icon: Icon }) => (
            <li key={href}>
              <Link href={href} className="flex items-center gap-3 px-4 py-3.5 hover:bg-card-hi">
                <span className="grid size-9 place-items-center rounded-xl bg-card-hi text-silver">
                  <Icon className="size-[18px]" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-medium">{label}</span>
                  <span className="block truncate text-xs text-dim">{desc}</span>
                </span>
                <ChevronRight className="size-4 text-dim" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </Card>

      <h2 className="mb-2 mt-6 px-1 text-[13px] font-semibold uppercase tracking-[0.14em] text-silver">En desarrollo</h2>
      <Card className="p-0">
        <ul className="divide-y divide-line" aria-label="Módulos en desarrollo">
          {UPCOMING.map(({ label, phase, icon: Icon }) => (
            <li key={label} className="flex items-center gap-3 px-4 py-3.5 text-dim">
              <span className="grid size-9 place-items-center rounded-xl bg-card-hi/50">
                <Icon className="size-[18px]" aria-hidden />
              </span>
              <span className="flex-1 text-[15px]">{label}</span>
              <span className="rounded-full border border-line px-2.5 py-0.5 text-[11px] font-medium">{phase}</span>
            </li>
          ))}
        </ul>
      </Card>

      <form action={signOut} className="mt-6">
        <button type="submit" className="flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-medium text-bad hover:bg-bad/10">
          <LogOut className="size-4" aria-hidden />
          Cerrar sesión
        </button>
      </form>
    </>
  );
}
