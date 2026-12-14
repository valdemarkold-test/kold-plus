import { addDays, isoWeek, minutes, todayIso, weekStart } from "./dates";
import { HAS_KM, SPORTS, SPORT_LABEL } from "./sport";
import { weekly } from "./stats";
import { feelLabel, SCORE_LABEL, STATUS_LABEL, type Activity, type Checkin, type Daily, type Profile } from "./types";
import { formPct, formSeries, formZone } from "./fitness";
import { recovery } from "./recovery";
import { setupLines, type PlanSetup } from "./setup";
import { FORMAT_VERSION, matchWeek, nextMonday, PLAN_END, PLAN_HEADER, PLAN_START, planLine, STATUS_TXT, type PlanSession, type PlanWeek } from "./plan";

const f1 = (v: number) => v.toLocaleString("da-DK", { maximumFractionDigits: 1 });
const kmTxt = (m: number) => f1(m / 1000);
const hm = (s: number) => {
  const m = Math.round(s / 60);
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
};
const zoneTxt = (z: number[]) => z.map((s, i) => `Z${i + 1} ${minutes(s)}`).join(" | ");
const avg = (xs: (number | null)[]) => {
  const v = xs.filter((x): x is number => typeof x === "number");
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
};
const opt = (v: number | null, unit = "") => (v === null ? "–" : `${f1(v)}${unit}`);

function pace(a: Activity) {
  const d = a.distance_m ?? 0;
  const t = a.moving_s ?? a.duration_s ?? 0;
  if (!d || !t) return "";
  if (a.sport === "run") {
    const s = t / (d / 1000);
    return ` | tempo ${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}/km`;
  }
  if (a.sport === "swim") {
    const s = t / (d / 100);
    return ` | ${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}/100m`;
  }
  if (a.sport === "bike") return ` | ${f1(d / 1000 / (t / 3600))} km/t`;
  return "";
}

/** Plain-tekst-rapport til at indsætte i Claude sammen med skill'en "garmin-traeningsanalyse". */
export type ReportProfile = Profile & { plan_mode?: string; plan_prefs?: string | null; plan_setup?: Record<string, unknown> | null };

/** kind "report" = ugentlig feedback; kind "program" = bed Claude om at lave et nyt program. */
export function buildReport(
  p: ReportProfile,
  acts: Activity[],
  daily: Daily[],
  loads: { start_local: string; training_load: number | null }[] = acts,
  loadFrom?: string,
  plan: PlanSession[] = [],
  kind: "report" | "program" = "report",
  phases: PlanWeek[] = [],
  checkins: Checkin[] = [],
) {
  const today = todayIso();
  const thisWeek = weekStart(today);
  const L: string[] = [];
  const appMode = p.plan_mode === "app";
  const nm = nextMonday(today);
  if (kind === "program") {
    L.push("=== KOLD+ PROGRAMANMODNING ===");
    L.push("Lav et træningsprogram med skill'en garmin-traeningsanalyse ud fra mål, ønsker og data herunder.");
    L.push(`Programmet starter mandag ${nm} og går frem til målet (højst 16 uger). Stil først dine afklarende spørgsmål, og vent på svar, før du skriver programmet.`);
  } else {
    L.push(`=== GARMIN TRÆNINGSRAPPORT v${FORMAT_VERSION} ===`);
    L.push("Analysér denne rapport med skill'en garmin-traeningsanalyse.");
    L.push(appMode
      ? `Brugeren følger et KOLD+ program. Afslut med en justeret programblok for næste uge (${nm} – ${addDays(nm, 6)}).`
      : "Brugeren ønsker kun feedback – lav IKKE et nyt program og ingen programblok. Har brugeren en træner/eget program, så formulér ændringsforslag som noget at drøfte med træneren.");
  }
  L.push("");
  L.push(`KOLD+ skill-version: ${FORMAT_VERSION}`);
  L.push(`Navn: ${p.display_name ?? "–"}`);
  L.push(`Genereret: ${today} (uge ${isoWeek(today)}, dag ${((new Date(today + "T12:00:00Z").getUTCDay() + 6) % 7) + 1} af 7 – indeværende uge er ikke færdig)`);
  L.push(`Seneste data hentet fra Garmin: ${p.last_sync_at ? p.last_sync_at.slice(0, 16).replace("T", " ") + " UTC" : "ukendt"}`);
  L.push("");
  L.push("## STATUS (brugerens egen vurdering)");
  L.push(`Status: ${STATUS_LABEL[p.status] ?? p.status}`);
  L.push(`Note: ${p.status_note?.trim() || "–"}`);
  const ci = [...checkins].sort((a, b) => a.day.localeCompare(b.day));
  const todayCi = ci.find((c) => c.day === today);
  L.push(`Dagsform i dag (1–5, hvor 5 er bedst): ${todayCi ? `${todayCi.score} – ${SCORE_LABEL[todayCi.score]}${todayCi.note ? ` (${todayCi.note})` : ""}` : "ikke angivet"}`);
  const ci14 = ci.filter((c) => c.day >= addDays(today, -13));
  if (ci14.length > 1) {
    L.push("Dagsform seneste 14 dage (dato;score;note):");
    for (const c of ci14) L.push(`${c.day};${c.score};${c.note ?? ""}`);
  }
  L.push("");
  L.push("## MÅL");
  L.push(p.goal?.trim() || "Ikke angivet");
  L.push("");
  if (appMode) {
    L.push("## KOLD+ PROGRAM (lavet med Claude og indlæst i appen)");
    if (p.plan_setup) {
      L.push("Brugerens svar fra opsætningen:");
      for (const x of setupLines(p.plan_setup as unknown as PlanSetup)) L.push(`- ${x}`);
    } else {
      L.push(`Ønsker og rammer: ${p.plan_prefs?.trim() || "ikke angivet"}`);
    }
    if (kind === "report" && plan.length) {
      const phaseOf = new Map(phases.map((w) => [w.week_start, w]));
      const first = weekStart(plan[0].day), last = weekStart(plan[plan.length - 1].day);
      const total = Math.round((Date.parse(last) - Date.parse(first)) / (7 * 86400000)) + 1;
      const idx = (w: string) => Math.round((Date.parse(w) - Date.parse(first)) / (7 * 86400000)) + 1;
      const hard = (x: PlanSession) => /z\s*[345]|interval|tempo|tærskel|vo2/i.test(`${x.intensity ?? ""} ${x.title}`);
      const sp = p.plan_setup as unknown as PlanSetup | null;
      L.push("");
      L.push("### PROGRAMFORLØB (hele programmet uge for uge – brug det til at se, hvor næste uge ligger i opbygningen)");
      L.push(`Programmet løber ${first} – ${addDays(last, 6)} (${total} uger).${sp?.goalDate ? ` Måldato: ${sp.goalDate} (${Math.max(0, Math.round((Date.parse(sp.goalDate) - Date.parse(today)) / (7 * 86400000)))} uger herfra).` : ""}`);
      if (thisWeek >= first && thisWeek <= last) L.push(`Indeværende uge er programuge ${idx(thisWeek)} af ${total}. Næste uge (den der skal justeres) er programuge ${idx(nm)}.`);
      else if (thisWeek < first) L.push(`Programmet er ikke startet endnu. Første uge er ${first}.`);
      if (!phases.length) L.push("Faser er ikke angivet i programmet – udled opbygningen (grund/opbygning/top/nedtrapning) af mængde og intensitet, og angiv FASE-linjer i din blok.");
      L.push("Uge;programuge;fase;fokus;planlagt t:mm;løb t:mm/km;cykel t:mm;svøm t:mm;styrke t:mm;øvrige t:mm;pas;hårde pas;gennemført");
      for (let w = first; w <= last; w = addDays(w, 7)) {
        const wp = plan.filter((x) => x.day >= w && x.day <= addDays(w, 6));
        const min = (f: (x: PlanSession) => boolean) => wp.filter(f).reduce((a, x) => a + (x.duration_min ?? 0), 0);
        const t = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
        const runKm = wp.filter((x) => x.sport === "run").reduce((a, x) => a + Number(x.distance_km ?? 0), 0);
        let done = "";
        if (w <= thisWeek) {
          const wa = acts.filter((a) => a.start_local.slice(0, 10) >= w && a.start_local.slice(0, 10) <= addDays(w, 6));
          const m = matchWeek(wp, wa, today);
          done = m.pct !== null ? `${m.pct} %` : "";
        }
        const ph = phaseOf.get(w);
        const tag = w === thisWeek ? " ← NU" : w === nm ? " ← NÆSTE" : "";
        L.push(`U${isoWeek(w)} (${w});${idx(w)};${ph?.phase ?? "–"};${ph?.focus ?? ""};${t(min(() => true))};${t(min((x) => x.sport === "run"))}/${f1(runKm)};${t(min((x) => x.sport === "bike"))};${t(min((x) => x.sport === "swim"))};${t(min((x) => x.sport === "strength"))};${t(min((x) => x.sport === "other"))};${wp.length};${wp.filter(hard).length};${done}${tag}`);
      }
      L.push("");
    }
    const past = plan.filter((x) => x.day < nm);
    if (kind === "report" && past.length) {
      L.push("Plan mod faktisk (seneste 4 uger + indeværende uge; matchet på sport og dag, 'anden dag' = lavet en anden dag i samme uge):");
      for (let i = 4; i >= 0; i--) {
        const ws = addDays(thisWeek, -7 * i);
        const wp = plan.filter((x) => x.day >= ws && x.day <= addDays(ws, 6));
        if (!wp.length) continue;
        const wa = acts.filter((a) => a.start_local.slice(0, 10) >= ws && a.start_local.slice(0, 10) <= addDays(ws, 6));
        const m = matchWeek(wp, wa, today);
        L.push(`Uge ${isoWeek(ws)}${ws === thisWeek ? " (indeværende)" : ""}: ${m.pct ?? "–"} % af planlagte minutter gennemført`);
        for (const r of m.rows) L.push(`  - ${r.day} ${SPORT_LABEL[r.sport]}: ${r.title} (${r.duration_min ?? "?"} min${r.intensity ? ", " + r.intensity : ""}) → ${STATUS_TXT[r.status]}`);
        for (const a of m.extra) L.push(`  - ${a.start_local.slice(0, 10)} EKSTRA (ikke i planen): ${SPORT_LABEL[a.sport]} ${a.name ?? ""} ${minutes(a.duration_s)} min`);
      }
    }
    const next = plan.filter((x) => x.day >= today && x.day <= addDays(nm, 13));
    if (next.length) {
      L.push("Kommende planlagte pas (i dag og de næste ca. 2 uger):");
      L.push(PLAN_HEADER);
      for (const x of next) L.push(planLine(x));
    } else if (kind === "report") {
      L.push("Ingen kommende pas i planen.");
    }
    L.push("");
  }
  L.push(appMode ? "## TRÆNINGSPROGRAM (fritekst, hvis udfyldt)" : "## TRÆNINGSPROGRAM (fra brugerens træner eller egen kilde – giv kun feedback på det)");
  if (p.program?.trim()) {
    if (p.program_start) {
      const wk = Math.floor((Date.parse(today) - Date.parse(weekStart(p.program_start))) / (7 * 86400000)) + 1;
      L.push(`Programmet startede ${p.program_start} (mandag i uge ${isoWeek(p.program_start)}). Indeværende uge er programuge ${wk}.`);
    } else {
      L.push("Startdato ikke angivet.");
    }
    L.push("--- program start ---");
    L.push(p.program.trim());
    L.push("--- program slut ---");
  } else {
    L.push(appMode ? "Se KOLD+ PROGRAM ovenfor." : "Intet program angivet. Vurder træningen ud fra mål og generelle principper.");
  }
  L.push("");

  const weeks = weekly(acts, thisWeek, 12);
  L.push("## UGEOVERSIGT (seneste 8 uger, nyeste sidst; minutter i pulszoner summeret fra hver aktivitet)");
  for (const w of weeks.slice(-8)) {
    const tag = w.start === thisWeek ? " (indeværende, ufærdig)" : "";
    L.push(`Uge ${isoWeek(w.start)} (${w.start})${tag}: i alt ${w.total.count} aktiviteter, ${hm(w.total.duration_s)} t, belastning ${Math.round(w.total.load)}`);
    for (const s of SPORTS) {
      const b = w.bySport[s];
      if (!b.count) continue;
      L.push(`  - ${SPORT_LABEL[s]}: ${b.count} stk, ${hm(b.duration_s)} t${HAS_KM[s] ? `, ${kmTxt(b.distance_m)} km` : ""}, belastning ${Math.round(b.load)} | ${zoneTxt(b.zones)}`);
    }
  }
  L.push("");
  L.push("## KM PR. UGE (12 uger, nyeste sidst)");
  L.push("Uge;Løb km;Cykel km;Svøm km;Styrke timer;Øvrige timer");
  for (const w of weeks) {
    L.push(`${isoWeek(w.start)};${kmTxt(w.bySport.run.distance_m)};${kmTxt(w.bySport.bike.distance_m)};${kmTxt(w.bySport.swim.distance_m)};${hm(w.bySport.strength.duration_s)};${hm(w.bySport.other.duration_s)}`);
  }
  L.push("");

  const since = addDays(today, -27);
  const recent = acts.filter((a) => a.start_local.slice(0, 10) >= since).sort((a, b) => a.start_local.localeCompare(b.start_local));
  L.push(`## AKTIVITETER (seneste 28 dage, ${recent.length} stk)`);
  for (const a of recent) {
    const z = [a.z1_s, a.z2_s, a.z3_s, a.z4_s, a.z5_s].map((v) => v ?? 0);
    const parts = [
      `${a.start_local.slice(0, 16).replace("T", " ")} ${SPORT_LABEL[a.sport]} (${a.type_key ?? "?"}) "${a.name ?? ""}"`,
      `${hm(a.duration_s ?? 0)} t`,
      a.distance_m ? `${kmTxt(a.distance_m)} km` : null,
    ].filter(Boolean);
    L.push(
      `- ${parts.join(" | ")}${pace(a)} | puls gns ${opt(a.avg_hr)} maks ${opt(a.max_hr)} | ${zoneTxt(z)} | belastning ${opt(a.training_load)} | TE aerob ${opt(a.aerobic_te)} anaerob ${opt(a.anaerobic_te)}${a.rpe ? ` | RPE ${a.rpe}/10` : ""}${feelLabel(a.feel) ? ` | følelse ${feelLabel(a.feel)}` : ""}`,
    );
  }
  L.push("");

  const d28 = daily.filter((d) => d.day >= since).sort((a, b) => a.day.localeCompare(b.day));
  if (loads.some((a) => a.training_load)) {
    const ser = formSeries(loads, loadFrom ?? addDays(today, -180), today);
    const now = ser[ser.length - 1];
    L.push("## FORM (beregnet af appen ud fra Garmins træningsbelastning; fitness = 42-dages snit, træthed = 7-dages snit, form = fitness − træthed)");
    L.push(`I dag: fitness ${Math.round(now.fitness)}, træthed ${Math.round(now.fatigue)}, form ${formPct(now)} % af fitness (${formZone(now).label})`);
    L.push("Ugeforløb (søndag);Fitness;Træthed;Form %");
    for (let i = ser.length - 1 - 7 * 7; i < ser.length; i += 7) {
      const pt = ser[Math.max(0, i)];
      L.push(`${pt.day};${Math.round(pt.fitness)};${Math.round(pt.fatigue)};${formPct(pt)}`);
    }
    L.push("");
  }
  const rec = recovery(daily);
  if (rec) {
    const lv = { good: "grøn", warn: "gul", bad: "rød" } as const;
    L.push(`## RESTITUTIONSLAMPE (${rec.day}): ${lv[rec.level]} – ${rec.title}`);
    for (const g of rec.signals) L.push(`- ${g.label}: ${g.value} (${lv[g.level]}${g.note ? `; ${g.note}` : ""})`);
    L.push("");
  }
  L.push("## RESTITUTION (ugegennemsnit, seneste 4 uger)");
  for (let i = 3; i >= 0; i--) {
    const from = addDays(thisWeek, -7 * i);
    const to = addDays(from, 6);
    const ds = d28.filter((d) => d.day >= from && d.day <= to);
    if (!ds.length) continue;
    L.push(
      `Uge ${isoWeek(from)}: hvilepuls ${opt(avg(ds.map((d) => d.resting_hr)))} | HRV nat ${opt(avg(ds.map((d) => d.hrv_last_night)))} ms | søvn ${opt(avg(ds.map((d) => (d.sleep_s ? d.sleep_s / 3600 : null))))} t | søvnscore ${opt(avg(ds.map((d) => d.sleep_score)))} | body battery ved opvågning ${opt(avg(ds.map((d) => d.body_battery_wake)))} | stress ${opt(avg(ds.map((d) => d.stress_avg)))}`,
    );
  }
  L.push("");
  L.push("## DAGLIGT (seneste 14 dage)");
  L.push("Dato;Hvilepuls;HRV nat;HRV status;Søvn t;Søvnscore;BB opvågning;Stress;Skridt");
  for (const d of d28.filter((d) => d.day >= addDays(today, -13))) {
    L.push([d.day, d.resting_hr ?? "", d.hrv_last_night ?? "", d.hrv_status ?? "", d.sleep_s ? f1(d.sleep_s / 3600) : "", d.sleep_score ?? "", d.body_battery_wake ?? "", d.stress_avg ?? "", d.steps ?? ""].join(";"));
  }
  const vo2 = daily.filter((d) => d.vo2max).sort((a, b) => a.day.localeCompare(b.day));
  if (vo2.length) {
    L.push("");
    L.push(`VO2max: seneste ${f1(vo2[vo2.length - 1].vo2max!)} (${vo2[vo2.length - 1].day})${vo2.length > 1 ? `, tidligste i perioden ${f1(vo2[0].vo2max!)} (${vo2[0].day})` : ""}`);
  }
  L.push("");
  if (kind === "program" || appMode) {
    L.push("");
    L.push("Programblokkens format (VERSION-linje først, én FASE-linje pr. uge, én linje pr. pas, hviledage udelades, dato = ÅÅÅÅ-MM-DD, sport = Løb/Cykel/Svøm/Styrke/Øvrige, struktur = passets dele adskilt af \" > \"):");
    L.push(PLAN_START);
    L.push(`VERSION;${FORMAT_VERSION}`);
    L.push(PLAN_HEADER);
    L.push(`FASE;${nm};Opbygning 2;Mere volumen, ét tempopas`);
    L.push(`${nm};Løb;Rolig tur;45;8;Z2;Snakketempo;`);
    L.push(`${addDays(nm, 2)};Løb;Intervaller 6x3 min;55;10;Z4;Hold farten jævn;15 min Z1-2 opvarmning > 6x3 min Z4 med 2 min jog > 10 min Z1 nedjog`);
    L.push(PLAN_END);
  }
  L.push("=== SLUT PÅ RAPPORT ===");
  return L.join("\n");
}
