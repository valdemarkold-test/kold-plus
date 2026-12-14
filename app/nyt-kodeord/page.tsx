import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase";
import { NewPasswordForm } from "./NewPasswordForm";

export const metadata: Metadata = { title: "Ny adgangskode" };
export const dynamic = "force-dynamic";

export default async function NewPasswordPage() {
  if (!(await currentUser())) redirect("/login");
  return (
    <main className="login">
      <div className="card login-card">
        <header className="login-head">
          <div className="brand"><span className="brand-mark" />KOLD+</div>
          <p className="sub">Vælg en ny adgangskode</p>
        </header>
        <NewPasswordForm />
      </div>
    </main>
  );
}
