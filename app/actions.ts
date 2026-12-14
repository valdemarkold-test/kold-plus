"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSyncClient, createUserClient, currentUser, syncSecret } from "@/lib/supabase";
import { SPORTS } from "@/lib/sport";
import { encrypt } from "@/lib/crypto";
import { GarminError, getAccessToken } from "@/lib/garmin";
import { syncUser } from "@/lib/sync";
import { buildReport, type ReportProfile } from "@/lib/report";
import { parsePlan, type PlanSession, type PlanWeek } from "@/lib/plan";
import { goalSummary, type PlanSetup } from "@/lib/setup";
import { addDays, todayIso } from "@/lib/dates";
import { STATUS_LABEL, type Activity, type Checkin, type Daily, type Profile } from "@/lib/types";

export type ActionState = { ok?: boolean; error?: string; message?: string };

const MIN_SECONDS_BETWEEN_REFRESH = 5 * 60;
const STALE_SECONDS = 3 * 60 * 60;

/** Henter brugerens data, hvis der ikke er hentet inden for minSeconds. null = for nylig hentet. */
async function syncNow(minSeconds: number): Promise<ActionState | null> {
  const me = await currentUser();
  if (!me) return { error: "Du er ikke logget ind." };
  const db = createSyncClient();
  const secret = syncSecret();
  const { data: claimed, error } = await db.rpc("sync_claim", { p_secret: secret, p_user: me.user.id, p_min_seconds: minSeconds });
  if (error) return { error: error.message };
  if (!claimed) return null;
  const { data: targets } = await db.rpc("sync_targets", { p_secret: secret, p_user: me.user.id });
  const t = (targets ?? [])[0] as { cipher: string; last_sync_at: string | null } | undefined;
  if (!t) return { error: "Du mangler at indsætte din Garmin-nøgle under Min profil." };
  const r = await syncUser(me.user.id, t.cipher, t.last_sync_at);
  revalidatePath("/", "layout");
  return r.ok ? { ok: true, message: `Opdateret (${r.activities} aktiviteter tjekket)` } : { error: r.message };
}

/** "Opdater"-knappen: henter brugerens egne data nu (højst hvert 5. minut). */
export async function refresh(): Promise<ActionState> {
  return (await syncNow(MIN_SECONDS_BETWEEN_REFRESH)) ?? { error: "Der er lige blevet opdateret. Prøv igen om et par minutter." };
}

/** Når appen åbnes: hent nye data i baggrunden, hvis de er ældre end STALE_SECONDS. */
export async function refreshIfStale(): Promise<ActionState & { synced?: boolean }> {
  const r = await syncNow(STALE_SECONDS);
  return r ? { ...r, synced: !!r.ok } : { ok: true, synced: false };
}

/** Gemmer en ny Garmin-nøgle – efter at have tjekket, at Garmin accepterer den. */
export async function saveKey(_: ActionState, form: FormData): Promise<ActionState> {
  const me = await currentUser();
  if (!me) return { error: "Du er ikke logget ind." };
  const key = String(form.get("apiKey") ?? "").trim();
  const days = Number(form.get("expiresDays") ?? 0);
  if (key.length < 10) return { error: "Indsæt hele nøglen fra Garmin." };
  try {
    await getAccessToken(key);
  } catch (e) {
    if (e instanceof GarminError && e.status && e.status >= 400 && e.status < 500) {
      return { error: "Nøglen virker ikke. Tjek at du har kopieret hele nøglen, og at den ikke er slettet hos Garmin." };
    }
    return { error: "Garmin kunne ikke tjekke nøglen lige nu. Prøv igen om lidt." };
  }
  const expires = [30, 90, 180, 365].includes(days) ? addDays(todayIso(), days) : null;
  const { error } = await me.db.rpc("set_garmin_key", { p_cipher: encrypt(key), p_expires: expires });
  if (error) return { error: error.message };
  // Hent data med det samme med den nye nøgle.
  const sync = createSyncClient();
  const secret = syncSecret();
  await sync.rpc("sync_claim", { p_secret: secret, p_user: me.user.id, p_min_seconds: 0 });
  const { data: targets } = await sync.rpc("sync_targets", { p_secret: secret, p_user: me.user.id });
  const t = (targets ?? [])[0] as { cipher: string; last_sync_at: string | null } | undefined;
  const r = t ? await syncUser(me.user.id, t.cipher, t.last_sync_at) : null;
  revalidatePath("/", "layout");
  return { ok: true, message: r?.ok ? `Nøglen er gemt, og ${r.activities} aktiviteter er hentet.` : `Nøglen er gemt. Hentning gav en fejl: ${r?.message ?? "ukendt"}` };
}

export async function saveProfile(_: ActionState, form: FormData): Promise<ActionState> {
  const me = await currentUser();
  if (!me) return { error: "Du er ikke logget ind." };
  const str = (k: string) => {
    const v = String(form.get(k) ?? "").trim();
    return v || null;
  };
  const { error } = await me.db
    .from("profiles")
    .update({
      display_name: str("display_name"),
      goal: str("goal"),
      program: str("program"),
      program_start: str("program_start"),
    })
    .eq("user_id", me.user.id);
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { ok: true, message: "Gemt" };
}

/** "Generer rapport" (kind=report) eller "Lav program med Claude" (kind=program): returnerer plain tekst, som klienten kopierer. */
/** Gemmer dagens dagsform (1–5, valgfri status og note) og laver derefter rapporten. */
export async function checkinAndReport(input: { score: number; status?: string; note?: string }): Promise<{ text?: string; error?: string }> {
  const me = await currentUser();
  if (!me) return { error: "Du er ikke logget ind." };
  const score = Math.round(Number(input.score));
  if (!(score >= 1 && score <= 5)) return { error: "Vælg en dagsform fra 1 til 5." };
  const note = input.note?.trim().slice(0, 300) || null;
  const status = input.status && input.status in STATUS_LABEL ? input.status : "normal";
  const [{ error: e1 }, { error: e2 }] = await Promise.all([
    me.db.from("checkins").upsert({ day: todayIso(), score, note, updated_at: new Date().toISOString() }, { onConflict: "user_id,day" }),
    me.db.from("profiles").update({ status, status_note: note }).eq("user_id", me.user.id),
  ]);
  if (e1 || e2) return { error: (e1 ?? e2)!.message };
  revalidatePath("/", "layout");
  return generateReport("report");
}

export async function generateReport(kind: "report" | "program" = "report"): Promise<{ text?: string; error?: string }> {
  const me = await currentUser();
  if (!me) return { error: "Du er ikke logget ind." };
  const today = todayIso();
  const since = addDays(today, -7 * 13);
  const loadFrom = addDays(today, -180);
  const [p, a, d, l, pl, pw, ci] = await Promise.all([
    me.db.from("profiles").select("*").eq("user_id", me.user.id).single(),
    me.db.from("activities").select("*").gte("start_local", since).order("start_local"),
    me.db.from("daily_metrics").select("*").gte("day", addDays(today, -60)).order("day"),
    me.db.from("activities").select("start_local, training_load").gte("start_local", loadFrom),
    me.db.from("plan_sessions").select("*").order("day").order("id"),
    me.db.from("plan_weeks").select("week_start, phase, focus").order("week_start"),
    me.db.from("checkins").select("day, score, note").gte("day", addDays(today, -13)).order("day"),
  ]);
  if (p.error || !p.data) return { error: "Kunne ikke læse din profil." };
  const prof = p.data as ReportProfile;
  if (kind === "program" && !prof.goal?.trim()) return { error: "Skriv dit mål under Min profil først." };
  return { text: buildReport(prof, (a.data ?? []) as Activity[], (d.data ?? []) as Daily[], l.data ?? [], loadFrom, (pl.data ?? []) as PlanSession[], kind, (pw.data ?? []) as PlanWeek[], (ci.data ?? []) as Checkin[]) };
}

/** Vælger om brugeren vil have feedback alene eller et KOLD+ program, og gemmer ønsker/rammer. */
export async function savePlanSettings(_: ActionState, form: FormData): Promise<ActionState> {
  const me = await currentUser();
  if (!me) return { error: "Du er ikke logget ind." };
  const mode = form.get("plan_mode") === "app" ? "app" : "feedback";
  const prefs = String(form.get("plan_prefs") ?? "").trim() || null;
  const patch: Record<string, unknown> = { plan_mode: mode };
  if (form.has("plan_prefs")) patch.plan_prefs = prefs;
  const { error } = await me.db.from("profiles").update(patch).eq("user_id", me.user.id);
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { ok: true, message: "Gemt" };
}

/** Gemmer svarene fra "Opsæt program" og slår programtilstand til. */
export async function savePlanSetup(setup: PlanSetup): Promise<ActionState> {
  const me = await currentUser();
  if (!me) return { error: "Du er ikke logget ind." };
  const clean: PlanSetup = JSON.parse(JSON.stringify(setup, (_k, v) => (typeof v === "string" ? v.slice(0, 1000) : v)));
  const { error } = await me.db
    .from("profiles")
    .update({ plan_setup: clean, plan_mode: "app", goal: goalSummary(clean).slice(0, 300) || null })
    .eq("user_id", me.user.id);
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Indlæser programblokken fra Claude. Erstatter kun pas i de datoer, blokken dækker. */
export type ImportUndo = { from: string; to: string; weekStarts: string[]; sessions: PlanSession[]; weeks: PlanWeek[] };
const SESSION_COLS = "day, sport, title, duration_min, distance_km, intensity, notes, structure";

/** Indlæser programblokken fra Claude. Returnerer de pas, der blev udskiftet, så importen kan fortrydes. */
export async function importPlan(text: string): Promise<ActionState & { undo?: ImportUndo }> {
  const me = await currentUser();
  if (!me) return { error: "Du er ikke logget ind." };
  const { sessions, weeks, errors } = parsePlan(text);
  if (!sessions.length) return { error: "Fandt ingen pas. Kopiér hele blokken fra Claude – fra '=== KOLD+ PROGRAM ===' til '=== SLUT PROGRAM ==='." };
  if (sessions.length > 400) return { error: "Programmet er for langt (over 400 pas)." };
  const days = sessions.map((x) => x.day).sort();
  const from = days[0], to = days[days.length - 1];
  const weekStarts = weeks.map((w) => w.week_start);
  const [{ data: oldSessions, error: e1 }, { data: oldWeeks, error: e2 }] = await Promise.all([
    me.db.from("plan_sessions").select(SESSION_COLS).gte("day", from).lte("day", to).returns<PlanSession[]>(),
    weekStarts.length ? me.db.from("plan_weeks").select("week_start, phase, focus").in("week_start", weekStarts).returns<PlanWeek[]>() : Promise.resolve({ data: [] as PlanWeek[], error: null }),
  ]);
  if (e1 || e2) return { error: (e1 ?? e2)!.message };
  const err = await replacePlan(me.db, me.user.id, from, to, weekStarts, sessions, weeks);
  if (err) return { error: err };
  revalidatePath("/", "layout");
  return {
    ok: true,
    message: `${sessions.length} pas indlæst (${from} – ${to})${weeks.length ? `, ${weeks.length} uger med fase` : ""}.${errors.length ? ` ${errors.length} linjer blev sprunget over.` : ""}`,
    undo: { from, to, weekStarts, sessions: oldSessions ?? [], weeks: oldWeeks ?? [] },
  };
}

/** Fortryder den seneste import: lægger de tidligere pas og faser tilbage. */
export async function undoImport(u: ImportUndo): Promise<ActionState> {
  const me = await currentUser();
  if (!me) return { error: "Du er ikke logget ind." };
  const D = /^\d{4}-\d{2}-\d{2}$/;
  if (!D.test(u.from) || !D.test(u.to) || !u.weekStarts.every((w) => D.test(w))) return { error: "Ugyldige data" };
  const sessions: PlanSession[] = u.sessions
    .filter((x) => D.test(x.day) && x.day >= u.from && x.day <= u.to && SPORTS.includes(x.sport))
    .map((x) => ({ day: x.day, sport: x.sport, title: String(x.title).slice(0, 120), duration_min: x.duration_min, distance_km: x.distance_km, intensity: x.intensity, notes: x.notes, structure: x.structure ? String(x.structure).slice(0, 600) : null }));
  const weeks: PlanWeek[] = u.weeks
    .filter((w) => u.weekStarts.includes(w.week_start))
    .map((w) => ({ week_start: w.week_start, phase: String(w.phase).slice(0, 60), focus: w.focus }));
  const err = await replacePlan(me.db, me.user.id, u.from, u.to, u.weekStarts, sessions, weeks);
  if (err) return { error: err };
  revalidatePath("/", "layout");
  return { ok: true, message: "Importen er fortrudt. Det tidligere program er lagt tilbage." };
}

async function replacePlan(db: Awaited<ReturnType<typeof createUserClient>>, userId: string, from: string, to: string, weekStarts: string[], sessions: PlanSession[], weeks: PlanWeek[]) {
  const { error: delErr } = await db.from("plan_sessions").delete().eq("user_id", userId).gte("day", from).lte("day", to);
  if (delErr) return delErr.message;
  if (sessions.length) {
    const { error } = await db.from("plan_sessions").insert(sessions);
    if (error) return error.message;
  }
  if (weekStarts.length) {
    await db.from("plan_weeks").delete().eq("user_id", userId).in("week_start", weekStarts);
    if (weeks.length) {
      const { error } = await db.from("plan_weeks").insert(weeks);
      if (error) return error.message;
    }
  }
  return null;
}

/** Flytter et enkelt pas til en anden dag (træk-og-slip i Program). */
export async function movePlanSession(id: number, day: string): Promise<ActionState> {
  const me = await currentUser();
  if (!me) return { error: "Du er ikke logget ind." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return { error: "Ugyldig dato" };
  const { error } = await me.db.from("plan_sessions").update({ day }).eq("id", id).eq("user_id", me.user.id);
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Sletter alle kommende pas (fra i dag). Historikken beholdes til sammenligning. */
export async function clearPlan(): Promise<ActionState> {
  const me = await currentUser();
  if (!me) return { error: "Du er ikke logget ind." };
  const { error } = await me.db.from("plan_sessions").delete().eq("user_id", me.user.id).gte("day", todayIso());
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { ok: true, message: "Kommende pas er slettet." };
}

/** Gemmer denne enheds push-abonnement for den indloggede bruger. */
export async function savePushSubscription(sub: { endpoint: string; p256dh: string; auth: string }): Promise<ActionState> {
  const me = await currentUser();
  if (!me) return { error: "Du er ikke logget ind." };
  const { error } = await me.db.rpc("save_push_subscription", { p_endpoint: sub.endpoint, p_p256dh: sub.p256dh, p_auth: sub.auth });
  if (error) return { error: error.message };
  await me.db.from("profiles").update({ weekly_reminder: true }).eq("user_id", me.user.id);
  revalidatePath("/profil");
  return { ok: true };
}

export async function removePushSubscription(endpoint: string): Promise<ActionState> {
  const me = await currentUser();
  if (!me) return { error: "Du er ikke logget ind." };
  await me.db.from("push_subscriptions").delete().eq("endpoint", endpoint);
  revalidatePath("/profil");
  return { ok: true };
}

/** Sletter brugerens konto og alle data permanent. Kræver, at brugeren har skrevet SLET. */
export async function deleteAccount(confirmText: string): Promise<ActionState> {
  if (confirmText.trim().toUpperCase() !== "SLET") return { error: "Skriv SLET for at bekræfte." };
  const me = await currentUser();
  if (!me) return { error: "Du er ikke logget ind." };
  const { error } = await me.db.rpc("delete_my_account");
  if (error) return { error: "Kontoen kunne ikke slettes: " + error.message };
  await me.db.auth.signOut().catch(() => {});
  redirect("/login?slettet=1");
}

export async function setMorningPush(on: boolean): Promise<ActionState> {
  const me = await currentUser();
  if (!me) return { error: "Du er ikke logget ind." };
  const { error } = await me.db.from("profiles").update({ morning_push: on }).eq("user_id", me.user.id);
  if (error) return { error: error.message };
  revalidatePath("/profil");
  return { ok: true };
}

/** Tidspunkt for morgenbeskeden (dansk tid), hele kvarterer mellem 04:00 og 12:00. */
export async function setMorningTime(time: string): Promise<ActionState> {
  const me = await currentUser();
  if (!me) return { error: "Du er ikke logget ind." };
  const m = /^(\d{2}):(\d{2})$/.exec(time);
  const h = Number(m?.[1]), min = Number(m?.[2]);
  if (!m || h < 4 || h > 12 || min % 15 !== 0 || (h === 12 && min > 0)) return { error: "Vælg et tidspunkt mellem 04:00 og 12:00." };
  const { error } = await me.db.from("profiles").update({ morning_time: time + ":00" }).eq("user_id", me.user.id);
  if (error) return { error: error.message };
  revalidatePath("/profil");
  return { ok: true };
}

export async function setWeeklyReminder(on: boolean): Promise<ActionState> {
  const me = await currentUser();
  if (!me) return { error: "Du er ikke logget ind." };
  const { error } = await me.db.from("profiles").update({ weekly_reminder: on }).eq("user_id", me.user.id);
  if (error) return { error: error.message };
  revalidatePath("/profil");
  return { ok: true };
}

/** Sender en testbesked til alle brugerens enheder. */
export async function sendTestPush(): Promise<ActionState> {
  const me = await currentUser();
  if (!me) return { error: "Du er ikke logget ind." };
  const { pushTargets, sendPush } = await import("@/lib/push");
  const targets = await pushTargets(me.user.id);
  if (!targets.length) return { error: "Ingen enheder er tilmeldt endnu." };
  let ok = 0;
  for (const t of targets) if (await sendPush(t, { title: "Det virker 🎉", body: "Du får en påmindelse søndag aften om at kigge ugen igennem.", url: "/", tag: "test" })) ok++;
  return ok ? { ok: true, message: `Sendt til ${ok} enhed${ok > 1 ? "er" : ""}.` } : { error: "Beskeden kunne ikke leveres." };
}
