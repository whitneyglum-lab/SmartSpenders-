/**
 * Calendar maths in the device's own time zone, or in `zone` when there is one: a server is rarely where the family is.
 * Works on the date and the time of day, so clock changes don't shift paydays.
 */

export const DAY_MS = 24 * 60 * 60 * 1000;

export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function startOfDay(at: number): Date {
  const d = new Date(at);
  d.setHours(0, 0, 0, 0);
  return d;
}

/** What a clock on the wall in `zone` says, kept in a Date's UTC fields. */
function wallClock(at: number, zone: string): Date {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" }).formatToParts(at);
  const n = (type: string) => Number(parts.find((p) => p.type === type)!.value);
  return new Date(Date.UTC(n("year"), n("month") - 1, n("day"), n("hour"), n("minute"), n("second")));
}

/** The moment a clock on the wall in `zone` says that. */
function fromWallClock(wall: Date, zone: string): number {
  const ahead = (at: number) => wallClock(at, zone).getTime() - at;
  const guess = wall.getTime() - ahead(wall.getTime());
  return wall.getTime() - ahead(guess);
}

export function addDays(at: number, days: number, zone?: string): number {
  if (zone) {
    const wall = wallClock(at, zone);
    wall.setUTCDate(wall.getUTCDate() + days);
    return fromWallClock(wall, zone);
  }
  const d = new Date(at);
  d.setDate(d.getDate() + days);
  return d.getTime();
}

/** Midnight on the next given weekday, always after today. */
export function nextWeekday(at: number, weekday: number, zone?: string): number {
  const ahead = (today: number) => (weekday - today + 7) % 7 || 7;
  if (zone) {
    const wall = wallClock(at, zone);
    wall.setUTCHours(0, 0, 0, 0);
    wall.setUTCDate(wall.getUTCDate() + ahead(wall.getUTCDay()));
    return fromWallClock(wall, zone);
  }
  const d = startOfDay(at);
  return addDays(d.getTime(), ahead(d.getDay()));
}

export function daysBetween(from: number, to: number): number {
  return Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / DAY_MS);
}

/** Midnight on the Monday of that week. */
export function weekStart(at: number): number {
  const d = startOfDay(at);
  return addDays(d.getTime(), -((d.getDay() + 6) % 7));
}

export function ageNow(kid: { age: number; ageSetAt: number }, now: number): number {
  return kid.age + Math.max(0, Math.floor(daysBetween(kid.ageSetAt, now) / 365.25));
}

/** "today", "yesterday", "5 days ago", then a date. */
export function ago(at: number, now: number): string {
  const days = daysBetween(at, now);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 30) return `${days} days ago`;
  return new Date(at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}
