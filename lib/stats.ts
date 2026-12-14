import { addDays, weekStart } from "./dates";
import { SPORTS, type Sport } from "./sport";
import type { Activity } from "./types";

export type Bucket = { count: number; duration_s: number; distance_m: number; load: number; zones: [number, number, number, number, number] };
export type Week = { start: string; bySport: Record<Sport, Bucket>; total: Bucket };

const empty = (): Bucket => ({ count: 0, duration_s: 0, distance_m: 0, load: 0, zones: [0, 0, 0, 0, 0] });

function add(b: Bucket, a: Activity) {
  b.count += 1;
  b.duration_s += a.duration_s ?? 0;
  b.distance_m += a.distance_m ?? 0;
  b.load += a.training_load ?? 0;
  const z = [a.z1_s, a.z2_s, a.z3_s, a.z4_s, a.z5_s];
  z.forEach((v, i) => (b.zones[i] += v ?? 0));
}

/** Samler aktiviteter pr. uge (mandag–søndag) og sportsgruppe. Nyeste uge sidst. */
export function weekly(acts: Activity[], lastWeekStart: string, weeks: number): Week[] {
  const out: Week[] = [];
  const index = new Map<string, Week>();
  for (let i = weeks - 1; i >= 0; i--) {
    const start = addDays(lastWeekStart, -7 * i);
    const w: Week = { start, bySport: Object.fromEntries(SPORTS.map((s) => [s, empty()])) as Record<Sport, Bucket>, total: empty() };
    out.push(w);
    index.set(start, w);
  }
  for (const a of acts) {
    const w = index.get(weekStart(a.start_local.slice(0, 10)));
    if (!w) continue;
    add(w.bySport[a.sport], a);
    add(w.total, a);
  }
  return out;
}
