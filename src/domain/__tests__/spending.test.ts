import { describe, expect, test } from "vitest";
import { addMoney } from "../bank";
import { addGoal, approveMatch, boostGoal, closeGoal } from "../goals";
import { balances } from "../ledger";
import { buy, dropWait, reflect, removePurchase, skipIt, sleepOnIt } from "../spending";
import { costOf, dueReflections, goalSaved, insights, matchDue, readyWaits, skippedTotal } from "../selectors";
import type { Kid, Purchase } from "../types";
import { ctx, DAY, makeKid, NOW } from "./helpers";

const SKIN = { title: "Skin pack", emoji: "🎮", price: 1400, kind: "treat" } as const;

function shopper(patch: Partial<Kid> = {}) {
  let kid = addMoney(makeKid(patch), { amount: 5000, label: "x", to: "spend" }, ctx());
  return addGoal(kid, { title: "Camp", emoji: "🛹", target: 20_000, category: "experience", visual: "tree" }, ctx());
}

/** $50 of fun money, $100 saved toward a $200 camp. */
function saving(patch: Partial<Kid> = {}) {
  let kid = addMoney(shopper(patch), { amount: 10_000, label: "x", to: "spend" }, ctx());
  return boostGoal(kid, { goalId: kid.goals[0].id, amount: 10_000 }, ctx());
}
const camp = (kid: Kid) => goalSaved(kid, kid.goals[0].id);

describe("buying with fun money", () => {
  test("takes the price from Fun and leaves the goal alone", () => {
    const kid = buy(saving(), { item: SKIN }, ctx());
    expect(balances(kid).spend).toBe(3600);
    expect(camp(kid)).toBe(10_000);
    expect(kid.purchases[0]).toMatchObject({ title: "Skin pack", how: "now" });
    expect(kid.purchases[0].fromGoal).toBeUndefined();
  });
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

describe("buying with more than there is in Fun", () => {
  const BIG = { ...SKIN, title: "Headphones", price: 8000 };

  test("the rest comes out of the goal, and the purchase remembers how much", () => {
    expect(costOf(saving(), 8000)).toMatchObject({ fun: 5000, goal: 3000, short: 0 });
    const kid = buy(saving(), { item: BIG }, ctx());
    expect(balances(kid)).toMatchObject({ spend: 0, goals: 7000 });
    expect(kid.purchases[0].fromGoal).toEqual({ goalId: kid.goals[0].id, title: "Camp", amount: 3000 });
  });
  test("never touches the match a grown-up added, or goes past what's there", () => {
    let kid = saving({ match: { percent: 50, scope: "all" } });
    kid = approveMatch(kid, { goalId: kid.goals[0].id }, ctx());
    expect(costOf(kid, 15_001)).toMatchObject({ fun: 5000, goal: 10_000, short: 1 });
    expect(() => buy(kid, { item: { ...BIG, price: 15_001 } }, ctx())).toThrow(/\$150/);
    expect(camp(buy(kid, { item: { ...BIG, price: 15_000 } }, ctx()))).toBe(5000);
  });
  test("isn't possible with money that isn't there", () =>
    expect(() => buy(shopper(), { item: { ...SKIN, price: 5001 } }, ctx())).toThrow(/\$50/));
  test("saving it up again doesn't earn the match a second time", () => {
    let kid = saving({ match: { percent: 50, scope: "all" } });
    const goalId = kid.goals[0].id;
    kid = approveMatch(kid, { goalId }, ctx());
    kid = buy(kid, { item: BIG }, ctx());
    kid = addMoney(kid, { amount: 3000, label: "x", to: "spend" }, ctx());
    kid = boostGoal(kid, { goalId, amount: 3000 }, ctx());
    expect(matchDue(kid, goalId)).toBe(0);
  });
  test("removing it puts each part back where it came from", () => {
    let kid = buy(saving(), { item: BIG }, ctx());
    kid = removePurchase(kid, { id: kid.purchases[0].id }, ctx());
    expect(balances(kid)).toMatchObject({ spend: 5000, goals: 10_000 });
  });
  test("removing it after the goal is gone puts everything in Fun", () => {
    let kid = buy(saving(), { item: BIG }, ctx());
    kid = closeGoal(kid, { goalId: kid.goals[0].id }, ctx());
    kid = removePurchase(kid, { id: kid.purchases[0].id }, ctx());
    expect(balances(kid)).toMatchObject({ spend: 15_000, goals: 0 });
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
