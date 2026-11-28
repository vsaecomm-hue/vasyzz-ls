import type { Metadata } from "next";
import { connection } from "next/server";
import { WifiOff } from "lucide-react";
import { ReloadButton } from "@/components/pwa/reload-button";

export const metadata: Metadata = { title: "Sin conexión" };

/**
 * Shown by the service worker when there is no network. It is a static page
 * with no personal data: VASYZZ LS never stores your records on the device.
 */
export default async function OfflinePage() {
  // Rendered per request so its scripts carry the CSP nonce of that response.
  await connection();
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <span className="grid size-14 place-items-center rounded-2xl border border-line bg-card text-silver"><WifiOff className="size-6" aria-hidden /></span>
      <h1 className="text-2xl font-semibold">Sin conexión</h1>
      <p className="text-[15px] text-silver">
        VASYZZ LS necesita internet para leer y guardar tus datos. Por privacidad, tus registros no se guardan en el teléfono.
      </p>
      <ReloadButton />
    </main>
  );
}
