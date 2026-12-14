import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase";
import { EMPTY_SETUP, type PlanSetup } from "@/lib/setup";
import { Header } from "@/components/Header";
import { Wizard } from "./Wizard";

export const metadata: Metadata = { title: "Opsæt program" };
export const dynamic = "force-dynamic";

export default async function SetupPage() {
  const me = await currentUser();
  if (!me) redirect("/login");
  const { data } = await me.db.from("profiles").select("plan_setup").eq("user_id", me.user.id).single<{ plan_setup: Partial<PlanSetup> | null }>();
  const { count } = await me.db.from("plan_sessions").select("id", { count: "exact", head: true });
  return (
    <>
      <Header />
      <main className="narrow">
        <div className="page-head"><h1>Opsæt program</h1></div>
        <Wizard initial={{ ...EMPTY_SETUP, ...(data?.plan_setup ?? {}) }} hasPlan={(count ?? 0) > 0} />
      </main>
    </>
  );
}
