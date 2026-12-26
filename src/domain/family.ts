import { runPaydays } from "./bank";
import { addGoal, type GoalInput } from "./goals";
import { newKid, type NewKid } from "./kid";
import { need, RuleError } from "./rules";
import { DAY_MS } from "./time";
import type { Ctx, Family, Kid } from "./types";

export { sampleFamily } from "./sample";

export function newFamily(a: { parentName: string; pin: string | null }, ctx: Ctx): Family {
  return {
    version: 2,
    sample: false,
    createdAt: ctx.now,
    parentName: a.parentName.trim(),
    pin: a.pin,
    pinResetAt: null,
    lastKidId: null,
    kids: [],
  };
}

/** Brings everything up to date. Returns the same object when nothing was due. */
export function tick(family: Family, ctx: Ctx): Family {
  // Every device that works out the same payday gives it the same ids.
  const kids = family.kids.map((k) => {
    let n = 0;
    return runPaydays(k, { ...ctx, id: () => `pay-${k.nextPaydayAt}-${n++}` });
  });
  const changed = kids.some((k, i) => k !== family.kids[i]);
  let next = changed ? { ...family, kids } : family;
  if (next.pinResetAt !== null && next.pinResetAt <= ctx.now) next = { ...next, pin: null, pinResetAt: null };
  return next;
}

/** Takes a day on purpose: a grown-up will see the notice before a kid gets in. */
export const requestPinReset = (family: Family, _args: object, ctx: Ctx): Family => ({ ...family, pinResetAt: ctx.now + DAY_MS });
export const cancelPinReset = (family: Family): Family => ({ ...family, pinResetAt: null });

export function setPin(family: Family, a: { pin: string | null }): Family {
  need(a.pin === null || /^\d{4}$/.test(a.pin), "A PIN is four numbers.");
  return { ...family, pin: a.pin, pinResetAt: null };
}

export function renameParent(family: Family, a: { name: string }): Family {
  need(a.name.trim(), "What do the kids call you?");
  return { ...family, parentName: a.name.trim() };
}

export const addKid = (family: Family, input: NewKid, ctx: Ctx): Family => ({ ...family, kids: [...family.kids, newKid(input, ctx)] });
export const removeKid = (family: Family, a: { id: string }): Family => ({ ...family, kids: family.kids.filter((k) => k.id !== a.id) });

/** Puts a backup in this family's place. Backups never hold a PIN, so the one in use stays. */
export const restoreFamily = (family: Family, a: { family: Family }): Family => ({ ...checkFamily(a.family), sample: false, pin: family.pin });

export type Setup = Pick<Kid, "avatar" | "skin" | "split" | "cause" | "dream"> & { goal: GoalInput | null };

export function finishSetup(kid: Kid, { goal, avatar, skin, split, cause, dream }: Setup, ctx: Ctx): Kid {
  need(!kid.onboarded, "You're already set up.");
  const parts = [split.goal, split.spend, split.give, split.vault];
  need(parts.every((p) => Number.isInteger(p) && p >= 0) && parts.reduce((a, b) => a + b) === 100, "The four parts need to add up to 100%.");
  const next: Kid = { ...kid, avatar, skin, split, cause, dream, onboarded: true };
  return goal ? addGoal(next, goal, ctx) : next;
}

// Backup

export function writeBackup(family: Family): string {
  return JSON.stringify({ app: "smartspenders", family: { ...family, pin: null, pinResetAt: null } });
}

export function readBackup(text: string): Family {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new RuleError("That doesn't look like a SmartSpenders backup.");
  }
  const file = data as { app?: unknown; family?: unknown } | null;
  need(file && typeof file === "object" && file.app === "smartspenders", "That doesn't look like a SmartSpenders backup.");
  try {
    return checkFamily(file.family);
  } catch (e) {
    throw new RuleError(`This backup can't be opened (${e instanceof Error ? e.message : "unknown problem"}).`);
  }
}

/** In version 1, each goal took its own weekly amount out of Spend. Now goals have a share of everything earned. */
function fromVersion1(f: Record<string, unknown>): Record<string, unknown> {
  const without = (v: unknown, what: string, ...gone: string[]) => Object.fromEntries(Object.entries(obj(v, what)).filter(([k]) => !gone.includes(k)));
  const kids = list(f.kids, "kids").map((v) => {
    const kid = obj(v, "kid");
    const split = obj(kid.split, "split");
    const goals = list(kid.goals, "goals").map((g) => obj(g, "goals"));
    const planned = goals.filter((g) => !g.reachedAt).reduce((s, g) => s + int(g.weekly, "goals.weekly"), 0);
    const weekly = int(kid.weekly, "weekly");
    const spend = int(split.spend, "split");
    const goal = weekly > 0 ? Math.min(spend, Math.round((planned / weekly) * 100)) : 0;
    return {
      ...kid,
      split: { ...split, goal, spend: spend - goal },
      goals: goals.map((g) => without(g, "goals", "weekly")),
      purchases: list(kid.purchases, "purchases").map((p) => without(p, "purchases", "delayDays", "delayedGoal")),
      vaultMatch: { percent: 0, cap: 0, upTo: 0 },
      gifts: [],
      view: null,
      mainGoalId: null,
      seen: null,
    };
  });
  return { ...f, version: 2, kids };
}

/** Refuses anything the screens or the money maths couldn't safely use. Families from an older version are brought up to date. */
export function checkFamily(value: unknown): Family {
  const given = obj(value, "family");
  const f = given.version === 1 ? fromVersion1(given) : given;
  if (f.version !== 2) throw new Error("it was made by a different version of the app");
  str(f.parentName, "parentName");
  if (f.pin !== null) str(f.pin, "pin");
  if (f.pinResetAt !== null) int(f.pinResetAt, "pinResetAt");
  list(f.kids, "kids").forEach(checkKid);
  return f as Family;
}

function checkKid(value: unknown) {
  const k = obj(value, "kid");
  for (const key of ["id", "name", "avatar", "skin"]) str(k[key], key);
  for (const key of ["age", "ageSetAt", "createdAt", "weekly", "payday", "nextPaydayAt", "bonus"]) int(k[key], key);
  num(k.vaultRate, "vaultRate");
  num(k.vaultCarry, "vaultCarry");

  const split = obj(k.split, "split");
  const parts = ["goal", "spend", "give", "vault"].map((b) => int(split[b], "split"));
  if (parts.some((p) => p < 0) || parts.reduce((a, b) => a + b) !== 100) throw new Error("a money split doesn't add up to 100%");

  const match = obj(k.match, "match");
  num(match.percent, "match");
  str(match.scope, "match");

  const vaultMatch = obj(k.vaultMatch, "vaultMatch");
  for (const key of ["percent", "cap", "upTo"]) int(vaultMatch[key], "vaultMatch");
  if (k.seen !== null) for (const key of ["done", "end", "entries"]) int(obj(k.seen, "seen")[key], "seen");

  const each = (key: string, strs: string[], ints: string[]) =>
    list(k[key], key).forEach((x) => {
      const o = obj(x, key);
      strs.forEach((s) => str(o[s], `${key}.${s}`));
      ints.forEach((n) => int(o[n], `${key}.${n}`));
    });
  each("ledger", ["id", "kind", "label", "emoji"], ["at", "spend", "give", "vault", "goal"]);
  each("goals", ["id", "title", "emoji", "category", "visual"], ["target", "createdAt", "matchedUpTo"]);
  each("opportunities", ["id", "title", "emoji", "source", "effort", "status"], ["payout", "updatedAt"]);
  each("purchases", ["id", "title", "emoji", "kind", "how"], ["at", "price", "reflectAt"]);
  each("waits", ["id", "title", "emoji", "kind"], ["at", "price", "readyAt"]);
  each("skips", ["id", "title", "emoji", "kind"], ["at", "price"]);
  each("handoffs", ["id", "kind", "label", "emoji"], ["at", "amount"]);
  each("gifts", ["id", "from", "note"], ["at", "amount"]);
  each("news", ["id", "emoji", "title", "body", "from"], ["at"]);
}

const wrong = (what: string) => new Error(`${what} is missing or damaged`);

function obj(v: unknown, what: string): Record<string, unknown> {
  if (!v || typeof v !== "object" || Array.isArray(v)) throw wrong(what);
  return v as Record<string, unknown>;
}
function list(v: unknown, what: string): unknown[] {
  if (!Array.isArray(v)) throw wrong(what);
  return v;
}
function str(v: unknown, what: string): string {
  if (typeof v !== "string") throw wrong(what);
  return v;
}
function num(v: unknown, what: string): number {
  if (typeof v !== "number" || !Number.isFinite(v)) throw wrong(what);
  return v;
}
function int(v: unknown, what: string): number {
  if (!Number.isSafeInteger(num(v, what))) throw wrong(what);
  return v as number;
}
