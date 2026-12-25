import { describe, expect, test } from "vitest";
import { addMoney, giveAway } from "../bank";
import { boardTrip, closerBy, farm, seeBoard, spaceSize } from "../board";
import { addGoal, boostGoal, takeBack } from "../goals";
import { mainGoal } from "../selectors";
import { buy, removePurchase } from "../spending";
import type { Kid } from "../types";
import { ctx, makeKid, NOW } from "./helpers";

/** $20 saved toward a $60 goal, $5 of fun money. */
function player(patch: Partial<Kid> = {}) {
  let kid = addGoal(makeKid(patch), { title: "Zoo", emoji: "🦁", target: 6000, category: "experience", visual: "tree" }, ctx());
  kid = addMoney(kid, { amount: 2500, label: "x", to: "spend" }, ctx());
  return boostGoal(kid, { goalId: kid.goals[0].id, amount: 2000 }, ctx());
}
const trip = (kid: Kid) => boardTrip(kid, mainGoal(kid)!, NOW);
const TOY = { title: "Toy", emoji: "🧸", price: 1500, kind: "treat" } as const;

describe("how much one space is worth", () => {
  test.each([
    [500, 25],
    [1200, 50],
    [3500, 100],
    [6000, 200],
    [18_000, 500],
    [44_900, 2000],
    [500_000, 20_000],
  ])("a %s cent goal has %s cent spaces", (target, each) => expect(spaceSize(target)).toBe(each));

  test("the path is never too short to be fun or too long to read", () => {
    for (let dollars = 5; dollars <= 100_000; dollars = Math.ceil(dollars * 1.1)) {
      const spaces = (dollars * 100) / spaceSize(dollars * 100);
      expect(spaces).toBeGreaterThan(10);
      expect(spaces).toBeLessThanOrEqual(40);
    }
  });
});

describe("the piece", () => {
  test("starts at the beginning and walks to what's saved", () =>
    expect(trip(player())).toMatchObject({ from: { done: 0, end: 6000 }, to: { done: 2000, end: 6000 }, each: 200 }));

  test("stays put once the trip has been watched", () => {
    const kid = seeBoard(player(), {}, ctx());
    expect(trip(kid).from).toEqual(trip(kid).to);
  });

  test("picks up from where the kid last saw it", () => {
    let kid = seeBoard(player(), {}, ctx());
    kid = boostGoal(kid, { goalId: kid.goals[0].id, amount: 300 }, ctx());
    expect(trip(kid)).toMatchObject({ from: { done: 2000 }, to: { done: 2300 } });
  });

  test("starts over for a different goal", () => {
    let kid = seeBoard(player(), {}, ctx());
    kid = addGoal(kid, { title: "Book", emoji: "📕", target: 1000, category: "thing", visual: "coins" }, ctx());
    expect(boardTrip(kid, kid.goals[1], NOW).from).toEqual({ done: 0, end: 1000 });
  });
});

describe("dipping into goal money", () => {
  test("walks a little one's piece back", () => {
    const kid = buy(seeBoard(player({ age: 7 }), {}, ctx()), { item: TOY }, ctx());
    expect(trip(kid)).toMatchObject({ from: { done: 2000, end: 6000 }, to: { done: 1000, end: 6000 } });
  });

  test("slides the finish farther away for older kids, by the same dollars", () => {
    const kid = buy(seeBoard(player({ age: 11 }), {}, ctx()), { item: TOY }, ctx());
    expect(trip(kid)).toMatchObject({ from: { done: 2000, end: 6000 }, to: { done: 2000, end: 7000 } });
  });

  test("what's left to save is right either way", () => {
    for (const age of [7, 11]) {
      let kid = buy(player({ age }), { item: TOY }, ctx());
      kid = takeBack(kid, { goalId: kid.goals[0].id, amount: 200 }, ctx());
      const { to } = trip(kid);
      expect(to.end - to.done).toBe(6000 - 800);
    }
  });

  test("returning the thing brings the finish back", () => {
    let kid = buy(player({ age: 11 }), { item: TOY }, ctx());
    kid = removePurchase(kid, { id: kid.purchases[0].id }, ctx());
    expect(trip(kid).to).toEqual({ done: 2000, end: 6000 });
  });
});

describe("what landed since the kid last looked", () => {
  const SPLIT = { goal: 60, spend: 20, give: 10, vault: 10 };
  test("counts money that came in, jar by jar", () => {
    let kid = seeBoard(player({ split: SPLIT }), {}, ctx());
    kid = addMoney(kid, { amount: 1000, label: "Raked leaves", to: "split" }, ctx(NOW + 1000));
    expect(boardTrip(kid, mainGoal(kid)!, NOW + 2000).landed).toEqual({ spend: 200, give: 100, vault: 100 });
  });
  test("isn't lowered by what was spent, and doesn't count money moved between jars", () => {
    let kid = seeBoard(player({ split: SPLIT }), {}, ctx());
    kid = addMoney(kid, { amount: 1000, label: "Raked leaves", to: "split" }, ctx(NOW + 1000));
    kid = buy(kid, { item: { ...TOY, price: 100 } }, ctx(NOW + 1500));
    kid = takeBack(kid, { goalId: kid.goals[0].id, amount: 200 }, ctx(NOW + 1600));
    expect(boardTrip(kid, mainGoal(kid)!, NOW + 2000).landed.spend).toBe(200);
  });
  test("is nothing on the very first look, however long the history", () =>
    expect(trip(player()).landed).toEqual({ spend: 0, give: 0, vault: 0 }));
  test("is nothing right after looking", () =>
    expect(trip(seeBoard(player(), {}, ctx())).landed).toEqual({ spend: 0, give: 0, vault: 0 }));
});

describe("the farm", () => {
  const withMoney = (to: "vault" | "give", amount: number) => addMoney(makeKid(), { amount, label: "x", to }, ctx());
  test("trees grow with the Vault, from none to a full orchard", () => {
    const sizes = [0, 100, 2000, 25_000, 200_000, 9_000_000].map((c) => farm(c ? withMoney("vault", c) : makeKid()).trees);
    expect(sizes).toEqual([...sizes].sort((a, b) => a - b));
    expect(sizes[0]).toBe(0);
    expect(sizes[1]).toBeGreaterThan(0);
    expect(sizes[5]).toBe(1);
  });
  test("flowers stay after the money is given away, because the giving still happened", () => {
    const kid = withMoney("give", 500);
    expect(farm(giveAway(kid, { amount: 500, cause: { title: "Shelter", emoji: "🐾" } }, ctx())).flowers).toBe(farm(kid).flowers);
  });
});

describe("how much closer a challenge gets you", () => {
  const kid = player({ split: { goal: 60, spend: 20, give: 10, vault: 10 } }); // $20 of $60, $2 a space
  test("is the goal's share of the pay, in dollars and whole spaces", () =>
    expect(closerBy(kid, 1000, NOW)).toEqual({ cents: 600, spaces: 3, goal: mainGoal(kid) }));
  test("counts the finish, even when the last space is a short one", () =>
    expect(closerBy(kid, 10_000, NOW)).toMatchObject({ cents: 4000, spaces: 20 }));
  test("says nothing without a goal, or when goals get no share", () => {
    expect(closerBy(makeKid({ split: { goal: 60, spend: 40, give: 0, vault: 0 } }), 1000, NOW)).toBeNull();
    expect(closerBy(player(), 1000, NOW)).toBeNull();
  });
});

test("with no goal there's nothing to remember", () => {
  const kid = makeKid();
  expect(seeBoard(kid, {}, ctx())).toBe(kid);
});
