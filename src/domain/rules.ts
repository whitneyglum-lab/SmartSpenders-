import type { Cents } from "./types";

/** Something a person tried that the rules don't allow. The message is shown to them, so write it kindly. */
export class RuleError extends Error {}

export function need(ok: unknown, message: string): asserts ok {
  if (!ok) throw new RuleError(message);
}

export function needAmount(amount: Cents) {
  need(Number.isSafeInteger(amount) && amount > 0, "Enter an amount more than $0.");
}

export function find<T extends { id: string }>(list: T[], id: string): T {
  const item = list.find((x) => x.id === id);
  need(item, "That isn't here any more.");
  return item;
}

export function patchIn<T extends { id: string }>(list: T[], id: string, patch: Partial<T>): T[] {
  return list.map((x) => (x.id === id ? { ...x, ...patch } : x));
}
