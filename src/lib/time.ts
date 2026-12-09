/** Time-zone helpers. All readings are stored in UTC; days are cut in the user's zone. */

export const DEFAULT_TZ = "Asia/Kolkata";

/** Minutes to add to UTC to get local time in `tz` at `at`. */
export function tzOffsetMinutes(tz: string, at = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(at);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return Math.round((asUtc - at.getTime()) / 60000);
}

/** UTC instant of local midnight for the local day containing `at`, shifted by `dayOffset` days. */
export function localDayStart(tz: string, at = new Date(), dayOffset = 0): Date {
  const off = tzOffsetMinutes(tz, at);
  const local = new Date(at.getTime() + off * 60000);
  const midnightLocalAsUtc = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() + dayOffset);
  return new Date(midnightLocalAsUtc - off * 60000);
}

/** Local hour (fractional) of an instant. */
export function localHour(tz: string, at: Date | string): number {
  const d = typeof at === "string" ? new Date(at) : at;
  const off = tzOffsetMinutes(tz, d);
  const local = new Date(d.getTime() + off * 60000);
  return local.getUTCHours() + local.getUTCMinutes() / 60;
}

/** "HH:MM" local time of an instant. */
export function localHHMM(tz: string, at: Date | string): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(
    typeof at === "string" ? new Date(at) : at,
  );
}

export function weekdayLetter(tz: string, at: Date) {
  return new Intl.DateTimeFormat("en-GB", { timeZone: tz, weekday: "narrow" }).format(at);
}

export function shortDay(tz: string, at: Date) {
  return new Intl.DateTimeFormat("en-GB", { timeZone: tz, day: "numeric", month: "short" }).format(at);
}

export function greeting(tz: string) {
  const h = localHour(tz, new Date());
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}
