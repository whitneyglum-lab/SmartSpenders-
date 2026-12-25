import { describe, expect, test } from "vitest";
import { addMoney, correctBalance, feedVault, giveAway, releaseVault, runPaydays, settleHandoff } from "../bank";
import { addGoal } from "../goals";
import { balances } from "../ledger";
import { goalSaved } from "../selectors";
import { addDays } from "../time";
import { ctx, makeKid, NOW } from "./helpers";

const goal = { title: "Camp", emoji: "🛹", target: 1500, weekly: 400, category: "experience", visual: "tree" } as const;

describe("runPaydays", () => {
  test("does nothing before payday", () => {
    const kid = makeKid();
    expect(runPaydays(kid, ctx())).toBe(kid);
  });

  test("splits weekly money and moves each goal's plan out of Spend", () => {
    let kid = addGoal(makeKid(), goal, ctx());
    kid = runPaydays(kid, ctx(kid.nextPaydayAt));
    expect(balances(kid)).toEqual({ spend: 200, give: 100, vault: 300, goals: 400, total: 1000 });
    expect(kid.news[0].title).toMatch(/payday/i);
  });

  test("catches up on every payday missed while the app was closed", () => {
    const kid = makeKid();
    const later = runPaydays(kid, ctx(addDays(kid.nextPaydayAt, 14)));
    expect(balances(later).total).toBe(3000);
    expect(later.nextPaydayAt).toBe(addDays(kid.nextPaydayAt, 21));
    expect(later.news).toHaveLength(1);
  });

  test("running twice on the same day pays once", () => {
    const kid = makeKid();
    const once = runPaydays(kid, ctx(kid.nextPaydayAt));
    expect(runPaydays(once, ctx(kid.nextPaydayAt + 1000))).toBe(once);
  });

  test("a goal plan never overdraws Spend or overfills the goal", () => {
    let kid = addGoal(makeKid(), { ...goal, weekly: 5000 }, ctx());
    kid = runPaydays(kid, ctx(kid.nextPaydayAt));
    expect(balances(kid)).toMatchObject({ spend: 0, goals: 600 });
    kid = runPaydays(kid, ctx(addDays(kid.nextPaydayAt, 14)));
    expect(goalSaved(kid, kid.goals[0].id)).toBe(1500);
    expect(balances(kid).spend).toBe(900);
  });

  test("small balances still grow, because fractions of a cent carry over", () => {
    let kid = makeKid({ weekly: 0, vaultRate: 5 });
    kid = addMoney(kid, { amount: 200, label: "Start", to: "vault" }, ctx());
    kid = runPaydays(kid, ctx(addDays(kid.nextPaydayAt, 7 * 51)));
    expect(balances(kid).vault).toBe(210);
  });

  test("a clock set decades ahead pays at most a year, and starts fresh from there", () => {
    const kid = makeKid({ vaultRate: 0 });
    const far = new Date(2060, 0, 1).getTime();
    const after = runPaydays(kid, ctx(far));
    expect(balances(after).total).toBe(52 * 1000);
    expect(after.nextPaydayAt).toBeGreaterThan(far);
  });

  test("stays quiet when no money moved", () => {
    const kid = makeKid({ weekly: 0 });
    const after = runPaydays(kid, ctx(kid.nextPaydayAt));
    expect(after.news).toHaveLength(0);
    expect(after.ledger).toHaveLength(0);
  });
});

describe("adding and correcting money", () => {
  test("a gift can follow the split or go to one place", () => {
    expect(balances(addMoney(makeKid(), { amount: 1000, label: "Grandma", to: "split" }, ctx()))).toMatchObject({
      spend: 600, give: 100, vault: 300,
    });
    expect(balances(addMoney(makeKid(), { amount: 1000, label: "Grandma", to: "vault" }, ctx())).vault).toBe(1000);
  });

  test("a correction can lower a balance but not below zero", () => {
    const kid = addMoney(makeKid(), { amount: 1000, label: "x", to: "spend" }, ctx());
    expect(balances(correctBalance(kid, { bucket: "spend", amount: -400, label: "Oops" }, ctx())).spend).toBe(600);
    expect(() => correctBalance(kid, { bucket: "spend", amount: -1001, label: "Oops" }, ctx())).toThrow();
  });
});

test("giving leaves the Give jar and waits for a grown-up to send it", () => {
  let kid = addMoney(makeKid({ cause: { title: "Animal shelter", emoji: "🐾" } }), { amount: 500, label: "x", to: "give" }, ctx());
  expect(() => giveAway(kid, { amount: 501, cause: kid.cause! }, ctx())).toThrow();
  kid = giveAway(kid, { amount: 500, cause: kid.cause! }, ctx());
  expect(balances(kid).give).toBe(0);
  expect(kid.handoffs[0]).toMatchObject({ kind: "give", amount: 500, label: "Animal shelter" });
  kid = settleHandoff(kid, { id: kid.handoffs[0].id }, ctx());
  expect(kid.handoffs[0].settledAt).toBe(NOW);
  expect(kid.news[0].from).toBe("parent");
});

test("the Vault takes money from Spend any time, and only releases what it has", () => {
  let kid = addMoney(makeKid(), { amount: 1000, label: "x", to: "spend" }, ctx());
  kid = feedVault(kid, { amount: 700 }, ctx());
  expect(balances(kid)).toMatchObject({ spend: 300, vault: 700 });
  expect(() => releaseVault(kid, { amount: 701 }, ctx())).toThrow();
  expect(balances(releaseVault(kid, { amount: 700 }, ctx()))).toMatchObject({ spend: 1000, vault: 0 });
});

test.each([0, -100, 1.5, NaN])("refuses to move %s", (amount) => {
  const kid = addMoney(makeKid(), { amount: 1000, label: "x", to: "spend" }, ctx());
  expect(() => addMoney(kid, { amount, label: "x", to: "spend" }, ctx())).toThrow();
  expect(() => feedVault(kid, { amount }, ctx())).toThrow();
});
