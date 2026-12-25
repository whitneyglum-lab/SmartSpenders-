import { need } from "./rules";
import { nextWeekday } from "./time";
import type { Ctx, Kid } from "./types";

export type NewKid = Pick<Kid, "name" | "age" | "weekly" | "payday"> & Partial<Pick<Kid, "avatar" | "match" | "vaultRate">>;

export function newKid(input: NewKid, ctx: Ctx): Kid {
  return {
    id: ctx.id(),
    avatar: "🦊",
    skin: "classic",
    onboarded: false,
    ageSetAt: ctx.now,
    createdAt: ctx.now,
    nextPaydayAt: nextWeekday(ctx.now, input.payday),
    split: { spend: 50, give: 10, vault: 40 },
    vaultRate: 5,
    vaultCarry: 0,
    match: { percent: 25, scope: "all" },
    bonus: 0,
    dream: null,
    cause: null,
    goals: [],
    opportunities: [],
    purchases: [],
    waits: [],
    skips: [],
    handoffs: [],
    news: [],
    ledger: [],
    ...input,
  };
}

export type KidPatch = Partial<Pick<Kid, "name" | "age" | "avatar" | "weekly" | "payday" | "split" | "vaultRate" | "match" | "bonus">>;

export const MIN_AGE = 5;
export const MAX_AGE = 18;

/** Everything a grown-up can change about a kid's setup. */
export function updateKid(kid: Kid, patch: KidPatch, ctx: Ctx): Kid {
  if (patch.name !== undefined) need(patch.name.trim(), "Add a name.");
  if (patch.age !== undefined) need(Number.isInteger(patch.age) && patch.age >= MIN_AGE && patch.age <= MAX_AGE, `SmartSpenders is made for ages ${MIN_AGE} to ${MAX_AGE}.`);
  if (patch.split) need(patch.split.spend + patch.split.give + patch.split.vault === 100, "The three parts need to add up to 100%.");
  return {
    ...kid,
    ...patch,
    ...(patch.name !== undefined && { name: patch.name.trim() }),
    ...(patch.age !== undefined && { ageSetAt: ctx.now }),
    ...(patch.payday !== undefined && patch.payday !== kid.payday && { nextPaydayAt: nextWeekday(ctx.now, patch.payday) }),
  };
}
