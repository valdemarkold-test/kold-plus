import { NextResponse, type NextRequest } from "next/server";
import { createUserClient } from "@/lib/supabase";

/** Landing for bekræftelses- og nulstillingslinks i e-mails. */
export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const url = req.nextUrl.clone();
  url.search = "";
  if (code) {
    const db = await createUserClient();
    const { error } = await db.auth.exchangeCodeForSession(code);
    if (!error) {
      if (req.cookies.get("kd_reset")) {
        url.pathname = "/nyt-kodeord";
        return NextResponse.redirect(url);
      }
      url.pathname = "/profil";
      url.searchParams.set("velkommen", "1");
      return NextResponse.redirect(url);
    }
  }
  // Åbnet på en anden enhed end den, hvor linket blev bestilt.
  url.pathname = "/login";
  url.searchParams.set(req.cookies.get("kd_reset") ? "linkfejl" : "bekraeftet", "1");
  return NextResponse.redirect(url);
}
