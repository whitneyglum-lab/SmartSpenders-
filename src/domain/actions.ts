/**
 * Everything that can happen in a family, by name, so it can be written down on one device and played back on another.
 * The server runs these same rules. That's what stops a kid's device from approving its own chores.
 */
import { addMoney, correctBalance, dismissNews, feedVault, giveAway, openGift, releaseVault, sendCheer, sendGift, settleHandoff, takeGiftBack } from "./bank";
import { seeBoard } from "./board";
import { addKid, cancelPinReset, finishSetup, removeKid, renameParent, requestPinReset, restoreFamily, setPin } from "./family";
import { addGoal, approveBonus, approveMatch, boostGoal, closeGoal, editGoal, pickMainGoal, reachGoal, takeBack } from "./goals";
import { setDream, setLook, setQuiet, setView, updateKid } from "./kid";
import { acceptProposal, approveOpportunity, declineProposal, dropOpportunity, editOpportunity, postOpportunity, proposeOpportunity, removeOpportunity, sendBack, startIdea, submitOpportunity, takeOpportunity } from "./opportunities";
import { need, RuleError } from "./rules";
import { buy, dropWait, reflect, removePurchase, skipIt, sleepOnIt } from "./spending";
import type { Ctx, Family, Kid } from "./types";

/** What a kid can do with their own side. */
export const kidRules = {
  addGoal, boostGoal, buy, closeGoal, dismissNews, dropOpportunity, dropWait, editGoal, feedVault, finishSetup, giveAway, openGift, pickMainGoal, proposeOpportunity,
  reachGoal, reflect, removePurchase, seeBoard, setDream, setLook, setQuiet, setView, skipIt, sleepOnIt, startIdea, submitOpportunity, takeBack, takeOpportunity,
};

/** What only a grown-up can do, for one kid. */
export const grownupRules = {
  acceptProposal, addMoney, approveBonus, approveMatch, approveOpportunity, correctBalance, declineProposal, editOpportunity, postOpportunity, releaseVault,
  removeOpportunity, sendBack, sendCheer, sendGift, settleHandoff, takeGiftBack, updateKid,
};

/** What only a grown-up can do, for the whole family. */
export const familyRules = { addKid, cancelPinReset, removeKid, renameParent, requestPinReset, restoreFamily, setPin };

/** One thing someone did. `id` makes sure it only ever counts once. */
export type Action = { id: string; at: number; kidId: string | null; rule: string; args: unknown };

/** Who is asking. A kid's device is for one kid, or for all of them when `kidId` is null. */
export type Who = { role: "grownup" | "kid"; kidId: string | null };

// Args arrive from other devices as plain data. Each rule checks its own, and the server checks the family that comes out.
type Rule<T> = (on: T, args: never, ctx: Ctx) => T;
const own = <T>(rules: Record<string, Rule<T>>, name: string): Rule<T> | undefined => (Object.hasOwn(rules, name) ? rules[name] : undefined);

const names = new Map<unknown, string>([kidRules, grownupRules, familyRules].flatMap((rules) => Object.entries(rules).map(([name, rule]) => [rule, name] as const)));

export function nameOf(rule: unknown): string {
  const name = names.get(rule);
  if (!name) throw new Error("This rule isn't listed in domain/actions.ts, so other devices would never hear about it.");
  return name;
}

export function applyAction(family: Family, action: Action, who: Who, when: { now: number; zone?: string }): Family {
  let n = 0;
  const ctx: Ctx = { ...when, id: () => `${action.id}.${n++}` };
  const { rule: name, kidId } = action;
  const args = action.args as never;

  const forFamily = own<Family>(familyRules, name);
  const forGrownups = own<Kid>(grownupRules, name);
  if (forFamily || forGrownups) need(who.role === "grownup", "Only a grown-up can do that.");
  if (forFamily) return forFamily(family, args, ctx);

  const rule = forGrownups ?? own<Kid>(kidRules, name);
  if (!rule) throw new RuleError("This needs a newer version of SmartSpenders.");
  const mine = family.kids.some((k) => k.id === kidId) && (who.role === "grownup" || who.kidId === null || who.kidId === kidId);
  need(mine, "That isn't here any more.");
  return { ...family, kids: family.kids.map((k) => (k.id === kidId ? rule(k, args, ctx) : k)) };
}
