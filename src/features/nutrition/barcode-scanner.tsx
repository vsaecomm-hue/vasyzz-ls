"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, Loader2 } from "lucide-react";

type Status = "starting" | "scanning" | "error";

/**
 * Rear-camera barcode scanner (EAN-13/8, UPC). ZXing is loaded on demand
 * and the camera is released as soon as a code is read or the view closes.
 * iOS Safari requires HTTPS for camera access.
 */
export function BarcodeScanner({ onDetected }: { onDetected: (code: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [status, setStatus] = useState<Status>("starting");
  const [error, setError] = useState<string | null>(null);
  const doneRef = useRef(false);

  useEffect(() => {
    let controls: { stop: () => void } | null = null;
    let cancelled = false;

    (async () => {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        setStatus("error");
        setError("La cámara solo funciona con conexión segura (HTTPS). Introduce el código a mano.");
        return;
      }
      try {
        const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([
          import("@zxing/browser"),
          import("@zxing/library"),
        ]);
        const hints = new Map();
        hints.set(DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E]);
        const reader = new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 120 });
        if (cancelled || !videoRef.current) return;
        controls = await reader.decodeFromConstraints(
          { video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } }, audio: false },
          videoRef.current,
          (result) => {
            if (!result || doneRef.current) return;
            const code = result.getText();
            if (!/^\d{6,14}$/.test(code)) return;
            doneRef.current = true;
            controls?.stop();
            navigator.vibrate?.(40);
            onDetected(code);
          },
        );
        if (cancelled) controls.stop();
        else setStatus("scanning");
      } catch (e) {
        const name = (e as { name?: string })?.name;
        setStatus("error");
        setError(
          name === "NotAllowedError"
            ? "Permiso de cámara denegado. Actívalo en Ajustes → Safari → Cámara, o introduce el código a mano."
            : name === "NotFoundError"
              ? "No se encontró ninguna cámara en este dispositivo."
              : "No se pudo iniciar la cámara. Introduce el código a mano.",
        );
      }
    })();

    return () => {
      cancelled = true;
      controls?.stop();
    };
  }, [onDetected]);

  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-line bg-black">
      <video ref={videoRef} className="size-full object-cover" muted playsInline autoPlay aria-label="Vista de la cámara" />
      {status === "scanning" && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center" aria-hidden>
          <div className="h-1/3 w-3/4 rounded-xl border-2 border-white/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
        </div>
      )}
      {status !== "scanning" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center text-sm text-silver">
          {status === "starting" ? <Loader2 className="size-6 animate-spin" /> : <Camera className="size-6" />}
          <p role={status === "error" ? "alert" : undefined}>{status === "starting" ? "Iniciando cámara…" : error}</p>
        </div>
      )}
    </div>
  );
}
