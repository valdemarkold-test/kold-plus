"use client";
import { useState, useTransition } from "react";
import { deleteAccount } from "@/app/actions";

/** Download mine data og slet min konto. */
export function DataCard() {
  const [confirm, setConfirm] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="stack">
      <div className="row"><a className="btn" href="/api/eksport" download>Download mine data</a></div>
      <details className="danger-zone">
        <summary>Slet min konto</summary>
        <div className="danger-body">
        <p className="sub">Sletter alt i KOLD+ med det samme. Kan ikke fortrydes.</p>
        <div className="field">
          <label htmlFor="del-confirm">Skriv SLET for at bekræfte</label>
          <input id="del-confirm" className="input" value={confirm} onChange={(e) => { setConfirm(e.target.value); setErr(null); }} autoComplete="off" />
        </div>
        {err && <p className="error" role="alert">{err}</p>}
        <button
          type="button"
          className="btn btn-danger"
          disabled={pending || confirm.trim().toUpperCase() !== "SLET"}
          onClick={() => start(async () => { const r = await deleteAccount(confirm); if (r?.error) setErr(r.error); })}
        >
          {pending ? "Sletter…" : "Slet min konto permanent"}
        </button>
        </div>
      </details>
    </div>
  );
}
