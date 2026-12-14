import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

/** Klient der kører som den indloggede bruger (RLS gælder). */
export async function createUserClient() {
  const store = await cookies();
  return createServerClient(url, publishable, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, { ...options, maxAge: 60 * 60 * 24 * 365 }));
        } catch {
          // Kaldt fra en Server Component – proxy.ts fornyer cookies.
        }
      },
    },
  });
}

/** Klient uden session. Bruges KUN på serveren til sync-funktionerne, som kræver SYNC_SECRET. */
export function createSyncClient() {
  return createClient(url, publishable, { auth: { persistSession: false, autoRefreshToken: false } });
}

export function syncSecret() {
  const s = process.env.SYNC_SECRET;
  if (!s) throw new Error("SYNC_SECRET mangler");
  return s;
}

/**
 * Den indloggede bruger, eller null.
 * getClaims verificerer JWT'en lokalt (ES256-nøgler, JWKS caches), så der er intet ekstra
 * netværkskald til Supabase Auth på hver side. RLS beskytter stadig alle data.
 */
export async function currentUser() {
  const db = await createUserClient();
  const { data } = await db.auth.getClaims();
  const id = data?.claims?.sub;
  return id ? { db, user: { id } } : null;
}
