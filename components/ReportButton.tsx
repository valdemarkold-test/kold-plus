"use client";
import { useState } from "react";
import { generateReport } from "@/app/actions";

/** Genererer rapporten og kopierer den. Safari kræver, at kopieringen startes direkte i klikket – derfor ClipboardItem med et promise. */
export function ReportButton({
  kind = "report",
  label = "Generer rapport",
  busyLabel = "Laver rapport…",
  okMsg = "Rapporten er kopieret. Indsæt den i en ny Claude-chat.",
  primary = false,
}: { kind?: "report" | "program"; label?: string; busyLabel?: string; okMsg?: string; primary?: boolean }) {
  const [state, setState] = useState<{ busy?: boolean; msg?: string; err?: string; text?: string }>({});

  async function onClick() {
    setState({ busy: true });
    const job = generateReport(kind);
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

  return (
    <div className="action">
      <button className={primary ? "btn btn-primary" : "btn"} onClick={onClick} disabled={state.busy}>
        <svg viewBox="0 0 24 24" aria-hidden><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></svg>
        {state.busy ? busyLabel : label}
      </button>
      {state.msg && <p className="ok small" role="status">{state.msg}</p>}
      {state.err && <p className="error small" role="alert">{state.err}</p>}
      {state.text && <textarea className="input report-text" readOnly value={state.text} onFocus={(e) => e.currentTarget.select()} />}
    </div>
  );
}
