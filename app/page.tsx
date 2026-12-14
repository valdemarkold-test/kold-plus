import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase";
import { addDays, dayLabel, duration, isoWeek, km, shortDate, todayIso, weekStart } from "@/lib/dates";
import { weekly } from "@/lib/stats";
import { HAS_KM, SPORTS, SPORT_LABEL } from "@/lib/sport";
import type { Activity, Daily, Profile } from "@/lib/types";
import { formPct, formSeries, formZone } from "@/lib/fitness";
import { recovery } from "@/lib/recovery";
import { FormChart } from "@/components/FormChart";
import { MetricTiles, type Metric } from "@/components/MetricTiles";
import { matchWeek, STATUS_TXT, type PlanSession } from "@/lib/plan";
import { Header } from "@/components/Header";
import { RefreshButton } from "@/components/RefreshButton";
import { ReportButton } from "@/components/ReportButton";
import { ZoneBar } from "@/components/ZoneBar";
import { KmChart } from "@/components/KmChart";
import { InstallHint } from "@/components/InstallHint";
import type { PlanSetup } from "@/lib/setup";
import { AutoRefresh } from "@/components/AutoRefresh";
import { GuideSteps } from "@/components/GuideSteps";
import { CLAUDE_STEPS } from "@/components/guides";

export const dynamic = "force-dynamic";
const WEEKS = 12;

function syncedLabel(iso: string | null) {
  if (!iso) return "aldrig";
  return new Intl.DateTimeFormat("da-DK", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Copenhagen" }).format(new Date(iso));
}

/** "Copenhagen Marathon om 47 dage · uge 9 af 16" ud fra opsætningen og programmets uger. */
function goalCountdown(p: Profile & { plan_mode: string }, today: string, first: string | null, last: string | null) {
  const s = (p as { plan_setup?: Partial<PlanSetup> | null }).plan_setup;
  if (!s?.goalDate || p.plan_mode !== "app") return null;
  const days = Math.round((Date.parse(s.goalDate) - Date.parse(today)) / 86400000);
  if (days < 0) return null;
  const name = s.goalText?.trim() || s.goalType || "Målet";
  const when = days === 0 ? "er i dag" : days === 1 ? "er i morgen" : `om ${days} dage`;
  let week = "";
  if (first && last) {
    const w0 = weekStart(first), wN = weekStart(last), now = weekStart(today);
    const total = Math.round((Date.parse(wN) - Date.parse(w0)) / (7 * 86400000)) + 1;
    const idx = Math.round((Date.parse(now) - Date.parse(w0)) / (7 * 86400000)) + 1;
    if (idx >= 1 && idx <= total) week = ` · uge ${idx} af ${total}`;
  }
  return `${name} ${when}${week}`;
}

const LV_ICON = { good: "✓", warn: "!", bad: "✕" } as const;

export default async function Home({ searchParams }: { searchParams: Promise<{ uge?: string; kode?: string }> }) {
  const me = await currentUser();
  if (!me) redirect("/login");
  const sp = await searchParams;
  const today = todayIso();
  const thisWeek = weekStart(today);
  const selected = sp.uge && /^\d{4}-\d{2}-\d{2}$/.test(sp.uge) ? weekStart(sp.uge) : thisWeek;
  const from = addDays(thisWeek, -7 * (WEEKS - 1));
  const earliest = selected < from ? selected : from;

  const loadFrom = addDays(today, -180);
  const [{ data: profile }, { data: acts }, { data: loads }, { data: daily }, { data: planRows }, { data: soonRows }, { data: firstRow }, { data: lastRow }] = await Promise.all([
    me.db.from("profiles").select("*").eq("user_id", me.user.id).single<Profile & { plan_mode: string }>(),
    me.db.from("activities").select("*").gte("start_local", earliest).order("start_local", { ascending: false }).returns<Activity[]>(),
    me.db.from("activities").select("start_local, training_load").gte("start_local", loadFrom).returns<{ start_local: string; training_load: number | null }[]>(),
    me.db.from("daily_metrics").select("*").gte("day", addDays(today, -180)).order("day").returns<Daily[]>(),
    me.db.from("plan_sessions").select("*").gte("day", selected).lte("day", addDays(selected, 6)).order("day").order("id").returns<PlanSession[]>(),
    me.db.from("plan_sessions").select("*").gte("day", today).lte("day", addDays(today, 14)).order("day").order("id").returns<PlanSession[]>(),
    me.db.from("plan_sessions").select("day").order("day").limit(1).returns<{ day: string }[]>(),
    me.db.from("plan_sessions").select("day").order("day", { ascending: false }).limit(1).returns<{ day: string }[]>(),
  ]);
  const p = profile!;
  const activities = acts ?? [];
  const weeks = weekly(activities, thisWeek, WEEKS);
  const sel = weekly(activities, selected, 1)[0];
  const selActs = activities.filter((a) => weekStart(a.start_local.slice(0, 10)) === selected);
  const series = formSeries(loads ?? [], loadFrom, today);
  const now = series[series.length - 1];
  const weekAgo = series[series.length - 8];
  const zone = formZone(now);
  const hasLoad = (loads ?? []).some((a) => a.training_load);
  const rec = recovery(daily ?? []);
  const vo2 = [...(daily ?? [])].reverse().find((d) => d.vo2max !== null)?.vo2max ?? null;
  const last84 = series.slice(-84);
  const pt = (day: string, v: number) => ({ day, label: shortDate(day), v: Math.round(v * 10) / 10 });
  const vo2pts = (daily ?? []).filter((d) => d.vo2max !== null).map((d) => pt(d.day, d.vo2max!));
  const metrics: Metric[] = [
    {
      key: "fit", title: "Fitness", value: String(Math.round(now.fitness)), unit: "",
      hint: weekAgo ? `${now.fitness >= weekAgo.fitness ? "+" : ""}${Math.round(now.fitness - weekAgo.fitness)} på en uge` : "",
      points: last84.map((d) => pt(d.day, d.fitness)),
      explain: [
        "Fitness er din gennemsnitlige træningsbelastning de seneste ca. 6 uger (vægtet, så nyere dage tæller lidt mere). Den bygger på Garmins belastningstal for hver aktivitet, så både varighed og intensitet tæller med.",
        "Kurven stiger langsomt, når du træner stabilt og lidt mere end før, og falder, når du holder pause. En jævn stigning over flere uger betyder, at du bygger form. Stigninger på mere end ca. 5–8 point om ugen over længere tid øger risikoen for skader.",
      ],
    },
    {
      key: "fat", title: "Træthed", value: String(Math.round(now.fatigue)), unit: "", hint: "seneste 7 dage",
      points: last84.map((d) => pt(d.day, d.fatigue)),
      explain: [
        "Træthed er din træningsbelastning den seneste uge. Den reagerer hurtigt: den springer op efter hårde dage og falder igen efter et par rolige dage.",
        "Det er helt normalt, at den svinger. Det er først et problem, hvis den ligger meget over din fitness i lang tid, især hvis restitutionslampen også er gul eller rød.",
      ],
    },
    {
      key: "form", title: "Form", value: `${formPct(now) > 0 ? "+" : ""}${formPct(now)} %`, unit: "%", hint: zone.label, zero: true,
      points: last84.map((d) => pt(d.day, d.fitness > 0 ? (d.form / d.fitness) * 100 : 0)),
      explain: [
        "Form er forskellen mellem fitness og træthed, vist i procent af din fitness. Den fortæller, hvor udhvilet du er i forhold til det, du er vant til.",
        "Over +5 %: frisk og udhvilet – godt lige før et løb. −10 til +5 %: vedligehold. −10 til −30 %: du bygger form – det er her, man typisk ligger i en god træningsperiode. Under −30 %: høj belastning – fint i kortere perioder, men planlæg lettere dage.",
      ],
    },
    ...(vo2 !== null
      ? [{
          key: "vo2", title: "VO2max", value: vo2.toLocaleString("da-DK"), unit: "ml/kg/min", hint: "fra Garmin",
          points: vo2pts,
          explain: [
            "VO2max er Garmins bud på, hvor meget ilt din krop kan optage pr. kilo pr. minut ved maksimal indsats. Jo højere, jo bedre kondition.",
            "Uret beregner den ud fra puls og tempo (eller watt på cykel) på dine udendørs pas. Den ændrer sig langsomt – en stigning på 1–2 point over et par måneder er god fremgang. Varme, træthed og løb i bakker kan give midlertidige fald.",
          ],
        } satisfies Metric]
      : []),
  ];
  const appMode = p.plan_mode === "app";
  const todayActs = activities.filter((a) => a.start_local.slice(0, 10) === today);
  const todayPlan = matchWeek((soonRows ?? []).filter((x) => x.day === today), todayActs, today);
  const nextSession = (soonRows ?? []).find((x) => x.day > today);
  const wp = p.plan_mode === "app" ? matchWeek(planRows ?? [], selActs, today) : null;
  const f1 = (v: number) => v.toLocaleString("da-DK", { maximumFractionDigits: 1 });
  const countdown = goalCountdown(p, today, firstRow?.[0]?.day ?? null, lastRow?.[0]?.day ?? null);
  const cardSports = SPORTS.filter((s) => s !== "strength" || weeks.some((w) => w.bySport.strength.count > 0));
  const daysLeft = p.key_expires_on ? Math.round((Date.parse(p.key_expires_on) - Date.parse(today)) / 86400000) : null;

  return (
    <>
      <Header />
      <main>
        <div className="page-head">
          <div>
            <p className="eyebrow">Senest hentet fra Garmin: {syncedLabel(p.last_sync_at)}{p.key_set && <> <AutoRefresh lastSync={p.last_sync_at} /></>}</p>
            <h1>Hej {p.display_name ?? "der"}</h1>
          </div>
          <div className="actions">
            <RefreshButton />
            <ReportButton />
          </div>
        </div>

        {countdown && <p className="countdown"><span aria-hidden>🏁</span> {countdown}</p>}
        <InstallHint />
        {!p.key_set && (
          <div className="card callout">
            <h2>Forbind dit Garmin-ur</h2>
            <p>Du skal indsætte din personlige Garmin-nøgle, før der kan hentes data.</p>
            <Link className="btn btn-primary" href="/profil#noegle">Gå til Min profil</Link>
          </div>
        )}
        {p.key_set && daysLeft !== null && daysLeft <= 14 && (
          <p className={daysLeft < 0 ? "banner error" : "banner warn"}>
            {daysLeft < 0 ? "Din Garmin-nøgle er udløbet." : `Din Garmin-nøgle udløber om ${daysLeft} dage.`} <Link href="/profil#noegle">Lav en ny nøgle</Link>
          </p>
        )}
        {sp.kode === "1" && <p className="banner">Din nye adgangskode er gemt.</p>}
        {p.last_sync_ok === false && p.last_sync_message && <p className="banner error">Seneste hentning fejlede: {p.last_sync_message}</p>}

        {appMode && (soonRows ?? []).length > 0 && (
          <section className="section">
            <div className="card today-card">
              <div className="section-head">
                <h2>I dag <span className="sub">{dayLabel(today)}</span></h2>
                <Link className="sub" href="/program">Se programmet ›</Link>
              </div>
              {todayPlan.rows.length === 0 ? (
                <p className="today-rest">
                  <b>Hviledag.</b>{" "}
                  {nextSession && <span className="sub">Næste pas: {dayLabel(nextSession.day)} – {nextSession.title}{nextSession.duration_min ? ` (${nextSession.duration_min} min)` : ""}</span>}
                </p>
              ) : (
                <ul className="today-list">
                  {todayPlan.rows.map((r, i) => (
                    <li key={r.id ?? i} className={`sess sport-${r.sport} ${r.status}`}>
                      <i className="bar" />
                      <div className="sess-main">
                        <b>{r.title}</b>
                        <small>{[SPORT_LABEL[r.sport], r.duration_min && `${r.duration_min} min`, r.distance_km && `${f1(Number(r.distance_km))} km`, r.intensity].filter(Boolean).join(" · ")}</small>
                        {r.notes && <p className="note-txt">{r.notes}</p>}
                      </div>
                      {r.status === "done" ? <span className="st done">✓ <small>Gennemført</small></span> : null}
                    </li>
                  ))}
                </ul>
              )}
              {rec && rec.level !== "good" && todayPlan.rows.some((r) => r.status !== "done") && (
                <p className={`today-warn ${rec.level}`}>
                  {LV_ICON[rec.level]} Restitutionen er {rec.level === "bad" ? "rød" : "gul"} i dag. {rec.level === "bad" ? "Overvej at gøre dagens pas roligt eller kortere – eller flyt det." : "Hold de rolige pas rolige, og mærk efter før et hårdt pas."}
                </p>
              )}
            </div>
          </section>
        )}

        {(rec || hasLoad) && (
          <section className="section">
            <div className="section-head"><h2>Form og restitution</h2></div>
            <div className="grid g-2">
              {rec && (
                <div className="card">
                  <div className="light">
                    <span className={`lamp ${rec.level}`} aria-hidden>{LV_ICON[rec.level]}</span>
                    <div>
                      <h3>{rec.title}</h3>
                      <p className="sub">Nat til {dayLabel(rec.day)} sammenlignet med dit normale niveau</p>
                    </div>
                  </div>
                  <ul className="signals">
                    {rec.signals.map((g) => (
                      <li key={g.key}>
                        <span className={`lv ${g.level}`} aria-label={g.level === "good" ? "fint" : g.level === "warn" ? "obs" : "dårligt"}>{LV_ICON[g.level]}</span>
                        <span>{g.label}<small>{g.note}</small></span>
                        <b>{g.value}</b>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {hasLoad && (
                <MetricTiles metrics={metrics} />
              )}
            </div>
          </section>
        )}

        <section className="section">
          <div className="section-head">
            <h2>Uge {isoWeek(selected)} <span className="sub">{shortDate(selected)} – {shortDate(addDays(selected, 6))}</span></h2>
            <div className="week-nav">
              <Link className="btn btn-sm" href={`/?uge=${addDays(selected, -7)}`} aria-label="Forrige uge">‹</Link>
              {selected !== thisWeek && <Link className="btn btn-sm" href="/">Denne uge</Link>}
              {selected < thisWeek && <Link className="btn btn-sm" href={`/?uge=${addDays(selected, 7)}`} aria-label="Næste uge">›</Link>}
            </div>
          </div>
          <div className={`grid ${cardSports.length > 4 ? "g-5" : "g-4"}`}>
            {cardSports.map((s) => {
              const b = sel.bySport[s];
              return (
                <div key={s} className={`card sport sport-${s}`}>
                  <div className="sport-head"><i className="dot" />{SPORT_LABEL[s]}</div>
                  <div className="kpis">
                    <div><b>{b.count}</b><small>aktiviteter</small></div>
                    <div><b>{duration(b.duration_s)}</b><small>tid</small></div>
                    {HAS_KM[s] && <div><b>{km(b.distance_m)}</b><small>km</small></div>}
                  </div>
                  <p className="label">Minutter i pulszoner</p>
                  <ZoneBar zones={b.zones} />
                </div>
              );
            })}
          </div>

          {wp && wp.rows.length > 0 && (
            <div className="week-extra">
              {(
                <div className="card">
                  <div className="section-head"><h3>Plan for ugen</h3><span className="sub">{wp.pct !== null ? `${wp.pct} % gennemført · ` : ""}<Link href={`/program?uge=${selected}`}>Se i Program ›</Link></span></div>
                  <ul className="plan-list">
                    {wp.rows.map((r, i) => (
                      <li key={r.id ?? i}>
                        <span className={`st ${r.status}`} aria-label={STATUS_TXT[r.status]}>{r.status === "missed" ? "✕" : r.status === "upcoming" ? "○" : "✓"}</span>
                        <span>
                          {dayLabel(r.day)} · {SPORT_LABEL[r.sport]}: {r.title}
                          <small>{[r.duration_min && `${r.duration_min} min`, r.distance_km && `${f1(r.distance_km)} km`, r.intensity, r.notes].filter(Boolean).join(" · ")}</small>
                        </span>
                        <small className={`st ${r.status}`}>{STATUS_TXT[r.status]}</small>
                      </li>
                    ))}
                    {wp.extra.map((a) => (
                      <li key={a.activity_id}>
                        <span className="st upcoming" aria-label="Ekstra">+</span>
                        <span>{dayLabel(a.start_local.slice(0, 10))} · {a.name ?? SPORT_LABEL[a.sport]}<small>{duration(a.duration_s)}</small></span>
                        <small>Ekstra</small>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          <div className="card list-card">
            <h3>Aktiviteter i ugen</h3>
            {selActs.length === 0 ? (
              <p className="sub">Ingen aktiviteter.</p>
            ) : (
              <ul className="acts">
                {selActs.map((a) => (
                  <li key={a.activity_id}>
                    <span className={`tag tag-${a.sport}`}>{SPORT_LABEL[a.sport]}</span>
                    <div className="act-main">
                      <b>{a.name ?? a.type_key}</b>
                      <small>{dayLabel(a.start_local.slice(0, 10))} kl. {a.start_local.slice(11, 16)} · {duration(a.duration_s)}{a.distance_m ? ` · ${km(a.distance_m, 2)} km` : ""}{a.avg_hr ? ` · puls ${Math.round(a.avg_hr)}` : ""}</small>
                    </div>
                    <div className="act-zones"><ZoneBar zones={[a.z1_s, a.z2_s, a.z3_s, a.z4_s, a.z5_s].map((v) => v ?? 0)} compact /></div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section className="section">
          <div className="section-head"><h2>Træning pr. uge <span className="sub">seneste uger</span></h2></div>
          <div className="card">
            <KmChart
              rows={weeks.map((w) => ({
                label: `U${isoWeek(w.start)}`,
                km: { run: w.bySport.run.distance_m / 1000, bike: w.bySport.bike.distance_m / 1000, swim: w.bySport.swim.distance_m / 1000, strength: 0, other: 0 },
                hours: { run: w.bySport.run.duration_s / 3600, bike: w.bySport.bike.duration_s / 3600, swim: w.bySport.swim.duration_s / 3600, strength: w.bySport.strength.duration_s / 3600, other: w.bySport.other.duration_s / 3600 },
              }))}
            />
          </div>
        </section>

        {hasLoad && (
          <section className="section">
            <div className="section-head"><h2>Fitness og træthed <span className="sub">seneste 12 uger</span></h2></div>
            <div className="card">
              <p className="sub form-text"><b>{zone.label}:</b> {zone.text}</p>
              <FormChart points={series.slice(-84).map((d) => ({ ...d, label: shortDate(d.day) }))} />
              <details className="table-view">
                <summary>Hvad betyder tallene?</summary>
                <p className="sub">Beregnet ud fra Garmins træningsbelastning for hver aktivitet. <b>Fitness</b> er din gennemsnitlige belastning de seneste ca. 6 uger – den stiger langsomt, når du træner stabilt. <b>Træthed</b> er den seneste uges belastning. <b>Form</b> er forskellen: negativ når du træner mere end vant (opbygning), positiv når du er udhvilet.</p>
              </details>
            </div>
          </section>
        )}

        <section className="section">
          <div className="card claude">
            <h2>Få feedback fra Claude</h2>
            <p className="sub">Tryk <b>Generer rapport</b> øverst, start en ny chat i Claude, og indsæt rapporten. Første gang skal du installere KOLD+ skillen i Claude.</p>
            <GuideSteps summary="Sådan kommer du i gang med Claude" steps={CLAUDE_STEPS} />
          </div>
        </section>
      </main>
    </>
  );
}
