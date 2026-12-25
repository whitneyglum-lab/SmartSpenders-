import type { Cents } from "./types";

type Plan = { start: Cents; weekly: Cents; rate: number };

/** What the Vault becomes with weekly deposits, compounding weekly, matching how paydays post interest. */
export function projectVault({ start, weekly, rate, years }: Plan & { years: number }): Cents {
  const weeks = Math.round(years * 52);
  const r = rate / 100 / 52;
  if (r === 0) return Math.round(start + weekly * weeks);
  const grown = Math.pow(1 + r, weeks);
  return Math.round(start * grown + weekly * ((grown - 1) / r));
}

/** What one amount becomes if it is left alone to grow. */
export function futureValue(amount: Cents, years: number, rate: number): Cents {
  return projectVault({ start: amount, weekly: 0, years, rate });
}

export type GrowthPoint = { year: number; putIn: Cents; total: Cents };

export function growthSeries({ years, ...plan }: Plan & { years: number }): GrowthPoint[] {
  return Array.from({ length: years + 1 }, (_, year) => ({
    year,
    putIn: plan.start + plan.weekly * 52 * year,
    total: projectVault({ ...plan, years: year }),
  }));
}

/** Three answers to "what does it become?": only what went in, the real one, and far too much. */
export function growthGuess(plan: { weekly: Cents; years: number; rate: number }): { putIn: Cents; answer: Cents; choices: Cents[] } {
  const putIn = plan.weekly * 52 * plan.years;
  const answer = projectVault({ start: 0, ...plan });
  return { putIn, answer, choices: [putIn, answer, answer * 2] };
}
