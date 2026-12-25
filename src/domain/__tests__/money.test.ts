import { describe, expect, test } from "vitest";
import { fmt, fmtShort, parseMoney, perDollar, splitCents } from "../money";

describe("fmt", () => {
  test("hides cents on whole dollars and shows both digits otherwise", () => {
    expect(fmt(1200)).toBe("$12");
    expect(fmt(1250)).toBe("$12.50");
    expect(fmt(5)).toBe("$0.05");
  });
  test("groups thousands", () => expect(fmt(123456789)).toBe("$1,234,567.89"));
  test("puts the minus sign before the dollar sign", () => expect(fmt(-350)).toBe("-$3.50"));
});

describe("fmtShort", () => {
  test("compacts thousands and millions, whole dollars below that", () => {
    expect(fmtShort(94_960)).toBe("$950");
    expect(fmtShort(1_250_000)).toBe("$12.5k");
    expect(fmtShort(230_000_000)).toBe("$2.3M");
  });
  test("rolls over to millions rather than showing 1000.0k", () =>
    expect(fmtShort(99_999_900)).toBe("$1M"));
  test("drops a pointless .0", () => expect(fmtShort(1_000_000)).toBe("$10k"));
});

describe("parseMoney", () => {
  test.each([
    ["12", 1200],
    ["12.5", 1250],
    ["$1,234.50", 123450],
    [".75", 75],
    [" 3 ", 300],
    ["0", 0],
  ])("reads %s", (text, cents) => expect(parseMoney(text)).toBe(cents));

  test.each(["", "abc", "-5", "1.234", "1.2.3", "1e5", "99999999"])("rejects %s", (text) =>
    expect(parseMoney(text)).toBeNull()
  );

  test("does not lose a cent to floating point", () => expect(parseMoney("1.15")).toBe(115));
});

describe("splitCents", () => {
  test("splits by percent", () =>
    expect(splitCents(1000, { goal: 60, spend: 20, give: 10, vault: 10 })).toEqual({ goal: 600, spend: 200, give: 100, vault: 100 }));

  test("never creates or loses a cent", () => {
    const split = { goal: 33, spend: 20, give: 5, vault: 42 };
    for (let cents = 0; cents <= 300; cents++) {
      const s = splitCents(cents, split);
      expect(s.goal + s.spend + s.give + s.vault).toBe(cents);
      expect(Math.min(s.goal, s.spend, s.give, s.vault)).toBeGreaterThanOrEqual(0);
    }
  });
});

test("a match reads as cents until it's a whole dollar or more", () =>
  expect([25, 100, 150, 200].map(perDollar)).toEqual(["25¢", "$1", "$1.50", "$2"]));
