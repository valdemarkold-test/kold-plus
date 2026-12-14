import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { createSyncClient, syncSecret } from "@/lib/supabase";
import { syncUser } from "@/lib/sync";
import { sendPush, type PushTarget } from "@/lib/push";
import { alertAdmin, shouldAlert } from "@/lib/alert";
import { recovery } from "@/lib/recovery";
import { todayIso } from "@/lib/dates";
import { SPORT_LABEL, type Sport } from "@/lib/sport";
import type { Daily } from "@/lib/types";

/**
 * Morgenbesked (frivillig) på brugerens eget tidspunkt: dagens pas og restitutionens farve.
 * Kaldes hvert kvarter af Supabase (pg_cron + pg_net, job "kold-morning"), men kun når nogen skal have besked.
 * Databasen vælger modtagerne og markerer dem som sendt i dag (morning_claim), så ingen får beskeden to gange.
 * Manuelt: Authorization: Bearer CRON_SECRET og ?force=1 sender til alle med morgenbesked slået til.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 300;

function isCron(got: string) {
  const secret = process.env.CRON_SECRET;
  const want = `Bearer ${secret}`;
  return !!secret && got.length === want.length && timingSafeEqual(Buffer.from(got), Buffer.from(want));
}

const LAMP = { good: "🟢 Grøn", warn: "🟡 Gul", bad: "🔴 Rød" } as const;
type Session = { sport: Sport; title: string; duration_min: number | null; intensity: string | null };

export async function GET(req: NextRequest) {
  const db = createSyncClient();
  const secret = syncSecret();
  const got = req.headers.get("authorization") ?? "";
  const cron = isCron(got);
  if (!cron) {
    const token = got.startsWith("Bearer ") ? got.slice(7) : "";
    const { data: ok } = token ? await db.rpc("morning_token_ok", { p_secret: secret, p_token: token }) : { data: false };
    if (!ok) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const today = todayIso();
  const force = cron && req.nextUrl.searchParams.get("force") === "1";
  const { data, error } = await db.rpc("morning_claim", { p_secret: secret, p_force: force });
  if (error) {
    await alertAdmin("KOLD+: morgenjob fejlede", error.message);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  const byUser = new Map<string, PushTarget[]>();
  for (const t of (data ?? []) as PushTarget[]) byUser.set(t.user_id, [...(byUser.get(t.user_id) ?? []), t]);

  let sent = 0;
  for (const [userId, devices] of byUser) {
    // Hent nattens søvn og HRV først (springes over, hvis der er hentet inden for 30 min).
    const { data: claimed } = await db.rpc("sync_claim", { p_secret: secret, p_user: userId, p_min_seconds: 30 * 60 });
    if (claimed) {
      const { data: keys } = await db.rpc("sync_targets", { p_secret: secret, p_user: userId });
      const k = (keys ?? [])[0] as { cipher: string; last_sync_at: string | null } | undefined;
      if (k) {
        const r = await syncUser(userId, k.cipher, k.last_sync_at);
        if (!r.ok && shouldAlert(r.message)) await alertAdmin("KOLD+: hentning fejlede (morgenjob)", `${userId.slice(0, 8)}: ${r.message}`);
      }
    }
    const { data: md } = await db.rpc("morning_data", { p_secret: secret, p_user: userId, p_day: today });
    const { daily = [], sessions = [] } = (md ?? {}) as { daily?: Daily[]; sessions?: Session[] };
    const rec = recovery(daily);
    const recTxt = !rec
      ? "Ingen søvndata endnu – synkronisér uret."
      : rec.day === today
        ? `${LAMP[rec.level]}: ${rec.title}.`
        : `${LAMP[rec.level]} (fra ${rec.day.slice(8)}/${rec.day.slice(5, 7)} – synkronisér uret for i nat).`;
    const planTxt = devices[0].plan_mode !== "app"
      ? ""
      : sessions.length
        ? ` I dag: ${sessions.map((s) => `${SPORT_LABEL[s.sport]} – ${s.title}${s.duration_min ? ` (${s.duration_min} min)` : ""}`).join(", ")}.`
        : " I dag: hviledag.";
    const name = devices[0].display_name?.split(" ")[0];
    for (const d of devices) {
      if (await sendPush(d, { title: `God morgen${name ? `, ${name}` : ""}`, body: `${recTxt}${planTxt}`, url: "/", tag: `morning-${today}` })) sent++;
    }
  }
  return NextResponse.json({ users: byUser.size, sent });
}
