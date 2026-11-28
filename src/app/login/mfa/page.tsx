import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { signOut } from "@/features/auth/actions";
import { MfaLoginForm } from "@/features/security/components";

export const metadata: Metadata = { title: "Verificación" };

export default async function MfaPage({ searchParams }: PageProps<"/login/mfa">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : "/";
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center px-5" style={{ paddingTop: "calc(var(--safe-top) + 24px)", paddingBottom: "calc(var(--safe-bottom) + 24px)" }}>
      <span className="mb-6 grid size-14 place-items-center rounded-[18px] border border-line-hi bg-card text-silver"><ShieldCheck className="size-6" aria-hidden /></span>
      <h1 className="text-[28px] font-semibold leading-tight tracking-tight">Verificación en dos pasos</h1>
      <p className="mb-6 mt-2 text-[15px] text-silver">Introduce el código de 6 dígitos de tu app de autenticación.</p>
      <MfaLoginForm next={next} />
      <form action={signOut} className="mt-6">
        <button type="submit" className="w-full py-3 text-sm text-dim hover:text-fg">Usar otra cuenta</button>
      </form>
    </main>
  );
}
