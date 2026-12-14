import type { Metadata } from "next";
import { Logo } from "@/components/Logo";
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
          <Logo tone="light" size={26} />
          <p className="sub">Vælg en ny adgangskode</p>
        </header>
        <NewPasswordForm />
      </div>
    </main>
  );
}
