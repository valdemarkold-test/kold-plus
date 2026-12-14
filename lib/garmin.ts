import "server-only";
import { sportOf, type Sport } from "./sport";

/** Garmin Connect Personal API (officiel): https://developer.garmin.com/gc-developer-program/personal/ */
const BASE = "https://personal.connectapi.garmin.com";
const TOKEN_URL = `${BASE}/personalapitoken-service/personal-api/personal-api-key/token`;

export class GarminError extends Error {
  constructor(message: string, public status?: number) {
    super(message);
  }
}

/** Fælles tekst for midlertidige fejl hos Garmin (5xx, 429, ingen forbindelse). Genkendes af isTransient i lib/alert.ts. */
export const GARMIN_DOWN = "Garmin svarer ikke lige nu";
const downMsg = (status?: number) => `${GARMIN_DOWN}${status ? ` (fejl ${status})` : ""}. Der prøves igen ved næste hentning.`;
const transient = (status: number) => status >= 500 || status === 429;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** fetch med op til to nye forsøg ved midlertidige fejl (fx 504 fra Garmins login). */
async function fetchRetry(url: string | URL, init: RequestInit): Promise<Response> {
  const waits = [1500, 4000];
  for (let i = 0; ; i++) {
    let res: Response | null = null;
    try {
      res = await fetch(url, init);
    } catch (e) {
      if (i >= waits.length) throw new GarminError(downMsg());
      console.error("Garmin fetch", String(url).replace(/\?.*/, ""), e instanceof Error ? e.message : e);
    }
    if (res && (!transient(res.status) || i >= waits.length)) return res;
    if (res) await res.body?.cancel().catch(() => {});
    await sleep(waits[i]);
  }
}

/** Bytter den personlige API-nøgle til et adgangstoken (gyldigt 24 timer).
 *  Garmin svarer 406, hvis vi kræver JSON, så vi accepterer alle formater og læser svaret fleksibelt. */
export async function getAccessToken(apiKey: string) {
  const res = await fetchRetry(TOKEN_URL, { method: "POST", headers: { Authorization: `ApiKey ${apiKey.trim()}`, Accept: "*/*" }, cache: "no-store" });
  const text = await res.text();
  if (!res.ok) {
    console.error("Garmin token", res.status, res.headers.get("content-type"), text.slice(0, 300));
    if (res.status === 401 || res.status === 403) throw new GarminError("Garmin afviste nøglen. Den er måske udløbet eller slettet – lav en ny under Min profil.", res.status);
    if (transient(res.status)) throw new GarminError(downMsg(res.status), res.status);
    throw new GarminError(`Garmin svarede ${res.status} ved login`, res.status);
  }
  const token = extractToken(text);
  if (!token) {
    console.error("Garmin token: ukendt svarformat", res.headers.get("content-type"), text.slice(0, 200).replace(/[A-Za-z0-9._-]{24,}/g, "…"));
    throw new GarminError("Garmin returnerede intet adgangstoken");
  }
  return token;
}

function extractToken(text: string): string | undefined {
  const t = text.trim();
  if (!t) return undefined;
  try {
    const j = JSON.parse(t);
    if (typeof j === "string") return j;
    const found = findToken(j);
    if (found) return found;
  } catch {
    // ikke JSON
  }
  const m = t.match(/access_?token["'=:\s]+([A-Za-z0-9._~+/=-]{20,})/i);
  if (m) return m[1];
  // Rå JWT eller lignende
  if (/^[A-Za-z0-9._~+/=-]{20,}$/.test(t)) return t;
  return undefined;
}

function findToken(o: unknown, depth = 0): string | undefined {
  if (!o || typeof o !== "object" || depth > 3) return undefined;
  const r = o as Record<string, unknown>;
  for (const k of ["access_token", "accessToken", "token", "personalApiToken", "jwt"]) if (typeof r[k] === "string") return r[k] as string;
  for (const v of Object.values(r)) {
    const f = findToken(v, depth + 1);
    if (f) return f;
  }
  return undefined;
}

export class GarminClient {
  constructor(private token: string) {}

  async get<T>(path: string, params?: Record<string, string | number | boolean>): Promise<T> {
    const u = new URL(BASE + path);
    for (const [k, v] of Object.entries(params ?? {})) u.searchParams.set(k, String(v));
    const res = await fetchRetry(u, { headers: { Authorization: `Bearer ${this.token}`, Accept: "application/json, */*;q=0.8" }, cache: "no-store" });
    if (res.status === 204) return null as T;
    if (!res.ok) {
      console.error("Garmin", path, res.status);
      throw new GarminError(transient(res.status) ? downMsg(res.status) : `Garmin ${path} svarede ${res.status}`, res.status);
    }
    const text = await res.text();
    return (text ? JSON.parse(text) : null) as T;
  }

  /** Finder forældretypen for hver aktivitetstype (fx trail_running → running). */
  async activityTypes() {
    const map = new Map<string, string | null>();
    try {
      const list = await this.get<{ key: string; parent?: string | null }[]>("/activity-service/activity/activityTypes/simple");
      for (const t of list ?? []) map.set(t.key, t.parent ?? null);
    } catch {
      // Ikke kritisk – sportOf gætter ud fra navnet.
    }
    return map;
  }

  /** RPE (Garmin gemmer 10–100 → 1–10) og "følelse" (0–100) fra aktivitetens detaljer. */
  async selfEvaluation(activityId: number): Promise<SelfEvaluation> {
    const d = await this.get<{ summaryDTO?: { directWorkoutRpe?: number; directWorkoutFeel?: number } }>(`/activity-service/activity/${activityId}`);
    const r = d?.summaryDTO?.directWorkoutRpe, f = d?.summaryDTO?.directWorkoutFeel;
    return {
      rpe: typeof r === "number" && r > 0 ? Math.min(10, Math.max(1, Math.round(r / 10))) : null,
      feel: typeof f === "number" && f >= 0 && f <= 100 ? Math.round(f) : null,
    };
  }

  async activities(startDate: string, endDate: string) {
    const out: GarminActivity[] = [];
    const limit = 99;
    for (let start = 0; start < 2000; start += limit) {
      const page = await this.get<GarminActivity[]>("/activitylist-service/activities/search/activities", {
        startDate, endDate, start, limit, excludeChildren: false, sortOrder: "desc",
      });
      out.push(...(page ?? []));
      if (!page || page.length < limit) break;
    }
    return out;
  }
}

/** Brugerens egen vurdering efter aktiviteten. Ligger kun i detaljerne for den enkelte aktivitet. */
export type SelfEvaluation = { rpe: number | null; feel: number | null };

export type GarminActivity = {
  activityId: number;
  activityName?: string;
  startTimeLocal: string;
  activityType?: { typeKey?: string; typeId?: number; parentTypeId?: number };
  isParent?: boolean;
  parent?: boolean;
  distance?: number;
  duration?: number;
  movingDuration?: number;
  averageHR?: number;
  maxHR?: number;
  activityTrainingLoad?: number;
  aerobicTrainingEffect?: number;
  anaerobicTrainingEffect?: number;
  elevationGain?: number;
  hrTimeInZone_1?: number;
  hrTimeInZone_2?: number;
  hrTimeInZone_3?: number;
  hrTimeInZone_4?: number;
  hrTimeInZone_5?: number;
};

export type ActivityRow = {
  activity_id: number;
  start_local: string;
  name: string | null;
  type_key: string | null;
  sport: Sport;
  distance_m: number | null;
  duration_s: number | null;
  moving_s: number | null;
  avg_hr: number | null;
  max_hr: number | null;
  training_load: number | null;
  aerobic_te: number | null;
  anaerobic_te: number | null;
  z1_s: number | null;
  z2_s: number | null;
  z3_s: number | null;
  z4_s: number | null;
  z5_s: number | null;
  elevation_gain: number | null;
  rpe?: number | null;
  feel?: number | null;
};

const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

export function toRow(a: GarminActivity, parents: Map<string, string | null>): ActivityRow {
  const typeKey = a.activityType?.typeKey ?? null;
  return {
    activity_id: a.activityId,
    start_local: a.startTimeLocal,
    name: a.activityName ?? null,
    type_key: typeKey,
    sport: sportOf(typeKey, typeKey ? parents.get(typeKey) : null),
    distance_m: n(a.distance),
    duration_s: n(a.duration),
    moving_s: n(a.movingDuration),
    avg_hr: n(a.averageHR),
    max_hr: n(a.maxHR),
    training_load: n(a.activityTrainingLoad),
    aerobic_te: n(a.aerobicTrainingEffect),
    anaerobic_te: n(a.anaerobicTrainingEffect),
    z1_s: n(a.hrTimeInZone_1),
    z2_s: n(a.hrTimeInZone_2),
    z3_s: n(a.hrTimeInZone_3),
    z4_s: n(a.hrTimeInZone_4),
    z5_s: n(a.hrTimeInZone_5),
    elevation_gain: n(a.elevationGain),
  };
}
