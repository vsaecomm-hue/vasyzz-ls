import type { Metadata } from "next";
import Link from "next/link";
import { Bell, Boxes, ChevronRight, HardDriveDownload, LayoutDashboard, LogOut, Shield, Target, User } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/button";
import { signOut } from "@/features/auth/actions";
import { ModulesForm, ProfileForm, TargetsForm, WidgetsForm } from "@/features/settings/forms";
import { getUserContext } from "@/features/profile/queries";

export const metadata: Metadata = { title: "Ajustes" };

export default async function SettingsPage() {
  const { supabase, user, profile, tz, showBusiness } = await getUserContext();
  const [{ data: targets }, { data: widgets }] = await Promise.all([
    supabase.from("user_targets").select("*").maybeSingle(),
    supabase.from("dashboard_widgets").select("widget_key, visible").order("position"),
  ]);
  const timezones = Intl.supportedValuesOf("timeZone");
  if (!timezones.includes(tz)) timezones.unshift(tz);

  return (
    <>
      <PageHeader eyebrow={user.email ?? undefined} title="Ajustes" />
      <div className="flex flex-col gap-3">
        <Card>
          <CardHeader title="Perfil" icon={<User className="size-3.5" />} />
          <ProfileForm
            timezones={timezones}
            profile={{
              display_name: profile?.display_name ?? null,
              height_cm: profile?.height_cm ?? null,
              birth_date: profile?.birth_date ?? null,
              sex: profile?.sex ?? null,
              timezone: tz,
              currency: profile?.currency ?? "EUR",
            }}
          />
        </Card>

        <Card id="objetivos" className="scroll-mt-4">
          <CardHeader title="Objetivos" icon={<Target className="size-3.5" />} />
          <TargetsForm targets={(targets ?? {}) as Record<string, number | null>} />
        </Card>

        <Card id="modulos" className="scroll-mt-4">
          <CardHeader title="Módulos" icon={<Boxes className="size-3.5" />} />
          <ModulesForm business={showBusiness} />
        </Card>

        <Card>
          <CardHeader title="Tarjetas del Overview" icon={<LayoutDashboard className="size-3.5" />} />
          <WidgetsForm initial={(widgets ?? []).map((w) => ({ key: w.widget_key, visible: w.visible }))} />
        </Card>

        <Card className="p-0">
          <ul className="divide-y divide-line">
            {[
              { href: "/settings/notifications", label: "Notificaciones y recordatorios", desc: "Avisos en el iPhone, suplementos, hábitos, agua", icon: Bell },
              { href: "/settings/security", label: "Seguridad", desc: "Verificación en dos pasos, eliminar cuenta", icon: Shield },
              { href: "/settings/data", label: "Datos y copias", desc: "Copia de seguridad, restaurar, Apple Health", icon: HardDriveDownload },
            ].map(({ href, label, desc, icon: Icon }) => (
              <li key={href}>
                <Link href={href} className="flex items-center gap-3 px-4 py-3.5 hover:bg-card-hi">
                  <span className="grid size-9 place-items-center rounded-xl bg-card-hi text-silver"><Icon className="size-[18px]" aria-hidden /></span>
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

        <form action={signOut}>
          <button type="submit" className={buttonClass("danger", "md", "w-full")}>
            <LogOut className="size-4" aria-hidden />
            Cerrar sesión
          </button>
        </form>
      </div>
    </>
  );
}
