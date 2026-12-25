import { describe, expect, test } from "vitest";
import { addMoney, correctBalance, feedVault, openGift, releaseVault, runPaydays, sendGift } from "../bank";
import { growthGuess } from "../growth";
import { updateKid } from "../kid";
import { balances } from "../ledger";
import { vaultChallenges, vaultMatched } from "../selectors";
import type { Kid } from "../types";
import { addDays } from "../time";
import { ctx, DAY, makeKid, NOW } from "./helpers";

/** $500 of fun money, and a grown-up who matches half of what goes in the Vault, up to $100. */
function matched(patch: Partial<Kid> = {}) {
  const kid = addMoney(makeKid(patch), { amount: 50_000, label: "x", to: "spend" }, ctx());
  return updateKid(kid, { vaultMatch: { percent: 50, cap: 10_000 } }, ctx());
}

describe("a grown-up's match on long-term savings", () => {
  test("lands with the savings, and shows as its own line", () => {
    const kid = feedVault(matched(), { amount: 2000 }, ctx());
    expect(balances(kid).vault).toBe(3000);
    expect(vaultMatched(kid)).toBe(1000);
    expect(kid.ledger[kid.ledger.length - 1]).toMatchObject({ kind: "vault_match", vault: 1000 });
  });

  test("covers the Vault's share of weekly money and gifts the kid chose to save", () => {
    let kid = matched();
    kid = runPaydays(kid, ctx(kid.nextPaydayAt)); // $3 to the Vault
    expect(vaultMatched(kid)).toBe(150);
    kid = sendGift(kid, { amount: 5000, from: "Grandma", note: "" }, ctx());
    kid = openGift(kid, { id: kid.gifts[0].id, vault: 1000 }, ctx());
    expect(vaultMatched(kid)).toBe(650);
  });

  test("stops at the most they said they'd add", () => {
    let kid = feedVault(matched(), { amount: 15_000 }, ctx());
    expect(vaultMatched(kid)).toBe(7500);
    kid = feedVault(kid, { amount: 15_000 }, ctx());
    expect(vaultMatched(kid)).toBe(10_000);
    kid = feedVault(kid, { amount: 5000 }, ctx());
    expect(vaultMatched(kid)).toBe(10_000);
  });

  test("starts from the day it's switched on, not from old savings", () => {
    let kid = addMoney(makeKid(), { amount: 9000, label: "x", to: "spend" }, ctx());
    kid = feedVault(kid, { amount: 8000 }, ctx());
    kid = updateKid(kid, { vaultMatch: { percent: 100, cap: 10_000 } }, ctx());
    kid = feedVault(kid, { amount: 1000 }, ctx());
    expect(vaultMatched(kid)).toBe(1000);
  });

  test("raising the limit doesn't reach back to money saved after it ran out", () => {
    let kid = updateKid(matched(), { vaultMatch: { percent: 100, cap: 1000 } }, ctx());
    kid = feedVault(kid, { amount: 5000 }, ctx());
    kid = updateKid(kid, { vaultMatch: { percent: 100, cap: 9000 } }, ctx());
    kid = feedVault(kid, { amount: 500 }, ctx());
    expect(vaultMatched(kid)).toBe(1500);
  });

  test("taking money out and putting it back doesn't earn it twice", () => {
    let kid = feedVault(matched(), { amount: 4000 }, ctx());
    kid = releaseVault(kid, { amount: 4000 }, ctx());
    kid = feedVault(kid, { amount: 4000 }, ctx());
    expect(vaultMatched(kid)).toBe(2000);
  });

  test("isn't paid on growth, on the match itself, or on what a grown-up put in or fixed", () => {
    let kid = matched({ weekly: 0, vaultRate: 20 });
    kid = addMoney(kid, { amount: 100_000, label: "Moved from the bank", to: "vault" }, ctx());
    kid = correctBalance(kid, { bucket: "vault", amount: 5000, label: "Fix" }, ctx());
    kid = runPaydays(kid, ctx(addDays(kid.nextPaydayAt, 7)));
    expect(vaultMatched(kid)).toBe(0);
    kid = feedVault(kid, { amount: 1000 }, ctx());
    expect(vaultMatched(kid)).toBe(500);
  });

  test("needs a sensible percent, and a limit so it can't surprise anyone", () => {
    expect(() => updateKid(makeKid(), { vaultMatch: { percent: 50, cap: 0 } }, ctx())).toThrow(/most/);
    expect(() => updateKid(makeKid(), { vaultMatch: { percent: -5, cap: 100 } }, ctx())).toThrow();
    expect(updateKid(matched(), { vaultMatch: { percent: 0, cap: 0 } }, ctx()).vaultMatch.percent).toBe(0);
  });

  test("payday news mentions it", () => {
    const kid = matched();
    expect(runPaydays(kid, ctx(kid.nextPaydayAt)).news[0].body).toContain("$1.50");
  });
});

describe("Vault challenges", () => {
  const by = (kid: Kid, id: string, now = NOW) => vaultChallenges(kid, now).find((c) => c.id === id)!;

  test("start empty and don't offer a match nobody set up", () => {
    const all = vaultChallenges(makeKid(), NOW);
    expect(all.every((c) => !c.done && c.have === 0)).toBe(true);
    expect(all.map((c) => c.id)).not.toContain("match");
  });
  test("choosing to save counts, being given the usual share doesn't", () => {
    let kid = matched();
    kid = runPaydays(kid, ctx(kid.nextPaydayAt));
    expect(by(kid, "seed").done).toBe(true);
    expect(by(kid, "choose").done).toBe(false);
    expect(by(feedVault(kid, { amount: 100 }, ctx()), "choose").done).toBe(true);
  });
  test("three weeks in a row", () => {
    const kid = makeKid();
    const last = addDays(kid.nextPaydayAt, 7);
    expect(by(runPaydays(kid, ctx(last)), "weeks", last)).toMatchObject({ have: 2, need: 3, done: false });
    expect(by(runPaydays(kid, ctx(last + 7 * DAY)), "weeks", last + 7 * DAY)).toMatchObject({ have: 3, done: true });
  });
  test("money that made its own money", () => {
    let kid = addMoney(makeKid({ weekly: 0, vaultRate: 5 }), { amount: 60_000, label: "x", to: "vault" }, ctx());
    kid = runPaydays(kid, ctx(kid.nextPaydayAt)); // 57 cents
    expect(by(kid, "growth")).toMatchObject({ have: 57, need: 100, done: false });
    expect(by(runPaydays(kid, ctx(kid.nextPaydayAt)), "growth").done).toBe(true);
  });
  test("filling the match counts up to its limit", () =>
    expect(by(feedVault(matched(), { amount: 4000 }, ctx()), "match")).toMatchObject({ have: 2000, need: 10_000 }));
  test("there's always a next milestone", () => {
    expect(by(makeKid(), "milestone").need).toBe(2500);
    const kid = addMoney(makeKid(), { amount: 2500, label: "x", to: "vault" }, ctx());
    expect(by(kid, "milestone")).toMatchObject({ have: 2500, need: 5000 });
  });
});

describe("guess what it becomes", () => {
  test("offers what was put in, what it really becomes, and a wild guess, in order", () => {
    const g = growthGuess({ weekly: 500, years: 20, rate: 5 });
    expect(g.choices).toHaveLength(3);
    expect(g.choices).toEqual([...g.choices].sort((a, b) => a - b));
    expect(g.choices).toContain(g.answer);
    expect(g.choices).toContain(g.putIn);
    expect(g.putIn).toBe(500 * 52 * 20);
    expect(g.answer).toBeGreaterThan(g.putIn);
  });
});
