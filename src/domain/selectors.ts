import { perDollar } from "./money";
import { ageNow, DAY_MS, weekStart, addDays } from "./time";
import type { Cents, Goal, Handoff, Kid, LedgerEntry, LedgerKind, Opportunity, Purchase, View, Wait } from "./types";

export type TierId = "littles" | "tweens" | "teens";

export function tierFor(age: number): TierId {
  if (age <= 8) return "littles";
  return age <= 12 ? "tweens" : "teens";
}

/** The board for younger kids, the plain view for teens, until they choose for themselves. */
export const viewFor = (kid: Kid, now: number): View => kid.view ?? (tierFor(ageNow(kid, now)) === "teens" ? "regular" : "game");

// Goals

export const activeGoals = (kid: Kid): Goal[] => kid.goals.filter((g) => !g.reachedAt);

export const goalSaved = (kid: Kid, goalId: string): Cents =>
  kid.ledger.reduce((s, e) => (e.goalId === goalId ? s + e.goal : s), 0);

export const goalRoom = (kid: Kid, goal: Goal): Cents => Math.max(0, goal.target - goalSaved(kid, goal.id));

/** The goal on the board: the one they picked, or else their oldest. */
export function mainGoal(kid: Kid): Goal | null {
  const open = activeGoals(kid);
  return open.find((g) => g.id === kid.mainGoalId) ?? open[0] ?? null;
}

/** Goals in the order they fill up. */
export function pourOrder(kid: Kid): Goal[] {
  const main = mainGoal(kid);
  return main ? [main, ...activeGoals(kid).filter((g) => g.id !== main.id)] : [];
}

const NOT_OWN: LedgerKind[] = ["match", "bonus", "goal_reached"];

/** The part of a goal the kid put in themselves, without match or bonus. */
export const ownSaved = (kid: Kid, goalId: string): Cents =>
  kid.ledger.reduce((s, e) => (e.goalId === goalId && !NOT_OWN.includes(e.kind) ? s + e.goal : s), 0);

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

// The Vault

const OWN_VAULT: LedgerKind[] = ["payday", "earned", "gift", "opened", "vault_add", "vault_release"];
const total = (kid: Kid, count: (e: LedgerEntry) => boolean): Cents => kid.ledger.reduce((s, e) => (count(e) ? s + e.vault : s), 0);

/** What the kid themselves put away for later, before any match or growth. */
export const ownVault = (kid: Kid): Cents => total(kid, (e) => OWN_VAULT.includes(e.kind));
export const vaultMatched = (kid: Kid): Cents => total(kid, (e) => e.kind === "vault_match");
export const vaultGrown = (kid: Kid): Cents => total(kid, (e) => e.kind === "interest");

export type Challenge = { id: "seed" | "choose" | "weeks" | "growth" | "match" | "milestone"; emoji: string; title: string; detail: string; have: number; need: number; money: boolean; done: boolean };

const MILESTONES = [25, 50, 100, 250, 500, 1000, 2500, 5000, 10_000, 25_000, 50_000, 100_000].map((d) => d * 100);

/** Small steps that show how long-term saving works. All read from what really happened, so there's nothing to tick off. */
export function vaultChallenges(kid: Kid, now: number): Challenge[] {
  const saved = kid.ledger.filter((e) => OWN_VAULT.includes(e.kind) && e.vault > 0);
  const chosen = saved.filter((e) => e.kind === "vault_add" || e.kind === "opened").length;
  const vault = total(kid, () => true);
  const { percent, cap } = kid.vaultMatch;
  const list: Omit<Challenge, "done" | "money">[] = [
    { id: "seed", emoji: "🌱", title: "Plant the first seed", detail: "Get your first money into the Vault.", have: Math.min(1, saved.length), need: 1 },
    { id: "choose", emoji: "💪", title: "Save some on purpose", detail: "Add extra yourself, or save part of a gift.", have: Math.min(1, chosen), need: 1 },
    { id: "weeks", emoji: "🔥", title: "Three weeks in a row", detail: "A little every week beats a lot once.", have: Math.min(3, weeksInARow(saved.map((e) => e.at), now)), need: 3 },
    { id: "growth", emoji: "🌳", title: "Money that makes money", detail: "Let your Vault grow $1 without doing anything.", have: vaultGrown(kid), need: 100 },
    ...(percent > 0 ? [{ id: "match" as const, emoji: "🤝", title: "Fill up the match", detail: `Your grown-up adds ${perDollar(percent)} for every $1 you save here.`, have: vaultMatched(kid), need: cap }] : []),
    { id: "milestone", emoji: "🏔️", title: "Next big number", detail: "Keep climbing.", have: vault, need: MILESTONES.find((m) => m > vault) ?? vault + 1 },
  ];
  return list.map((c) => ({ ...c, done: c.have >= c.need, money: c.id === "growth" || c.id === "match" || c.id === "milestone" }));
}

// Spending and looking back

/** What a price would use up: fun money first, then the kid's own savings in the goal on the board. */
export function costOf(kid: Kid, price: Cents): { fun: Cents; goal: Cents; short: Cents; from: Goal | null } {
  const from = mainGoal(kid);
  const fun = Math.min(price, Math.max(0, kid.ledger.reduce((s, e) => s + e.spend, 0)));
  const goal = from ? Math.min(price - fun, Math.max(0, ownSaved(kid, from.id))) : 0;
  return { fun, goal, short: price - fun - goal, from };
}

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
  return weeksInARow(times, now);
}

/** Counts back from this week. This week not having one yet doesn't break the run. */
function weeksInARow(times: number[], now: number): number {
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
  const earned = kid.ledger.filter((e) => e.kind === "earned" && e.at >= since).reduce((s, e) => s + e.spend + e.give + e.vault + e.goal, 0);
  const weeks = Math.min(4, Math.max(1, Math.ceil((now - kid.createdAt) / (7 * DAY_MS))));
  return kid.weekly + Math.round(earned / weeks);
}

export const vaultWeekly = (kid: Kid, now: number): Cents => Math.round((weeklyIncome(kid, now) * kid.split.vault) / 100);

/** Photos still waiting for a grown-up's answer. Any other photo can be deleted. */
export const photoIds = (kid: Kid): string[] => kid.opportunities.flatMap((o) => (o.photoId ? [o.photoId] : []));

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
