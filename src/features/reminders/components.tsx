"use client";

import { useEffect, useState, useTransition } from "react";
import { Bell, BellOff, Plus, Send, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Segmented } from "@/components/ui/field";
import { SheetButton } from "@/components/ui/sheet-button";
import { useToast } from "@/components/ui/toast";
import { useActionForm } from "@/hooks/use-action-form";
import { removePushSubscription, saveReminder, savePushSubscription, sendTestPush, toggleReminder } from "./actions";

const VAPID = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";
const DOW = ["L", "M", "X", "J", "V", "S", "D"];

type Status = "checking" | "unsupported" | "ios-install" | "insecure" | "denied" | "off" | "on" | "not-configured";

function b64ToBytes(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

function deviceName() {
  const ua = navigator.userAgent;
  if (/iPhone/.test(ua)) return "iPhone";
  if (/iPad/.test(ua)) return "iPad";
  if (/Android/.test(ua)) return "Android";
  if (/Mac/.test(ua)) return "Mac";
  if (/Windows/.test(ua)) return "Windows";
  return "Navegador";
}

async function registration() {
  const existing = await navigator.serviceWorker.getRegistration("/");
  if (existing) return existing;
  return navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
}

/** Enables Web Push on THIS device and shows its state honestly. */
export function PushToggle({ deviceCount }: { deviceCount: number }) {
  const [status, setStatus] = useState<Status>("checking");
  const [busy, start] = useTransition();
  const toast = useToast();

  useEffect(() => {
    (async () => {
      if (!VAPID) return setStatus("not-configured");
      if (!window.isSecureContext) return setStatus("insecure");
      const ios = /iPhone|iPad/.test(navigator.userAgent);
      const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return setStatus(ios && !standalone ? "ios-install" : "unsupported");
      if (Notification.permission === "denied") return setStatus("denied");
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = await reg?.pushManager.getSubscription();
      setStatus(sub && Notification.permission === "granted" ? "on" : "off");
    })().catch(() => setStatus("unsupported"));
  }, []);

  const enable = () =>
    start(async () => {
      try {
        const perm = await Notification.requestPermission();
        if (perm !== "granted") {
          setStatus(perm === "denied" ? "denied" : "off");
          toast("error", "Permiso de notificaciones no concedido");
          return;
        }
        const reg = await registration();
        await navigator.serviceWorker.ready;
        const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(VAPID) }));
        const json = sub.toJSON();
        const r = await savePushSubscription({ endpoint: json.endpoint, p256dh: json.keys?.p256dh, auth: json.keys?.auth, device: deviceName() });
        if (r) toast(r.ok ? "success" : "error", r.message);
        if (r?.ok) setStatus("on");
      } catch {
        toast("error", "No se pudieron activar las notificaciones en este dispositivo");
      }
    });

  const disable = () =>
    start(async () => {
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        const r = await removePushSubscription(sub.endpoint);
        await sub.unsubscribe().catch(() => {});
        if (r) toast(r.ok ? "success" : "error", r.message);
      }
      setStatus("off");
    });

  const test = () =>
    start(async () => {
      const r = await sendTestPush();
      if (r) toast(r.ok ? "success" : "error", r.message);
    });

  const message: Record<Status, string> = {
    checking: "Comprobando este dispositivo…",
    "not-configured": "Las notificaciones aún no están configuradas en el servidor (faltan las claves VAPID).",
    insecure: "Las notificaciones necesitan HTTPS. Funcionarán en tu dominio de Vercel.",
    "ios-install": "En iPhone, primero añade VASYZZ LS a la pantalla de inicio (Compartir → Añadir a pantalla de inicio) y ábrela desde allí. Requiere iOS 16.4 o posterior.",
    unsupported: "Este navegador no admite notificaciones web.",
    denied: "Has bloqueado las notificaciones. Actívalas en Ajustes del iPhone → Notificaciones → VASYZZ LS y vuelve aquí.",
    off: "Las notificaciones están desactivadas en este dispositivo.",
    on: "Activadas en este dispositivo.",
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="flex items-start gap-2 text-sm text-silver" role="status">
        {status === "on" ? <Bell className="mt-0.5 size-4 shrink-0 text-good" aria-hidden /> : <BellOff className="mt-0.5 size-4 shrink-0 text-dim" aria-hidden />}
        {message[status]}
      </p>
      <div className="flex flex-wrap gap-2">
        {status === "off" && <Button type="button" size="sm" pending={busy} onClick={enable}><Bell className="size-4" aria-hidden />Activar notificaciones</Button>}
        {status === "on" && <Button type="button" size="sm" variant="secondary" pending={busy} onClick={disable}><BellOff className="size-4" aria-hidden />Desactivar aquí</Button>}
        {deviceCount > 0 && VAPID && <Button type="button" size="sm" variant="secondary" pending={busy} onClick={test}><Send className="size-4" aria-hidden />Enviar prueba</Button>}
      </div>
    </div>
  );
}

export function DeviceIcon() {
  return <Smartphone className="size-4 shrink-0 text-dim" aria-hidden />;
}

export function ReminderSwitch({ id, enabled, label }: { id: string; enabled: boolean; label: string }) {
  const [on, setOn] = useState(enabled);
  const [pending, start] = useTransition();
  const toast = useToast();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={`${label}: ${on ? "activado" : "en pausa"}`}
      disabled={pending}
      onClick={() =>
        start(async () => {
          const next = !on;
          setOn(next);
          const r = await toggleReminder(id, next);
          if (r && !r.ok) {
            setOn(!next);
            toast("error", r.message);
          }
        })
      }
      className="relative inline-flex h-11 w-14 shrink-0 items-center justify-center"
    >
      <span className={`h-7 w-12 rounded-full transition-colors ${on ? "bg-good" : "bg-line-hi"}`} />
      <span className={`absolute size-6 rounded-full bg-white shadow transition-transform ${on ? "translate-x-2.5" : "-translate-x-2.5"}`} />
    </button>
  );
}

function ReminderForm({ onDone }: { onDone: () => void }) {
  const { onSubmit, pending, fieldErrors: e } = useActionForm(saveReminder, { onSuccess: onDone });
  const [kind, setKind] = useState("water");
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 pb-2">
      <Segmented name="kind" defaultValue={kind} onChange={setKind} options={[{ value: "water", label: "Agua" }, { value: "custom", label: "Personalizado" }]} />
      <Field label="Texto" error={e.title} hint={kind === "water" ? "Solo te avisa si aún no has llegado a tu objetivo de agua." : undefined}>
        <Input key={kind} name="title" defaultValue={kind === "water" ? "Bebe agua 💧" : ""} required maxLength={120} />
      </Field>
      <Field label="Hora" error={e.remind_time}><Input name="remind_time" type="time" required /></Field>
      <fieldset>
        <legend className="mb-1.5 text-[13px] font-medium text-silver">Días (ninguno = todos)</legend>
        <div className="grid grid-cols-7 gap-1.5">
          {DOW.map((l, i) => (
            <label key={l} className="cursor-pointer">
              <input type="checkbox" name="dow" value={i + 1} className="peer sr-only" />
              <span className="grid h-10 place-items-center rounded-lg border border-line text-sm text-silver peer-checked:border-fg peer-checked:bg-fg peer-checked:text-bg">{l}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <Button type="submit" pending={pending}>Crear recordatorio</Button>
    </form>
  );
}

export function NewReminderButton() {
  return (
    <SheetButton title="Nuevo recordatorio" label="Recordatorio" icon={<Plus className="size-4" aria-hidden />}>
      {(close) => <ReminderForm onDone={close} />}
    </SheetButton>
  );
}
