/**
 * Event time handling, in one place.
 *
 * Two bugs came from scattering this logic:
 *
 *  1. `<input type="datetime-local">` submits `2026-12-06T19:30` with no zone.
 *     `new Date(...)` reads that as *server local time*, so on a UTC Debian box
 *     19:30 Beijing became 19:30 UTC — eight hours late.
 *  2. Rendering used `date.getMonth()` (server timezone) for the date and
 *     `Intl` with `Asia/Shanghai` for the clock, so events between 00:00 and
 *     07:59 Beijing showed the previous day and weekday.
 *
 * Rule: everything the club schedules is in Asia/Shanghai. Parse bare
 * datetime-local input as +08:00, and format entirely through Intl with the
 * club timezone — never mix local getters with a TZ-formatted clock.
 */

export const CLUB_TZ = "Asia/Shanghai";
/** The club's offset. Fixed because China has observed no DST since 1991. */
const CLUB_OFFSET = "+08:00";

// Accept only the form's local representation or an ISO timestamp with zone.
// Date.parse alone silently rolls February 31 into March on V8.
const EVENT_TIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})?$/;

export function parseEventTime(value: string): Date | null {
  const raw = value.trim();
  const parts = EVENT_TIME.exec(raw);
  if (!parts) return null;
  const [, year, month, day, hour, minute, second, zone] = parts;
  const y = Number(year), m = Number(month), d = Number(day);
  const leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
  const monthDays = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (m < 1 || m > 12 || d < 1 || d > monthDays[m - 1] ||
      Number(hour) > 23 || Number(minute) > 59 || Number(second ?? 0) > 59) return null;
  const date = new Date(zone ? raw : raw + CLUB_OFFSET);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Validate the time range before the event can enter storage. */
export function parseEventWindow(start: string, end?: string) {
  const startsAt = parseEventTime(start);
  if (!startsAt) throw new Error("开始时间格式不对");
  const endsAt = end ? parseEventTime(end) : null;
  if (end && !endsAt) throw new Error("结束时间格式不对");
  if (endsAt && endsAt <= startsAt) throw new Error("结束时间必须晚于开始时间");
  return { startsAt, endsAt };
}

/** Converts a Date into the `datetime-local` value shown in the form. */
export function toLocalInput(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: CLUB_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "00";
  // en-CA with hour12:false can emit "24" for midnight; clamp it.
  const hour = get("hour") === "24" ? "00" : get("hour");
  return `${get("year")}-${get("month")}-${get("day")}T${hour}:${get("minute")}`;
}

/**
 * One formatted string for cards and lists: `12 月 10 日 周四 19:30`.
 * Every part comes from the same Intl call, so date, weekday and clock cannot
 * disagree about which day it is.
 */
export function formatEventTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "时间待定";
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: CLUB_TZ,
    month: "numeric",
    day: "numeric",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

/** Short form for dense rows: `12/10 周四 19:30`. */
export function formatEventShort(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "待定";
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: CLUB_TZ,
    month: "numeric",
    day: "numeric",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

/** Whole days from now until the event, in club time. Negative when past. */
export function daysUntil(iso: string, now = Date.now()): number {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 0;
  return Math.round((date.getTime() - now) / 86_400_000);
}
