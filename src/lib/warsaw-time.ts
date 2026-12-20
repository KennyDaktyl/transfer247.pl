// The service runs in Poland, so the date and time a customer types into the
// booking form ALWAYS mean Polish time (Europe/Warsaw), whatever time zone
// their browser is in. The backend (TIME_ZONE="Europe/Warsaw", USE_TZ=True)
// reads an ISO string without an offset ("2026-12-20T10:00:00") as Warsaw
// time — so the form sends exactly that and never goes through
// `new Date(...).toISOString()`, which would read the fields in the
// BROWSER's zone (10:00 picked in London = 11:00 in Warsaw).
//
// Same file in transfer247.pl and dowieziemycie.pl — keep them in step.

export const WARSAW_TZ = "Europe/Warsaw";

/** What the form sends as scheduled_at: Polish wall-clock time, no offset. */
export function warsawScheduledAt(date: string, time: string): string {
  return `${date}T${time}:00`;
}

/** Offset of `tz` from UTC at moment `d`, in milliseconds (Warsaw: +1h / +2h). */
export function zoneOffsetMs(d: Date, tz: string): number {
  // "sv-SE" formats as "YYYY-MM-DD HH:mm:ss" — parseable once a "T" is put in.
  const wall = d.toLocaleString("sv-SE", { timeZone: tz }).replace(" ", "T");
  const asUtc = new Date(`${wall}Z`).getTime();
  return asUtc - Math.floor(d.getTime() / 1000) * 1000;
}

/** The real moment in time of a Polish wall-clock date + time. Display only —
 * the backend still gets warsawScheduledAt(). */
export function warsawLocalToDate(date: string, time: string): Date {
  const asUtc = new Date(`${date}T${time}:00Z`);
  // Second pass: near a DST switch the offset at the first guess can be off by an hour.
  let result = new Date(asUtc.getTime() - zoneOffsetMs(asUtc, WARSAW_TZ));
  result = new Date(asUtc.getTime() - zoneOffsetMs(result, WARSAW_TZ));
  return result;
}

/** Polish date ("YYYY-MM-DD") and time ("HH:mm") of a moment, by default now. */
export function warsawParts(d: Date = new Date()): { date: string; time: string } {
  const [date, clock] = d.toLocaleString("sv-SE", { timeZone: WARSAW_TZ }).split(" ");
  return { date, time: clock.slice(0, 5) };
}

/** True when the clock in `tz` differs from the Polish clock at moment `d`.
 * Compares offsets, not zone names — Europe/Berlin shows the same time. */
export function differsFromWarsaw(tz: string, d: Date = new Date()): boolean {
  return zoneOffsetMs(d, tz) !== zoneOffsetMs(d, WARSAW_TZ);
}

/** "Europe/London" -> "London", "America/New_York" -> "New York". */
export function cityFromTimeZone(tz: string): string {
  return (tz.split("/").pop() ?? tz).replace(/_/g, " ");
}

/** "HH:mm" of moment `d` in `tz`. */
export function formatTimeIn(d: Date, tz: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d);
}

/** "dd.mm" of moment `d` in `tz`. */
export function formatDayIn(d: Date, tz: string): string {
  return new Intl.DateTimeFormat("pl-PL", { timeZone: tz, day: "2-digit", month: "2-digit" }).format(d);
}

/** Calendar date ("YYYY-MM-DD") of moment `d` in `tz`. */
export function dateIn(d: Date, tz: string): string {
  return d.toLocaleString("sv-SE", { timeZone: tz }).split(" ")[0];
}
