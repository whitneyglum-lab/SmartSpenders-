import { splitCents } from "./money";
import { goalRoom, goalSaved, mainGoal, tierFor } from "./selectors";
import { ageNow } from "./time";
import type { Bucket, Cents, Ctx, Goal, Kid, LedgerKind, Seen } from "./types";

/** Where the piece stands and where the finish is, in cents along the path. */
export type Place = { done: Cents; end: Cents };
/** `landed` is what came into each jar since the kid last looked. */
export type Trip = { from: Place; to: Place; each: Cents; landed: Record<Bucket, Cents> };

const MOST_SPACES = 40;

/** What one space is worth: 25¢, 50¢, $1, $2, $5, $10 and so on, whichever keeps the path short enough to take in. */
export function spaceSize(target: Cents): Cents {
  const sizes = [25, 50, ...[1, 10, 100, 1000].flatMap((k) => [100 * k, 200 * k, 500 * k])];
  return sizes.find((each) => target / each <= MOST_SPACES) ?? sizes[sizes.length - 1];
}

const TAKEN_OUT: LedgerKind[] = ["purchase", "takeback", "refund"];

/**
 * Spending goal money looks different by age. For little ones the piece walks back.
 * From 9 up the piece keeps its ground and the finish moves farther away. What's left to save is the same either way.
 */
export function placeOf(kid: Kid, goal: Goal, now: number): Place {
  const saved = goalSaved(kid, goal.id);
  if (tierFor(ageNow(kid, now)) === "littles") return { done: saved, end: goal.target };
  const takenOut = -kid.ledger.reduce((s, e) => (e.goalId === goal.id && TAKEN_OUT.includes(e.kind) ? s + e.goal : s), 0);
  return { done: saved + takenOut, end: goal.target + takenOut };
}

const COMING_IN: LedgerKind[] = ["payday", "earned", "gift", "opened", "interest", "vault_match"];

/** From where the kid last saw their piece, to where it is now. */
export function boardTrip(kid: Kid, goal: Goal, now: number): Trip {
  const from = kid.seen?.goalId === goal.id ? { done: kid.seen.done, end: kid.seen.end } : { done: 0, end: goal.target };
  const landed = { spend: 0, give: 0, vault: 0 };
  if (kid.seen) {
    for (const e of kid.ledger.slice(kid.seen.entries)) {
      if (!COMING_IN.includes(e.kind)) continue;
      landed.spend += e.spend;
      landed.give += e.give;
      landed.vault += e.vault;
    }
  }
  return { from, to: placeOf(kid, goal, now), each: spaceSize(goal.target), landed };
}

/** 0 to 1, rising fast at first so the first few dollars already show. */
const level = (cents: Cents, full: number) => Math.min(1, Math.log10(1 + Math.max(0, cents) / 100) / Math.log10(1 + full));

/** The Vault is an orchard, and everything ever set aside for giving is a garden. */
export function farm(kid: Kid): { trees: number; flowers: number } {
  const vault = kid.ledger.reduce((s, e) => s + e.vault, 0);
  const given = kid.ledger.reduce((s, e) => (e.kind === "give" ? s : s + e.give), 0);
  return { trees: level(vault, 2000), flowers: level(given, 100) };
}

/** "3 steps closer": what the goal on the board gets from some pay. */
export function closerBy(kid: Kid, pay: Cents, now: number): { cents: Cents; spaces: number; goal: Goal } | null {
  const goal = mainGoal(kid);
  if (!goal) return null;
  const cents = Math.min(splitCents(pay, kid.split).goal, goalRoom(kid, goal));
  if (cents <= 0) return null;
  const each = spaceSize(goal.target);
  const { done, end } = placeOf(kid, goal, now);
  const space = (at: Cents) => (at >= end ? Math.ceil(end / each) : Math.floor(at / each));
  return { cents, spaces: space(done + cents) - space(done), goal };
}

/** The kid has watched the board catch up. */
export function seeBoard(kid: Kid, _args: object, ctx: Ctx): Kid {
  const goal = mainGoal(kid);
  if (!goal) return kid;
  const seen: Seen = { goalId: goal.id, ...placeOf(kid, goal, ctx.now), entries: kid.ledger.length };
  const same = kid.seen?.goalId === seen.goalId && kid.seen.done === seen.done && kid.seen.end === seen.end && kid.seen.entries === seen.entries;
  return same ? kid : { ...kid, seen };
}
