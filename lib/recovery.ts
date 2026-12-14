import type { Daily } from "./types";

export type Level = "good" | "warn" | "bad";
export type Signal = { key: string; label: string; value: string; level: Level; note: string };
export type Recovery = { day: string; level: Level; title: string; signals: Signal[] };

const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Restitutionslampe for den seneste dag med data, sammenlignet med dit eget normale niveau (28 dage). */
export function recovery(daily: Daily[]): Recovery | null {
  const rows = [...daily].sort((a, b) => a.day.localeCompare(b.day));
  const today = [...rows].reverse().find((d) => d.hrv_last_night !== null || d.resting_hr !== null);
  if (!today) return null;
  const base = rows.filter((d) => d.day < today.day).slice(-28);
  const signals: Signal[] = [];

  if (today.hrv_status || today.hrv_last_night !== null) {
    const st = (today.hrv_status ?? "").toUpperCase();
    const level: Level = st === "BALANCED" ? "good" : st === "UNBALANCED" ? "warn" : st === "LOW" || st === "POOR" ? "bad" : "good";
    const txt: Record<string, string> = { BALANCED: "i balance", UNBALANCED: "ude af balance", LOW: "lav", POOR: "meget lav" };
    signals.push({
      key: "hrv",
      label: "HRV",
      value: today.hrv_last_night !== null ? `${today.hrv_last_night} ms` : "–",
      level,
      note: `Garmin: ${txt[st] ?? "ingen status endnu"}${today.hrv_weekly_avg ? ` · ugesnit ${today.hrv_weekly_avg} ms` : ""}`,
    });
  }

  const rhrBase = median(base.map((d) => d.resting_hr).filter((v): v is number => v !== null));
  if (today.resting_hr !== null && rhrBase !== null) {
    const diff = today.resting_hr - rhrBase;
    signals.push({
      key: "rhr",
      label: "Hvilepuls",
      value: `${today.resting_hr} slag/min`,
      level: diff >= 7 ? "bad" : diff >= 4 ? "warn" : "good",
      note: `${diff > 0 ? "+" : ""}${Math.round(diff)} i forhold til dit normale (${Math.round(rhrBase)})`,
    });
  }

  if (today.sleep_s !== null) {
    const h = today.sleep_s / 3600;
    signals.push({
      key: "sleep",
      label: "Søvn",
      value: `${Math.floor(h)}:${String(Math.round((h % 1) * 60)).padStart(2, "0")} t${today.sleep_score ? ` · score ${today.sleep_score}` : ""}`,
      level: h < 5.5 || (today.sleep_score ?? 100) < 50 ? "bad" : h < 6.5 || (today.sleep_score ?? 100) < 65 ? "warn" : "good",
      note: "Mål: 7–9 timer",
    });
  }

  if (today.body_battery_wake !== null) {
    const v = today.body_battery_wake;
    signals.push({ key: "bb", label: "Body Battery ved opvågning", value: String(v), level: v < 30 ? "bad" : v < 50 ? "warn" : "good", note: "Over 50 er fint" });
  }

  if (!signals.length) return null;
  const bad = signals.filter((s) => s.level === "bad").length;
  const warn = signals.filter((s) => s.level === "warn").length;
  const level: Level = bad >= 2 || (bad >= 1 && warn >= 1) ? "bad" : bad || warn ? "warn" : "good";
  const title = level === "good" ? "Klar til træning" : level === "warn" ? "Tag det lidt roligere" : "Prioritér restitution";
  return { day: today.day, level, title, signals };
}
