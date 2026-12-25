import type { Cents, Split } from "./types";

const MAX_CENTS = 100_000_00;

/** "$12", "$12.50", "-$3.50". Cents only appear when there are some. */
export function fmt(cents: Cents): string {
  const abs = Math.abs(cents);
  const dollars = Math.floor(abs / 100).toString().replace(/\B(?=(\d{3})+$)/g, ",");
  const rest = abs % 100;
  return `${cents < 0 ? "-" : ""}$${dollars}${rest ? `.${String(rest).padStart(2, "0")}` : ""}`;
}

/** For projections, where the exact cents would be false precision: "$950", "$10k", "$12.5k", "$2.3M". */
export function fmtShort(cents: Cents): string {
  const d = cents / 100;
  const short = (n: number) => n.toFixed(1).replace(/\.0$/, "");
  if (d >= 999_950) return `$${short(d / 1_000_000)}M`;
  if (d >= 10_000) return `$${short(d / 1000)}k`;
  return fmt(Math.round(d) * 100);
}

/** Reads what someone typed. Null means "not an amount" (including negatives and over $100,000). */
export function parseMoney(text: string): Cents | null {
  const m = /^\$?(\d*)(?:\.(\d{0,2}))?$/.exec(text.trim().replace(/,/g, ""));
  if (!m || (!m[1] && !m[2])) return null;
  const cents = Number(m[1] || 0) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
  return cents > MAX_CENTS ? null : cents;
}

/** Splits by percent. Fun takes the rounding remainder so the parts always add up. */
export function splitCents(amount: Cents, split: Split): Split {
  const goal = Math.floor((amount * split.goal) / 100);
  const give = Math.floor((amount * split.give) / 100);
  const vault = Math.floor((amount * split.vault) / 100);
  return { goal, spend: amount - goal - give - vault, give, vault };
}

/** What a match of `percent` adds to each dollar, the way you'd say it. */
export const perDollar = (percent: number): string => (percent < 100 ? `${percent}¢` : fmt(percent));
