"use server";
import { redirect } from "next/navigation";
import { cookies, headers } from "next/headers";
import { createUserClient } from "@/lib/supabase";

export type AuthState = { error?: string; info?: string; mode?: "login" | "signup" | "reset" };

async function origin() {
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
}

export async function login(_: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const db = await createUserClient();
  const { error } = await db.auth.signInWithPassword({ email, password });
  if (error) {
    if (/confirm/i.test(error.message)) return { mode: "login", error: "Bekræft din e-mail først – tjek din indbakke." };
    return { mode: "login", error: "Forkert e-mail eller adgangskode." };
  }
  redirect("/");
}

export async function signup(_: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const password2 = String(form.get("password2") ?? "");
  const name = String(form.get("name") ?? "").trim();
  if (password.length < 8) return { mode: "signup", error: "Adgangskoden skal være mindst 8 tegn." };
  if (password !== password2) return { mode: "signup", error: "De to adgangskoder er ikke ens." };
  const db = await createUserClient();
  const { data, error } = await db.auth.signUp({
    email,
    password,
    options: { data: { display_name: name || undefined }, emailRedirectTo: `${await origin()}/auth/callback` },
  });
  if (error) return { mode: "signup", error: /already registered/i.test(error.message) ? "Der findes allerede en bruger med den e-mail." : error.message };
  if (data.session) redirect("/profil?velkommen=1");
  return { mode: "login", info: "Tjek din e-mail og klik på linket for at bekræfte. Log derefter ind her." };
}

/** Sender et link til at vælge ny adgangskode. Linket skal åbnes i samme browser. */
export async function requestReset(_: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get("email") ?? "").trim();
  if (!email) return { mode: "reset", error: "Skriv din e-mail." };
  const db = await createUserClient();
  const { error } = await db.auth.resetPasswordForEmail(email, { redirectTo: `${await origin()}/auth/callback` });
  if (error && /rate|seconds/i.test(error.message)) return { mode: "reset", error: "Vent et minut, før du beder om et nyt link." };
  // Markér at det næste login via linket er en nulstilling.
  (await cookies()).set("kd_reset", "1", { httpOnly: true, sameSite: "lax", secure: true, path: "/", maxAge: 60 * 60 });
  return { mode: "login", info: "Hvis e-mailen findes, har vi sendt et link. Åbn det på denne enhed for at vælge en ny adgangskode." };
}

export type PwState = { error?: string };

export async function updatePassword(_: PwState, form: FormData): Promise<PwState> {
  const password = String(form.get("password") ?? "");
  const password2 = String(form.get("password2") ?? "");
  if (password.length < 8) return { error: "Adgangskoden skal være mindst 8 tegn." };
  if (password !== password2) return { error: "De to adgangskoder er ikke ens." };
  const db = await createUserClient();
  const { error } = await db.auth.updateUser({ password });
  if (error) return { error: /different|same/i.test(error.message) ? "Vælg en anden adgangskode end den gamle." : error.message };
  (await cookies()).delete("kd_reset");
  redirect("/?kode=1");
}

export async function logout() {
  const db = await createUserClient();
  await db.auth.signOut();
  redirect("/login");
}
