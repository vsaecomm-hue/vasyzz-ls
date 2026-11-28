import type { Metadata } from "next";
import { Activity, Download, HardDriveDownload } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/button";
import { NewIngestToken, RestoreBackup } from "@/features/backup/components";
import { DeleteButton } from "@/features/logging/delete-button";
import { getUserContext } from "@/features/profile/queries";
import { formatDateSmart } from "@/lib/dates";

export const metadata: Metadata = { title: "Datos y copias" };

export default async function DataPage() {
  const { supabase, today, tz } = await getUserContext();
  const { data: tokens } = await supabase.from("ingest_tokens").select("id, name, prefix, created_at, last_used_at").order("created_at");
  const day = (ts: string) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date(ts));
  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://tu-dominio").replace(/\/$/, "");
  const ingestAvailable = Boolean(process.env.SUPABASE_SECRET_KEY);

  return (
    <>
      <PageHeader eyebrow="Ajustes" title="Datos y copias" />
      <div className="flex flex-col gap-3">
        <Card>
          <CardHeader title="Copia de seguridad" icon={<HardDriveDownload className="size-3.5" />} />
          <p className="mb-3 text-sm text-silver">
            Descarga todos tus registros en un archivo JSON y guárdalo en Archivos o iCloud Drive. Recomendado: una vez al mes. Las fotos de progreso se conservan en tu almacenamiento privado, no dentro del archivo.
          </p>
          <a href="/api/export" className={buttonClass("secondary", "md", "w-full")} download>
            <Download className="size-4" aria-hidden />Descargar copia (JSON)
          </a>
          <h3 className="mb-2 mt-5 text-[13px] font-semibold text-fg">Restaurar desde una copia</h3>
          <RestoreBackup />
        </Card>

        <Card>
          <CardHeader title="Apple Health" icon={<Activity className="size-3.5" />} />
          <p className="text-sm text-silver">
            Safari no puede leer Apple Health directamente. La forma real de hacerlo es un <strong className="text-fg">Atajo de iOS</strong> que lee tus datos de Salud cada noche y los envía aquí con un token personal: pasos, energía activa, distancia, frecuencia en reposo, peso y sueño.
          </p>
          {!ingestAvailable ? (
            <p className="mt-3 text-sm text-dim">No disponible todavía: falta SUPABASE_SECRET_KEY en el servidor (ver README).</p>
          ) : (
            <>
              <div className="mt-4"><NewIngestToken /></div>
              {(tokens?.length ?? 0) > 0 && (
                <ul className="mt-3 divide-y divide-line border-t border-line">
                  {tokens!.map((t) => (
                    <li key={t.id} className="flex min-h-12 items-center gap-2 py-2">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px]">{t.name} <span className="font-mono text-xs text-dim">{t.prefix}…</span></span>
                        <span className="block text-xs text-dim">{t.last_used_at ? `Último envío: ${formatDateSmart(day(t.last_used_at), today)}` : "Aún no se ha usado"}</span>
                      </span>
                      <DeleteButton table="ingest_tokens" id={t.id} label={`token ${t.name}`} />
                    </li>
                  ))}
                </ul>
              )}
              <details className="mt-4 rounded-xl border border-line p-3 text-sm text-silver">
                <summary className="cursor-pointer font-medium text-fg">Cómo crear el atajo (5 minutos)</summary>
                <ol className="mt-3 list-decimal space-y-2 pl-5">
                  <li>App <strong className="text-fg">Atajos</strong> → pestaña <em>Automatización</em> → <em>Nueva automatización</em> → <em>Hora del día</em> (p. ej. 23:45, diariamente) → <em>Ejecutar inmediatamente</em> → <em>Nuevo atajo en blanco</em>.</li>
                  <li>Añade <em>Buscar muestras de salud</em>: tipo <em>Pasos</em>, fecha de inicio <em>hoy</em>. Después <em>Calcular estadísticas → Suma</em>. Repite para <em>Energía activa</em> y <em>Distancia a pie y en carrera</em> (en km).</li>
                  <li>Opcional: <em>Buscar muestras de salud</em> de <em>Peso</em> (ordenar por fecha, límite 1) y <em>Análisis del sueño</em> (minutos dormido).</li>
                  <li>Añade <em>Fecha actual</em> → <em>Formatear fecha</em> con formato personalizado <code className="text-fg">yyyy-MM-dd</code>.</li>
                  <li>
                    Añade <em>Obtener contenido de URL</em>:
                    <ul className="mt-1 list-disc space-y-1 pl-5">
                      <li>URL: <code className="break-all text-fg">{site}/api/ingest/health</code></li>
                      <li>Método: <em>POST</em></li>
                      <li>Encabezado <code className="text-fg">Authorization</code>: <code className="text-fg">Bearer</code> + espacio + tu token</li>
                      <li>Cuerpo: <em>JSON</em> con los campos <code className="text-fg">date</code>, <code className="text-fg">steps</code>, <code className="text-fg">active_kcal</code>, <code className="text-fg">distance_km</code> y, si los añadiste, <code className="text-fg">weight_kg</code> y <code className="text-fg">sleep_minutes</code>, cada uno con su variable.</li>
                    </ul>
                  </li>
                  <li>Pruébalo con ▶︎. Verás la respuesta <code className="text-fg">{`{"ok":true,…}`}</code> y los datos en Health → Actividad.</li>
                </ol>
                <p className="mt-3 text-xs text-dim">Reenviar el mismo día lo actualiza (no duplica). Lo que hayas escrito a mano en la app nunca se sobrescribe. Para cargar días pasados, envía <code>{`{"days":[{…},{…}]}`}</code> (máx. 400).</p>
              </details>
            </>
          )}
        </Card>
      </div>
    </>
  );
}
