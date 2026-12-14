import "server-only";
import { decrypt } from "./crypto";
import { GarminClient, GarminError, getAccessToken, toRow } from "./garmin";
import { addDays, todayIso } from "./dates";
import { createSyncClient, syncSecret } from "./supabase";

type DailyRow = {
  day: string;
  resting_hr?: number | null;
  steps?: number | null;
  stress_avg?: number | null;
  body_battery_high?: number | null;
  body_battery_low?: number | null;
  body_battery_wake?: number | null;
  sleep_s?: number | null;
  sleep_score?: number | null;
  hrv_last_night?: number | null;
  hrv_weekly_avg?: number | null;
  hrv_status?: string | null;
  vo2max?: number | null;
};

const int = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v) : null);

/** Kører kald i små bidder, så vi ikke hamrer løs på Garmin. */
async function pool<T, R>(items: T[], size: number, fn: (t: T) => Promise<R>) {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += size) out.push(...(await Promise.all(items.slice(i, i + size).map(fn))));
  return out;
}

async function dailyMetrics(g: GarminClient, from: string, to: string, notes: string[]) {
  const days = new Map<string, DailyRow>();
  const row = (d: string) => days.get(d) ?? (days.set(d, { day: d }), days.get(d)!);
  const dates: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) dates.push(d);

  await pool(dates, 4, async (d) => {
    try {
      const s = await g.get<Record<string, unknown>>("/usersummary-service/usersummary/daily", { calendarDate: d });
      if (!s) return;
      const r = row(d);
      r.resting_hr = int(s.restingHeartRate);
      r.steps = int(s.totalSteps);
      r.stress_avg = int(s.averageStressLevel) !== null && (s.averageStressLevel as number) >= 0 ? int(s.averageStressLevel) : null;
      r.body_battery_high = int(s.bodyBatteryHighestValue);
      r.body_battery_low = int(s.bodyBatteryLowestValue);
      r.body_battery_wake = int(s.bodyBatteryAtWakeTime);
    } catch (e) {
      if (!notes.includes("dagsdata")) notes.push("dagsdata");
      if (e instanceof GarminError && e.status === 401) throw e;
    }
  });

  // Garmin giver højst 31 dages søvn pr. kald, så vi henter i bidder af 28 dage.
  try {
    for (let start = from; start <= to; start = addDays(start, 28)) {
      const end = addDays(start, 27) < to ? addDays(start, 27) : to;
      const sleep = await g.get<Record<string, any>[]>("/sleep-service/sleep/dailySleepSummariesByDate", { startDate: start, endDate: end });
      for (const s of sleep ?? []) {
        if (!s?.calendarDate) continue;
        const r = row(s.calendarDate);
        r.sleep_s = int(s.sleepTimeSeconds);
        r.sleep_score = int(s.sleepScores?.overall?.value);
      }
    }
  } catch {
    notes.push("søvn");
  }

  try {
    const hrv = await g.get<{ hrvSummaries?: Record<string, any>[] }>(`/hrv-service/hrv/daily/${from}/${to}`);
    for (const h of hrv?.hrvSummaries ?? []) {
      if (!h?.calendarDate) continue;
      const r = row(h.calendarDate);
      r.hrv_last_night = int(h.lastNightAvg);
      r.hrv_weekly_avg = int(h.weeklyAvg);
      r.hrv_status = typeof h.status === "string" ? h.status : null;
    }
  } catch {
    notes.push("HRV");
  }

  try {
    const vo2 = await g.get<Record<string, any>[]>(`/metrics-service/metrics/maxmet/daily/${from}/${to}`);
    for (const m of vo2 ?? []) {
      const v = m?.generic;
      if (!v?.calendarDate) continue;
      row(v.calendarDate).vo2max = typeof v.vo2MaxPreciseValue === "number" ? v.vo2MaxPreciseValue : v.vo2MaxValue ?? null;
    }
  } catch {
    notes.push("VO2max");
  }

  return [...days.values()];
}

export type SyncResult = { ok: boolean; message: string; activities: number };

/** Henter én brugers data fra Garmin og gemmer dem. Første gang hentes et halvt år tilbage. */
export async function syncUser(userId: string, cipher: string, lastSyncAt: string | null): Promise<SyncResult> {
  const db = createSyncClient();
  const secret = syncSecret();
  const today = todayIso();
  const first = !lastSyncAt;
  const actFrom = addDays(today, first ? -182 : -21);
  const dayFrom = addDays(today, first ? -42 : -7);

  try {
    const token = await getAccessToken(decrypt(cipher));
    const g = new GarminClient(token);
    const parents = await g.activityTypes();
    const acts = (await g.activities(actFrom, today)).filter((a) => !(a.isParent || a.parent));
    const rows = acts.map((a) => toRow(a, parents));
    // RPE/følelse kræver ét kald pr. aktivitet, så kun for den seneste uge (28 dage første gang).
    // Brugeren kan udfylde den på uret eller i appen nogle dage efter, så ugen hentes igen hver gang.
    const evalFrom = addDays(today, first ? -28 : -7);
    const recentRows = rows.filter((r) => r.start_local.slice(0, 10) >= evalFrom);
    await pool(recentRows, 4, async (r) => {
      try {
        Object.assign(r, await g.selfEvaluation(r.activity_id));
      } catch {
        // Mangler detaljen, beholdes den gemte værdi (sync_ingest bruger coalesce).
      }
    });
    const notes: string[] = [];
    const daily = await dailyMetrics(g, dayFrom, today, notes);
    const message = notes.length ? `Hentet, men uden ${notes.join(", ")}` : "Hentet";
    const { error } = await db.rpc("sync_ingest", { p_secret: secret, p_user: userId, p_activities: rows, p_daily: daily, p_ok: true, p_message: message });
    if (error) throw new Error(error.message);
    return { ok: true, message, activities: rows.length };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    await db.rpc("sync_ingest", { p_secret: secret, p_user: userId, p_activities: [], p_daily: [], p_ok: false, p_message: message.slice(0, 300) });
    return { ok: false, message, activities: 0 };
  }
}
