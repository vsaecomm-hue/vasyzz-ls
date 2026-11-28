import "server-only";
import webpush from "web-push";

export type PushTarget = { id: string; endpoint: string; p256dh: string; auth: string };
export type PushPayload = { title: string; body: string; url?: string; tag?: string };

export function pushConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY && process.env.VAPID_SUBJECT);
}

let configured = false;
function setup() {
  if (configured) return;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT!, process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!);
  configured = true;
}

/** Sends to each device; reports which subscriptions are gone (404/410) so they can be removed. */
export async function sendPush(targets: PushTarget[], payload: PushPayload) {
  setup();
  const body = JSON.stringify(payload);
  const results = await Promise.all(
    targets.map(async (t) => {
      try {
        await webpush.sendNotification({ endpoint: t.endpoint, keys: { p256dh: t.p256dh, auth: t.auth } }, body, { TTL: 60 * 60, urgency: "normal", timeout: 10_000 });
        return { id: t.id, ok: true, gone: false };
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode;
        if (status !== 404 && status !== 410) console.error("[push]", status ?? err);
        return { id: t.id, ok: false, gone: status === 404 || status === 410 };
      }
    }),
  );
  return { sent: results.filter((r) => r.ok).map((r) => r.id), gone: results.filter((r) => r.gone).map((r) => r.id), failed: results.filter((r) => !r.ok && !r.gone).length };
}
