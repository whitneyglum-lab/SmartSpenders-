import { describe, expect, test } from "vitest";
import { addDays, ageNow, daysBetween, nextWeekday, weekStart } from "../time";
import { DAY, NOW } from "./helpers";

const local = (y: number, m: number, d: number, h = 0) => new Date(y, m, d, h).getTime();

describe("nextWeekday", () => {
  test("finds the coming Saturday at midnight", () =>
    expect(nextWeekday(NOW, 6)).toBe(local(2026, 0, 10)));
  test("on the day itself, goes to next week", () =>
    expect(nextWeekday(local(2026, 0, 10, 9), 6)).toBe(local(2026, 0, 17)));
});

test("addDays lands on the same local hour across a clock change", () => {
  // 8 March 2026 is the US change; elsewhere this is an ordinary week.
  expect(addDays(local(2026, 2, 7), 7)).toBe(local(2026, 2, 14));
});

test("daysBetween counts calendar days, not 24-hour blocks", () => {
  expect(daysBetween(local(2026, 0, 7, 23), local(2026, 0, 8, 1))).toBe(1);
  expect(daysBetween(local(2026, 0, 7, 1), local(2026, 0, 7, 23))).toBe(0);
});

test("weekStart is Monday, so a weekend belongs to the week before it", () => {
  expect(weekStart(NOW)).toBe(local(2026, 0, 5));
  expect(weekStart(local(2026, 0, 11, 20))).toBe(local(2026, 0, 5));
});

test("ageNow has a birthday every year", () => {
  const kid = { age: 8, ageSetAt: NOW };
  expect(ageNow(kid, NOW + 364 * DAY)).toBe(8);
  expect(ageNow(kid, NOW + 366 * DAY)).toBe(9);
});

describe("in the family's own time zone, wherever the server is", () => {
  const zone = "America/Los_Angeles";
  const at = (iso: string) => new Date(iso).getTime();
  const iso = (ms: number) => new Date(ms).toISOString();

  test("Friday evening in California is not Saturday yet", () =>
    // 6pm Friday there, already 2am Saturday in London.
    expect(iso(nextWeekday(at("2026-01-10T02:00:00Z"), 6, zone))).toBe("2026-01-10T08:00:00.000Z"));
  test("a week later is the same time of day when the clocks go forward", () =>
    expect(iso(addDays(at("2026-03-07T08:00:00Z"), 7, zone))).toBe("2026-03-14T07:00:00.000Z"));
  test("and when they go back", () =>
    expect(iso(addDays(at("2026-10-31T07:00:00Z"), 7, zone))).toBe("2026-11-07T08:00:00.000Z"));
  test("across the end of a month and year", () =>
    expect(iso(addDays(at("2026-12-28T08:00:00Z"), 7, zone))).toBe("2027-01-04T08:00:00.000Z"));
  test("agrees with the device's own zone", () => {
    const here = Intl.DateTimeFormat().resolvedOptions().timeZone;
    expect(nextWeekday(NOW, 6, here)).toBe(nextWeekday(NOW, 6));
    expect(addDays(NOW, 90, here)).toBe(addDays(NOW, 90));
  });
});
