"use client";
import { useActionState } from "react";
import { saveKey, saveProfile, type ActionState } from "@/app/actions";
import { STATUS_LABEL, type Profile } from "@/lib/types";

function Msg({ s }: { s: ActionState }) {
  if (s.error) return <p className="error" role="alert">{s.error}</p>;
  if (s.message) return <p className="ok" role="status">{s.message}</p>;
  return null;
}

export function KeyForm({ hasKey }: { hasKey: boolean }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(saveKey, {});
  return (
    <form action={action} className="stack">
      <div className="field">
        <label htmlFor="apiKey">{hasKey ? "Ny Garmin-nøgle" : "Garmin-nøgle"}</label>
        <input id="apiKey" name="apiKey" className="input mono" autoComplete="off" spellCheck={false} required placeholder="Indsæt nøglen her" />
      </div>
      <div className="field">
        <label htmlFor="expiresDays">Hvornår udløber nøglen? (det valgte du hos Garmin)</label>
        <select id="expiresDays" name="expiresDays" className="input" defaultValue="365">
          <option value="30">Om 30 dage</option>
          <option value="90">Om 90 dage</option>
          <option value="180">Om 180 dage</option>
          <option value="365">Om 1 år</option>
        </select>
      </div>
      <Msg s={state} />
      <button className="btn btn-primary" disabled={pending}>{pending ? "Tjekker nøglen og henter data…" : "Gem nøgle"}</button>
    </form>
  );
}

export function ProfileForm({ p, mode }: { p: Profile; mode: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(saveProfile, {});
  return (
    <form action={action} className="stack">
      <div className="field">
        <label htmlFor="display_name">Navn</label>
        <input id="display_name" name="display_name" className="input" defaultValue={p.display_name ?? ""} />
      </div>
      <div className="grid g-2">
        <div className="field">
          <label htmlFor="status">Hvordan har du det lige nu?</label>
          <select id="status" name="status" className="input" defaultValue={p.status}>
            {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="status_note">Uddybning (valgfri)</label>
          <input id="status_note" name="status_note" className="input" defaultValue={p.status_note ?? ""} placeholder="Fx ondt i venstre knæ siden tirsdag" />
        </div>
      </div>
      <div className="field">
        <label htmlFor="goal">Mål</label>
        <input id="goal" name="goal" className="input" defaultValue={p.goal ?? ""} placeholder="Fx halvmaraton i Aarhus 14. juni under 1:55" />
      </div>
      {mode !== "app" ? (
        <>
      <div className="field">
        <label htmlFor="program_start">Programmets startdato (mandag i uge 1)</label>
        <input id="program_start" name="program_start" type="date" className="input" defaultValue={p.program_start ?? ""} />
      </div>
      <div className="field">
        <label htmlFor="program">Program fra din træner eller anden kilde</label>
        <textarea id="program" name="program" className="input program" defaultValue={p.program ?? ""} placeholder={"Kopiér dit program ind her – fx fra en PDF, en app eller en træner. Det må gerne se sådan ud:\n\nUge 1\nTir: 40 min roligt løb (zone 2)\nTor: 6 x 3 min hurtigt (zone 4), 2 min pause\nLør: 60 min cykel roligt\nSøn: 10 km langtur roligt\n\nUge 2\n..."} />
        <small className="sub">Teksten kommer med i rapporten, så Claude kan se, hvad du har misset eller lavet ekstra.</small>
      </div>
        </>
      ) : (
        <>
          <input type="hidden" name="program" value={p.program ?? ""} />
          <input type="hidden" name="program_start" value={p.program_start ?? ""} />
        </>
      )}
      <Msg s={state} />
      <button className="btn btn-primary" disabled={pending}>{pending ? "Gemmer…" : "Gem"}</button>
    </form>
  );
}
