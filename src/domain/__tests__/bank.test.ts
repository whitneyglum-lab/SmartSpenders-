import { describe, expect, test } from "vitest";
import { addMoney, correctBalance, feedVault, giveAway, openGift, releaseVault, runPaydays, sendGift, settleHandoff } from "../bank";
import { addGoal, pickMainGoal } from "../goals";
import { balances } from "../ledger";
import { goalSaved } from "../selectors";
import { addDays } from "../time";
import { ctx, makeKid, NOW } from "./helpers";

const goal = { title: "Camp", emoji: "🛹", target: 1500, category: "experience", visual: "tree" } as const;

const SPLIT = { goal: 60, spend: 20, give: 10, vault: 10 };

describe("runPaydays", () => {
  test("does nothing before payday", () => {
    const kid = makeKid();
    expect(runPaydays(kid, ctx())).toBe(kid);
  });

  test("splits weekly money four ways, with the goal's part already in the goal", () => {
    let kid = addGoal(makeKid({ split: SPLIT }), goal, ctx());
    kid = runPaydays(kid, ctx(kid.nextPaydayAt));
    expect(balances(kid)).toEqual({ spend: 200, give: 100, vault: 100, goals: 600, total: 1000 });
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

  test("a full goal passes the rest on to the next goal, then to fun money", () => {
    let kid = addGoal(makeKid({ split: SPLIT }), { ...goal, target: 500 }, ctx());
    kid = addGoal(kid, { ...goal, title: "Book", target: 300 }, ctx());
    kid = runPaydays(kid, ctx(kid.nextPaydayAt));
    expect(kid.goals.map((g) => goalSaved(kid, g.id))).toEqual([500, 100]);
    kid = runPaydays(kid, ctx(kid.nextPaydayAt));
    expect(kid.goals.map((g) => goalSaved(kid, g.id))).toEqual([500, 300]);
    expect(balances(kid).spend).toBe(200 + 200 + 400);
  });

  test("the goal a kid put on the board fills first", () => {
    let kid = addGoal(makeKid({ split: SPLIT }), goal, ctx());
    kid = addGoal(kid, { ...goal, title: "Book" }, ctx());
    kid = pickMainGoal(kid, { goalId: kid.goals[1].id }, ctx());
    kid = runPaydays(kid, ctx(kid.nextPaydayAt));
    expect(kid.goals.map((g) => goalSaved(kid, g.id))).toEqual([0, 600]);
  });

  test("with no goal yet, the goal part is fun money", () => {
    const kid = makeKid({ split: SPLIT });
    expect(balances(runPaydays(kid, ctx(kid.nextPaydayAt)))).toMatchObject({ spend: 800, goals: 0 });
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

describe("gifts", () => {
  const wrapped = (patch = {}) => sendGift(makeKid(patch), { amount: 5000, from: "Grandma", note: "Happy birthday!" }, ctx());

  test("wait to be opened, and don't count as money until then", () => {
    const kid = wrapped();
    expect(kid.gifts).toMatchObject([{ from: "Grandma", amount: 5000, note: "Happy birthday!" }]);
    expect(balances(kid).total).toBe(0);
  });

  test("are all fun money unless the kid decides otherwise", () => {
    let kid = wrapped({ split: SPLIT });
    kid = openGift(kid, { id: kid.gifts[0].id }, ctx());
    expect(balances(kid)).toMatchObject({ spend: 5000, total: 5000 });
    expect(kid.gifts).toHaveLength(0);
  });

  test("can be shared out any way the kid likes", () => {
    let kid = addGoal(wrapped(), goal, ctx());
    kid = openGift(kid, { id: kid.gifts[0].id, goal: 1000, give: 500, vault: 2000 }, ctx());
    expect(balances(kid)).toEqual({ spend: 1500, give: 500, vault: 2000, goals: 1000, total: 5000 });
  });

  test("can't be shared out for more than they are, or overfill a goal", () => {
    const kid = addGoal(wrapped(), goal, ctx());
    const id = kid.gifts[0].id;
    expect(() => openGift(kid, { id, vault: 4000, give: 1001 }, ctx())).toThrow(/\$50/);
    expect(() => openGift(kid, { id, goal: 1501 }, ctx())).toThrow(/\$15/);
    expect(() => openGift(kid, { id, give: -100 }, ctx())).toThrow();
  });

  test("open once", () => {
    const kid = wrapped();
    const id = kid.gifts[0].id;
    expect(() => openGift(openGift(kid, { id }, ctx()), { id }, ctx())).toThrow();
  });

  test("need someone to be from, and an amount", () => {
    expect(() => sendGift(makeKid(), { amount: 500, from: " ", note: "" }, ctx())).toThrow();
    expect(() => sendGift(makeKid(), { amount: 0, from: "Grandma", note: "" }, ctx())).toThrow();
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
