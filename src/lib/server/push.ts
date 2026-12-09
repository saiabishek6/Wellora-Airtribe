import "server-only";
import { sendNotification, setVapidDetails, WebPushError } from "web-push";
import { supabaseAdmin } from "@/lib/supabase/server";

export type PushPayload = { title: string; body: string; url?: string; tag?: string };

let configured = false;
export function pushConfigured() {
  return Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
}
function configure() {
  if (configured) return;
  if (!pushConfigured()) throw new Error("Web push is not configured: set the VAPID keys in .env.local.");
  setVapidDetails(process.env.VAPID_SUBJECT || "mailto:hello@wellora.app", process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!);
  configured = true;
}

/** Sends to every device the person subscribed. Drops subscriptions the browser has retired. */
export async function pushToUser(userId: string, payload: PushPayload) {
  configure();
  const admin = supabaseAdmin();
  const { data: subs } = await admin.from("push_subscriptions").select("id, endpoint, p256dh, auth").eq("user_id", userId);
  let sent = 0;
  const gone: string[] = [];
  await Promise.all(
    (subs ?? []).map(async (s) => {
      try {
        await sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 60 * 30, urgency: "normal" });
        sent++;
      } catch (e) {
        if (e instanceof WebPushError && (e.statusCode === 404 || e.statusCode === 410)) gone.push(s.id);
        else console.error("push failed", e instanceof Error ? e.message : e);
      }
    }),
  );
  if (gone.length) await admin.from("push_subscriptions").delete().in("id", gone);
  return { devices: subs?.length ?? 0, sent };
}
