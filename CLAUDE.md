@AGENTS.md

# KOLD+ (garmin.kold.nu)

Garmin-træningsdashboard til familien. Brugere opretter sig selv, indsætter deres egen Garmin Personal API-nøgle og får data, programmer og rapporter til Claude. Al tekst i appen er dansk.

## Drift

- **Hosting:** Vercel-projektet `garmin-kold` (samme konto som SVAGA), domænet garmin.kold.nu (DNS hos dotserv, CNAME → Vercel).
- **Deploy:** `../svaga/node_modules/.bin/vercel deploy --prod --yes`. Node ligger i `/Users/valdemarkold/.local/node/bin`.
- **Typecheck:** `npx tsc --noEmit`.
- **Lokalt:** `.claude/launch.json` → "garmin" (next dev på port 3010). Hemmeligheder ligger i `.env.local` og i Vercel-env (production).
- **Database:** Supabase-projektet `garmin-kold` (ref `wpwuxljlavojxhlqugyb`). Det er separat fra SVAGA og må ikke slås sammen.
- **Cron (vercel.json):**
  - `/api/cron/daily` kl. 05 UTC: henter data og sender push om udløbende nøgler.
  - `/api/cron/weekly` søndag (to job, 16 og 17 UTC; kun det, der rammer kl. 18 dansk tid, sender): ugepush med km og "x af y pas gennemført".
- **Morgenbesked:** Supabase pg_cron-jobbet `kold-morning` kører hvert kvarter og kalder `/api/cron/morning` via pg_net, men kun når `private.morning_due()` finder nogen. Det kalder med `private.config.morning_secret`, som ruten tjekker med `morning_token_ok`. `morning_claim` markerer `morning_sent_on`. Brugeren vælger `profiles.morning_time` (hele kvarterer 04–12).

## Sikkerhedsmodel (vigtig)

- Der bruges ingen Supabase secret/service-nøgle. Serverskrivninger går gennem SECURITY DEFINER-RPC'er, som er beskyttet af `SYNC_SECRET`, der er gemt i `private.config`:
  - `sync_claim`, `sync_targets`, `sync_ingest`
  - `push_targets`, `push_remove`
  - `week_summary`, `plan_week_status`, `key_expiry_targets`
  - `morning_claim`, `morning_data`, `morning_token_ok`
- `delete_my_account()` kan kun kaldes af `authenticated` og sletter kun `auth.uid()`.
- RPC'erne kan kun kaldes af `anon` og kun med hemmeligheden.
- Garmin-nøgler AES-GCM-krypteres med `GARMIN_ENC_KEY` (`lib/crypto.ts`) og ligger i `private.garmin_keys`.
- Brugerdata beskyttes af RLS (egen `user_id`). `authenticated` må kun opdatere udvalgte kolonner i `profiles` og kun `day` i `plan_sessions`.
- Nye tabeller skal have RLS og `revoke all from anon`. Tjek bagefter med en anonym `curl` mod `/rest/v1/<tabel>`.

## Kode

| Fil | Indhold |
| --- | --- |
| `lib/garmin.ts` | Officielt Personal API: nøgle → token i 24 timer. Token-kaldet må IKKE sende `Accept: application/json`, ellers svarer Garmin 406. |
| `lib/sync.ts` | Henter aktiviteter og daglige data. Garmins intervalkald har grænser (søvn 31 dage, skridt/stress 28), så der hentes i bidder. |
| `lib/report.ts` | Plain-tekst-rapport til Claude. `kind` er "report" eller "program". |
| `lib/skill.ts` | Selve SKILL.md, som downloades fra `/skill`. Den skal matche rapportens format. Kodehegn skrives som `${FENCE}`, fordi teksten er `String.raw`. |
| `lib/plan.ts` | Programblokken: `=== KOLD+ PROGRAM ===`, linjer `dato;sport;titel;min;km;intensitet;note` og `FASE;mandag;fase;fokus`. `parsePlan` læser den, og `matchWeek` sammenligner plan med faktisk træning. |
| `lib/setup.ts` | Svarene fra opsætningsguiden (`profiles.plan_setup`). |
| `lib/fitness.ts` | Fitness/træthed/form (EWMA 42/7 dage af Garmins belastning). |
| `lib/recovery.ts` | Restitutionslampen. |

Sider:
- `app/page.tsx`: forside.
- `app/program`: Program-fanen med træk-og-slip og opsætningsguiden i `/program/opsaet`.
- `app/profil`: Min profil.

Brugeren vælger tilstand i `profiles.plan_mode`:
- `feedback`: brugeren har sin egen træner og får kun feedback.
- `app`: KOLD+ program, som Claude laver og justerer hver uge.

## Test

Test i browseren med en midlertidig `testbruger@example.com`:
1. Opret den med SQL i `auth.users` og en tilfældig adgangskode, og kopiér om nødvendigt den rigtige brugers data.
2. Slet den bagefter, både aktiviteter, daily_metrics, plan_sessions, plan_weeks og auth-brugeren.

Den rigtige brugers egne data må aldrig ændres.
