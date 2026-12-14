import type { Sport } from "./sport";

export type Activity = {
  activity_id: number;
  start_local: string;
  name: string | null;
  type_key: string | null;
  sport: Sport;
  distance_m: number | null;
  duration_s: number | null;
  moving_s: number | null;
  avg_hr: number | null;
  max_hr: number | null;
  training_load: number | null;
  aerobic_te: number | null;
  anaerobic_te: number | null;
  z1_s: number | null;
  z2_s: number | null;
  z3_s: number | null;
  z4_s: number | null;
  z5_s: number | null;
  elevation_gain: number | null;
  /** Garmins "anstrengelse" efter aktiviteten (1–10), hvis brugeren har udfyldt den. */
  rpe?: number | null;
  /** Garmins "hvordan havde du det" (0, 25, 50, 75, 100). */
  feel?: number | null;
};

export type Checkin = { day: string; score: number; note: string | null };
export const SCORE_LABEL: Record<number, string> = { 1: "Helt flad", 2: "Træt", 3: "Okay", 4: "Frisk", 5: "Super frisk" };
export const FEEL_LABEL: Record<number, string> = { 0: "Meget svag", 25: "Svag", 50: "Normal", 75: "Stærk", 100: "Meget stærk" };
export const feelLabel = (v: number | null | undefined) => (v === null || v === undefined ? null : FEEL_LABEL[Math.round(v / 25) * 25] ?? null);

export type Daily = {
  day: string;
  resting_hr: number | null;
  steps: number | null;
  stress_avg: number | null;
  body_battery_high: number | null;
  body_battery_low: number | null;
  body_battery_wake: number | null;
  sleep_s: number | null;
  sleep_score: number | null;
  hrv_last_night: number | null;
  hrv_weekly_avg: number | null;
  hrv_status: string | null;
  vo2max: number | null;
};

export type Profile = {
  user_id: string;
  email: string | null;
  display_name: string | null;
  program: string | null;
  program_start: string | null;
  goal: string | null;
  status: string;
  status_note: string | null;
  key_set: boolean;
  key_expires_on: string | null;
  last_sync_attempt: string | null;
  last_sync_at: string | null;
  last_sync_ok: boolean | null;
  last_sync_message: string | null;
};

export const STATUS_LABEL: Record<string, string> = {
  normal: "Frisk og klar",
  tired: "Træt / dårligt restitueret",
  busy: "Travl periode (lidt tid)",
  sick: "Syg",
  injured: "Skadet / ondt et sted",
  vacation: "Ferie / ude at rejse",
};
