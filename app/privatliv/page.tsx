import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/Logo";

export const metadata: Metadata = { title: "Privatliv" };

/** Kort privatlivserklæring. Åben for alle (også uden login). */
export default function PrivacyPage() {
  return (
    <main className="narrow privacy">
      <header className="privacy-head">
        <Link href="/" aria-label="KOLD+ – til forsiden"><Logo tone="light" size={24} /></Link>
      </header>
      <h1>Privatliv i KOLD+</h1>
      <p className="sub">Opdateret 14. december 2026</p>

      <section className="card section">
        <h2>Kort fortalt</h2>
        <ul>
          <li>Vi gemmer dine træningsdata og helbredsdata fra Garmin, så du kan se dem samlet.</li>
          <li>Alt ligger på servere i EU (Frankfurt).</li>
          <li>Der sendes intet til Claude, før du selv kopierer en rapport og indsætter den.</li>
          <li>Ingen reklamer, ingen tracking, ingen salg af data.</li>
        </ul>
      </section>

      <section className="card section">
        <h2>Hvad gemmes?</h2>
        <ul>
          <li><b>Din konto:</b> e-mail og adgangskode. Adgangskoden gemmes kun som en krypteret hash.</li>
          <li><b>Din profil:</b> navn, dagsform og note, mål, dit program (fra træner eller fra Claude) og svarene i opsætningsguiden.</li>
          <li><b>Din Garmin-nøgle:</b> krypteret. Den kan ikke vises igen og bruges kun til at hente dine data.</li>
          <li><b>Træning fra Garmin:</b> type, navn, tidspunkt, varighed, distance, puls, tid i pulszoner og Garmins træningsbelastning.</li>
          <li><b>Helbredsdata fra Garmin:</b> hvilepuls, HRV, søvn og søvnscore, Body Battery, stress, skridt og VO2max.</li>
          <li><b>Push-beskeder:</b> en teknisk adresse pr. enhed, hvis du har slået påmindelser til.</li>
        </ul>
        <p className="sub">KOLD+ læser kun fra Garmin og ændrer aldrig noget i din Garmin-konto.</p>
      </section>

      <section className="card section">
        <h2>Hvor ligger data?</h2>
        <p>Databasen (Supabase) og serverne (Vercel) ligger i Frankfurt i EU. Forbindelsen er krypteret, og hver bruger kan kun se sine egne data.</p>
      </section>

      <section className="card section">
        <h2>Hvad sendes til Claude?</h2>
        <p>KOLD+ sender intet til Claude eller Anthropic af sig selv. Når du trykker <b>Generer rapport</b>, kopieres en tekst til din udklipsholder. Den indeholder dit navn, din dagsform, dit mål og program, din træning (aktiviteter fra de seneste 28 dage og ugeoversigter) og helbredsdata (de seneste 14 dage og ugegennemsnit).</p>
        <p>Det er dig, der vælger at indsætte teksten i Claude. Derefter gælder dine egne indstillinger og Anthropics vilkår for, hvordan samtalen gemmes.</p>
      </section>

      <section className="card section">
        <h2>Hvem kan se dine data?</h2>
        <p>Kun dig, når du er logget ind. Administratoren af KOLD+ (Valdemar) har teknisk adgang til databasen for at drive appen, men kigger ikke i dine data uden grund og kan ikke se din Garmin-nøgle.</p>
      </section>

      <section className="card section">
        <h2>Cookies</h2>
        <p>Vi bruger kun den cookie, der holder dig logget ind. Ingen analyse- eller reklamecookies. Appen husker også småting som dit valg mellem kilometer og timer i grafen på din egen enhed.</p>
      </section>

      <section className="card section">
        <h2>Sletning og dine data</h2>
        <p>Data gemmes, så længe du har en konto. Under <b>Min profil → Dine data</b> kan du selv downloade alle dine data og slette din konto. Sletningen fjerner alt med det samme og kan ikke fortrydes. Du kan også til enhver tid slette din nøgle hos Garmin, så stopper hentningen.</p>
        <p>Så du kan se Oversigt og Program uden net, gemmer appen den seneste udgave af de to sider på din egen enhed. Det gemte slettes, når du logger ud.</p>
      </section>

      <p className="sub"><Link href="/">Tilbage til KOLD+</Link></p>
    </main>
  );
}
