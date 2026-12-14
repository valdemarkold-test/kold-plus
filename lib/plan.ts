import { addDays, weekStart } from "./dates";
import type { Sport } from "./sport";
import type { Activity } from "./types";

export type PlanSession = {
  id?: number;
  day: string;
  sport: Sport;
  title: string;
  duration_min: number | null;
  distance_km: number | null;
  intensity: string | null;
  notes: string | null;
};

export const PLAN_START = "=== KOLD+ PROGRAM ===";
export const PLAN_END = "=== SLUT PROGRAM ===";
export const PLAN_HEADER = "dato;sport;titel;minutter;km;intensitet;note";
export type PlanWeek = { week_start: string; phase: string; focus: string | null };

function sportFrom(s: string): Sport {
  const t = s.trim().toLowerCase();
  if (/^(løb|lob|run)/.test(t)) return "run";
  if (/^(cykel|cykl|bike|ride)/.test(t)) return "bike";
  if (/^(svøm|svom|swim)/.test(t)) return "swim";
  return "other";
}

const num = (s: string | undefined) => {
  const v = Number((s ?? "").trim().replace(",", "."));
  return s && s.trim() && Number.isFinite(v) ? v : null;
};

/** Læser programblokken fra Claude. Linjer uden dato (overskrifter, tomme linjer, hviledage) springes over. */
export function parsePlan(text: string): { sessions: PlanSession[]; weeks: PlanWeek[]; skipped: number } {
  let body = text;
  const a = text.indexOf(PLAN_START);
  if (a >= 0) {
    const b = text.indexOf(PLAN_END, a);
    body = text.slice(a + PLAN_START.length, b >= 0 ? b : undefined);
  }
  const sessions: PlanSession[] = [];
  const weeks: PlanWeek[] = [];
  let skipped = 0;
  for (const raw of body.split(/\r?\n/)) {
    const line = raw.replace(/^[\s|`-]+|[\s|`]+$/g, "");
    if (!line) continue;
    const parts = line.split(/\s*[;|]\s*/);
    // Faselinje: FASE;2027-01-04;Opbygning 1;fokus for ugen
    if (/^fase$/i.test(parts[0] ?? "") && /^\d{4}-\d{2}-\d{2}$/.test(parts[1] ?? "") && parts[2]) {
      const ws = weekStart(parts[1]);
      const w = { week_start: ws, phase: parts[2].slice(0, 60), focus: parts.slice(3).join("; ").trim().slice(0, 300) || null };
      const i = weeks.findIndex((x) => x.week_start === ws);
      if (i >= 0) weeks[i] = w; else weeks.push(w);
      continue;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(parts[0] ?? "")) {
      if (/^\d/.test(line)) skipped++;
      continue;
    }
    const [day, sport, title, min, km, intensity, ...note] = parts;
    if (!title || /^hvile/i.test(sport ?? "") || /^hvile/i.test(title)) continue;
    sessions.push({
      day,
      sport: sportFrom(sport ?? ""),
      title: title.slice(0, 120),
      duration_min: num(min) !== null ? Math.round(num(min)!) : null,
      distance_km: num(km),
      intensity: intensity?.trim() || null,
      notes: note.join("; ").trim().slice(0, 300) || null,
    });
  }
  return { sessions, weeks, skipped };
}

export type SessionStatus = "done" | "moved" | "missed" | "upcoming";
export type PlanRow = PlanSession & { status: SessionStatus; activity?: Activity };
export type WeekPlan = { rows: PlanRow[]; extra: Activity[]; plannedMin: number; doneMin: number; pct: number | null };

/** Sammenligner ugens planlagte pas med de faktiske aktiviteter. Et pas tæller som gennemført,
 *  hvis der er en aktivitet i samme sport samme dag – eller "flyttet", hvis den ligger en anden dag i ugen. */
export function matchWeek(plan: PlanSession[], acts: Activity[], today: string): WeekPlan {
  const used = new Set<number>();
  const rows: PlanRow[] = plan.map((p) => ({ ...p, status: "upcoming" as SessionStatus }));
  const sameSport = (r: PlanRow, a: Activity) => a.sport === r.sport;
  for (const r of rows) {
    const a = acts.find((x) => !used.has(x.activity_id) && sameSport(r, x) && x.start_local.slice(0, 10) === r.day);
    if (a) { used.add(a.activity_id); r.status = "done"; r.activity = a; }
  }
  for (const r of rows.filter((r) => r.status === "upcoming")) {
    const a = acts.find((x) => !used.has(x.activity_id) && sameSport(r, x));
    if (a) { used.add(a.activity_id); r.status = "moved"; r.activity = a; }
    else if (r.day < today) r.status = "missed";
  }
  const extra = acts.filter((a) => !used.has(a.activity_id)).sort((a, b) => a.start_local.localeCompare(b.start_local));
  const due = rows.filter((r) => r.day <= today || r.status === "done" || r.status === "moved");
  const plannedMin = due.reduce((s, r) => s + (r.duration_min ?? 0), 0);
  const doneMin = due.filter((r) => r.status === "done" || r.status === "moved").reduce((s, r) => s + (r.duration_min ?? 0), 0);
  const pct = due.length ? Math.round((plannedMin ? doneMin / plannedMin : due.filter((r) => r.status !== "missed").length / due.length) * 100) : null;
  return { rows, extra, plannedMin, doneMin, pct };
}

export const STATUS_TXT: Record<SessionStatus, string> = { done: "Gennemført", moved: "Gennemført (anden dag)", missed: "Misset", upcoming: "Kommende" };

export function planLine(p: PlanSession) {
  return [p.day, { run: "Løb", bike: "Cykel", swim: "Svøm", other: "Øvrige" }[p.sport], p.title, p.duration_min ?? "", p.distance_km ?? "", p.intensity ?? "", p.notes ?? ""].join(";");
}

export const weeksOf = (sessions: PlanSession[]) => [...new Set(sessions.map((s) => weekStart(s.day)))].sort();
export const nextMonday = (today: string) => addDays(weekStart(today), 7);

