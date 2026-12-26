import type { SkinId } from "../theme/skins";

/** All money in the app is whole cents. Dollars only exist at the edges (forms and labels). */
export type Cents = number;

export type Bucket = "spend" | "give" | "vault";
/** Where earned money can go. The goal's share lands in the goal on the board. */
export type Share = "goal" | Bucket;
/** Whole percents that add up to 100. */
export type Split = Record<Share, number>;

export type GoalCategory = "thing" | "experience" | "freedom" | "give";
export type GoalVisual = "tree" | "rocket" | "coins";
export type PurchaseKind = "thing" | "experience" | "treat";

export type LedgerKind =
  | "payday"
  | "earned"
  | "gift" // added by a grown-up
  | "opened" // a wrapped gift the kid opened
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
  | "vault_match"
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
  /** The grown-up wants to see it before saying it's done. */
  needsPhoto?: boolean;
  /** The photo itself is kept apart from the family, on this device only. See state/photos.ts. */
  photoId?: string;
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
  /** The part Fun couldn't cover, which came out of a goal. */
  fromGoal?: { goalId: string; title: string; amount: Cents };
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

/** Money from someone who loves you, waiting to be unwrapped. Not in any balance until then. */
export type Gift = { id: string; at: number; from: string; note: string; amount: Cents };

export type View = "game" | "regular";

/** Where the board stood when the kid last looked, so the next visit can play what happened since. */
export type Seen = { goalId: string; done: Cents; end: Cents; /** How long the ledger was. */ entries: number };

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
  /** A grown-up's match on long-term savings, up to `cap` in total. `upTo` is how much of the kid's own Vault money is already counted. */
  vaultMatch: { percent: number; cap: Cents; upTo: Cents };

  /** Null follows their age: the board for younger kids, the plain view for teens. */
  view: View | null;
  /** Turned the board's sound off. */
  quiet?: boolean;
  /** The goal the kid put on the board. Null means the oldest one. */
  mainGoalId: string | null;
  seen: Seen | null;

  dream: Dream | null;
  cause: Cause | null;
  goals: Goal[];
  opportunities: Opportunity[];
  purchases: Purchase[];
  waits: Wait[];
  skips: Skip[];
  handoffs: Handoff[];
  gifts: Gift[];
  news: News[];
  ledger: LedgerEntry[];
};

export type Family = {
  version: 2;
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
export type Ctx = { now: number; id: () => string; /** The family's time zone. Left out on their own devices, which are already in it. */ zone?: string };
