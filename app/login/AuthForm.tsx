"use client";
import { useActionState, useState } from "react";
import { login, requestReset, signup, type AuthState } from "./actions";

export function AuthForm({ confirmed }: { confirmed: boolean }) {
  const [mode, setMode] = useState<"login" | "signup" | "reset">("login");
  const [loginState, loginAction, loginPending] = useActionState<AuthState, FormData>(login, {});
  const [signupState, signupAction, signupPending] = useActionState<AuthState, FormData>(signup, {});
  const [resetState, resetAction, resetPending] = useActionState<AuthState, FormData>(requestReset, {});
  const [mismatch, setMismatch] = useState(false);
  const info = resetState.info ?? signupState.info ?? (confirmed ? "Din e-mail er bekræftet. Log ind." : undefined);
  const view = signupState.info || resetState.info ? "login" : mode;

  if (view === "reset")
    return (
      <form action={resetAction} className="stack">
        <p className="sub">Skriv din e-mail, så sender vi et link til at vælge en ny adgangskode.</p>
        <div className="field">
          <label htmlFor="email">E-mail</label>
          <input id="email" name="email" type="email" className="input" autoComplete="email" required />
        </div>
        {resetState.error && <p className="error" role="alert">{resetState.error}</p>}
        <button className="btn btn-primary btn-wide" disabled={resetPending}>{resetPending ? "Sender…" : "Send link"}</button>
        <button type="button" className="link" onClick={() => setMode("login")}>Tilbage til log ind</button>
      </form>
    );

  if (view === "signup")
    return (
      <form
        action={signupAction}
        className="stack"
        onInput={(e) => {
          const f = e.currentTarget;
          const a = (f.elements.namedItem("password") as HTMLInputElement).value;
          const b = (f.elements.namedItem("password2") as HTMLInputElement).value;
          setMismatch(!!b && a !== b);
        }}
      >
        <div className="field">
          <label htmlFor="name">Navn</label>
          <input id="name" name="name" className="input" autoComplete="given-name" required />
        </div>
        <div className="field">
          <label htmlFor="email">E-mail</label>
          <input id="email" name="email" type="email" className="input" autoComplete="email" required />
        </div>
        <div className="field">
          <label htmlFor="password">Adgangskode (mindst 8 tegn)</label>
          <input id="password" name="password" type="password" className="input" autoComplete="new-password" minLength={8} required />
        </div>
        <div className="field">
          <label htmlFor="password2">Gentag adgangskode</label>
          <input id="password2" name="password2" type="password" className="input" autoComplete="new-password" minLength={8} required aria-invalid={mismatch} />
          {mismatch && <small className="error">Adgangskoderne er ikke ens.</small>}
        </div>
        {signupState.error && <p className="error" role="alert">{signupState.error}</p>}
        <button className="btn btn-primary btn-wide" disabled={signupPending || mismatch}>{signupPending ? "Opretter…" : "Opret konto"}</button>
        <button type="button" className="link" onClick={() => setMode("login")}>Har du allerede en konto? Log ind</button>
      </form>
    );

  return (
    <form action={loginAction} className="stack">
      {info && <p className="note" role="status">{info}</p>}
      <div className="field">
        <label htmlFor="email">E-mail</label>
        <input id="email" name="email" type="email" className="input" autoComplete="email" required />
      </div>
      <div className="field">
        <label htmlFor="password">Adgangskode</label>
        <input id="password" name="password" type="password" className="input" autoComplete="current-password" required />
      </div>
      {loginState.error && <p className="error" role="alert">{loginState.error}</p>}
      <button className="btn btn-primary btn-wide" disabled={loginPending}>{loginPending ? "Logger ind…" : "Log ind"}</button>
      <div className="auth-links">
        <button type="button" className="link" onClick={() => setMode("signup")}>Opret ny konto</button>
        <button type="button" className="link" onClick={() => setMode("reset")}>Glemt adgangskode?</button>
      </div>
    </form>
  );
}
