import { need } from "./rules";
import { nextWeekday } from "./time";
import { ownVault } from "./selectors";
import type { SkinId } from "../theme/skins";
import type { Cents, Ctx, Dream, Kid, View } from "./types";

export type NewKid = Pick<Kid, "name" | "age" | "weekly" | "payday"> & Partial<Pick<Kid, "avatar" | "match" | "vaultRate">>;

export function newKid(input: NewKid, ctx: Ctx): Kid {
  return {
    id: ctx.id(),
    avatar: "🦊",
    skin: "classic",
    onboarded: false,
    ageSetAt: ctx.now,
    createdAt: ctx.now,
    nextPaydayAt: nextWeekday(ctx.now, input.payday, ctx.zone),
    split: { goal: 60, spend: 20, give: 10, vault: 10 },
    vaultRate: 5,
    vaultCarry: 0,
    match: { percent: 25, scope: "all" },
    bonus: 0,
    vaultMatch: { percent: 0, cap: 0, upTo: 0 },
    view: null,
    mainGoalId: null,
    seen: null,
    dream: null,
    cause: null,
    goals: [],
    opportunities: [],
    purchases: [],
    waits: [],
    skips: [],
    handoffs: [],
    gifts: [],
    news: [],
    ledger: [],
    ...input,
  };
}

export type KidPatch = Partial<Pick<Kid, "name" | "age" | "avatar" | "weekly" | "payday" | "split" | "vaultRate" | "match" | "bonus">> & {
  vaultMatch?: { percent: number; cap: Cents };
};

export const MIN_AGE = 5;
export const MAX_AGE = 18;

/** Everything a grown-up can change about a kid's setup. */
export function updateKid(kid: Kid, patch: KidPatch, ctx: Ctx): Kid {
  if (patch.name !== undefined) need(patch.name.trim(), "Add a name.");
  if (patch.age !== undefined) need(Number.isInteger(patch.age) && patch.age >= MIN_AGE && patch.age <= MAX_AGE, `SmartSpenders is made for ages ${MIN_AGE} to ${MAX_AGE}.`);
  if (patch.split) need(patch.split.goal + patch.split.spend + patch.split.give + patch.split.vault === 100, "The four parts need to add up to 100%.");
  const { vaultMatch, ...rest } = patch;
  if (vaultMatch) {
    need(Number.isInteger(vaultMatch.percent) && vaultMatch.percent >= 0 && vaultMatch.percent <= 200, "Pick a match from 0% to 200%.");
    need(vaultMatch.percent === 0 || (Number.isSafeInteger(vaultMatch.cap) && vaultMatch.cap > 0), "What's the most you'd add in total?");
  }
  return {
    ...kid,
    ...rest,
    // A match starts from the day it's switched on. Money saved before that was saved without one.
    ...(vaultMatch && { vaultMatch: { ...vaultMatch, upTo: kid.vaultMatch.percent > 0 ? kid.vaultMatch.upTo : ownVault(kid) } }),
    ...(patch.name !== undefined && { name: patch.name.trim() }),
    ...(patch.age !== undefined && { ageSetAt: ctx.now }),
    ...(patch.payday !== undefined && patch.payday !== kid.payday && { nextPaydayAt: nextWeekday(ctx.now, patch.payday, ctx.zone) }),
  };
}

export function setView(kid: Kid, a: { view: View }): Kid {
  need(a.view === "game" || a.view === "regular", "Pick Game or Regular.");
  return { ...kid, view: a.view };
}

export const setQuiet = (kid: Kid, a: { quiet: boolean }): Kid => ({ ...kid, quiet: !!a.quiet });

export const setLook = (kid: Kid, { avatar = kid.avatar, skin = kid.skin }: { avatar?: string; skin?: SkinId }): Kid => ({ ...kid, avatar, skin });

export const setDream = (kid: Kid, { title, emoji, age }: Dream): Kid => ({ ...kid, dream: { title, emoji, age } });
