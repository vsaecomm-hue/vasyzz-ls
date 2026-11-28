import Link from "next/link";
import { buttonClass } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 px-6 text-center">
      <p className="tabular text-5xl font-semibold text-dim">404</p>
      <h1 className="text-lg font-semibold">Esta pantalla no existe</h1>
      <Link href="/" className={buttonClass("secondary", "md", "mt-2")}>Volver al inicio</Link>
    </main>
  );
}
