import { addDays } from "./dates";

/** Fitness/træthed/form ud fra Garmins træningsbelastning pr. aktivitet.
 *  Fitness = 42-dages eksponentielt gennemsnit af daglig belastning, træthed = 7-dages, form = fitness − træthed. */
export type FormPoint = { day: string; fitness: number; fatigue: number; form: number };

const K_FIT = 1 - Math.exp(-1 / 42);
const K_FAT = 1 - Math.exp(-1 / 7);

export function formSeries(acts: { start_local: string; training_load: number | null }[], from: string, to: string): FormPoint[] {
  const perDay = new Map<string, number>();
  for (const a of acts) {
    const d = a.start_local.slice(0, 10);
    perDay.set(d, (perDay.get(d) ?? 0) + (a.training_load ?? 0));
  }
  const out: FormPoint[] = [];
  let fit = 0, fat = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const load = perDay.get(d) ?? 0;
    // Form beregnes fra gårsdagens tal, så dagens pas ikke straks "gør dig træt".
    const form = fit - fat;
    fit += (load - fit) * K_FIT;
    fat += (load - fat) * K_FAT;
    out.push({ day: d, fitness: fit, fatigue: fat, form });
  }
  return out;
}

export type FormZone = { key: "fresh" | "neutral" | "build" | "over"; label: string; text: string };

/** Form i procent af fitness, så skalaen passer til både små og store træningsmængder. */
export function formZone(p: FormPoint): FormZone {
  const pct = p.fitness > 0 ? (p.form / p.fitness) * 100 : 0;
  if (pct > 5) return { key: "fresh", label: "Frisk", text: "Udhvilet – godt før et løb eller en hård uge." };
  if (pct >= -10) return { key: "neutral", label: "Vedligehold", text: "Belastningen svarer nogenlunde til det, du er vant til." };
  if (pct >= -30) return { key: "build", label: "Bygger form", text: "Du træner mere end vant – det giver fremgang, hvis du restituerer." };
  return { key: "over", label: "Høj belastning", text: "Meget mere end vant. Hold øje med restitutionen og planlæg lettere dage." };
}

export const formPct = (p: FormPoint) => (p.fitness > 0 ? Math.round((p.form / p.fitness) * 100) : 0);
