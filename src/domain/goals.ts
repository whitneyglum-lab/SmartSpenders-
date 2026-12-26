import { announce, balances, post } from "./ledger";
import { fmt } from "./money";
import { find, need, needAmount, patchIn } from "./rules";
import { bonusDue, goalRoom, goalSaved, matchDue, ownSaved, reflectDelay } from "./selectors";
import type { Cents, Ctx, Goal, Kid } from "./types";

export type GoalInput = Pick<Goal, "title" | "emoji" | "target" | "category" | "visual">;

function checkGoal(g: GoalInput) {
  need(g.title.trim(), "Give your goal a name.");
  need(Number.isSafeInteger(g.target) && g.target > 0, "How much does it cost?");
}

/** Copies only what a kid gets to choose about a goal. */
const chosen = ({ title, emoji, target, category, visual }: GoalInput): GoalInput => ({ title: title.trim(), emoji, target, category, visual });

export function addGoal(kid: Kid, input: GoalInput, ctx: Ctx): Kid {
  checkGoal(input);
  const goal: Goal = { ...chosen(input), id: ctx.id(), createdAt: ctx.now, matchedUpTo: 0, bonusPaid: false };
  return { ...kid, goals: [...kid.goals, goal] };
}

export function editGoal(kid: Kid, a: { goalId: string; patch: Partial<GoalInput> }, _ctx: Ctx): Kid {
  const goal = openGoal(kid, a.goalId);
  const next = { ...goal, ...a.patch };
  checkGoal(next);
  return { ...kid, goals: patchIn<Goal>(kid.goals, goal.id, chosen(next)) };
}

function openGoal(kid: Kid, id: string): Goal {
  const goal = find(kid.goals, id);
  need(!goal.reachedAt, "You already reached this one.");
  return goal;
}

/** Puts a goal on the board. Its share of earned money goes there first. */
export function pickMainGoal(kid: Kid, a: { goalId: string }, _ctx: Ctx): Kid {
  return { ...kid, mainGoalId: openGoal(kid, a.goalId).id };
}

export function boostGoal(kid: Kid, a: { goalId: string; amount: Cents }, ctx: Ctx): Kid {
  const goal = openGoal(kid, a.goalId);
  needAmount(a.amount);
  const { spend } = balances(kid);
  need(spend >= a.amount, `You only have ${fmt(spend)} in Fun right now.`);
  const amount = Math.min(a.amount, goalRoom(kid, goal));
  need(amount > 0, "This goal is already full.");
  return post(kid, { kind: "boost", label: goal.title, emoji: goal.emoji, spend: -amount, goal: amount, goalId: goal.id }, ctx);
}

export function takeBack(kid: Kid, a: { goalId: string; amount: Cents }, ctx: Ctx): Kid {
  const goal = openGoal(kid, a.goalId);
  needAmount(a.amount);
  const own = ownSaved(kid, goal.id);
  need(own >= a.amount, `You can take back up to ${fmt(own)}, the part you saved yourself.`);
  return post(kid, { kind: "takeback", label: goal.title, emoji: goal.emoji, spend: a.amount, goal: -a.amount, goalId: goal.id }, ctx);
}

/** Adds a grown-up's money to a goal. Anything the goal no longer needs goes to the Vault. */
function reward(kid: Kid, goal: Goal, kind: "match" | "bonus", amount: Cents, ctx: Ctx): Kid {
  const room = goal.reachedAt ? 0 : goalRoom(kid, goal);
  const toGoal = Math.min(amount, room);
  return post(kid, { kind, label: goal.title, emoji: goal.emoji, goal: toGoal, vault: amount - toGoal, goalId: goal.id }, ctx);
}

export function approveMatch(kid: Kid, a: { goalId: string }, ctx: Ctx): Kid {
  const goal = find(kid.goals, a.goalId);
  const amount = matchDue(kid, goal.id);
  need(amount > 0, "There's no match waiting on this goal.");
  let next = reward(kid, goal, "match", amount, ctx);
  next = { ...next, goals: patchIn(next.goals, goal.id, { matchedUpTo: ownSaved(kid, goal.id) }) };
  return announce(next, { emoji: "🤝", title: `${fmt(amount)} match`, body: `You saved for ${goal.title}, so your grown-up added to it.`, from: "parent" }, ctx);
}

export function approveBonus(kid: Kid, a: { goalId: string }, ctx: Ctx): Kid {
  const goal = find(kid.goals, a.goalId);
  const amount = bonusDue(kid, goal.id);
  need(amount > 0, "There's no bonus waiting on this goal.");
  let next = reward(kid, goal, "bonus", amount, ctx);
  next = { ...next, goals: patchIn(next.goals, goal.id, { bonusPaid: true }) };
  return announce(next, { emoji: "🏅", title: `${fmt(amount)} halfway bonus`, body: `You're past halfway to ${goal.title}.`, from: "parent" }, ctx);
}

export function reachGoal(kid: Kid, a: { goalId: string }, ctx: Ctx): Kid {
  const goal = openGoal(kid, a.goalId);
  const saved = goalSaved(kid, goal.id);
  need(saved >= goal.target, `${fmt(goal.target - saved)} to go.`);
  const next = post(kid, { kind: "goal_reached", label: goal.title, emoji: goal.emoji, goal: -saved, spend: saved - goal.target, goalId: goal.id }, ctx);
  return {
    ...next,
    goals: patchIn(next.goals, goal.id, { reachedAt: ctx.now }),
    handoffs: [{ id: ctx.id(), at: ctx.now, kind: "goal", amount: goal.target, label: goal.title, emoji: goal.emoji }, ...next.handoffs],
    purchases: [
      {
        id: ctx.id(),
        at: ctx.now,
        title: goal.title,
        emoji: goal.emoji,
        price: goal.target,
        kind: goal.category === "experience" ? "experience" : "thing",
        how: "goal",
        reflectAt: ctx.now + reflectDelay(kid, ctx.now),
      },
      ...next.purchases,
    ],
  };
}

/** Changing your mind is allowed: your savings come back to Fun, and any match stays yours in the Vault. */
export function closeGoal(kid: Kid, a: { goalId: string }, ctx: Ctx): Kid {
  const goal = openGoal(kid, a.goalId);
  const saved = goalSaved(kid, goal.id);
  const own = ownSaved(kid, goal.id);
  const next =
    saved > 0
      ? post(kid, { kind: "goal_closed", label: goal.title, emoji: goal.emoji, goal: -saved, spend: own, vault: saved - own, goalId: goal.id }, ctx)
      : kid;
  return { ...next, goals: next.goals.filter((g) => g.id !== goal.id) };
}
