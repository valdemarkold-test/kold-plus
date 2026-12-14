"use client";
import { useActionState, useState, useTransition } from "react";
import { clearPlan, importPlan, type ActionState } from "@/app/actions";

function Msg({ s }: { s: ActionState }) {
  if (s.error) return <p className="error" role="alert">{s.error}</p>;
  if (s.message) return <p className="ok" role="status">{s.message}</p>;
  return null;
}

export function ImportPlan({ showClear = true, onDone }: { showClear?: boolean; onDone?: () => void }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(async (prev, form) => {
    const r = await importPlan(prev, form);
    if (r.ok) onDone?.();
    return r;
  }, {});
  const [clearMsg, setClearMsg] = useState<ActionState>({});
  const [clearing, startClear] = useTransition();
  return (
    <div className="stack">
      <form action={action} className="stack">
        <label className="sr-only" htmlFor="plan">Programblok fra Claude</label>
        <textarea id="plan" name="plan" className="input program mono" required placeholder={"Indsæt hele blokken fra Claude:\n=== KOLD+ PROGRAM ===\n…\n=== SLUT PROGRAM ==="} />
        <Msg s={state} />
        <button className="btn btn-primary" disabled={pending}>{pending ? "Indlæser…" : "Indlæs program"}</button>
      </form>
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
