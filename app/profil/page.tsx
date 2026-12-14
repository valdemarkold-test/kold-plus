import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase";
import { addDays, todayIso } from "@/lib/dates";
import type { Profile } from "@/lib/types";
import { Header } from "@/components/Header";
import { KeyForm, ProfileForm } from "./Forms";
import { PushCard } from "@/components/PushCard";
import { DataCard } from "./DataCard";
import { GuideImage, GuideSteps } from "@/components/GuideSteps";
import { GARMIN_RENEW, GARMIN_STEPS } from "@/components/guides";
import { PlanCard } from "./PlanForms";
import { logout } from "@/app/login/actions";

export const metadata: Metadata = { title: "Min profil" };
export const dynamic = "force-dynamic";

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ velkommen?: string }> }) {
  const me = await currentUser();
  if (!me) redirect("/login");
  const sp = await searchParams;
  const [{ data }, { count: devices }, { count: upcoming }] = await Promise.all([
    me.db.from("profiles").select("*").eq("user_id", me.user.id).single<Profile & { weekly_reminder: boolean; morning_push: boolean; morning_time: string; plan_mode: string; plan_prefs: string | null}>(),
    me.db.from("push_subscriptions").select("id", { count: "exact", head: true }),
    me.db.from("plan_sessions").select("id", { count: "exact", head: true }).gte("day", todayIso()),
  ]);
  if (!data) redirect("/auth/ud");
  const p = data;
  const expired = p.key_expires_on && p.key_expires_on < todayIso();
  const soon = p.key_expires_on && p.key_expires_on <= addDays(todayIso(), 14);
  const fmt = (d: string) => new Intl.DateTimeFormat("da-DK", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(d + "T12:00:00Z"));

  const keySection = (
        <details className="card section collapsible" id="noegle" open={!p.key_set || !!soon || !!sp.velkommen}>
          <summary><h2>Garmin-nøgle</h2><span className={p.key_set && !expired ? "sub" : "error"}>{p.key_set ? (expired ? "Udløbet" : p.key_expires_on ? `Til ${fmt(p.key_expires_on)}` : "Forbundet") : "Mangler"}</span></summary>
          <GuideSteps summary="Sådan laver du en nøgle hos Garmin" steps={GARMIN_STEPS} open={!p.key_set}>
            <div className="guide-after">
              <p className="sub">Ny nøgle: slet den gamle hos Garmin (<b>Delete</b>) og start fra trin 2.</p>
              <GuideImage {...GARMIN_RENEW} />
            </div>
          </GuideSteps>
          <KeyForm hasKey={p.key_set} />
        </details>
  );

  return (
    <>
      <Header />
      <main className="narrow">
        <div className="page-head"><h1>Min profil</h1></div>
        {sp.velkommen && <p className="banner ok-banner">Velkommen! Start med din Garmin-nøgle.</p>}
        {!p.key_set && keySection}


        <section className="card section">
          <h2>Navn og mål</h2>
          <ProfileForm p={p} mode={p.plan_mode} />
        </section>

        <section className="card section" id="program">
          <h2>Træningsprogram</h2>
          <PlanCard mode={p.plan_mode} upcoming={upcoming ?? 0} />
        </section>


        <section className="card section" id="paamindelse">
          <h2>Påmindelser</h2>
          <PushCard reminderOn={p.weekly_reminder} morningOn={p.morning_push} morningTime={p.morning_time ?? "07:00"} deviceCount={devices ?? 0} />
        </section>


        {p.key_set && keySection}

        <section className="card section" id="data">
          <h2>Dine data</h2>
          <DataCard />
        </section>

        <form action={logout} className="logout-row" data-logout>
          <a className="btn" href="/nyt-kodeord">Skift adgangskode</a>
          <button className="btn">Log ud</button>
        </form>
        <p className="sub privacy-link"><a href="/privatliv">Privatliv</a></p>
      </main>
    </>
  );
}
