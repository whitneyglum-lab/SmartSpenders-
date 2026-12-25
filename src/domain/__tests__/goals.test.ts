import { describe, expect, test } from "vitest";
import { addMoney } from "../bank";
import {
  addGoal, approveBonus, approveMatch, boostGoal, closeGoal, editGoal, pickMainGoal, reachGoal, takeBack,
} from "../goals";
import { balances } from "../ledger";
import { bonusDue, goalSaved, mainGoal, matchDue, ownSaved } from "../selectors";
import type { Kid } from "../types";
import { ctx, makeKid } from "./helpers";

const SWITCH = { title: "Switch 2", emoji: "🎮", target: 10_000, category: "thing", visual: "rocket" } as const;

/** A kid with $80 in Spend and one $100 goal. */
function saver(patch: Partial<Kid> = {}) {
  let kid = makeKid({ match: { percent: 25, scope: "all" }, ...patch });
  kid = addMoney(kid, { amount: 8000, label: "Birthday", to: "spend" }, ctx());
  kid = addGoal(kid, SWITCH, ctx());
  return { kid, goalId: kid.goals[0].id };
}

describe("moving money into and out of a goal", () => {
  test("a boost moves money from Spend to the goal", () => {
    const { kid, goalId } = saver();
    const k = boostGoal(kid, { goalId, amount: 3000 }, ctx());
    expect(balances(k)).toMatchObject({ spend: 5000, goals: 3000, total: 8000 });
    expect(goalSaved(k, goalId)).toBe(3000);
  });

  test("can't boost with more than is in Spend", () => {
    const { kid, goalId } = saver();
    expect(() => boostGoal(kid, { goalId, amount: 8001 }, ctx())).toThrow(/only have \$80/);
  });

  test("a boost bigger than the goal needs only takes what it needs", () => {
    const { kid } = saver();
    const small = addGoal(kid, { ...SWITCH, target: 2000 }, ctx());
    const goalId = small.goals[1].id;
    const k = boostGoal(small, { goalId, amount: 5000 }, ctx());
    expect(goalSaved(k, goalId)).toBe(2000);
    expect(balances(k).spend).toBe(6000);
  });

  test("a kid can take back their own savings, but not the match", () => {
    let { kid, goalId } = saver();
    kid = boostGoal(kid, { goalId, amount: 4000 }, ctx());
    kid = approveMatch(kid, { goalId }, ctx());
    expect(goalSaved(kid, goalId)).toBe(5000);
    expect(() => takeBack(kid, { goalId, amount: 4001 }, ctx())).toThrow(/\$40/);
    expect(balances(takeBack(kid, { goalId, amount: 4000 }, ctx())).spend).toBe(8000);
  });
});

describe("parent match", () => {
  test("is a percent of what the kid saved, and clears once approved", () => {
    let { kid, goalId } = saver();
    kid = boostGoal(kid, { goalId, amount: 4000 }, ctx());
    expect(matchDue(kid, goalId)).toBe(1000);
    kid = approveMatch(kid, { goalId }, ctx());
    expect(matchDue(kid, goalId)).toBe(0);
  });

  test("the same dollar can't be matched twice by moving it out and back in", () => {
    let { kid, goalId } = saver();
    kid = boostGoal(kid, { goalId, amount: 4000 }, ctx());
    kid = approveMatch(kid, { goalId }, ctx());
    kid = takeBack(kid, { goalId, amount: 4000 }, ctx());
    kid = boostGoal(kid, { goalId, amount: 4000 }, ctx());
    expect(matchDue(kid, goalId)).toBe(0);
    kid = boostGoal(kid, { goalId, amount: 400 }, ctx());
    expect(matchDue(kid, goalId)).toBe(100);
  });

  test("experiences-only skips things", () => {
    let { kid } = saver({ match: { percent: 50, scope: "experiences" } });
    kid = addGoal(kid, { ...SWITCH, title: "Camp", category: "experience" }, ctx());
    const [thing, camp] = kid.goals;
    kid = boostGoal(kid, { goalId: thing.id, amount: 1000 }, ctx());
    kid = boostGoal(kid, { goalId: camp.id, amount: 1000 }, ctx());
    expect(matchDue(kid, thing.id)).toBe(0);
    expect(matchDue(kid, camp.id)).toBe(500);
  });

  test("match beyond what the goal needs goes to the Vault instead of vanishing", () => {
    let { kid } = saver();
    kid = addGoal(kid, { ...SWITCH, target: 4000 }, ctx());
    const goalId = kid.goals[1].id;
    kid = boostGoal(kid, { goalId, amount: 3500 }, ctx()); // match is 875, goal needs 500
    kid = approveMatch(kid, { goalId }, ctx());
    expect(goalSaved(kid, goalId)).toBe(4000);
    expect(balances(kid).vault).toBe(375);
  });

  test("nothing to approve is an error, not a silent $0", () => {
    const { kid, goalId } = saver();
    expect(() => approveMatch(kid, { goalId }, ctx())).toThrow();
  });
});

test("the halfway bonus is due once, at half the target", () => {
  let { kid, goalId } = saver({ bonus: 700 });
  kid = boostGoal(kid, { goalId, amount: 4999 }, ctx());
  expect(bonusDue(kid, goalId)).toBe(0);
  kid = boostGoal(kid, { goalId, amount: 1 }, ctx());
  expect(bonusDue(kid, goalId)).toBe(700);
  kid = approveBonus(kid, { goalId }, ctx());
  expect(bonusDue(kid, goalId)).toBe(0);
  expect(goalSaved(kid, goalId)).toBe(5700);
});

describe("finishing a goal", () => {
  test("can't be reached early", () => {
    const { kid, goalId } = saver();
    expect(() => reachGoal(kid, { goalId }, ctx())).toThrow();
  });

  test("spends the goal, asks a grown-up to hand it over, and schedules a look back", () => {
    let { kid } = saver();
    kid = addGoal(kid, { ...SWITCH, target: 4000 }, ctx());
    const goalId = kid.goals[1].id;
    kid = boostGoal(kid, { goalId, amount: 4000 }, ctx());
    kid = reachGoal(kid, { goalId }, ctx());
    expect(balances(kid)).toMatchObject({ spend: 4000, goals: 0, total: 4000 });
    expect(kid.goals[1].reachedAt).toBeDefined();
    expect(kid.handoffs).toMatchObject([{ kind: "goal", amount: 4000 }]);
    expect(kid.purchases[0]).toMatchObject({ how: "goal", price: 4000 });
  });

  test("savings above a lowered target come back to Spend", () => {
    let { kid, goalId } = saver();
    kid = boostGoal(kid, { goalId, amount: 6000 }, ctx());
    kid = editGoal(kid, { goalId, patch: { target: 5000 } }, ctx());
    kid = reachGoal(kid, { goalId }, ctx());
    expect(balances(kid)).toMatchObject({ spend: 3000, goals: 0 });
  });
});

test("a match still waiting when the goal is finished isn't lost", () => {
  let { kid } = saver();
  kid = addGoal(kid, { ...SWITCH, target: 4000 }, ctx());
  const goalId = kid.goals[1].id;
  kid = reachGoal(boostGoal(kid, { goalId, amount: 4000 }, ctx()), { goalId }, ctx());
  expect(matchDue(kid, goalId)).toBe(1000);
  expect(balances(approveMatch(kid, { goalId }, ctx())).vault).toBe(1000);
});

test("letting go of a goal returns the kid's savings and sends the match to the Vault", () => {
  let { kid, goalId } = saver();
  kid = boostGoal(kid, { goalId, amount: 4000 }, ctx());
  kid = approveMatch(kid, { goalId }, ctx());
  kid = closeGoal(kid, { goalId }, ctx());
  expect(kid.goals).toHaveLength(0);
  expect(balances(kid)).toEqual({ spend: 8000, give: 0, vault: 1000, goals: 0, total: 9000 });
});

describe("the goal on the board", () => {
  test("is the first one until the kid picks another", () => {
    const { kid } = saver();
    const two = addGoal(kid, { ...SWITCH, title: "Camp" }, ctx());
    expect(mainGoal(two)?.title).toBe("Switch 2");
    expect(mainGoal(pickMainGoal(two, { goalId: two.goals[1].id }, ctx()))?.title).toBe("Camp");
  });
  test("moves on by itself once a goal is reached", () => {
    let { kid } = saver();
    kid = addGoal(kid, { ...SWITCH, title: "Book", target: 1000 }, ctx());
    kid = pickMainGoal(kid, { goalId: kid.goals[1].id }, ctx());
    kid = boostGoal(kid, { goalId: kid.goals[1].id, amount: 1000 }, ctx());
    kid = reachGoal(kid, { goalId: kid.goals[1].id }, ctx());
    expect(mainGoal(kid)?.title).toBe("Switch 2");
  });
  test("can't be a finished one", () => {
    let { kid } = saver();
    kid = addGoal(kid, { ...SWITCH, target: 1000 }, ctx());
    const goalId = kid.goals[1].id;
    kid = reachGoal(boostGoal(kid, { goalId, amount: 1000 }, ctx()), { goalId }, ctx());
    expect(() => pickMainGoal(kid, { goalId }, ctx())).toThrow();
  });
  test("is nothing when there are no goals", () => expect(mainGoal(makeKid())).toBeNull());
});

test("money split into a goal counts as the kid's own, so it earns the match and can be taken back", () => {
  let { kid, goalId } = saver({ split: { goal: 60, spend: 20, give: 10, vault: 10 } });
  kid = addMoney(kid, { amount: 1000, label: "Raked leaves", to: "split" }, ctx());
  expect(ownSaved(kid, goalId)).toBe(600);
  expect(matchDue(kid, goalId)).toBe(150);
  expect(goalSaved(takeBack(kid, { goalId, amount: 600 }, ctx()), goalId)).toBe(0);
});
