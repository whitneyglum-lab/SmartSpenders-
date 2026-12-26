import { describe, expect, test } from "vitest";
import { cancelPinReset, checkFamily, finishSetup, readBackup, requestPinReset, writeBackup } from "../family";
import { newFamily, sampleFamily } from "../family";
import { balances } from "../ledger";
import { dueReflections, inbox, weekStreak } from "../selectors";
import { tick } from "../family";
import { ctx, DAY, makeKid, NOW } from "./helpers";

const family = () => ({ ...newFamily({ parentName: "Sam", pin: "4821" }, ctx()), kids: [makeKid()] });

describe("backup", () => {
  test("restores everything except the PIN", () => {
    const f = family();
    expect(readBackup(writeBackup(f))).toEqual({ ...f, pin: null });
  });
  test("never contains the PIN", () => expect(writeBackup(family())).not.toContain("4821"));

  test.each([
    ["not json", "hello"],
    ["another app's file", '{"foo":1}'],
    ["a newer version", '{"app":"smartspenders","family":{"version":3,"kids":[]}}'],
  ])("rejects %s with a readable message", (_name, text) => expect(() => readBackup(text)).toThrow(/backup/i));

  test("rejects money that isn't whole cents, which would poison every balance", () => {
    const f = family();
    f.kids[0].ledger = [{ id: "x", at: NOW, kind: "gift", label: "x", emoji: "x", spend: 1.5, give: 0, vault: 0, goal: 0 }];
    expect(() => readBackup(writeBackup(f))).toThrow(/backup/i);
  });
  test("rejects a split that doesn't add up", () => {
    const f = family();
    f.kids[0].split = { goal: 0, spend: 50, give: 50, vault: 50 };
    expect(() => checkFamily(f)).toThrow();
  });
});

describe("families from before goals had their own share", () => {
  /** What version 1 of the app saved. */
  const old = (patch = {}) => {
    const { gifts, vaultMatch, mainGoalId, seen, view, ...kid } = makeKid({ weekly: 1000 });
    return {
      ...family(), version: 1,
      kids: [{
        ...kid,
        split: { spend: 60, give: 10, vault: 30 },
        goals: [
          { id: "g1", title: "Camp", emoji: "🛹", target: 9000, weekly: 250, category: "experience", visual: "tree", createdAt: NOW, matchedUpTo: 0, bonusPaid: false },
          { id: "g2", title: "Done", emoji: "🎮", target: 100, weekly: 900, category: "thing", visual: "tree", createdAt: NOW, reachedAt: NOW, matchedUpTo: 0, bonusPaid: false },
        ],
        purchases: [{ id: "p1", at: NOW, title: "Slime", emoji: "🫧", price: 500, kind: "treat", how: "now", reflectAt: NOW, delayDays: 14, delayedGoal: "Camp" }],
        ...patch,
      }],
    };
  };

  test("open, with each goal's weekly plan turned into a goal share taken from Spend", () => {
    const kid = checkFamily(old()).kids[0];
    expect(kid.split).toEqual({ goal: 25, spend: 35, give: 10, vault: 30 });
    expect(kid).toMatchObject({ gifts: [], mainGoalId: null, vaultMatch: { percent: 0, cap: 0, upTo: 0 } });
    expect(kid.goals[0]).not.toHaveProperty("weekly");
    expect(kid.purchases[0]).not.toHaveProperty("delayDays");
  });
  test("keep the split they chose when no goal had a plan", () =>
    expect(checkFamily(old({ goals: [] })).kids[0].split).toEqual({ goal: 0, spend: 60, give: 10, vault: 30 }));
  test("a plan bigger than Spend takes all of Spend and no more", () =>
    expect(checkFamily(old({ weekly: 100 })).kids[0].split).toEqual({ goal: 60, spend: 0, give: 10, vault: 30 }));
  test("their backups still open", () => {
    const f = readBackup(JSON.stringify({ app: "smartspenders", family: old() }));
    expect(f).toMatchObject({ version: 2, kids: [{ name: "Jules" }] });
  });
  test("a damaged one is still refused", () => expect(() => checkFamily(old({ ledger: null }))).toThrow());
});

describe("forgotten PIN", () => {
  test("clears a day later, so nobody can do it quietly", () => {
    const asked = requestPinReset(family(), {}, ctx(NOW));
    expect(tick(asked, ctx(NOW + DAY - 1)).pin).toBe("4821");
    expect(tick(asked, ctx(NOW + DAY))).toMatchObject({ pin: null, pinResetAt: null });
  });
  test("can be cancelled", () => {
    const f = cancelPinReset(requestPinReset(family(), {}, ctx(NOW)));
    expect(tick(f, ctx(NOW + 2 * DAY)).pin).toBe("4821");
  });
});

test("tick returns the same object when nothing is due, so nothing re-saves", () => {
  const f = family();
  expect(tick(f, ctx())).toBe(f);
});

test("finishing setup saves every choice and the first goal", () => {
  const kid = finishSetup(makeKid({ onboarded: false }), {
    avatar: "🦊", skin: "space", split: { goal: 40, spend: 10, give: 10, vault: 40 },
    goal: { title: "Skateboard", emoji: "🛹", target: 6000, category: "thing", visual: "rocket" },
    cause: { title: "Animal shelter", emoji: "🐾" }, dream: { title: "Used car", emoji: "🚗", age: 17 },
  }, ctx());
  expect(kid).toMatchObject({ onboarded: true, avatar: "🦊", dream: { age: 17 }, split: { vault: 40 } });
  expect(kid.goals).toHaveLength(1);
});

describe("sample family", () => {
  const f = sampleFamily(NOW);
  test.each(f.kids.map((k) => [k.name, k] as const))("%s's history is in order", (_n, kid) => {
    const times = kid.ledger.map((e) => e.at);
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });
  test("is valid and has a kid in each age tier", () => {
    expect(() => checkFamily(f)).not.toThrow();
    expect(f.kids.map((k) => k.name)).toEqual(["Ada", "Jules", "Rio"]);
  });
  test.each(f.kids.map((k) => [k.name, k] as const))("%s has money, a streak, something to look back on and something waiting", (_n, kid) => {
    const b = balances(kid);
    expect(Math.min(b.spend, b.give, b.vault, b.goals)).toBeGreaterThan(0);
    expect(weekStreak(kid, NOW)).toBeGreaterThan(1);
    expect(dueReflections(kid, NOW).length).toBeGreaterThan(0);
    expect(inbox(kid).length).toBeGreaterThan(0);
    expect(kid.nextPaydayAt).toBeGreaterThan(NOW);
  });
});

describe("paydays on two devices", () => {
  test("come out exactly the same, so neither one counts twice", () => {
    const f = family();
    const later = NOW + 20 * DAY;
    expect(tick(f, ctx(later))).toEqual(tick(f, ctx(later)));
    const ids = tick(f, ctx(later)).kids[0].ledger.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
