import { post } from "./ledger";
import { fmt } from "./money";
import { find, need, needAmount, patchIn } from "./rules";
import { costOf, goalRoom, reflectDelay } from "./selectors";
import { DAY_MS } from "./time";
import type { Ctx, Kid, Purchase, Reflection, Temptation } from "./types";

type Choice = { item: Temptation; waitId?: string };

function checkItem(item: Temptation) {
  need(item.title.trim(), "What is it?");
  needAmount(item.price);
}

const withoutWait = (kid: Kid, id?: string): Kid => (id ? { ...kid, waits: kid.waits.filter((w) => w.id !== id) } : kid);

/** Copies only the item's own fields, so a wait's id and dates don't leak into the record. */
const plain = ({ title, emoji, price, kind }: Temptation): Temptation => ({ title: title.trim(), emoji, price, kind });

export function buy(kid: Kid, { item, waitId }: Choice, ctx: Ctx): Kid {
  checkItem(item);
  const { fun, goal, short, from } = costOf(kid, item.price);
  need(short === 0, goal ? `You have ${fmt(fun + goal)} you could use, counting what you saved for ${from!.title}.` : `You have ${fmt(fun)} in Fun right now.`);
  const purchase: Purchase = {
    ...plain(item),
    id: ctx.id(),
    at: ctx.now,
    how: waitId ? "waited" : "now",
    reflectAt: ctx.now + reflectDelay(kid, ctx.now),
    ...(from && goal > 0 && { fromGoal: { goalId: from.id, title: from.title, amount: goal } }),
  };
  const next = post(withoutWait(kid, waitId), { kind: "purchase", label: purchase.title, emoji: item.emoji, spend: -fun, ...(purchase.fromGoal && { goal: -goal, goalId: from!.id }) }, ctx);
  return { ...next, purchases: [purchase, ...next.purchases] };
}

/** For returns and mistakes. Each part goes back where it came from, if there's still a goal there with room. */
export function removePurchase(kid: Kid, a: { id: string }, ctx: Ctx): Kid {
  const p = find(kid.purchases, a.id);
  need(p.how !== "goal", "This came from a finished goal, so it stays in your story.");
  const goal = kid.goals.find((g) => g.id === p.fromGoal?.goalId && !g.reachedAt);
  const back = goal ? Math.min(p.fromGoal!.amount, goalRoom(kid, goal)) : 0;
  const next = post(kid, { kind: "refund", label: p.title, emoji: p.emoji, spend: p.price - back, ...(back > 0 && { goal: back, goalId: goal!.id }) }, ctx);
  return { ...next, purchases: next.purchases.filter((x) => x.id !== p.id) };
}

export function skipIt(kid: Kid, { item, waitId }: Choice, ctx: Ctx): Kid {
  checkItem(item);
  const next = withoutWait(kid, waitId);
  return { ...next, skips: [{ ...plain(item), id: ctx.id(), at: ctx.now }, ...next.skips] };
}

export function sleepOnIt(kid: Kid, { item }: Choice, ctx: Ctx): Kid {
  checkItem(item);
  return { ...kid, waits: [{ ...plain(item), id: ctx.id(), at: ctx.now, readyAt: ctx.now + DAY_MS }, ...kid.waits] };
}

export function dropWait(kid: Kid, a: { id: string }): Kid {
  return withoutWait(kid, a.id);
}

export function reflect(kid: Kid, a: { id: string } & Omit<Reflection, "at">, ctx: Ctx): Kid {
  const { id, note, happiness, again, worthIt } = a;
  find(kid.purchases, id);
  const reflection: Reflection = { happiness, again, worthIt, at: ctx.now, ...(note?.trim() && { note: note.trim() }) };
  return { ...kid, purchases: patchIn(kid.purchases, id, { reflection }) };
}
