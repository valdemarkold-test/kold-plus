import { NextResponse, type NextRequest } from "next/server";
import { createUserClient } from "@/lib/supabase";

/** Logger ud og sender til login. Bruges, hvis sessionen er gyldig, men kontoen ikke findes længere (fx slettet fra en anden enhed). */
export async function GET(req: NextRequest) {
  const db = await createUserClient();
  await db.auth.signOut({ scope: "local" }).catch(() => {});
  return NextResponse.redirect(new URL("/login", req.url));
}
