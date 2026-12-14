import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { createSyncClient, syncSecret } from "@/lib/supabase";
import { syncUser } from "@/lib/sync";
import { sendPush, type PushTarget } from "@/lib/push";
import { alertAdmin, isTransient, shouldAlert } from "@/lib/alert";

/** Hvor længe Garmin må være nede (ingen vellykket hentning), før der sendes alarm alligevel. */
const DOWN_ALERT_HOURS = 24;

/** Dagligt job (Vercel Cron): henter nye Garmin-data for alle brugere med en nøgle. */
export const dynamic = "force-dynamic";
export const maxDuration = 300;

function authorized(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const got = req.headers.get("authorization") ?? "";
  const want = `Bearer ${secret}`;
  return !!secret && got.length === want.length && timingSafeEqual(Buffer.from(got), Buffer.from(want));
}

export async function GET(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const db = createSyncClient();
  const { data, error } = await db.rpc("sync_targets", { p_secret: syncSecret() });
  if (error) {
    await alertAdmin("KOLD+: dagligt job fejlede", error.message);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  const results = [];
  const failed: string[] = [];
  const down: string[] = [];
  for (const t of (data ?? []) as { user_id: string; cipher: string; last_sync_at: string | null }[]) {
    const r = await syncUser(t.user_id, t.cipher, t.last_sync_at);
    results.push({ ok: r.ok, activities: r.activities });
    if (r.ok) continue;
    if (shouldAlert(r.message)) failed.push(`${t.user_id.slice(0, 8)}: ${r.message}`);
    // Et enkelt hik hos Garmin giver ingen alarm, men har der ikke været en vellykket hentning i et døgn, skal det vides.
    else if (isTransient(r.message) && t.last_sync_at && Date.now() - Date.parse(t.last_sync_at) > DOWN_ALERT_HOURS * 3600_000) {
      const hours = Math.round((Date.now() - Date.parse(t.last_sync_at)) / 3600_000);
      down.push(`${t.user_id.slice(0, 8)}: intet hentet i ${hours} t`);
    }
  }
  if (failed.length) await alertAdmin(`KOLD+: hentning fejlede for ${failed.length} bruger${failed.length > 1 ? "e" : ""}`, failed.join(" | "));
  if (down.length) await alertAdmin("KOLD+: Garmin har ikke svaret i over et døgn", `${down.join(" | ")}. Kører det i flere dage, er det Garmin, der er nede – se connect.garmin.com/status.`);
  // Påmindelse 7 dage, 1 dag og samme dag som Garmin-nøglen udløber.
  let keyPush = 0;
  const { data: exp } = await db.rpc("key_expiry_targets", { p_secret: syncSecret() });
  for (const t of (exp ?? []) as (PushTarget & { days_left: number })[]) {
    const when = t.days_left === 0 ? "i dag" : t.days_left === 1 ? "i morgen" : `om ${t.days_left} dage`;
    const ok = await sendPush(t, {
      title: `Din Garmin-nøgle udløber ${when}`,
      body: "Lav en ny nøgle hos Garmin og indsæt den under Min profil, så dine data bliver ved med at blive hentet.",
      url: "/profil#noegle",
      tag: `key-${t.days_left}`,
    });
    if (ok) keyPush++;
  }
  return NextResponse.json({ users: results.length, results, keyPush });
}
