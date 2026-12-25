import type { SkinId } from "../theme/skins";

/** All money in the app is whole cents. Dollars only exist at the edges (forms and labels). */
export type Cents = number;

export type Bucket = "spend" | "give" | "vault";
/** Whole percents that add up to 100. */
export type Split = Record<Bucket, number>;

export type GoalCategory = "thing" | "experience" | "freedom" | "give";
export type GoalVisual = "tree" | "rocket" | "coins";
export type PurchaseKind = "thing" | "experience" | "treat";

export type LedgerKind =
  | "payday"
  | "earned"
  | "gift"
  | "interest"
  | "purchase"
  | "refund"
  | "boost"
  | "autosave"
  | "takeback"
  | "match"
  | "bonus"
  | "goal_reached"
  | "goal_closed"
  | "give"
  | "vault_add"
  | "vault_release"
  | "correction";

/**
 * One line in a kid's money history. Balances are never stored: they are always
 * the sum of these deltas, so history and totals cannot disagree.
 */
export type LedgerEntry = {
  id: string;
  at: number;
  kind: LedgerKind;
  label: string;
  emoji: string;
  spend: Cents;
  give: Cents;
  vault: Cents;
  goal: Cents;
  goalId?: string;
};

export type Goal = {
  id: string;
  title: string;
  emoji: string;
  target: Cents;
  /** Moves from Spend into this goal every payday, if the money is there. */
  weekly: Cents;
  category: GoalCategory;
  visual: GoalVisual;
  createdAt: number;
  reachedAt?: number;
  /** The kid's own savings already matched. Stops the same dollar earning a match twice. */
  matchedUpTo: Cents;
  bonusPaid: boolean;
};

export type OpportunityStatus =
  | "proposed" // kid asked, waiting for a grown-up
  | "open"
  | "taken"
  | "submitted" // kid says it's done, waiting for a grown-up
  | "done";

export type Opportunity = {
  id: string;
  title: string;
  emoji: string;
  payout: Cents;
  source: "parent" | "world";
  effort: "easy" | "medium" | "stretch";
  status: OpportunityStatus;
  repeats: boolean;
  note?: string;
  updatedAt: number;
};

export type Reflection = {
  at: number;
  happiness: 1 | 2 | 3 | 4 | 5;
  again: boolean;
  worthIt: boolean;
  note?: string;
};

export type Purchase = {
  id: string;
  at: number;
  title: string;
  emoji: string;
  price: Cents;
  kind: PurchaseKind;
  /** Bought on the spot, after sleeping on it, or by finishing a goal. */
  how: "now" | "waited" | "goal";
  reflectAt: number;
  delayDays: number;
  delayedGoal?: string;
  reflection?: Reflection;
};

export type Temptation = {
  title: string;
  emoji: string;
  price: Cents;
  kind: PurchaseKind;
};

export type Wait = Temptation & { id: string; at: number; readyAt: number };
export type Skip = Temptation & { id: string; at: number };

/** Real-world money a grown-up still has to hand over or send. */
export type Handoff = {
  id: string;
  at: number;
  kind: "goal" | "give";
  amount: Cents;
  label: string;
  emoji: string;
  settledAt?: number;
};

export type News = {
  id: string;
  at: number;
  emoji: string;
  title: string;
  body: string;
  from: "app" | "parent";
};

export type Dream = { title: string; emoji: string; age: number };
export type Cause = { title: string; emoji: string };

export type Kid = {
  id: string;
  name: string;
  /** Age on the day it was entered; `ageNow` keeps it current. */
  age: number;
  ageSetAt: number;
  avatar: string;
  skin: SkinId;
  onboarded: boolean;
  createdAt: number;

  weekly: Cents;
  /** 0 = Sunday. */
  payday: number;
  nextPaydayAt: number;
  split: Split;
  /** Percent per year. */
  vaultRate: number;
  /** Interest too small to post yet, in fractions of a cent. */
  vaultCarry: number;
  match: { percent: number; scope: "all" | "experiences" };
  bonus: Cents;

  dream: Dream | null;
  cause: Cause | null;
  goals: Goal[];
  opportunities: Opportunity[];
  purchases: Purchase[];
  waits: Wait[];
  skips: Skip[];
  handoffs: Handoff[];
  news: News[];
  ledger: LedgerEntry[];
};

export type Family = {
  version: 1;
  sample: boolean;
  createdAt: number;
  parentName: string;
  pin: string | null;
  /** Set when someone taps "Forgot PIN". The PIN clears a day later unless cancelled. */
  pinResetAt: number | null;
  lastKidId: string | null;
  kids: Kid[];
};

/** Passed to every rule so they stay pure and testable. */
export type Ctx = { now: number; id: () => string };
