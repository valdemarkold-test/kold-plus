import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase";
import { todayIso } from "@/lib/dates";
import { FORMAT_VERSION } from "@/lib/plan";
import type { Checkin } from "@/lib/types";
import { Header } from "@/components/Header";
import { ReportButton } from "@/components/ReportButton";
import { GuideSteps } from "@/components/GuideSteps";
import { CLAUDE_STEPS } from "@/components/guides";
import { ImportPlan } from "@/app/program/ImportPlan";

export const metadata: Metadata = { title: "Claude" };
export const dynamic = "force-dynamic";

/** Alt om Claude ét sted: installation, rapport, programanmodning og import. */
export default async function ClaudePage() {
  const me = await currentUser();
  if (!me) redirect("/login");
  const [{ data: p }, { data: ci }] = await Promise.all([
    me.db.from("profiles").select("plan_mode, plan_setup, status").eq("user_id", me.user.id).single<{ plan_mode: string; plan_setup: Record<string, unknown> | null; status: string; }>(),
    me.db.from("checkins").select("day, score, note").eq("day", todayIso()).maybeSingle<Checkin>(),
  ]);
  if (!p) redirect("/auth/ud");
  const appMode = p.plan_mode === "app";
  return (
    <>
      <Header />
      <main className="narrow claude-page">
        <div className="page-head"><h1>Claude</h1></div>

        <section className="card section">
          <h2>Feedback</h2>
          <ReportButton primary checkin={ci ?? null} status={p.status ?? "normal"} />
        </section>

        {appMode ? (
          <>
            <section className="card section">
              <h2>Indlæs program fra Claude</h2>
              <ImportPlan />
            </section>
            <section className="card section">
              <h2>Nyt program</h2>
              <div className="row">
                {p.plan_setup ? (
                  <>
                    <ReportButton kind="program" label="Kopiér programanmodning" busyLabel="Samler data…" okMsg="Kopieret. Indsæt i en ny Claude-chat." />
                    <Link className="btn" href="/program/opsaet">Ret opsætning</Link>
                  </>
                ) : (
                  <Link className="btn btn-primary" href="/program/opsaet">Opsæt program</Link>
                )}
              </div>
            </section>
          </>
        ) : (
          <p className="sub center">Vil du have et program? Skift under <Link href="/profil#program">Min profil</Link>.</p>
        )}

        <section className="card section">
          <GuideSteps summary="Installér KOLD+ i Claude" steps={CLAUDE_STEPS} />
          <p className="sub skill-ver">Skill v{FORMAT_VERSION} · <a href="/skill" download="SKILL.md">Hent SKILL.md</a></p>
        </section>
      </main>
    </>
  );
}
