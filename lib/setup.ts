/** Svarene fra "Opsæt program"-guiden. Gemmes i profiles.plan_setup og sendes med til Claude. */
export type PlanSetup = {
  goalType: string;
  goalText: string;
  goalDate: string;
  ambition: string;
  experience: string;
  recent: string;
  daysPerWeek: string;
  days: string[];
  weekdayMax: string;
  weekendMax: string;
  doubles: string;
  longDay: string;
  sports: string[];
  facilities: string[];
  fixed: string;
  health: string;
  periods: string;
  notes: string;
};

export const EMPTY_SETUP: PlanSetup = {
  goalType: "", goalText: "", goalDate: "", ambition: "", experience: "", recent: "",
  daysPerWeek: "4", days: [], weekdayMax: "60", weekendMax: "120", doubles: "nej", longDay: "Lørdag",
  sports: [], facilities: [], fixed: "", health: "", periods: "", notes: "",
};

export const GOAL_TYPES = ["5 km", "10 km", "Halvmaraton", "Maraton", "Triatlon – sprint", "Triatlon – olympisk", "Triatlon – halv ironman", "Triatlon – ironman", "Cykelløb / motionsløb på cykel", "Svømmeløb / åbent vand", "Generel form og sundhed", "Andet"];
export const DAYS = ["Mandag", "Tirsdag", "Onsdag", "Torsdag", "Fredag", "Lørdag", "Søndag"];
export const SPORT_OPTS = ["Løb", "Cykel", "Svøm", "Styrke", "Mobilitet / yoga"];
export const FACILITIES = ["Løbebånd", "Hometrainer / smart trainer", "Svømmehal", "Åbent vand", "Fitnesscenter", "Vægte derhjemme"];
export const EXPERIENCE = ["Under 1 år", "1–3 år", "3–10 år", "Over 10 år"];

export function goalSummary(s: PlanSetup) {
  const date = s.goalDate ? new Intl.DateTimeFormat("da-DK", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(s.goalDate + "T12:00:00Z")) : "";
  return [s.goalText || s.goalType, date && `d. ${date}`, s.ambition && `(${s.ambition})`].filter(Boolean).join(" ");
}

/** Plain-tekst til rapporten/Claude. */
export function setupLines(s: PlanSetup): string[] {
  const v = (x: string | string[] | undefined) => (Array.isArray(x) ? (x.length ? x.join(", ") : "–") : x?.trim() || "–");
  return [
    `Måltype: ${v(s.goalType)}`,
    `Konkret mål/løb: ${v(s.goalText)}`,
    `Dato for målet: ${v(s.goalDate)}`,
    `Ambition: ${v(s.ambition)}`,
    `Trænet struktureret i: ${v(s.experience)}`,
    `Nuværende niveau / seneste resultater: ${v(s.recent)}`,
    `Træningsdage pr. uge: ${v(s.daysPerWeek)}`,
    `Mulige dage: ${v(s.days)}`,
    `Max tid pr. pas på hverdage: ${v(s.weekdayMax)} min`,
    `Max tid pr. pas i weekenden: ${v(s.weekendMax)} min`,
    `Kan træne to gange samme dag: ${v(s.doubles)}`,
    `Foretrukken dag til langt pas: ${v(s.longDay)}`,
    `Discipliner: ${v(s.sports)}`,
    `Adgang til: ${v(s.facilities)}`,
    `Faste aftaler (klub, hold mv.): ${v(s.fixed)}`,
    `Skader / skavanker / helbred: ${v(s.health)}`,
    `Ferier, rejser og travle perioder: ${v(s.periods)}`,
    `Andet: ${v(s.notes)}`,
  ];
}
