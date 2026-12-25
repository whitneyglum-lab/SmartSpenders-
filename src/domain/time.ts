/** Calendar maths in the device's own time zone. Goes through Date so clock changes don't shift paydays. */

export const DAY_MS = 24 * 60 * 60 * 1000;

export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function startOfDay(at: number): Date {
  const d = new Date(at);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function addDays(at: number, days: number): number {
  const d = new Date(at);
  d.setDate(d.getDate() + days);
  return d.getTime();
}

/** Midnight on the next given weekday, always after today. */
export function nextWeekday(at: number, weekday: number): number {
  const d = startOfDay(at);
  const ahead = (weekday - d.getDay() + 7) % 7 || 7;
  return addDays(d.getTime(), ahead);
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

/** A number of weeks, in whichever unit is easiest to picture. */
export function spell(weeks: number): string {
  const say = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"}`;
  if (weeks <= 26) return say(weeks, "week");
  if (weeks <= 104) return say(Math.round((weeks * 12) / 52), "month");
  return say(Math.round(weeks / 52), "year");
}

/** "today", "yesterday", "5 days ago", then a date. */
export function ago(at: number, now: number): string {
  const days = daysBetween(at, now);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 30) return `${days} days ago`;
  return new Date(at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}
