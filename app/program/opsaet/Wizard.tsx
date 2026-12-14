"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { savePlanSetup } from "@/app/actions";
import { DAYS, EXPERIENCE, FACILITIES, GOAL_TYPES, setupLines, SPORT_OPTS, type PlanSetup } from "@/lib/setup";
import { ReportButton } from "@/components/ReportButton";
import { ImportPlan } from "../ImportPlan";

const STEPS = ["Mål", "Niveau", "Tid", "Sport", "Hverdag", "Tjek", "Claude"];

export function Wizard({ initial, hasPlan }: { initial: PlanSetup; hasPlan: boolean }) {
  const [s, setS] = useState<PlanSetup>(initial);
  const [step, setStep] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const router = useRouter();
  const set = <K extends keyof PlanSetup>(k: K, v: PlanSetup[K]) => setS((x) => ({ ...x, [k]: v }));
  const toggle = (k: "days" | "sports" | "facilities", v: string) => set(k, s[k].includes(v) ? s[k].filter((x) => x !== v) : [...s[k], v]);
  const general = s.goalType === "Generel form og sundhed";

  function check(): string | null {
    if (step === 0) {
      if (!s.goalType) return "Vælg hvad du træner mod.";
      if (!general && !s.goalDate) return "Vælg datoen for dit mål.";
      if (s.goalDate && s.goalDate < new Date().toISOString().slice(0, 10)) return "Datoen ligger i fortiden.";
    }
    if (step === 2) {
      if (!s.days.length) return "Vælg mindst én dag, hvor du kan træne.";
      if (s.days.length < Number(s.daysPerWeek) && s.doubles === "nej") return `Du vil træne ${s.daysPerWeek} dage, men har kun valgt ${s.days.length} mulige dage.`;
    }
    if (step === 3 && !s.sports.length) return "Vælg mindst én disciplin.";
    return null;
  }

  async function next() {
    const e = check();
    setErr(e);
    if (e) return;
    if (step === 5) {
      setSaving(true);
      const r = await savePlanSetup(s);
      setSaving(false);
      if (r.error) return setErr(r.error);
    }
    setStep((x) => Math.min(STEPS.length - 1, x + 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const chips = (k: "days" | "sports" | "facilities", opts: string[]) => (
    <div className="chips">
      {opts.map((o) => (
        <button key={o} type="button" className={s[k].includes(o) ? "chip on" : "chip"} aria-pressed={s[k].includes(o)} onClick={() => toggle(k, o)}>{o}</button>
      ))}
    </div>
  );

  return (
    <div className="card wizard">
      <ol className="progress" aria-label="Trin">
        {STEPS.map((t, i) => (
          <li key={t} className={i === step ? "on" : i < step ? "done" : ""} aria-current={i === step ? "step" : undefined}>
            <span>{i + 1}</span><small>{t}</small>
          </li>
        ))}
      </ol>

      {step === 0 && (
        <div className="stack">
          <h2>Hvad træner du mod?</h2>
          <div className="field">
            <label htmlFor="goalType">Type mål</label>
            <select id="goalType" className="input" value={s.goalType} onChange={(e) => set("goalType", e.target.value)}>
              <option value="">Vælg…</option>
              {GOAL_TYPES.map((g) => <option key={g}>{g}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="goalText">Konkret løb eller mål</label>
            <input id="goalText" className="input" value={s.goalText} onChange={(e) => set("goalText", e.target.value)} placeholder="Fx Copenhagen Marathon, eller 'kunne løbe 10 km uden pause'" />
          </div>
          <div className="field">
            <label htmlFor="goalDate">Dato {general && "(valgfri)"}</label>
            <input id="goalDate" type="date" className="input" value={s.goalDate} onChange={(e) => set("goalDate", e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="ambition">Ambition</label>
            <input id="ambition" className="input" value={s.ambition} onChange={(e) => set("ambition", e.target.value)} placeholder="Fx under 1:45, gennemføre uden skader, eller slå sidste års tid" />
          </div>
        </div>
      )}

      {step === 1 && (
        <div className="stack">
          <h2>Hvor står du nu?</h2>
          <p className="sub">Claude får også dine seneste uger fra Garmin, så her handler det om det, uret ikke ved.</p>
          <div className="field">
            <label htmlFor="experience">Hvor længe har du trænet struktureret?</label>
            <select id="experience" className="input" value={s.experience} onChange={(e) => set("experience", e.target.value)}>
              <option value="">Vælg…</option>
              {EXPERIENCE.map((x) => <option key={x}>{x}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="recent">Seneste løb, resultater eller tests</label>
            <textarea id="recent" className="input" rows={3} value={s.recent} onChange={(e) => set("recent", e.target.value)} placeholder="Fx 10 km på 47:30 i september. Halvmaraton 1:52 sidste år. FTP 240 W." />
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="stack">
          <h2>Hvor meget tid har du?</h2>
          <div className="field">
            <label htmlFor="dpw">Træningsdage om ugen</label>
            <select id="dpw" className="input" value={s.daysPerWeek} onChange={(e) => set("daysPerWeek", e.target.value)}>
              {["2", "3", "4", "5", "6", "7"].map((x) => <option key={x}>{x}</option>)}
            </select>
          </div>
          <div className="field">
            <span className="flabel">Hvilke dage kan du træne?</span>
            {chips("days", DAYS)}
          </div>
          <div className="grid g-2">
            <div className="field">
              <label htmlFor="wd">Max pr. pas på hverdage</label>
              <select id="wd" className="input" value={s.weekdayMax} onChange={(e) => set("weekdayMax", e.target.value)}>
                {["30", "45", "60", "75", "90", "120"].map((x) => <option key={x} value={x}>{x} min</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="we">Max pr. pas i weekenden</label>
              <select id="we" className="input" value={s.weekendMax} onChange={(e) => set("weekendMax", e.target.value)}>
                {["60", "90", "120", "150", "180", "240", "300"].map((x) => <option key={x} value={x}>{x} min</option>)}
              </select>
            </div>
          </div>
          <div className="grid g-2">
            <div className="field">
              <label htmlFor="dbl">Kan du træne to gange samme dag?</label>
              <select id="dbl" className="input" value={s.doubles} onChange={(e) => set("doubles", e.target.value)}>
                <option value="nej">Nej</option>
                <option value="af og til">Af og til</option>
                <option value="ja">Ja, gerne</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="ld">Bedste dag til det lange pas</label>
              <select id="ld" className="input" value={s.longDay} onChange={(e) => set("longDay", e.target.value)}>
                {["Lørdag", "Søndag", "Ligegyldigt"].map((x) => <option key={x}>{x}</option>)}
              </select>
            </div>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="stack">
          <h2>Hvad vil du træne?</h2>
          <div className="field"><span className="flabel">Discipliner i programmet</span>{chips("sports", SPORT_OPTS)}</div>
          <div className="field"><span className="flabel">Hvad har du adgang til?</span>{chips("facilities", FACILITIES)}</div>
          <div className="field">
            <label htmlFor="fixed">Faste aftaler, der skal med</label>
            <textarea id="fixed" className="input" rows={2} value={s.fixed} onChange={(e) => set("fixed", e.target.value)} placeholder="Fx klubsvømning tirsdag kl. 19, løbeklub torsdag" />
          </div>
        </div>
      )}

      {step === 4 && (
        <div className="stack">
          <h2>Krop og hverdag</h2>
          <div className="field">
            <label htmlFor="health">Skader, skavanker eller helbred, Claude skal vide</label>
            <textarea id="health" className="input" rows={2} value={s.health} onChange={(e) => set("health", e.target.value)} placeholder="Fx ondt i venstre achillessene ved bakker. Astma." />
          </div>
          <div className="field">
            <label htmlFor="periods">Ferier, rejser eller travle perioder</label>
            <textarea id="periods" className="input" rows={2} value={s.periods} onChange={(e) => set("periods", e.target.value)} placeholder="Fx skiferie uge 7, travlt på arbejdet i marts" />
          </div>
          <div className="field">
            <label htmlFor="notes">Andet</label>
            <textarea id="notes" className="input" rows={2} value={s.notes} onChange={(e) => set("notes", e.target.value)} placeholder="Fx jeg kan bedst lide at træne om morgenen. Jeg hader intervaller på løbebånd." />
          </div>
        </div>
      )}

      {step === 5 && (
        <div className="stack">
          <h2>Ser det rigtigt ud?</h2>
          <ul className="summary">{setupLines(s).map((l) => <li key={l}>{l}</li>)}</ul>
          <p className="sub">Når du trykker Gem, slår KOLD+ programtilstand til. Du kan altid gå tilbage og rette.</p>
        </div>
      )}

      {step === 6 && (
        <div className="stack">
          <h2>Lad Claude lave programmet</h2>
          <ol className="steps">
            <li>Tryk på knappen. Teksten bliver kopieret.</li>
            <li>Åbn en ny chat i Claude (med KOLD+-skill&apos;en installeret) og indsæt teksten.</li>
            <li>Claude stiller et par afklarende spørgsmål. Svar på dem.</li>
            <li>Claude laver programmet. Kopiér blokken fra <code>=== KOLD+ PROGRAM ===</code> til <code>=== SLUT PROGRAM ===</code>, og indsæt den herunder.</li>
          </ol>
          <ReportButton kind="program" label="Kopiér til Claude" busyLabel="Samler data…" okMsg="Kopieret. Indsæt i en ny Claude-chat." primary />
          <h3>Indsæt programmet</h3>
          {hasPlan && <p className="sub">Har du allerede et program, bliver kun de datoer, det nye dækker, udskiftet.</p>}
          <ImportPlan showClear={false} onDone={() => router.push("/program")} />
        </div>
      )}

      {err && <p className="error" role="alert">{err}</p>}
      <div className="wizard-nav">
        {step > 0 ? <button type="button" className="btn" onClick={() => { setErr(null); setStep(step - 1); }}>Tilbage</button> : <span />}
        {step < 6 && (
          <button type="button" className="btn btn-primary" onClick={next} disabled={saving}>
            {step === 5 ? (saving ? "Gemmer…" : "Gem og fortsæt") : "Næste"}
          </button>
        )}
      </div>
    </div>
  );
}
