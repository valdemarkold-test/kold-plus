"use client";
import { useState, useTransition } from "react";
import { refresh, type ActionState } from "@/app/actions";

export function RefreshButton() {
  const [state, setState] = useState<ActionState>({});
  const [pending, start] = useTransition();
  return (
    <div className="action">
      <button className="btn btn-primary" disabled={pending} onClick={() => start(async () => setState(await refresh()))}>
        <svg viewBox="0 0 24 24" aria-hidden className={pending ? "spin" : ""}><path d="M21 12a9 9 0 1 1-2.6-6.4M21 4v5h-5" /></svg>
        {pending ? "Henter fra Garmin…" : "Opdater"}
      </button>
      {state.error && <p className="error small" role="alert">{state.error}</p>}
      {state.message && <p className="ok small" role="status">{state.message}</p>}
    </div>
  );
}
