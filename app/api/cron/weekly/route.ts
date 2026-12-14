import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { createSyncClient, syncSecret } from "@/lib/supabase";
import { syncUser } from "@/lib/sync";
import { pushTargets, sendPush, type PushTarget } from "@/lib/push";
import { isoWeek, todayIso, weekStart } from "@/lib/dates";
import { SPORT_LABEL, SPORTS, type Sport } from "@/lib/sport";
import { alertAdmin, isKeyProblem } from "@/lib/alert";

/**
 * Søndag kl. 18 dansk tid: henter ugens data og sender en påmindelse om at kigge ugen igennem.
 * Vercel Cron kører i UTC (og på Hobby kun én gang pr. dag pr. job), så der er to job: kl. 16 og 17 UTC.
 * Kun det, der rammer kl. 18 i København, sender. På Hobby kan jobbet starte når som helst i timen.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 300;

function authorized(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const got = req.headers.get("authorization") ?? "";
  const want = `Bearer ${secret}`;
  return !!secret && got.length === want.length && timingSafeEqual(Buffer.from(got), Buffer.from(want));
}

const fmt = (v: number) => v.toLocaleString("da-DK", { maximumFractionDigits: 1 });

export async function GET(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Copenhagen", hour: "2-digit", hourCycle: "h23" }).format(new Date()));
  if (hour !== 18 && req.nextUrl.searchParams.get("force") !== "1") return NextResponse.json({ skipped: `kl. ${hour} i København` });
  const db = createSyncClient();
  const secret = syncSecret();
  const monday = weekStart(todayIso());
  const targets = await pushTargets();
  const byUser = new Map<string, PushTarget[]>();
  for (const t of targets) byUser.set(t.user_id, [...(byUser.get(t.user_id) ?? []), t]);

  let sent = 0;
  for (const [userId, devices] of byUser) {
    // Frisk data først, så tallene i beskeden passer.
    const { data: keys } = await db.rpc("sync_targets", { p_secret: secret, p_user: userId });
    const k = (keys ?? [])[0] as { cipher: string; last_sync_at: string | null } | undefined;
    if (k) {
      await db.rpc("sync_claim", { p_secret: secret, p_user: userId, p_min_seconds: 0 });
      const r = await syncUser(userId, k.cipher, k.last_sync_at);
      if (!r.ok && !isKeyProblem(r.message)) await alertAdmin("KOLD+: hentning fejlede (ugejob)", `${userId.slice(0, 8)}: ${r.message}`);
    }
    const { data: rows } = await db.rpc("week_summary", { p_secret: secret, p_user: userId, p_from: monday });
    const parts = ((rows ?? []) as { sport: Sport; n: number; distance_m: number }[])
      .sort((a, b) => SPORTS.indexOf(a.sport) - SPORTS.indexOf(b.sport))
      .map((r) => (r.sport === "other" || r.sport === "strength" ? `${r.n} ${SPORT_LABEL[r.sport].toLowerCase()}` : `${SPORT_LABEL[r.sport]} ${fmt(r.distance_m / 1000)} km`));
    const name = devices[0].display_name?.split(" ")[0];
    // Programbrugere: hvor mange af ugens planlagte pas blev gennemført?
    let goalTxt = "";
    if (devices[0].plan_mode === "app") {
      const { data: ps } = await db.rpc("plan_week_status", { p_secret: secret, p_user: userId, p_from: monday });
      const st = ((ps ?? []) as { planned: number; done: number }[])[0];
      if (st?.planned) goalTxt = ` Program: ${st.done} af ${st.planned} pas gennemført.`;
    }
    const body = parts.length
      ? `${parts.join(" · ")}.${goalTxt} Kig ugen igennem, og lav en rapport til Claude.`
      : "Ingen aktiviteter registreret i denne uge. Kig forbi og opdater din status.";
    for (const d of devices) {
      if (await sendPush(d, { title: `${name ? name + ", u" : "U"}ge ${isoWeek(monday)} er slut`, body, url: "/", tag: `week-${monday}` })) sent++;
    }
  }
  return NextResponse.json({ users: byUser.size, sent });
}
