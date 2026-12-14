"use client";
import { useActionState } from "react";
import { updatePassword, type PwState } from "../login/actions";

export function NewPasswordForm() {
  const [state, action, pending] = useActionState<PwState, FormData>(updatePassword, {});
  return (
    <form action={action} className="stack">
      <div className="field">
        <label htmlFor="password">Ny adgangskode (mindst 8 tegn)</label>
        <input id="password" name="password" type="password" className="input" autoComplete="new-password" minLength={8} required />
      </div>
      <div className="field">
        <label htmlFor="password2">Gentag ny adgangskode</label>
        <input id="password2" name="password2" type="password" className="input" autoComplete="new-password" minLength={8} required />
      </div>
      {state.error && <p className="error" role="alert">{state.error}</p>}
      <button className="btn btn-primary btn-wide" disabled={pending}>{pending ? "Gemmer…" : "Gem adgangskode"}</button>
    </form>
  );
}
