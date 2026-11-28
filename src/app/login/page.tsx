import type { Metadata } from "next";
import { AuthForm } from "@/features/auth/auth-form";

export const metadata: Metadata = { title: "Acceso" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : "/";
  const error = typeof sp.error === "string" ? sp.error : undefined;
  const confirmed = sp.confirmed === "1";
  const deleted = sp.deleted === "1";

  return (
    <main
      className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center px-5"
      style={{ paddingTop: "calc(var(--safe-top) + 24px)", paddingBottom: "calc(var(--safe-bottom) + 24px)" }}
    >
      <div className="mb-10">
        <div className="mb-6 grid size-14 place-items-center rounded-[18px] border border-line-hi bg-card">
          <span className="text-lg font-bold tracking-tighter">VS</span>
        </div>
        <h1 className="text-[34px] font-semibold leading-none tracking-tight">VASYZZ LS</h1>
        <p className="mt-3 text-[11px] font-semibold uppercase tracking-[0.22em] text-silver">Your life. Your data. Your rules.</p>
      </div>
      {error && (
        <p role="alert" className="mb-4 rounded-xl border border-bad/30 bg-bad/10 px-4 py-3 text-sm text-bad">
          {error === "confirm" ? "El enlace de confirmación no es válido o ha caducado." : "No se pudo completar el acceso."}
        </p>
      )}
      {confirmed && (
        <p role="status" className="mb-4 rounded-xl border border-good/30 bg-good/10 px-4 py-3 text-sm text-good">
          Email confirmado. Ya puedes iniciar sesión.
        </p>
      )}
      {deleted && (
        <p role="status" className="mb-4 rounded-xl border border-line-hi bg-card px-4 py-3 text-sm text-silver">
          Tu cuenta y todos tus datos se han eliminado.
        </p>
      )}
      <AuthForm next={next} />
      <p className="mt-10 text-center text-xs text-dim">Aplicación privada. Tus datos están protegidos con cifrado en tránsito y aislamiento por usuario.</p>
    </main>
  );
}
