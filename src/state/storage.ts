import { checkFamily } from "../domain/family";
import type { Family } from "../domain/types";

export type KeyValue = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
};

export const FAMILY_KEY = "smartspenders/family";
const DAMAGED_KEY = "smartspenders/damaged";

export function createStorage(kv: KeyValue) {
  // Writes go one at a time, so a slow early write can't land on top of a later one.
  let last: Promise<unknown> = Promise.resolve();

  return {
    async load(): Promise<{ family: Family | null; damaged: boolean }> {
      const raw = await kv.getItem(FAMILY_KEY);
      if (raw === null) return { family: null, damaged: false };
      try {
        return { family: checkFamily(JSON.parse(raw)), damaged: false };
      } catch {
        await kv.setItem(DAMAGED_KEY, raw);
        return { family: null, damaged: true };
      }
    },

    /** Resolves to false when the device wouldn't save. */
    save(family: Family | null): Promise<boolean> {
      const write = last.then(() => (family ? kv.setItem(FAMILY_KEY, JSON.stringify(family)) : kv.removeItem(FAMILY_KEY)));
      last = write.catch(() => {});
      return write.then(
        () => true,
        () => false
      );
    },
  };
}
