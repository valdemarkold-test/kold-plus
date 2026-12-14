import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase";
import { addDays, dayLabel, duration, isoWeek, shortDate, todayIso, weekStart } from "@/lib/dates";
import { SPORT_LABEL, SPORTS } from "@/lib/sport";
import { matchWeek, STATUS_TXT, type PlanSession, type PlanWeek } from "@/lib/plan";
import type { Activity } from "@/lib/types";
import { Header } from "@/components/Header";
import { ReportButton } from "@/components/ReportButton";
import { ImportPlan } from "./ImportPlan";
import { WeekBoard, type BoardItem } from "./WeekBoard";

export const metadata: Metadata = { title: "Program" };
export const dynamic = "force-dynamic";

const f1 = (v: number) => v.toLocaleString("da-DK", { maximumFractionDigits: 1 });
const hm = (min: number) => (min >= 60 ? `${Math.floor(min / 60)}t ${String(min % 60).padStart(2, "0")}m` : `${min}m`);

export default async function ProgramPage({ searchParams }: { searchParams: Promise<{ uge?: string }> }) {
  const me = await currentUser();
  if (!me) redirect("/login");
  const sp = await searchParams;
  const today = todayIso();
  const thisWeek = weekStart(today);

  const [{ data: profile }, { data: all }, { data: phases }] = await Promise.all([
    me.db.from("profiles").select("plan_mode, goal").eq("user_id", me.user.id).single<{ plan_mode: string; goal: string | null }>(),
    me.db.from("plan_sessions").select("*").order("day").order("id").returns<PlanSession[]>(),
    me.db.from("plan_weeks").select("week_start, phase, focus").returns<PlanWeek[]>(),
  ]);
  const phaseOf = new Map((phases ?? []).map((w) => [w.week_start, w]));
  const sessions = all ?? [];

  if (profile?.plan_mode !== "app" || sessions.length === 0) {
    const feedback = profile?.plan_mode !== "app";
    return (
      <>
        <Header />
        <main className="narrow">
          <div className="page-head"><h1>Program</h1></div>
          <div className="card locked">
            <div className="lock" aria-hidden>
              <svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
            </div>
            <h2>{feedback ? "Du bruger KOLD+ til feedback" : "Du har ikke et program endnu"}</h2>
            <p className="sub">
              {feedback
                ? "Har du en træner eller dit eget program, skal du ikke gøre noget – du får feedback via rapporten. Vil du have Claude til at lave et program frem mod dit mål, så sæt det op her."
                : "Svar på nogle få spørgsmål om dit mål og din hverdag. Claude laver programmet, og du ser det her uge for uge."}
            </p>
            <Link className="btn btn-primary" href="/program/opsaet">Opsæt program</Link>
          </div>
        </main>
      </>
    );
  }

  const first = weekStart(sessions[0].day);
  const last = weekStart(sessions[sessions.length - 1].day);
  const weekStarts: string[] = [];
  for (let w = first; w <= last; w = addDays(w, 7)) weekStarts.push(w);
  // Standard: indeværende uge, eller første uge med pas, hvis programmet ikke er startet.
  const fallback = thisWeek < first ? first : thisWeek > last ? last : thisWeek;
  const selected = sp.uge && /^\d{4}-\d{2}-\d{2}$/.test(sp.uge) ? weekStart(sp.uge) : fallback;
  const weekEnd = addDays(selected, 6);
  const plan = sessions.filter((s) => s.day >= selected && s.day <= weekEnd);

  const { data: acts } = await me.db
    .from("activities")
    .select("*")
    .gte("start_local", selected)
    .lt("start_local", addDays(selected, 7))
    .order("start_local")
    .returns<Activity[]>();
  const m = matchWeek(plan, acts ?? [], today);
  const boardDays = Array.from({ length: 7 }, (_, i) => addDays(selected, i)).map((d) => ({ iso: d, label: dayLabel(d), today: d === today }));
  const boardItems: BoardItem[] = [
    ...m.rows.map((r, i) => ({
      key: `p${r.id ?? i}`,
      id: r.id,
      day: r.day,
      sport: r.sport,
      sportLabel: SPORT_LABEL[r.sport],
      title: r.title,
      meta: [SPORT_LABEL[r.sport], r.duration_min ? hm(r.duration_min) : "", r.distance_km ? `${f1(Number(r.distance_km))} km` : "", r.intensity ?? ""].filter(Boolean).join(" · "),
      notes: r.notes,
      status: r.status,
      statusTxt: r.status === "moved" && r.activity ? `Lavet ${dayLabel(r.activity.start_local.slice(0, 10)).split(" ")[0]}` : STATUS_TXT[r.status],
    })),
    ...m.extra.map((a) => ({
      key: `a${a.activity_id}`,
      extra: true,
      day: a.start_local.slice(0, 10),
      sport: a.sport,
      sportLabel: SPORT_LABEL[a.sport],
      title: a.name ?? SPORT_LABEL[a.sport],
      meta: `${SPORT_LABEL[a.sport]} · ${duration(a.duration_s)}`,
      notes: null,
      status: "upcoming" as const,
      statusTxt: "",
    })),
  ];
  const total = plan.reduce((s, r) => s + (r.duration_min ?? 0), 0);
  const perSport = SPORTS.map((s) => ({
    s,
    min: plan.filter((r) => r.sport === s).reduce((a, r) => a + (r.duration_min ?? 0), 0),
    km: plan.filter((r) => r.sport === s).reduce((a, r) => a + Number(r.distance_km ?? 0), 0),
  })).filter((x) => x.min > 0);
  const weekTotals = weekStarts.map((w) => sessions.filter((s) => s.day >= w && s.day <= addDays(w, 6)).reduce((a, r) => a + (r.duration_min ?? 0), 0));
  const maxTotal = Math.max(1, ...weekTotals);
  const idx = weekStarts.indexOf(selected);
  const prev = addDays(selected, -7), next = addDays(selected, 7);

  return (
    <>
      <Header />
      <main>
        <div className="page-head">
          <div>
            <p className="eyebrow">{profile.goal ?? "Dit program"}</p>
            <h1>Program</h1>
          </div>
          <div className="actions">
            <ReportButton />
          </div>
        </div>

        <nav className="week-strip" aria-label="Programuger">
          {weekStarts.map((w, i) => (
            <Link key={w} href={`/program?uge=${w}`} className={`wk${w === selected ? " on" : ""}${w === thisWeek ? " now" : ""}`} aria-current={w === selected ? "page" : undefined}>
              <span>U{isoWeek(w)}</span>
              {phaseOf.get(w) && <em>{phaseOf.get(w)!.phase}</em>}
              <i style={{ height: `${Math.max(4, (weekTotals[i] / maxTotal) * 36)}px` }} />
              <small>{hm(weekTotals[i])}</small>
            </Link>
          ))}
        </nav>

        <section className="section">
          <div className="section-head">
            <h2>
              Uge {isoWeek(selected)} <span className="sub">{shortDate(selected)} – {shortDate(weekEnd)}{idx >= 0 ? ` · programuge ${idx + 1} af ${weekStarts.length}` : ""}</span>
            </h2>
            <div className="week-nav">
              <Link className="btn btn-sm" href={`/program?uge=${prev}`} aria-label="Forrige uge">‹</Link>
              {selected !== fallback && <Link className="btn btn-sm" href="/program">{thisWeek >= first ? "Denne uge" : "Første uge"}</Link>}
              <Link className="btn btn-sm" href={`/program?uge=${next}`} aria-label="Næste uge">›</Link>
            </div>
          </div>

          {phaseOf.get(selected) && (
            <p className="phase"><b>{phaseOf.get(selected)!.phase}</b>{phaseOf.get(selected)!.focus ? ` – ${phaseOf.get(selected)!.focus}` : ""}</p>
          )}
          <div className="card week-sum">
            <div><small>Planlagt</small><b>{hm(total)}</b></div>
            <div><small>Pas</small><b>{plan.length}</b></div>
            {perSport.map((x) => (
              <div key={x.s} className={`sport-${x.s}`}><small><i className="dot" />{SPORT_LABEL[x.s]}</small><b>{hm(x.min)}{x.km ? <span className="sub"> · {f1(x.km)} km</span> : null}</b></div>
            ))}
            {m.pct !== null && selected <= thisWeek && <div><small>Gennemført</small><b>{m.pct} %</b></div>}
          </div>

          <WeekBoard key={selected} days={boardDays} items={boardItems} />
        </section>

        <section className="section">
          <div className="card stack">
            <h2>Hver uge</h2>
            <ol className="steps">
              <li>Tryk <b>Generer rapport</b> søndag og indsæt den i Claude.</li>
              <li>Claude giver feedback og slutter med næste uges justerede program.</li>
              <li>Indsæt blokken herunder. Kun de dage, blokken dækker, bliver udskiftet.</li>
            </ol>
            <ImportPlan />
            <p className="sub"><Link href="/program/opsaet">Lav et helt nyt program</Link></p>
          </div>
        </section>
      </main>
    </>
  );
}
