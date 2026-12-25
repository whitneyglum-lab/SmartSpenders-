import type { KeyValue } from "./storage";

const PREFIX = "smartspenders/photo/";

/**
 * Photos of finished work. They stay on this device, apart from the family's data, so they're never in a backup.
 * Each one is deleted as soon as a grown-up has answered.
 */
export function createPhotos(kv: KeyValue & { getAllKeys(): Promise<readonly string[]> }) {
  return {
    /** `picture` is a small JPEG as a data: address. False means the device wouldn't save it. */
    keep: (id: string, picture: string): Promise<boolean> =>
      kv.setItem(PREFIX + id, picture).then(
        () => true,
        () => false
      ),
    get: (id: string): Promise<string | null> => kv.getItem(PREFIX + id),
    /** Deletes every photo that isn't still wanted. */
    async tidy(wanted: string[]): Promise<void> {
      const keys = (await kv.getAllKeys()).filter((k) => k.startsWith(PREFIX) && !wanted.includes(k.slice(PREFIX.length)));
      await Promise.all(keys.map((k) => kv.removeItem(k)));
    },
  };
}
