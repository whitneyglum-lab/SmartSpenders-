import { newKid } from "../kid";
import type { Ctx, Kid } from "../types";

export const DAY = 24 * 60 * 60 * 1000;
/** Wednesday, 7 January 2026, noon local time. */
export const NOW = new Date(2026, 0, 7, 12).getTime();

let n = 0;
export function ctx(now = NOW): Ctx {
  return { now, id: () => `id${++n}` };
}

export function makeKid(patch: Partial<Kid> = {}): Kid {
  return {
    ...newKid({ name: "Jules", age: 11, weekly: 1000, payday: 6 }, ctx()),
    split: { goal: 0, spend: 60, give: 10, vault: 30 },
    ...patch,
  };
}
