import type { Metadata } from "next";
import { Download, LayoutDashboard, LogOut, Shield, Target, User } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/button";
import { signOut } from "@/features/auth/actions";
import { ProfileForm, TargetsForm, WidgetsForm } from "@/features/settings/forms";
import { getUserContext } from "@/features/profile/queries";

export const metadata: Metadata = { title: "Ajustes" };

export default async function SettingsPage() {
  const { supabase, user, profile, tz } = await getUserContext();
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

        <Card>
          <CardHeader title="Tarjetas del Overview" icon={<LayoutDashboard className="size-3.5" />} />
          <WidgetsForm initial={(widgets ?? []).map((w) => ({ key: w.widget_key, visible: w.visible }))} />
        </Card>

        <Card>
          <CardHeader title="Privacidad y datos" icon={<Shield className="size-3.5" />} />
          <p className="mb-4 text-sm text-silver">
            Tus datos solo son accesibles con tu sesión: cada tabla está protegida con Row Level Security en la base de datos.
          </p>
          <a href="/api/export" className={buttonClass("secondary", "md", "w-full")} download>
            <Download className="size-4" aria-hidden />
            Exportar todos mis datos (JSON)
          </a>
          <p className="mt-3 text-xs text-dim">Copias de seguridad automáticas, 2FA y eliminación de cuenta: Fase 5.</p>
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
