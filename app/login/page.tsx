import type { Metadata } from "next";
import { Logo } from "@/components/Logo";
import { AuthForm } from "./AuthForm";

export const metadata: Metadata = { title: "Log ind" };
export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ bekraeftet?: string; linkfejl?: string; slettet?: string }> }) {
  const sp = await searchParams;
  return (
    <main className="login">
      <div className="card login-card">
        <header className="login-head">
          <Logo tone="light" size={26} />
          <p className="sub">Dine Garmin-data, samlet ét sted</p>
        </header>
        {sp.slettet === "1" && <p className="banner ok-banner">Din konto og alle dine data er slettet.</p>}
        {sp.linkfejl === "1" && <p className="banner error">Linket virkede ikke. Det skal åbnes i samme browser, som du bad om det fra, og det udløber efter en time. Prøv igen.</p>}
        <AuthForm confirmed={sp.bekraeftet === "1"} />
      </div>
      <p className="sub login-foot"><a href="/privatliv">Privatliv: hvad gemmes, og hvad sendes til Claude?</a></p>
    </main>
  );
}
