import type { Metadata } from "next";
import { KeyRound, ShieldCheck, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { getUserContext } from "@/features/profile/queries";
import { DeleteAccountForm, TotpSetup } from "@/features/security/components";

export const metadata: Metadata = { title: "Seguridad" };

export default async function SecurityPage() {
  const { supabase, user } = await getUserContext();
  const { data: factors } = await supabase.auth.mfa.listFactors();
  const enabled = Boolean(factors?.totp?.some((f) => f.status === "verified"));
  return (
    <>
      <PageHeader eyebrow="Ajustes" title="Seguridad" />
      <div className="flex flex-col gap-3">
        <Card>
          <CardHeader title="Verificación en dos pasos" icon={<ShieldCheck className="size-3.5" />} />
          <TotpSetup enabled={enabled} />
        </Card>
        <Card>
          <CardHeader title="Cómo se protegen tus datos" icon={<KeyRound className="size-3.5" />} />
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-silver">
            <li>Cada tabla tiene Row Level Security: la base de datos solo devuelve tus filas.</li>
            <li>Con 2FA activada, la base de datos exige además una sesión verificada con código, aunque alguien tuviera tu contraseña.</li>
            <li>Fotos en almacenamiento privado, con enlaces temporales.</li>
            <li>Las claves (IA, base de datos) solo existen en el servidor.</li>
            <li>Política de seguridad de contenido con nonce por petición, HTTPS estricto y cookies seguras.</li>
          </ul>
          <p className="mt-3 text-xs text-dim">Sesión: {user.email}</p>
        </Card>
        <Card>
          <CardHeader title="Eliminar cuenta" icon={<Trash2 className="size-3.5" />} />
          <DeleteAccountForm available={Boolean(process.env.SUPABASE_SECRET_KEY)} />
        </Card>
      </div>
    </>
  );
}
