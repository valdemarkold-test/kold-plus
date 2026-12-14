import { addDays, weekStart } from "./dates";
import { SPORT_LABEL, type Sport } from "./sport";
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
  /** Passets dele, adskilt af " > ", fx "10 min Z1 opvarmning > 6x3 min Z4 / 2 min jog > 10 min Z1". */
  structure?: string | null;
};

export const PLAN_START = "=== KOLD+ PROGRAM ===";
export const PLAN_END = "=== SLUT PROGRAM ===";
export const PLAN_HEADER = "dato;sport;titel;minutter;km;intensitet;note;struktur";

/** Passets dele: "10 min Z1 opvarmning > 6x3 min Z4 / 2 min jog > 10 min Z1" → tre dele. */
export function structureParts(s: string | null | undefined): string[] {
  return (s ?? "").split(/\s*>\s*/).map((x) => x.trim()).filter(Boolean);
}
export type PlanWeek = { week_start: string; phase: string; focus: string | null };

function sportFrom(s: string): Sport {
  const t = s.trim().toLowerCase();
  if (/^(løb|lob|run)/.test(t)) return "run";
  if (/^(cykel|cykl|bike|ride)/.test(t)) return "bike";
  if (/^(svøm|svom|swim)/.test(t)) return "swim";
  if (/^(styrke|strength)/.test(t)) return "strength";
  return "other";
}

const num = (s: string | undefined) => {
  const v = Number((s ?? "").trim().replace(",", "."));
  return s && s.trim() && Number.isFinite(v) ? v : null;
};

/** Versionen af rapport-, skill- og blokformatet. Hæves, når skillen skal hentes igen. */
export const FORMAT_VERSION = 3;

export type PlanIssue = { line: number; text: string; reason: string };
export type ParsedPlan = {
  sessions: PlanSession[];
  weeks: PlanWeek[];
  /** Linjer, der ikke kunne læses og derfor ikke indlæses. */
  errors: PlanIssue[];
  /** Linjer, der blev indlæst med en antagelse. */
  warnings: PlanIssue[];
  /** VERSION-linjen fra blokken, eller null hvis den mangler (ældre skill). */
  version: number | null;
  /** @deprecated brug errors.length */
  skipped: number;
};

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const realDate = (d: string) => {
  if (!DATE.test(d)) return false;
  const t = new Date(d + "T12:00:00Z");
  return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === d;
};
const SPORT_WORD = /^(løb|lob|run|cykel|cykl|bike|ride|svøm|svom|swim|styrke|strength|øvrig|ovrig|other|andet)/i;

/**
 * Læser programblokken fra Claude. Linjer uden dato (overskrifter, tomme linjer, hviledage) springes over.
 * Linjenumre i errors/warnings tæller fra 1 i den indsatte tekst.
 */
export function parsePlan(text: string): ParsedPlan {
  const lines = text.split(/\r?\n/);
  const startIdx = lines.findIndex((l) => l.includes(PLAN_START));
  const endIdx = startIdx >= 0 ? lines.findIndex((l, i) => i > startIdx && l.includes(PLAN_END)) : -1;
  const from = startIdx >= 0 ? startIdx + 1 : 0;
  const to = endIdx >= 0 ? endIdx : lines.length;

  const sessions: PlanSession[] = [];
  const weeks: PlanWeek[] = [];
  const errors: PlanIssue[] = [];
  const warnings: PlanIssue[] = [];
  let version: number | null = null;

  for (let i = from; i < to; i++) {
    const raw = lines[i];
    const line = raw.replace(/^[\s|`-]+|[\s|`]+$/g, "");
    if (!line || line.startsWith("```")) continue;
    const no = i + 1;
    const text = line.slice(0, 120);
    const issue = (list: PlanIssue[], reason: string) => list.push({ line: no, text, reason });
    const parts = line.split(/\s*[;|]\s*/);
    const head = (parts[0] ?? "").trim();

    if (/^version$/i.test(head)) {
      const v = Number(parts[1]);
      if (Number.isFinite(v)) version = v;
      continue;
    }
    // Faselinje: FASE;2027-01-04;Opbygning 1;fokus for ugen
    if (/^fase$/i.test(head)) {
      if (!realDate(parts[1] ?? "")) { issue(errors, "FASE-linjen mangler en gyldig dato (ÅÅÅÅ-MM-DD)"); continue; }
      if (!parts[2]) { issue(errors, "FASE-linjen mangler et fasenavn"); continue; }
      const ws = weekStart(parts[1]);
      const w = { week_start: ws, phase: parts[2].slice(0, 60), focus: parts.slice(3).join("; ").trim().slice(0, 300) || null };
      const k = weeks.findIndex((x) => x.week_start === ws);
      if (k >= 0) weeks[k] = w; else weeks.push(w);
      continue;
    }
    if (!/^\d/.test(head)) continue; // kolonneoverskrift, kommentar osv.
    if (!DATE.test(head)) { issue(errors, `"${head}" er ikke en dato. Brug ÅÅÅÅ-MM-DD`); continue; }
    if (!realDate(head)) { issue(errors, `Datoen ${head} findes ikke`); continue; }

    const [day, sport = "", title = "", min, km, intensity, note, ...rest] = parts;
    if (/^hvile/i.test(sport) || /^hvile/i.test(title)) continue;
    if (!title.trim()) { issue(errors, "Mangler titel (dato;sport;titel;minutter;km;intensitet;note)"); continue; }
    if (!SPORT_WORD.test(sport.trim())) issue(warnings, `Ukendt sport "${sport}" – gemt som Øvrige`);
    const m = num(min), k = num(km);
    if (min?.trim() && m === null) issue(warnings, `Minutter "${min}" er ikke et tal – gemt uden varighed`);
    if (km?.trim() && k === null) issue(warnings, `Km "${km}" er ikke et tal – gemt uden distance`);
    sessions.push({
      day,
      sport: sportFrom(sport),
      title: title.slice(0, 120),
      duration_min: m !== null ? Math.round(m) : null,
      distance_km: k,
      intensity: intensity?.trim() || null,
      notes: note?.trim().slice(0, 300) || null,
      structure: structureParts(rest.join(" > ")).join(" > ").slice(0, 600) || null,
    });
  }
  return { sessions, weeks, errors, warnings, version, skipped: errors.length };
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
  return [p.day, SPORT_LABEL[p.sport], p.title, p.duration_min ?? "", p.distance_km ?? "", p.intensity ?? "", p.notes ?? "", p.structure ?? ""].join(";");
}

export const weeksOf = (sessions: PlanSession[]) => [...new Set(sessions.map((s) => weekStart(s.day)))].sort();
export const nextMonday = (today: string) => addDays(weekStart(today), 7);

