import type { Cents, Ctx, Kid, LedgerEntry, LedgerKind, News } from "./types";

export type Balances = { spend: Cents; give: Cents; vault: Cents; goals: Cents; total: Cents };

export function balances(kid: Pick<Kid, "ledger">): Balances {
  const b = { spend: 0, give: 0, vault: 0, goals: 0, total: 0 };
  for (const e of kid.ledger) {
    b.spend += e.spend;
    b.give += e.give;
    b.vault += e.vault;
    b.goals += e.goal;
  }
  b.total = b.spend + b.give + b.vault + b.goals;
  return b;
}

type Move = { kind: LedgerKind; label: string; emoji: string } & Partial<
  Pick<LedgerEntry, "spend" | "give" | "vault" | "goal" | "goalId">
>;

export function post(kid: Kid, move: Move, ctx: Ctx): Kid {
  const entry: LedgerEntry = { id: ctx.id(), at: ctx.now, spend: 0, give: 0, vault: 0, goal: 0, ...move };
  return { ...kid, ledger: [...kid.ledger, entry] };
}

const NEWS_LIMIT = 30;

export function announce(kid: Kid, news: Omit<News, "id" | "at">, ctx: Ctx): Kid {
  return { ...kid, news: [{ id: ctx.id(), at: ctx.now, ...news }, ...kid.news].slice(0, NEWS_LIMIT) };
}
