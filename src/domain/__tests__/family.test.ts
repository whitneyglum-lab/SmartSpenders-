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
    ["a newer version", '{"app":"smartspenders","family":{"version":2,"kids":[]}}'],
  ])("rejects %s with a readable message", (_name, text) => expect(() => readBackup(text)).toThrow(/backup/i));

  test("rejects money that isn't whole cents, which would poison every balance", () => {
    const f = family();
    f.kids[0].ledger = [{ id: "x", at: NOW, kind: "gift", label: "x", emoji: "x", spend: 1.5, give: 0, vault: 0, goal: 0 }];
    expect(() => readBackup(writeBackup(f))).toThrow(/backup/i);
  });
  test("rejects a split that doesn't add up", () => {
    const f = family();
    f.kids[0].split = { spend: 50, give: 50, vault: 50 };
    expect(() => checkFamily(f)).toThrow();
  });
});

describe("forgotten PIN", () => {
  test("clears a day later, so nobody can do it quietly", () => {
    const asked = requestPinReset(family(), NOW);
    expect(tick(asked, ctx(NOW + DAY - 1)).pin).toBe("4821");
    expect(tick(asked, ctx(NOW + DAY))).toMatchObject({ pin: null, pinResetAt: null });
  });
  test("can be cancelled", () => {
    const f = cancelPinReset(requestPinReset(family(), NOW));
    expect(tick(f, ctx(NOW + 2 * DAY)).pin).toBe("4821");
  });
});

test("tick returns the same object when nothing is due, so nothing re-saves", () => {
  const f = family();
  expect(tick(f, ctx())).toBe(f);
});

test("finishing setup saves every choice and the first goal", () => {
  const kid = finishSetup(makeKid({ onboarded: false }), {
    avatar: "🦊", skin: "space", split: { spend: 50, give: 10, vault: 40 },
    goal: { title: "Skateboard", emoji: "🛹", target: 6000, weekly: 300, category: "thing", visual: "rocket" },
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
