import { announce, balances, post } from "./ledger";
import { fmt, splitCents } from "./money";
import { find, need, needAmount, patchIn } from "./rules";
import { activeGoals, goalSaved } from "./selectors";
import { addDays, nextWeekday } from "./time";
import type { Bucket, Cause, Cents, Ctx, Kid } from "./types";

/** A device clock set wrong shouldn't be able to mint decades of money. */
const MAX_CATCH_UP_WEEKS = 52;

/** Posts every payday that has come due: Vault growth, weekly money, then each goal's weekly plan. */
export function runPaydays(kid: Kid, ctx: Ctx): Kid {
  if (kid.nextPaydayAt > ctx.now) return kid;
  const before = kid.ledger.length;
  let next = kid;
  let weeks = 0;
  while (next.nextPaydayAt <= ctx.now && weeks < MAX_CATCH_UP_WEEKS) {
    next = onePayday(next, { ...ctx, now: next.nextPaydayAt });
    next = { ...next, nextPaydayAt: addDays(next.nextPaydayAt, 7) };
    weeks++;
  }
  if (next.nextPaydayAt <= ctx.now) next = { ...next, nextPaydayAt: nextWeekday(ctx.now, next.payday) };

  const posted = next.ledger.slice(before);
  if (posted.length === 0) return next;
  const paid = sum(posted.filter((e) => e.kind === "payday").map((e) => e.spend + e.give + e.vault));
  const grew = sum(posted.filter((e) => e.kind === "interest").map((e) => e.vault));
  const saved = sum(posted.filter((e) => e.kind === "autosave").map((e) => e.goal));
  const parts = [
    paid && `${fmt(paid)} landed in your three jars.`,
    saved && `${fmt(saved)} went straight to your goals.`,
    grew && `Your Vault grew by ${fmt(grew)} all by itself.`,
  ].filter(Boolean);
  if (parts.length === 0) return next;
  return announce(next, { emoji: "🎉", title: weeks > 1 ? `${weeks} paydays!` : "Payday!", body: parts.join(" "), from: "app" }, ctx);
}

function onePayday(kid: Kid, ctx: Ctx): Kid {
  let next = kid;

  const interest = (balances(next).vault * next.vaultRate) / 100 / 52 + next.vaultCarry;
  const whole = Math.floor(interest);
  next = { ...next, vaultCarry: interest - whole };
  if (whole > 0) next = post(next, { kind: "interest", label: "Vault growth", emoji: "🌱", vault: whole }, ctx);

  if (next.weekly > 0) {
    next = post(next, { kind: "payday", label: "Weekly money", emoji: "📅", ...splitCents(next.weekly, next.split) }, ctx);
  }

  for (const goal of activeGoals(next)) {
    const amount = Math.min(goal.weekly, balances(next).spend, goal.target - goalSaved(next, goal.id));
    if (amount > 0) {
      next = post(next, { kind: "autosave", label: goal.title, emoji: goal.emoji, spend: -amount, goal: amount, goalId: goal.id }, ctx);
    }
  }
  return next;
}

const sum = (ns: number[]) => ns.reduce((a, b) => a + b, 0);

export function addMoney(kid: Kid, a: { amount: Cents; label: string; to: Bucket | "split" }, ctx: Ctx): Kid {
  needAmount(a.amount);
  const parts = a.to === "split" ? splitCents(a.amount, kid.split) : { [a.to]: a.amount };
  const next = post(kid, { kind: "gift", label: a.label, emoji: "🎁", ...parts }, ctx);
  return announce(next, { emoji: "🎁", title: `${fmt(a.amount)} just arrived`, body: a.label, from: "parent" }, ctx);
}

export function correctBalance(kid: Kid, a: { bucket: Bucket; amount: Cents; label: string }, ctx: Ctx): Kid {
  need(Number.isSafeInteger(a.amount) && a.amount !== 0, "Enter an amount to add or take off.");
  need(balances(kid)[a.bucket] + a.amount >= 0, `There's only ${fmt(balances(kid)[a.bucket])} there.`);
  return post(kid, { kind: "correction", label: a.label, emoji: "✏️", [a.bucket]: a.amount }, ctx);
}

export function giveAway(kid: Kid, a: { amount: Cents; cause: Cause }, ctx: Ctx): Kid {
  needAmount(a.amount);
  need(balances(kid).give >= a.amount, `You have ${fmt(balances(kid).give)} in Give right now.`);
  const next = post(kid, { kind: "give", label: a.cause.title, emoji: a.cause.emoji, give: -a.amount }, ctx);
  const handoff = { id: ctx.id(), at: ctx.now, kind: "give" as const, amount: a.amount, label: a.cause.title, emoji: a.cause.emoji };
  return { ...next, handoffs: [handoff, ...next.handoffs] };
}

export function feedVault(kid: Kid, a: { amount: Cents }, ctx: Ctx): Kid {
  needAmount(a.amount);
  need(balances(kid).spend >= a.amount, `You have ${fmt(balances(kid).spend)} in Spend right now.`);
  return post(kid, { kind: "vault_add", label: "Fed the Vault", emoji: "🔒", spend: -a.amount, vault: a.amount }, ctx);
}

/** Grown-up only: moves Vault money back to Spend when the dream arrives. */
export function releaseVault(kid: Kid, a: { amount: Cents }, ctx: Ctx): Kid {
  needAmount(a.amount);
  need(balances(kid).vault >= a.amount, `The Vault holds ${fmt(balances(kid).vault)}.`);
  const next = post(kid, { kind: "vault_release", label: "Vault opened", emoji: "🔓", spend: a.amount, vault: -a.amount }, ctx);
  return announce(next, { emoji: "🔓", title: "The Vault opened", body: `${fmt(a.amount)} moved to Spend. You waited for this.`, from: "parent" }, ctx);
}

export function settleHandoff(kid: Kid, a: { id: string }, ctx: Ctx): Kid {
  const h = find(kid.handoffs, a.id);
  need(!h.settledAt, "That's already done.");
  const next = { ...kid, handoffs: patchIn(kid.handoffs, h.id, { settledAt: ctx.now }) };
  const news =
    h.kind === "give"
      ? { emoji: "💛", title: "Your gift was sent", body: `${fmt(h.amount)} went to ${h.label}. That was you.` }
      : { emoji: h.emoji, title: "It's yours", body: `You saved for ${h.label}, and now it's real.` };
  return announce(next, { ...news, from: "parent" }, ctx);
}

export function sendCheer(kid: Kid, a: { emoji: string; text: string; from: string }, ctx: Ctx): Kid {
  need(a.text.trim(), "Write a few words first.");
  return announce(kid, { emoji: a.emoji, title: `From ${a.from}`, body: a.text.trim(), from: "parent" }, ctx);
}

export function dismissNews(kid: Kid, a: { id: string }): Kid {
  return { ...kid, news: kid.news.filter((n) => n.id !== a.id) };
}
