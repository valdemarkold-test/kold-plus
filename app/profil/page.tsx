import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase";
import { addDays, todayIso } from "@/lib/dates";
import type { Profile } from "@/lib/types";
import { Header } from "@/components/Header";
import { KeyForm, ProfileForm } from "./Forms";
import { PushCard } from "@/components/PushCard";
import { PlanCard } from "./PlanForms";
import { logout } from "@/app/login/actions";

export const metadata: Metadata = { title: "Min profil" };
export const dynamic = "force-dynamic";

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ velkommen?: string }> }) {
  const me = await currentUser();
  if (!me) redirect("/login");
  const sp = await searchParams;
  const [{ data }, { count: devices }, { count: upcoming }] = await Promise.all([
    me.db.from("profiles").select("*").eq("user_id", me.user.id).single<Profile & { weekly_reminder: boolean; plan_mode: string; plan_prefs: string | null}>(),
    me.db.from("push_subscriptions").select("id", { count: "exact", head: true }),
    me.db.from("plan_sessions").select("id", { count: "exact", head: true }).gte("day", todayIso()),
  ]);
  const p = data!;
  const expired = p.key_expires_on && p.key_expires_on < todayIso();
  const soon = p.key_expires_on && p.key_expires_on <= addDays(todayIso(), 14);
  const fmt = (d: string) => new Intl.DateTimeFormat("da-DK", { dateStyle: "long", timeZone: "UTC" }).format(new Date(d + "T12:00:00Z"));

  const keySection = (
        <details className="card section collapsible" id="noegle" open={!p.key_set || !!soon || !!sp.velkommen}>
          <summary><h2>Garmin-nøgle</h2><span className={p.key_set && !expired ? "sub" : "error"}>{p.key_set ? (expired ? "Udløbet" : p.key_expires_on ? `Gyldig til ${fmt(p.key_expires_on)}` : "Forbundet") : "Mangler"}</span></summary>
          <p className="sub key-status">
            {p.key_set
              ? expired
                ? `Din nøgle udløb ${fmt(p.key_expires_on!)}. Lav en ny.`
                : `Du har en nøgle${p.key_expires_on ? `, der udløber ${fmt(p.key_expires_on)}` : ""}. Nøglen gemmes krypteret og kan ikke vises igen.`
              : "Du har ikke indsat en nøgle endnu."}
          </p>
          <details className="howto" open={!p.key_set}>
            <summary>Sådan laver du en nøgle hos Garmin</summary>
            <ol>
              <li>Log ind på <a href="https://connect.garmin.com" target="_blank" rel="noreferrer">Garmin Connect</a> på en computer.</li>
              <li>Gå til siden <b>Personal API Key</b> (under kontoindstillinger), og tryk <b>Create Key</b>.</li>
              <li>Acceptér vilkårene, vælg hvor længe nøglen skal gælde (vi anbefaler 1 år), og tryk <b>Create</b>.</li>
              <li>Kopiér nøglen med det samme. Garmin viser den kun én gang. Indsæt den herunder.</li>
            </ol>
            <p className="sub">Garmin sender en mail ca. en uge før nøglen udløber. Så laver du bare en ny og indsætter den her.</p>
          </details>
          <KeyForm hasKey={p.key_set} />
        </details>
  );

  return (
    <>
      <Header />
      <main className="narrow">
        <div className="page-head"><h1>Min profil</h1></div>
        {sp.velkommen && <p className="banner ok-banner">Velkommen! Start med at indsætte din Garmin-nøgle herunder.</p>}
        {!p.key_set && keySection}


        <section className="card section">
          <h2>Status og mål</h2>
          <p className="sub">Bruges i rapporten til Claude.</p>
          <ProfileForm p={p} mode={p.plan_mode} />
        </section>

        <section className="card section" id="program">
          <h2>Træningsprogram</h2>
          <PlanCard mode={p.plan_mode} upcoming={upcoming ?? 0} />
        </section>


        <section className="card section" id="paamindelse">
          <h2>Ugentlig påmindelse</h2>
          <PushCard reminderOn={p.weekly_reminder} deviceCount={devices ?? 0} />
        </section>


        {p.key_set && keySection}

        <form action={logout} className="logout-row">
          <a className="btn" href="/nyt-kodeord">Skift adgangskode</a>
          <button className="btn">Log ud</button>
        </form>
      </main>
    </>
  );
}
