"use client";
import { useMemo, useState, useTransition } from "react";
import { clearPlan, importPlan, undoImport, type ActionState, type ImportUndo } from "@/app/actions";
import { FORMAT_VERSION, parsePlan } from "@/lib/plan";
import { addDays, dayLabel } from "@/lib/dates";
import { SPORT_LABEL } from "@/lib/sport";

function Msg({ s }: { s: ActionState }) {
  if (s.error) return <p className="error" role="alert">{s.error}</p>;
  if (s.message) return <p className="ok" role="status">{s.message}</p>;
  return null;
}

const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000) + 1;

/** Indsæt programblokken fra Claude: forhåndsvisning med fejl pr. linje, gem, og fortryd bagefter. */
export function ImportPlan({ showClear = true, onDone }: { showClear?: boolean; onDone?: () => void }) {
  const [text, setText] = useState("");
  const [state, setState] = useState<ActionState>({});
  const [undo, setUndo] = useState<ImportUndo | null>(null);
  const [pending, start] = useTransition();
  const [clearMsg, setClearMsg] = useState<ActionState>({});
  const [clearing, startClear] = useTransition();

  const parsed = useMemo(() => (text.trim() ? parsePlan(text) : null), [text]);
  const days = parsed?.sessions.map((s) => s.day).sort() ?? [];
  const from = days[0], to = days[days.length - 1];
  const outdated = parsed && parsed.sessions.length > 0 && (parsed.version ?? 0) < FORMAT_VERSION;

  const save = () =>
    start(async () => {
      const r = await importPlan(text);
      setState(r);
      if (r.ok) {
        setText("");
        setUndo(r.undo ?? null);
        onDone?.();
      }
    });
  const revert = () =>
    start(async () => {
      if (!undo) return;
      const r = await undoImport(undo);
      setState(r);
      if (r.ok) setUndo(null);
    });

  return (
    <div className="stack">
      <label className="sr-only" htmlFor="plan">Programblok fra Claude</label>
      <textarea
        id="plan"
        className="input program mono import-area"
        value={text}
        onChange={(e) => { setText(e.target.value); setState({}); setUndo(null); }}
        placeholder={"Indsæt hele blokken fra Claude:\n=== KOLD+ PROGRAM ===\n…\n=== SLUT PROGRAM ==="}
      />

      {parsed && (
        <div className="import-preview" aria-live="polite">
          {outdated && (
            <p className="banner warn">
              Blokken er lavet med en ældre Claude-skill. <a href="/skill" download="SKILL.md">Hent den nye skill</a> og upload den i Claude. Du kan godt gemme blokken alligevel.
            </p>
          )}
          {parsed.sessions.length > 0 ? (
            <>
              <p>
                <b>Pas fra {dayLabel(from)} til {dayLabel(to)} ({daysBetween(from, to)} dage) bliver udskiftet</b> med {parsed.sessions.length} nye pas
                {parsed.weeks.length ? ` og ${parsed.weeks.length} ${parsed.weeks.length === 1 ? "fase" : "faser"}` : ""}. Pas uden for perioden bliver ikke rørt.
              </p>
              <details>
                <summary>Se de nye pas</summary>
                <ul className="import-list">
                  {Array.from({ length: daysBetween(from, to) }, (_, i) => addDays(from, i)).map((d) => {
                    const list = parsed.sessions.filter((s) => s.day === d);
                    return (
                      <li key={d}>
                        <span>{dayLabel(d)}</span>
                        <span>{list.length ? list.map((s) => `${SPORT_LABEL[s.sport]}: ${s.title}${s.duration_min ? ` (${s.duration_min} min)` : ""}`).join(" · ") : <i className="sub">Hvile</i>}</span>
                      </li>
                    );
                  })}
                </ul>
              </details>
            </>
          ) : (
            <p className="error">Fandt ingen pas i teksten. Kopiér hele blokken fra Claude – fra &quot;=== KOLD+ PROGRAM ===&quot; til &quot;=== SLUT PROGRAM ===&quot;.</p>
          )}
          {parsed.errors.length > 0 && (
            <div className="import-issues error">
              <b>{parsed.errors.length} {parsed.errors.length === 1 ? "linje kan" : "linjer kan"} ikke læses og bliver sprunget over:</b>
              <ul>{parsed.errors.map((e) => <li key={e.line}>Linje {e.line}: {e.reason}<code>{e.text}</code></li>)}</ul>
            </div>
          )}
          {parsed.warnings.length > 0 && (
            <div className="import-issues warn">
              <b>Bemærk:</b>
              <ul>{parsed.warnings.map((e, i) => <li key={i}>Linje {e.line}: {e.reason}</li>)}</ul>
            </div>
          )}
        </div>
      )}

      <Msg s={state} />
      <div className="row">
        <button type="button" className="btn btn-primary" disabled={pending || !parsed?.sessions.length} onClick={save}>
          {pending ? "Gemmer…" : "Gem program"}
        </button>
        {undo && <button type="button" className="btn" disabled={pending} onClick={revert}>Fortryd</button>}
      </div>

      {showClear && (
        <p className="sub">
          <button type="button" className="link" disabled={clearing} onClick={() => confirm("Slet alle kommende pas? Tidligere uger bevares.") && startClear(async () => setClearMsg(await clearPlan()))}>
            Slet kommende pas
          </button>
        </p>
      )}
      <Msg s={clearMsg} />
    </div>
  );
}
