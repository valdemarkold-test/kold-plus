import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { createSyncClient, syncSecret } from "@/lib/supabase";
import { syncUser } from "@/lib/sync";
import { sendPush, type PushTarget } from "@/lib/push";
import { alertAdmin, isKeyProblem } from "@/lib/alert";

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
  for (const t of (data ?? []) as { user_id: string; cipher: string; last_sync_at: string | null }[]) {
    const r = await syncUser(t.user_id, t.cipher, t.last_sync_at);
    results.push({ ok: r.ok, activities: r.activities });
    if (!r.ok && !isKeyProblem(r.message)) failed.push(`${t.user_id.slice(0, 8)}: ${r.message}`);
  }
  if (failed.length) await alertAdmin(`KOLD+: hentning fejlede for ${failed.length} bruger${failed.length > 1 ? "e" : ""}`, failed.join(" | "));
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
