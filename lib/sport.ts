export type Sport = "run" | "bike" | "swim" | "strength" | "other";
export const SPORTS: Sport[] = ["run", "bike", "swim", "strength", "other"];
export const SPORT_LABEL: Record<Sport, string> = { run: "Løb", bike: "Cykel", swim: "Svøm", strength: "Styrke", other: "Øvrige" };
/** Sportsgrene, hvor distance giver mening. */
export const HAS_KM: Record<Sport, boolean> = { run: true, bike: true, swim: true, strength: false, other: false };

const RUN = new Set(["running"]);
const BIKE = new Set(["cycling"]);
const SWIM = new Set(["swimming"]);

/** Placerer en Garmin-aktivitetstype i en af de fire grupper ud fra typen og dens forældretype. */
export function sportOf(typeKey: string | null | undefined, parentKey?: string | null): Sport {
  if (/motor/.test((typeKey ?? "").toLowerCase())) return "other";
  const keys = [typeKey ?? "", parentKey ?? ""].map((k) => k.toLowerCase());
  if (keys.some((k) => RUN.has(k)) || /(^|_)run|running/.test(keys[0])) return "run";
  if (keys.some((k) => BIKE.has(k)) || /cycl|biking|bike|ride/.test(keys[0])) return "bike";
  if (keys.some((k) => SWIM.has(k)) || /swim/.test(keys[0])) return "swim";
  if (/strength/.test(keys[0])) return "strength";
  return "other";
}
