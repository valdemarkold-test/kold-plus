import { currentUser } from "@/lib/supabase";
import { todayIso } from "@/lib/dates";

export const dynamic = "force-dynamic";

/** Download alle mine data som JSON (profil, træning, helbredsdata, program, dagsform). Garmin-nøglen er ikke med. */
export async function GET() {
  const me = await currentUser();
  if (!me) return new Response("Ikke logget ind", { status: 401 });
  const all = async (table: string, order: string) => {
    const out: unknown[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await me.db.from(table).select("*").order(order).range(from, from + 999);
      if (error) throw new Error(`${table}: ${error.message}`);
      out.push(...(data ?? []));
      if (!data || data.length < 1000) break;
    }
    return out;
  };
  try {
    const [profile, activities, daily, sessions, weeks, checkins] = await Promise.all([
      me.db.from("profiles").select("*").eq("user_id", me.user.id).single().then((r) => r.data),
      all("activities", "start_local"),
      all("daily_metrics", "day"),
      all("plan_sessions", "day"),
      all("plan_weeks", "week_start"),
      all("checkins", "day"),
    ]);
    const body = JSON.stringify({ exported_at: new Date().toISOString(), app: "KOLD+ (garmin.kold.nu)", profile, checkins, activities, daily_metrics: daily, plan_sessions: sessions, plan_weeks: weeks }, null, 2);
    return new Response(body, {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="kold-data-${todayIso()}.json"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    return new Response(e instanceof Error ? e.message : "Fejl", { status: 500 });
  }
}
