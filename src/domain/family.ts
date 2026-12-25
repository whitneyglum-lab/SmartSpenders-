import { runPaydays } from "./bank";
import { addGoal, type GoalInput } from "./goals";
import { need, RuleError } from "./rules";
import { DAY_MS } from "./time";
import type { Ctx, Family, Kid } from "./types";

export { sampleFamily } from "./sample";

export function newFamily(a: { parentName: string; pin: string | null }, ctx: Ctx): Family {
  return {
    version: 1,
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
  const kids = family.kids.map((k) => runPaydays(k, ctx));
  const changed = kids.some((k, i) => k !== family.kids[i]);
  let next = changed ? { ...family, kids } : family;
  if (next.pinResetAt !== null && next.pinResetAt <= ctx.now) next = { ...next, pin: null, pinResetAt: null };
  return next;
}

/** Takes a day on purpose: a grown-up will see the notice before a kid gets in. */
export const requestPinReset = (family: Family, now: number): Family => ({ ...family, pinResetAt: now + DAY_MS });
export const cancelPinReset = (family: Family): Family => ({ ...family, pinResetAt: null });

export type Setup = Pick<Kid, "avatar" | "skin" | "split" | "cause" | "dream"> & { goal: GoalInput | null };

export function finishSetup(kid: Kid, { goal, ...choices }: Setup, ctx: Ctx): Kid {
  const next: Kid = { ...kid, ...choices, onboarded: true };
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

/** Refuses anything the screens or the money maths couldn't safely use. */
export function checkFamily(value: unknown): Family {
  const f = obj(value, "family");
  if (f.version !== 1) throw new Error("it was made by a different version of the app");
  str(f.parentName, "parentName");
  if (f.pin !== null) str(f.pin, "pin");
  if (f.pinResetAt !== null) int(f.pinResetAt, "pinResetAt");
  list(f.kids, "kids").forEach(checkKid);
  return value as Family;
}

function checkKid(value: unknown) {
  const k = obj(value, "kid");
  for (const key of ["id", "name", "avatar", "skin"]) str(k[key], key);
  for (const key of ["age", "ageSetAt", "createdAt", "weekly", "payday", "nextPaydayAt", "bonus"]) int(k[key], key);
  num(k.vaultRate, "vaultRate");
  num(k.vaultCarry, "vaultCarry");

  const split = obj(k.split, "split");
  const parts = ["spend", "give", "vault"].map((b) => int(split[b], "split"));
  if (parts.some((p) => p < 0) || parts[0] + parts[1] + parts[2] !== 100) throw new Error("a money split doesn't add up to 100%");

  const match = obj(k.match, "match");
  num(match.percent, "match");
  str(match.scope, "match");

  const each = (key: string, strs: string[], ints: string[]) =>
    list(k[key], key).forEach((x) => {
      const o = obj(x, key);
      strs.forEach((s) => str(o[s], `${key}.${s}`));
      ints.forEach((n) => int(o[n], `${key}.${n}`));
    });
  each("ledger", ["id", "kind", "label", "emoji"], ["at", "spend", "give", "vault", "goal"]);
  each("goals", ["id", "title", "emoji", "category", "visual"], ["target", "weekly", "createdAt", "matchedUpTo"]);
  each("opportunities", ["id", "title", "emoji", "source", "effort", "status"], ["payout", "updatedAt"]);
  each("purchases", ["id", "title", "emoji", "kind", "how"], ["at", "price", "reflectAt", "delayDays"]);
  each("waits", ["id", "title", "emoji", "kind"], ["at", "price", "readyAt"]);
  each("skips", ["id", "title", "emoji", "kind"], ["at", "price"]);
  each("handoffs", ["id", "kind", "label", "emoji"], ["at", "amount"]);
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
