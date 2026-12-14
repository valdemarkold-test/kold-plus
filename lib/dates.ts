/** Datohjælpere. Alle datoer er "YYYY-MM-DD" i lokal (dansk) tid. */
export const TZ = "Europe/Copenhagen";

export function todayIso() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: TZ }).format(new Date());
}
export function addDays(d: string, n: number) {
  return new Date(Date.parse(d + "T12:00:00Z") + n * 86400000).toISOString().slice(0, 10);
}
/** Mandagen i den uge, datoen ligger i. */
export function weekStart(d: string) {
  const dow = (new Date(d + "T12:00:00Z").getUTCDay() + 6) % 7;
  return addDays(d, -dow);
}
/** ISO-ugenummer. */
export function isoWeek(d: string) {
  const t = new Date(d + "T12:00:00Z");
  const dow = (t.getUTCDay() + 6) % 7;
  t.setUTCDate(t.getUTCDate() - dow + 3);
  const firstThu = new Date(Date.UTC(t.getUTCFullYear(), 0, 4));
  return 1 + Math.round(((t.getTime() - firstThu.getTime()) / 86400000 - 3 + ((firstThu.getUTCDay() + 6) % 7)) / 7);
}
export function dayLabel(d: string) {
  return new Intl.DateTimeFormat("da-DK", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(d + "T12:00:00Z"));
}
export function shortDate(d: string) {
  return new Intl.DateTimeFormat("da-DK", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(d + "T12:00:00Z"));
}
export function minutes(s: number | null | undefined) {
  return Math.round((s ?? 0) / 60);
}
export function duration(s: number | null | undefined) {
  const m = Math.round((s ?? 0) / 60);
  return m >= 60 ? `${Math.floor(m / 60)}t ${String(m % 60).padStart(2, "0")}m` : `${m}m`;
}
export function km(m: number | null | undefined, digits = 1) {
  return ((m ?? 0) / 1000).toLocaleString("da-DK", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
