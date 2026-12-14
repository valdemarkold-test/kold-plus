import Link from "next/link";
import type { GuideStep } from "./GuideSteps";
import type { GuideImg } from "./GuideImage";

const img = (name: string, width: number, height: number, alt: string): GuideImg => ({ src: `/guide/${name}.webp`, width, height, alt });

export const GARMIN_URL = "https://connect.garmin.com/app/settings/personalApiToken";

export const GARMIN_STEPS: GuideStep[] = [
  {
    title: <>Åbn Garmins side til <b>Personal API Key</b> på en computer</>,
    text: <><a href={GARMIN_URL} target="_blank" rel="noreferrer">connect.garmin.com/app/settings/personalApiToken</a>. Log ind, hvis du bliver bedt om det.</>,
    image: img("garmin-1-login", 1400, 721, "Garmin Connects loginside med felter til e-mail og adgangskode. En pil peger på knappen Sign In."),
  },
  {
    title: <>Tryk <b>Create Key</b></>,
    image: img("garmin-2-create", 1400, 763, "Siden Personal API Key i Garmin Connects indstillinger. En pil peger på knappen Create Key."),
  },
  {
    title: <>Læs og acceptér vilkårene (<b>Accept</b>)</>,
    image: img("garmin-3-terms", 1100, 1520, "Garmins vilkår for Personal API Key. En pil peger på knappen Accept nederst."),
  },
  {
    title: <>Vælg hvor længe nøglen skal gælde</>,
    text: <>Vi anbefaler <b>1 year</b>. Tryk <b>Create</b>.</>,
    image: img("garmin-4-expiry", 1110, 722, "Dialogen Create Key med listen over udløb. Pil 1 peger på 1 year og pil 2 på Create."),
  },
  {
    title: <>Tryk <b>Copy</b> med det samme</>,
    text: <>Garmin viser kun nøglen én gang. Tryk derefter <b>Done</b>.</>,
    image: img("garmin-5-copy", 1400, 762, "Dialogen Key Created med den nye nøgle (sløret). Pil 1 peger på Copy og pil 2 på Done."),
  },
  {
    title: <>Indsæt nøglen her</>,
    text: <>Vælg samme udløb som hos Garmin, og tryk <b>Gem nøgle</b>.</>,
    image: img("garmin-6-paste", 1400, 754, "KOLD+ Min profil med feltet Ny Garmin-nøgle udfyldt (sløret). Pil 1 peger på feltet og pil 2 på Gem nøgle."),
  },
];

export const GARMIN_RENEW = img("garmin-renew", 1400, 761, "Siden Personal API Key hos Garmin med en aktiv nøgle og knappen Delete.");

export const CLAUDE_STEPS: GuideStep[] = [
  {
    title: <><a href="/skill" download="SKILL.md">Download skill-filen (SKILL.md)</a></>,
    text: <>Det skal kun gøres én gang, og det skal gøres på en computer.</>,
    image: img("claude-1-download", 1400, 762, "KOLD+ forsiden. En pil peger på linket Download Claude-skill (SKILL.md)."),
  },
  {
    title: <>Åbn Claude og vælg <b>Plugins</b> i menuen til venstre</>,
    image: img("claude-2-plugins", 1400, 761, "Claudes forside. En pil peger på Plugins i menuen til venstre."),
  },
  {
    title: <>Vælg fanen <b>Skills</b></>,
    image: img("claude-3-skills", 1400, 761, "Plugins-siden i Claude. En pil peger på fanen Skills."),
  },
  {
    title: <>Tryk <b>Tilføj → Upload plugin</b></>,
    image: img("claude-4-add", 1400, 761, "Plugins-siden med menuen Tilføj åben. Pil 1 peger på Tilføj og pil 2 på Upload plugin."),
  },
  {
    title: <>Træk SKILL.md ind i feltet (eller vælg den), og tryk <b>Upload</b></>,
    text: <>Skillen hedder &quot;Garmin traeningsanalyse&quot; i listen.</>,
    image: img("claude-5-upload", 1400, 761, "Siden Upload et plugin i Claude. En pil peger på feltet, hvor man trækker filen ind."),
  },
  {
    title: <>Skriv dit mål under <Link href="/profil">Min profil</Link></>,
    text: <>Vælg også, om du kun vil have feedback, eller om du vil have et KOLD+ program.</>,
  },
  {
    title: <>Tryk <b>Generer rapport</b>, svar på hvordan du har det, og indsæt rapporten i en ny Claude-chat</>,
  },
];
