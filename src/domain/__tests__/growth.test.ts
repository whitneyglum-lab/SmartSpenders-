import { describe, expect, test } from "vitest";
import { futureValue, growthSeries, projectVault } from "../growth";

describe("projectVault", () => {
  test("with no growth it is simply everything put in", () =>
    expect(projectVault({ start: 1000, weekly: 100, years: 2, rate: 0 })).toBe(1000 + 100 * 104));

  test("zero years is today's balance", () =>
    expect(projectVault({ start: 1000, weekly: 100, years: 0, rate: 7 })).toBe(1000));

  test("grows a lump sum at the yearly rate, compounding weekly", () => {
    const v = projectVault({ start: 10_000, weekly: 0, years: 10, rate: 7 });
    expect(v).toBe(Math.round(10_000 * Math.pow(1 + 0.07 / 52, 520)));
  });
});

test("futureValue shows what one skipped purchase could become", () => {
  expect(futureValue(10_000, 0, 7)).toBe(10_000);
  expect(futureValue(10_000, 40, 7)).toBeGreaterThan(140_000);
});

test("growthSeries runs from today to the last year, with put-in and total per year", () => {
  const s = growthSeries({ start: 5000, weekly: 200, years: 3, rate: 5 });
  expect(s.map((p) => p.year)).toEqual([0, 1, 2, 3]);
  expect(s[0]).toEqual({ year: 0, putIn: 5000, total: 5000 });
  expect(s[3].putIn).toBe(5000 + 200 * 52 * 3);
  expect(s[3].total).toBeGreaterThan(s[3].putIn);
});
