import { expect, test } from "vitest";
import { createPhotos } from "../photos";
import type { KeyValue } from "../storage";

function memory() {
  const data: Record<string, string> = { "smartspenders/family": "{}" };
  const kv: KeyValue & { getAllKeys(): Promise<readonly string[]> } = {
    getItem: async (k) => data[k] ?? null,
    setItem: async (k, v) => void (data[k] = v),
    removeItem: async (k) => void delete data[k],
    getAllKeys: async () => Object.keys(data),
  };
  return { kv, data };
}

test("a photo comes back by its id", async () => {
  const photos = createPhotos(memory().kv);
  expect(await photos.keep("p1", "data:image/jpeg;base64,AAAA")).toBe(true);
  expect(await photos.get("p1")).toBe("data:image/jpeg;base64,AAAA");
  expect(await photos.get("nope")).toBeNull();
});

test("says so when the device is full", async () => {
  const { kv } = memory();
  const photos = createPhotos({ ...kv, setItem: () => Promise.reject(new Error("quota")) });
  expect(await photos.keep("p1", "x")).toBe(false);
});

test("tidying deletes every photo nobody is waiting on, and nothing else", async () => {
  const { kv, data } = memory();
  const photos = createPhotos(kv);
  await photos.keep("p1", "a");
  await photos.keep("p2", "b");
  await photos.tidy(["p2"]);
  expect(Object.keys(data).sort()).toEqual(["smartspenders/family", "smartspenders/photo/p2"]);
});
