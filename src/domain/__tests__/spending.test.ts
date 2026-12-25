import { describe, expect, test } from "vitest";
import { addMoney } from "../bank";
import { addGoal } from "../goals";
import { balances } from "../ledger";
import { buy, dropWait, reflect, removePurchase, skipIt, sleepOnIt } from "../spending";
import { delayFor, dueReflections, insights, readyWaits, skippedTotal } from "../selectors";
import type { Kid, Purchase } from "../types";
import { ctx, DAY, makeKid, NOW } from "./helpers";

const SKIN = { title: "Skin pack", emoji: "🎮", price: 1400, kind: "treat" } as const;

function shopper(patch: Partial<Kid> = {}) {
  let kid = addMoney(makeKid(patch), { amount: 5000, label: "x", to: "spend" }, ctx());
  return addGoal(kid, { title: "Camp", emoji: "🛹", target: 20_000, weekly: 700, category: "experience", visual: "tree" }, ctx());
}

describe("delayFor", () => {
  test("turns a price into days of saving for the closest goal", () =>
    expect(delayFor(shopper(), 1400)).toMatchObject({ days: 14, goal: { title: "Camp" } }));
  test("rounds part days up", () => expect(delayFor(shopper(), 101)?.days).toBe(2));
  test("has nothing to say without a goal that has a weekly plan", () => expect(delayFor(makeKid(), 1400)).toBeNull());
  test("measures against the goal that will finish first", () => {
    const kid = addGoal(shopper(), { title: "Book", emoji: "📕", target: 1000, weekly: 500, category: "thing", visual: "coins" }, ctx());
    expect(delayFor(kid, 1000)?.goal.title).toBe("Book");
  });
});

describe("buying", () => {
  test("takes the price from Spend and remembers what it delayed", () => {
    const kid = buy(shopper(), { item: SKIN }, ctx());
    expect(balances(kid).spend).toBe(3600);
    expect(kid.purchases[0]).toMatchObject({ title: "Skin pack", how: "now", delayDays: 14, delayedGoal: "Camp" });
  });
  test("isn't possible with money that isn't there", () =>
    expect(() => buy(shopper(), { item: { ...SKIN, price: 5001 } }, ctx())).toThrow(/\$50/));
  test("removing it puts the money back", () => {
    const kid = buy(shopper(), { item: SKIN }, ctx());
    const undone = removePurchase(kid, { id: kid.purchases[0].id }, ctx());
    expect(undone.purchases).toHaveLength(0);
    expect(balances(undone).spend).toBe(5000);
  });
  test("a finished goal can't be removed for cash", () => {
    const p = { id: "p", how: "goal" } as Purchase;
    expect(() => removePurchase(makeKid({ purchases: [p] }), { id: "p" }, ctx())).toThrow();
  });
});

describe("sleeping on it", () => {
  test("comes back a day later, not before", () => {
    const kid = sleepOnIt(shopper(), { item: SKIN }, ctx());
    expect(balances(kid).spend).toBe(5000);
    expect(readyWaits(kid, NOW + DAY - 1)).toHaveLength(0);
    expect(readyWaits(kid, NOW + DAY)).toHaveLength(1);
  });
  test("buying after waiting is remembered as a decision, and clears the wait", () => {
    let kid = sleepOnIt(shopper(), { item: SKIN }, ctx());
    kid = buy(kid, { item: SKIN, waitId: kid.waits[0].id }, ctx(NOW + DAY));
    expect(kid.waits).toHaveLength(0);
    expect(kid.purchases[0].how).toBe("waited");
  });
  test("can be dropped", () => {
    const kid = sleepOnIt(shopper(), { item: SKIN }, ctx());
    expect(dropWait(kid, { id: kid.waits[0].id }).waits).toHaveLength(0);
  });
});

test("skipping counts what was kept and clears a wait, without touching balances", () => {
  let kid = sleepOnIt(shopper(), { item: SKIN }, ctx());
  kid = skipIt(kid, { item: SKIN, waitId: kid.waits[0].id }, ctx());
  expect(kid.waits).toHaveLength(0);
  expect(skippedTotal(kid)).toBe(1400);
  expect(balances(kid).spend).toBe(5000);
});

describe("looking back", () => {
  test("littles are asked after 3 days, everyone else after a week", () => {
    const little = buy(shopper({ age: 7 }), { item: SKIN }, ctx());
    const tween = buy(shopper({ age: 11 }), { item: SKIN }, ctx());
    expect(dueReflections(little, NOW + 3 * DAY)).toHaveLength(1);
    expect(dueReflections(tween, NOW + 3 * DAY)).toHaveLength(0);
    expect(dueReflections(tween, NOW + 7 * DAY)).toHaveLength(1);
  });
  test("answering clears it", () => {
    let kid = buy(shopper(), { item: SKIN }, ctx());
    kid = reflect(kid, { id: kid.purchases[0].id, happiness: 2, again: false, worthIt: false, note: " meh " }, ctx(NOW + 7 * DAY));
    expect(dueReflections(kid, NOW + 8 * DAY)).toHaveLength(0);
    expect(kid.purchases[0].reflection).toMatchObject({ happiness: 2, note: "meh" });
  });
});

describe("insights", () => {
  const seen = (kind: Purchase["kind"], how: Purchase["how"], happiness: 1 | 2 | 3 | 4 | 5) =>
    ({ id: `${Math.random()}`, kind, how, price: 1000, reflection: { happiness, again: happiness > 3 } }) as Purchase;

  test("stay quiet until there is enough to compare", () =>
    expect(insights(makeKid({ purchases: [seen("treat", "now", 1), seen("experience", "now", 5)] }))).toEqual([]));

  test("notice when experiences last longer than things", () => {
    const purchases = [seen("treat", "now", 1), seen("thing", "now", 2), seen("experience", "now", 5), seen("experience", "now", 4)];
    expect(insights(makeKid({ purchases })).map((i) => i.id)).toContain("experiences");
  });

  test("notice when waiting pays off", () => {
    const purchases = [seen("thing", "now", 1), seen("thing", "now", 2), seen("thing", "waited", 5), seen("thing", "goal", 4)];
    expect(insights(makeKid({ purchases })).map((i) => i.id)).toContain("waiting");
  });

  test("don't claim a pattern that isn't there", () => {
    const purchases = [seen("treat", "now", 5), seen("thing", "now", 5), seen("experience", "waited", 2), seen("experience", "waited", 2)];
    expect(insights(makeKid({ purchases })).map((i) => i.id)).not.toContain("experiences");
  });
});
