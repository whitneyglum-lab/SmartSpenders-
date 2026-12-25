import { ageNow, DAY_MS, weekStart, addDays } from "./time";
import type { Cents, Goal, Handoff, Kid, LedgerKind, Opportunity, Purchase, Wait } from "./types";

export type TierId = "littles" | "tweens" | "teens";

export function tierFor(age: number): TierId {
  if (age <= 8) return "littles";
  return age <= 12 ? "tweens" : "teens";
}

// Goals

export const activeGoals = (kid: Kid): Goal[] => kid.goals.filter((g) => !g.reachedAt);

export const goalSaved = (kid: Kid, goalId: string): Cents =>
  kid.ledger.reduce((s, e) => (e.goalId === goalId ? s + e.goal : s), 0);

const OWN: LedgerKind[] = ["boost", "autosave", "takeback"];

/** The part of a goal the kid put in themselves, without match or bonus. */
export const ownSaved = (kid: Kid, goalId: string): Cents =>
  kid.ledger.reduce((s, e) => (e.goalId === goalId && OWN.includes(e.kind) ? s + e.goal : s), 0);

export const isMatched = (kid: Kid, goal: Goal): boolean =>
  kid.match.percent > 0 && (kid.match.scope === "all" || goal.category === "experience");

export function matchDue(kid: Kid, goalId: string): Cents {
  const goal = kid.goals.find((g) => g.id === goalId);
  if (!goal || !isMatched(kid, goal)) return 0;
  const unmatched = Math.max(0, ownSaved(kid, goalId) - goal.matchedUpTo);
  return Math.round((unmatched * kid.match.percent) / 100);
}

export function bonusDue(kid: Kid, goalId: string): Cents {
  const goal = kid.goals.find((g) => g.id === goalId);
  if (!goal || goal.bonusPaid || kid.bonus <= 0) return 0;
  return goal.reachedAt || goalSaved(kid, goalId) * 2 >= goal.target ? kid.bonus : 0;
}

/** Weeks until a goal is full at its weekly plan. Null when there's no plan to go by. */
export function weeksToGo(kid: Kid, goalId: string): number | null {
  const goal = kid.goals.find((g) => g.id === goalId);
  if (!goal) return null;
  const left = goal.target - goalSaved(kid, goalId);
  if (left <= 0) return 0;
  return goal.weekly > 0 ? Math.ceil(left / goal.weekly) : null;
}

/** The goal that will finish first. Goals without a weekly plan come last. */
export function closestGoal(kid: Kid): Goal | null {
  const weeks = (g: Goal) => weeksToGo(kid, g.id) ?? Infinity;
  return activeGoals(kid).reduce<Goal | null>((best, g) => (!best || weeks(g) < weeks(best) ? g : best), null);
}

/** "This moves your goal 4 days farther away." */
export function delayFor(kid: Kid, price: Cents): { goal: Goal; days: number } | null {
  const goal = closestGoal(kid);
  if (!goal || goal.weekly <= 0) return null;
  return { goal, days: Math.ceil((price * 7) / goal.weekly) };
}

// Spending and looking back

export const reflectDelay = (kid: Kid, now: number): number => (tierFor(ageNow(kid, now)) === "littles" ? 3 : 7) * DAY_MS;

export const dueReflections = (kid: Kid, now: number): Purchase[] =>
  kid.purchases.filter((p) => !p.reflection && p.reflectAt <= now);

export const readyWaits = (kid: Kid, now: number): Wait[] => kid.waits.filter((w) => w.readyAt <= now);

export const skippedTotal = (kid: Kid): Cents => kid.skips.reduce((s, x) => s + x.price, 0);

export type Insight = { id: "experiences" | "waiting" | "keepers" | "faded"; emoji: string; title: string; body: string };

const average = (ps: Purchase[]) => ps.reduce((s, p) => s + p.reflection!.happiness, 0) / ps.length;

/** Patterns in a kid's own answers. Says nothing until there are at least two on each side to compare. */
export function insights(kid: Kid): Insight[] {
  const seen = kid.purchases.filter((p) => p.reflection);
  const out: Insight[] = [];
  const compare = (a: Purchase[], b: Purchase[]) => a.length >= 2 && b.length >= 2 && average(a) - average(b) >= 0.5;
  const nums = (a: Purchase[], b: Purchase[]) => `${average(a).toFixed(1)} vs ${average(b).toFixed(1)} out of 5`;

  const fun = seen.filter((p) => p.kind === "experience");
  const stuff = seen.filter((p) => p.kind !== "experience");
  if (compare(fun, stuff)) {
    out.push({ id: "experiences", emoji: "🎡", title: "Doing beats having, for you", body: `Things you did made you happier than things you bought: ${nums(fun, stuff)}.` });
  }

  const planned = seen.filter((p) => p.how !== "now");
  const onTheSpot = seen.filter((p) => p.how === "now");
  if (compare(planned, onTheSpot)) {
    out.push({ id: "waiting", emoji: "🌙", title: "Waiting works for you", body: `Things you planned or slept on scored higher than things you bought on the spot: ${nums(planned, onTheSpot)}.` });
  }

  const again = seen.filter((p) => p.reflection!.again).length;
  if (seen.length >= 4 && again / seen.length >= 0.75) {
    out.push({ id: "keepers", emoji: "✨", title: "You choose well", body: `You'd buy ${again} of your last ${seen.length} again.` });
  } else if (seen.length >= 4 && again / seen.length <= 0.4) {
    out.push({ id: "faded", emoji: "🎈", title: "A few faded fast", body: `You'd buy ${again} of ${seen.length} again. Sleeping on it might help you spot the keepers.` });
  }
  return out;
}

// Rhythm

const ON_PURPOSE: LedgerKind[] = ["boost", "earned", "give", "vault_add"];

/** Weeks in a row with at least one deliberate money move. Paydays don't count; those happen by themselves. */
export function weekStreak(kid: Kid, now: number): number {
  const times = [
    ...kid.ledger.filter((e) => ON_PURPOSE.includes(e.kind)).map((e) => e.at),
    ...kid.skips.map((s) => s.at),
    ...kid.waits.map((w) => w.at),
    ...kid.purchases.flatMap((p) => (p.reflection ? [p.reflection.at] : [])),
  ];
  const weeks = new Set(times.map(weekStart));
  let week = weekStart(now);
  if (!weeks.has(week)) week = addDays(week, -7);
  let streak = 0;
  while (weeks.has(week)) {
    streak++;
    week = addDays(week, -7);
  }
  return streak;
}

/** Weekly money plus the average earned per week lately (up to four weeks back). */
export function weeklyIncome(kid: Kid, now: number): Cents {
  const since = now - 28 * DAY_MS;
  const earned = kid.ledger.filter((e) => e.kind === "earned" && e.at >= since).reduce((s, e) => s + e.spend + e.give + e.vault, 0);
  const weeks = Math.min(4, Math.max(1, Math.ceil((now - kid.createdAt) / (7 * DAY_MS))));
  return kid.weekly + Math.round(earned / weeks);
}

export const vaultWeekly = (kid: Kid, now: number): Cents => Math.round((weeklyIncome(kid, now) * kid.split.vault) / 100);

// Grown-up inbox

export type InboxItem =
  | { type: "finished" | "proposal"; id: string; at: number; opp: Opportunity }
  | { type: "handoff"; id: string; at: number; handoff: Handoff }
  | { type: "match" | "bonus"; id: string; at: number; goal: Goal; amount: Cents };

export function inbox(kid: Kid): InboxItem[] {
  const items: InboxItem[] = [];
  for (const opp of kid.opportunities) {
    if (opp.status === "submitted") items.push({ type: "finished", id: opp.id, at: opp.updatedAt, opp });
    if (opp.status === "proposed") items.push({ type: "proposal", id: opp.id, at: opp.updatedAt, opp });
  }
  for (const handoff of kid.handoffs) {
    if (!handoff.settledAt) items.push({ type: "handoff", id: handoff.id, at: handoff.at, handoff });
  }
  for (const goal of kid.goals) {
    const at = kid.ledger.reduce((t, e) => (e.goalId === goal.id ? Math.max(t, e.at) : t), goal.createdAt);
    const match = matchDue(kid, goal.id);
    const bonus = bonusDue(kid, goal.id);
    if (match > 0) items.push({ type: "match", id: `match-${goal.id}`, at, goal, amount: match });
    if (bonus > 0) items.push({ type: "bonus", id: `bonus-${goal.id}`, at, goal, amount: bonus });
  }
  return items.sort((a, b) => a.at - b.at);
}
