import { announce, balances, post } from "./ledger";
import { fmt, splitCents } from "./money";
import { find, need, needAmount, patchIn } from "./rules";
import { goalRoom, ownVault, pourOrder, vaultMatched } from "./selectors";
import { addDays, nextWeekday } from "./time";
import type { Bucket, Cause, Cents, Ctx, Gift, Kid, LedgerKind } from "./types";

/** A device clock set wrong shouldn't be able to mint decades of money. */
const MAX_CATCH_UP_WEEKS = 52;

/** Posts every payday that has come due: Vault growth, then weekly money. */
export function runPaydays(kid: Kid, ctx: Ctx): Kid {
  if (kid.nextPaydayAt > ctx.now) return kid;
  const before = kid.ledger.length;
  let next = kid;
  let weeks = 0;
  while (next.nextPaydayAt <= ctx.now && weeks < MAX_CATCH_UP_WEEKS) {
    next = onePayday(next, { ...ctx, now: next.nextPaydayAt });
    next = { ...next, nextPaydayAt: addDays(next.nextPaydayAt, 7, ctx.zone) };
    weeks++;
  }
  if (next.nextPaydayAt <= ctx.now) next = { ...next, nextPaydayAt: nextWeekday(ctx.now, next.payday, ctx.zone) };

  const posted = next.ledger.slice(before);
  if (posted.length === 0) return next;
  const paid = sum(posted.filter((e) => e.kind === "payday").map((e) => e.spend + e.give + e.vault + e.goal));
  const saved = sum(posted.filter((e) => e.kind === "payday" || e.kind === "autosave").map((e) => e.goal));
  const matched = sum(posted.filter((e) => e.kind === "vault_match").map((e) => e.vault));
  const grew = sum(posted.filter((e) => e.kind === "interest").map((e) => e.vault));
  const parts = [
    paid && `${fmt(paid)} landed${saved ? `, and ${fmt(saved)} of it went straight to your goal` : ""}.`,
    matched && `Your grown-up added ${fmt(matched)} to your Vault.`,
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

  return next.weekly > 0 ? receive(next, { kind: "payday", label: "Weekly money", emoji: "📅", amount: next.weekly }, ctx) : next;
}

/** Money coming in the usual way: split by the family's percents, with the goal's share already in the goal. */
export function receive(kid: Kid, a: { kind: LedgerKind; label: string; emoji: string; amount: Cents }, ctx: Ctx): Kid {
  const { goal, ...jars } = splitCents(a.amount, kid.split);
  return pour(kid, { kind: a.kind, label: a.label, emoji: a.emoji }, { ...jars, goal }, ctx);
}

/** Fills the goal on the board first, then the others. What no goal has room for is fun money. */
function pour(kid: Kid, what: { kind: LedgerKind; label: string; emoji: string }, parts: Record<Bucket | "goal", Cents>, ctx: Ctx): Kid {
  let left = parts.goal;
  const shares = pourOrder(kid).flatMap((g) => {
    const amount = Math.min(left, goalRoom(kid, g));
    left -= amount;
    return amount > 0 ? [{ goal: g, amount }] : [];
  });
  const [first, ...rest] = shares;
  const spare = parts.goal - (first?.amount ?? 0);
  let next = post(kid, { ...what, spend: parts.spend + spare, give: parts.give, vault: parts.vault, ...(first && { goal: first.amount, goalId: first.goal.id }) }, ctx);
  for (const { goal, amount } of rest) {
    next = post(next, { kind: "autosave", label: goal.title, emoji: goal.emoji, spend: -amount, goal: amount, goalId: goal.id }, ctx);
  }
  return matchVault(next, ctx);
}

/** Adds the grown-up's match for any of the kid's own money that reached the Vault since last time. */
function matchVault(kid: Kid, ctx: Ctx): Kid {
  const { percent, cap, upTo } = kid.vaultMatch;
  const own = ownVault(kid);
  if (percent <= 0 || own <= upTo) return kid;
  const next = { ...kid, vaultMatch: { ...kid.vaultMatch, upTo: own } };
  const amount = Math.min(Math.round(((own - upTo) * percent) / 100), Math.max(0, cap - vaultMatched(kid)));
  return amount > 0 ? post(next, { kind: "vault_match", label: "Match from your grown-up", emoji: "🤝", vault: amount }, ctx) : next;
}

const sum = (ns: number[]) => ns.reduce((a, b) => a + b, 0);

export function addMoney(kid: Kid, a: { amount: Cents; label: string; to: Bucket | "split" }, ctx: Ctx): Kid {
  needAmount(a.amount);
  const what = { kind: "gift" as const, label: a.label, emoji: "💵" };
  let next = a.to === "split" ? receive(kid, { ...what, amount: a.amount }, ctx) : post(kid, { ...what, [a.to]: a.amount }, ctx);
  // The match is for what a kid chooses to save, not for what a grown-up puts straight in.
  if (a.to === "vault") next = { ...next, vaultMatch: { ...next.vaultMatch, upTo: next.vaultMatch.upTo + a.amount } };
  return announce(next, { emoji: "💵", title: `${fmt(a.amount)} just arrived`, body: a.label, from: "parent" }, ctx);
}

/** Wraps some money for the kid to open. */
export function sendGift(kid: Kid, a: { amount: Cents; from: string; note: string }, ctx: Ctx): Kid {
  needAmount(a.amount);
  need(a.from.trim(), "Who is it from?");
  const gift: Gift = { id: ctx.id(), at: ctx.now, from: a.from.trim(), note: a.note.trim(), amount: a.amount };
  return { ...kid, gifts: [...kid.gifts, gift] };
}

export const takeGiftBack = (kid: Kid, a: { id: string }): Kid => ({ ...kid, gifts: kid.gifts.filter((g) => g.id !== a.id) });

/** A gift is for enjoying, so it's all fun money except what the kid decides to put somewhere else. */
export function openGift(kid: Kid, a: { id: string; goal?: Cents; give?: Cents; vault?: Cents }, ctx: Ctx): Kid {
  const gift = find(kid.gifts, a.id);
  const { goal = 0, give = 0, vault = 0 } = a;
  need([goal, give, vault].every((n) => Number.isSafeInteger(n) && n >= 0), "Pick amounts of $0 or more.");
  need(goal + give + vault <= gift.amount, `The gift is ${fmt(gift.amount)}. Take a little off one of them.`);
  const room = sum(pourOrder(kid).map((g) => goalRoom(kid, g)));
  need(goal <= room, `Your goals only need ${fmt(room)} more.`);
  const next = { ...kid, gifts: kid.gifts.filter((g) => g.id !== gift.id) };
  return pour(next, { kind: "opened", label: `Gift from ${gift.from}`, emoji: "🎁" }, { spend: gift.amount - goal - give - vault, goal, give, vault }, ctx);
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
  need(balances(kid).spend >= a.amount, `You have ${fmt(balances(kid).spend)} in Fun right now.`);
  return matchVault(post(kid, { kind: "vault_add", label: "Fed the Vault", emoji: "🔒", spend: -a.amount, vault: a.amount }, ctx), ctx);
}

/** Grown-up only: moves Vault money back to Fun when the dream arrives. */
export function releaseVault(kid: Kid, a: { amount: Cents }, ctx: Ctx): Kid {
  needAmount(a.amount);
  need(balances(kid).vault >= a.amount, `The Vault holds ${fmt(balances(kid).vault)}.`);
  const next = post(kid, { kind: "vault_release", label: "Vault opened", emoji: "🔓", spend: a.amount, vault: -a.amount }, ctx);
  return announce(next, { emoji: "🔓", title: "The Vault opened", body: `${fmt(a.amount)} moved to Fun. You waited for this.`, from: "parent" }, ctx);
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
