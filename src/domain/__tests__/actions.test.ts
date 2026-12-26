import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { applyAction, familyRules, grownupRules, kidRules, nameOf, type Action } from "../actions";
import { newFamily } from "../family";
import { RuleError } from "../rules";
import type { Family } from "../types";
import { ctx, makeKid, NOW } from "./helpers";

const family = (patch = {}): Family => ({ ...newFamily({ parentName: "Sam", pin: "4821" }, ctx()), kids: [{ ...makeKid(patch), id: "ada" }, { ...makeKid(), id: "jules" }] });
let n = 0;
const action = (rule: string, args: unknown = {}, kidId: string | null = "ada"): Action => ({ id: `act${++n}`, at: NOW, kidId, rule, args });
const grownup = { role: "grownup" as const, kidId: null };
const ada = { role: "kid" as const, kidId: "ada" };
const anyKid = { role: "kid" as const, kidId: null };
const chore = { title: "Sweep", emoji: "🧹", payout: 500, effort: "easy" };

describe("who may do what", () => {
  test("a grown-up can post a chore and a kid can take it", () => {
    let f = applyAction(family(), action("postOpportunity", chore), grownup, { now: NOW });
    f = applyAction(f, action("takeOpportunity", { id: f.kids[0].opportunities[0].id }), ada, { now: NOW });
    expect(f.kids[0].opportunities[0].status).toBe("taken");
    expect(f.kids[1].opportunities).toEqual([]);
  });

  test.each(Object.keys(grownupRules))("a kid's device can't %s", (rule) =>
    expect(() => applyAction(family(), action(rule), ada, { now: NOW })).toThrow(/grown-up/i));
  test.each(Object.keys(familyRules))("a kid's device can't %s", (rule) =>
    expect(() => applyAction(family(), action(rule, {}, null), anyKid, { now: NOW })).toThrow(/grown-up/i));

  test("a kid's device can't touch a brother's or sister's money", () =>
    expect(() => applyAction(family(), action("setView", { view: "game" }, "jules"), ada, { now: NOW })).toThrow(RuleError));
  test("a tablet the kids share can act for any of them", () =>
    expect(applyAction(family(), action("setView", { view: "regular" }, "jules"), anyKid, { now: NOW }).kids[1].view).toBe("regular"));

  test.each(["nonsense", "constructor", "__proto__", "toString"])("there's no rule called %s", (rule) =>
    expect(() => applyAction(family(), action(rule), grownup, { now: NOW })).toThrow(RuleError));
  test("a kid who was removed is a kind message, not a crash", () =>
    expect(() => applyAction(family(), action("setView", { view: "game" }, "gone"), grownup, { now: NOW })).toThrow(RuleError));
});

describe("the family's own rules", () => {
  const run = (rule: string, args: unknown, f = family()) => applyAction(f, action(rule, args, null), grownup, { now: NOW });
  test("adding and removing a kid", () => {
    const f = run("addKid", { name: "Rio", age: 16, weekly: 2000, payday: 6 });
    expect(f.kids.map((k) => k.name)).toEqual(["Jules", "Jules", "Rio"]);
    expect(run("removeKid", { id: f.kids[2].id }, f).kids).toHaveLength(2);
  });
  test("a new name and PIN", () => {
    expect(run("renameParent", { name: " Mom " }).parentName).toBe("Mom");
    expect(run("setPin", { pin: "1234" }).pin).toBe("1234");
    expect(run("setPin", { pin: null }).pin).toBeNull();
    expect(() => run("setPin", { pin: "12" })).toThrow(RuleError);
    expect(() => run("renameParent", { name: " " })).toThrow(RuleError);
  });
  test("a backup can replace the family, but only one that opens", () => {
    const other = { ...family(), parentName: "Nana", pin: null };
    expect(run("restoreFamily", { family: other })).toMatchObject({ parentName: "Nana", pin: "4821" });
    expect(() => run("restoreFamily", { family: { version: 2 } })).toThrow();
  });
});

describe("the same action on two devices", () => {
  test("gives new things the same ids, so later actions still find them", () => {
    const f = family();
    const add = action("addGoal", { title: "Bike", emoji: "🚲", target: 9000, category: "thing", visual: "tree" });
    const [here, there] = [1, 2].map(() => applyAction(f, add, ada, { now: NOW }));
    expect(here).toEqual(there);
    expect(applyAction(f, { ...add, id: "other" }, ada, { now: NOW }).kids[0].goals[0].id).not.toBe(here.kids[0].goals[0].id);
  });
});

describe("a tampered request can't slip anything extra in", () => {
  const sneaky = { weekly: 999_999, vaultRate: 100, ledger: [], split: { goal: 0, spend: 100, give: 0, vault: 0 } };
  const run = (rule: string, args: unknown, f: Family) => applyAction(f, action(rule, args), ada, { now: NOW }).kids[0];

  test("choosing a look", () => {
    const f = family();
    expect(run("setLook", { avatar: "🦄", ...sneaky }, f)).toEqual({ ...f.kids[0], avatar: "🦄" });
  });
  test("choosing a dream", () =>
    expect(run("setDream", { title: "Car", emoji: "🚗", age: 17, extra: 1 }, family()).dream).toEqual({ title: "Car", emoji: "🚗", age: 17 }));
  test("setting up, which also only happens once", () => {
    const choices = { avatar: "🦄", skin: "classic", split: { goal: 60, spend: 20, give: 10, vault: 10 }, cause: null, dream: null, goal: null };
    const f = family({ weekly: 500 });
    expect(run("finishSetup", { ...choices, weekly: 999_999, ledger: [] }, f)).toMatchObject({ weekly: 500, avatar: "🦄", onboarded: true });
    expect(() => run("finishSetup", { ...choices, split: { goal: 0, spend: 90, give: 0, vault: 0 } }, f)).toThrow(RuleError);
    expect(() => run("finishSetup", choices, family({ onboarded: true }))).toThrow(RuleError);
  });
  test("adding and changing a goal", () => {
    const goal = { title: "Bike", emoji: "🚲", target: 9000, category: "thing", visual: "tree" };
    const kid = run("addGoal", { ...goal, matchedUpTo: -9999, bonusPaid: true, reachedAt: 5 }, family());
    expect(kid.goals[0]).toMatchObject({ matchedUpTo: 0, bonusPaid: false });
    expect(kid.goals[0]).not.toHaveProperty("reachedAt");
    const changed = run("editGoal", { goalId: kid.goals[0].id, patch: { title: "Trike", matchedUpTo: -9999, reachedAt: 5 } }, { ...family(), kids: [kid] });
    expect(changed.goals[0]).toEqual({ ...kid.goals[0], title: "Trike" });
  });
  test("looking back", () => {
    const f = family({ purchases: [{ id: "p", at: NOW, title: "Gum", emoji: "🍬", price: 100, kind: "treat", how: "now", reflectAt: NOW }] });
    expect(run("reflect", { id: "p", happiness: 4, again: true, worthIt: true, price: 1 }, f).purchases[0].reflection).toEqual({ at: NOW, happiness: 4, again: true, worthIt: true });
  });
  test("a sound or view that isn't one", () => {
    expect(() => run("setView", { view: { a: 1 } }, family())).toThrow(RuleError);
    expect(run("setQuiet", { quiet: "yes" }, family()).quiet).toBe(true);
  });
});

test("every rule the screens use has a name that can travel", () => {
  const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => (f === "__tests__" ? [] : statSync(join(dir, f)).isDirectory() ? files(join(dir, f)) : f.endsWith(".tsx") ? [join(dir, f)] : []));
  const used = files("src").flatMap((f) => [...readFileSync(f, "utf8").matchAll(/\b(?:act|change)\((\w+)[,)]/g)].map((m) => m[1]));
  const known = { ...kidRules, ...grownupRules, ...familyRules };
  expect(used.length).toBeGreaterThan(30);
  // `rule` is SpendCheck passing one of its own three along.
  expect(used.filter((name) => name !== "rule" && !(name in known))).toEqual([]);
  expect(nameOf(kidRules.openGift)).toBe("openGift");
  expect(() => nameOf(() => {})).toThrow();
});
