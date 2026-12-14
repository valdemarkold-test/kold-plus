"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { savePlanSettings, type ActionState } from "@/app/actions";

/** Valg mellem "kun feedback" og "KOLD+ program". Selve programmet ligger under fanen Program. */
export function PlanCard({ mode, upcoming }: { mode: string; upcoming: number }) {
  const [m, setM] = useState(mode);
  const [state, action, pending] = useActionState<ActionState, FormData>(savePlanSettings, {});
  return (
    <form action={action} className="stack">
      <fieldset className="choice">
        <legend className="sr-only">Hvordan vil du bruge KOLD+?</legend>
        <label className={m === "feedback" ? "opt on" : "opt"}>
          <input type="radio" name="plan_mode" value="feedback" checked={m === "feedback"} onChange={() => setM("feedback")} />
          <span><b>Kun feedback</b><small>Jeg har en træner eller mit eget program. Claude kommenterer min træning, men laver ikke et nyt program.</small></span>
        </label>
        <label className={m === "app" ? "opt on" : "opt"}>
          <input type="radio" name="plan_mode" value="app" checked={m === "app"} onChange={() => setM("app")} />
          <span><b>KOLD+ program</b><small>Claude laver et program frem mod mit mål. Det ligger under fanen Program og tilpasses hver uge.</small></span>
        </label>
      </fieldset>
      {state.error && <p className="error" role="alert">{state.error}</p>}
      {state.message && <p className="ok" role="status">{state.message}</p>}
      <div className="row">
        {m !== mode && <button className="btn btn-primary" disabled={pending}>{pending ? "Gemmer…" : "Gem valg"}</button>}
        {mode === "app" && m === mode && (
          upcoming > 0
            ? <><Link className="btn btn-primary" href="/program">Se mit program</Link><Link className="btn" href="/program/opsaet">Ret opsætning / nyt program</Link></>
            : <Link className="btn btn-primary" href="/program/opsaet">Opsæt program</Link>
        )}
      </div>
    </form>
  );
}
