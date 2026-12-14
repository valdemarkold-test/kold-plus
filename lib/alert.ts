import "server-only";
import { pushTargets, sendPush } from "./push";
import { GARMIN_DOWN } from "./garmin";

/**
 * Fejlovervågning: sender en push-besked til administratoren (ADMIN_USER_ID),
 * fx når cron-jobbet ikke kan hente data for en bruger. Fejler aldrig selv.
 */
export async function alertAdmin(title: string, body: string) {
  const admin = process.env.ADMIN_USER_ID;
  console.error("[KOLD+ alarm]", title, body);
  if (!admin) return;
  try {
    for (const t of await pushTargets(admin)) await sendPush(t, { title, body: body.slice(0, 240), url: "/", tag: "admin-alert" });
  } catch (e) {
    console.error("alertAdmin", e);
  }
}

/** Fejl, der skyldes brugerens egen nøgle (udløbet/slettet). Brugeren får selv besked. */
export const isKeyProblem = (msg: string) => /afviste nøglen|nøgle.*udløb/i.test(msg);

/** Midlertidig fejl hos Garmin (nede, timeout). Ingen alarm – næste hentning prøver igen. */
export const isTransient = (msg: string) => msg.includes(GARMIN_DOWN);

/** Skal administratoren have en alarm for denne hentningsfejl? */
export const shouldAlert = (msg: string) => !isKeyProblem(msg) && !isTransient(msg);
