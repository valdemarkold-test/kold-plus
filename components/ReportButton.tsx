"use client";
import { useRef, useState } from "react";
import { checkinAndReport, generateReport } from "@/app/actions";
import { SCORE_LABEL, STATUS_LABEL, type Checkin } from "@/lib/types";

type Job = Promise<{ text?: string; error?: string }>;
type State = { busy?: boolean; msg?: string; err?: string; text?: string };

/**
 * Genererer rapporten og kopierer den. Ved den ugentlige rapport spørges først om dagens dagsform (1–5).
 * Safari kræver, at kopieringen startes direkte i klikket – derfor ClipboardItem med et promise.
 */
export function ReportButton({
  kind = "report",
  label = "Generer rapport",
  busyLabel = "Laver rapport…",
  okMsg = "Rapporten er kopieret. Indsæt den i en ny Claude-chat.",
  primary = false,
  checkin = null,
  status = "normal",
}: {
  kind?: "report" | "program";
  label?: string;
  busyLabel?: string;
  okMsg?: string;
  primary?: boolean;
  /** Dagens tjek-ind, hvis brugeren allerede har svaret i dag. */
  checkin?: Checkin | null;
  /** Nuværende status (syg, skadet osv.) fra profilen. */
  status?: string;
}) {
  const [state, setState] = useState<State>({});
  const dlg = useRef<HTMLDialogElement>(null);
  const [score, setScore] = useState<number | null>(checkin?.score ?? null);
  const [st, setSt] = useState(status in STATUS_LABEL ? status : "normal");
  const [note, setNote] = useState(checkin?.note ?? "");

  async function copy(job: Job) {
    setState({ busy: true });
    let text: string | undefined;
    try {
      if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
        const blob = job.then((r) => {
          if (!r.text) throw new Error(r.error ?? "Ingen rapport");
          text = r.text;
          return new Blob([r.text], { type: "text/plain" });
        });
        await navigator.clipboard.write([new ClipboardItem({ "text/plain": blob })]);
      } else {
        const r = await job;
        if (!r.text) throw new Error(r.error ?? "Ingen rapport");
        text = r.text;
        await navigator.clipboard.writeText(r.text);
      }
      setState({ msg: okMsg });
    } catch (e) {
      const r = await job.catch(() => ({ text: undefined, error: undefined }));
      text = text ?? r.text;
      if (text) setState({ text, err: "Kunne ikke kopiere automatisk. Markér teksten herunder og kopiér den." });
      else setState({ err: r.error ?? (e instanceof Error ? e.message : "Noget gik galt") });
    }
  }

  function onClick() {
    if (kind === "program") return copy(generateReport("program"));
    setState({});
    dlg.current?.showModal();
  }
  function submit(withCheckin: boolean) {
    // Kopieringen skal startes i selve klikket (Safari), så dialogen lukkes først bagefter.
    const job = withCheckin && score ? checkinAndReport({ score, status: st, note }) : generateReport("report");
    void copy(job);
    dlg.current?.close();
  }

  return (
    <div className="action">
      <button className={primary ? "btn btn-primary" : "btn"} onClick={onClick} disabled={state.busy}>
        <svg viewBox="0 0 24 24" aria-hidden><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></svg>
        {state.busy ? busyLabel : label}
      </button>
      {state.msg && <p className="ok small" role="status">{state.msg}</p>}
      {state.err && <p className="error small" role="alert">{state.err}</p>}
      {state.text && <textarea className="input report-text" readOnly value={state.text} onFocus={(e) => e.currentTarget.select()} />}

      {kind === "report" && (
        <dialog ref={dlg} className="checkin" aria-labelledby="checkin-title" onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
          <div className="checkin-body">
            <h2 id="checkin-title">Hvordan har du det i dag?</h2>
            <div className="scores" role="radiogroup" aria-label="Dagsform fra 1 til 5">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" role="radio" aria-checked={score === n} className={score === n ? "on" : ""} onClick={() => setScore(n)}>
                  <b>{n}</b><small>{SCORE_LABEL[n]}</small>
                </button>
              ))}
            </div>
            <div className="field">
              <span className="flabel">Er der noget særligt?</span>
              <div className="chips">
                {Object.entries(STATUS_LABEL).map(([k, v]) => (
                  <button key={k} type="button" className={st === k ? "chip on" : "chip"} aria-pressed={st === k} onClick={() => setSt(k)}>
                    {k === "normal" ? "Nej" : v}
                  </button>
                ))}
              </div>
            </div>
            <div className="field">
              <label htmlFor="checkin-note">Note (valgfri)</label>
              <input id="checkin-note" className="input" value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder="Fx ondt i venstre knæ siden tirsdag" />
            </div>
            <div className="row">
              <button type="button" className="btn btn-primary" disabled={!score} onClick={() => submit(true)}>Gem og kopiér rapport</button>
              <button type="button" className="btn" onClick={() => submit(false)}>Spring over</button>
              <button type="button" className="link" onClick={() => dlg.current?.close()}>Annuller</button>
            </div>
          </div>
        </dialog>
      )}
    </div>
  );
}
