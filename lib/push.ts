import "server-only";
import webpush from "web-push";
import { createSyncClient, syncSecret } from "./supabase";

let ready = false;
function setup() {
  if (ready) return true;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY, priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return false;
  webpush.setVapidDetails("https://garmin.kold.nu", pub, priv);
  ready = true;
  return true;
}

export type PushTarget = { user_id: string; display_name: string | null; endpoint: string; p256dh: string; auth: string; plan_mode?: string };
export type PushMessage = { title: string; body: string; url?: string; tag?: string };

/** Sender til én enhed. Fjerner enheder, som ikke længere findes. */
export async function sendPush(t: PushTarget, msg: PushMessage) {
  if (!setup()) return false;
  try {
    await webpush.sendNotification({ endpoint: t.endpoint, keys: { p256dh: t.p256dh, auth: t.auth } }, JSON.stringify(msg), { TTL: 60 * 60 * 24 });
    return true;
  } catch (e) {
    const code = (e as { statusCode?: number }).statusCode;
    if (code === 404 || code === 410) await createSyncClient().rpc("push_remove", { p_secret: syncSecret(), p_endpoint: t.endpoint });
    return false;
  }
}

export async function pushTargets(userId?: string) {
  const { data, error } = await createSyncClient().rpc("push_targets", { p_secret: syncSecret(), p_user: userId ?? null });
  if (error) throw new Error(error.message);
  return (data ?? []) as PushTarget[];
}
