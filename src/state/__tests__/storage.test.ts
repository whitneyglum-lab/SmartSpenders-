import { describe, expect, test } from "vitest";
import { sampleFamily } from "../../domain/family";
import { createStorage, type KeyValue } from "../storage";

function memory(initial: Record<string, string> = {}) {
  const data = { ...initial };
  const kv: KeyValue = {
    getItem: async (k) => data[k] ?? null,
    setItem: async (k, v) => void (data[k] = v),
    removeItem: async (k) => void delete data[k],
  };
  return { kv, data };
}
const family = sampleFamily(Date.now());

test("what is saved comes back the same, PIN included", async () => {
  const { kv } = memory();
  await createStorage(kv).save({ ...family, pin: "1234" });
  expect(await createStorage(kv).load()).toEqual({ family: { ...family, pin: "1234" }, damaged: false });
});

test("a first visit has nothing to load", async () =>
  expect(await createStorage(memory().kv).load()).toEqual({ family: null, damaged: false }));

test("unreadable data is set aside, never overwritten", async () => {
  const { kv, data } = memory({ "smartspenders/family": "{oops" });
  const storage = createStorage(kv);
  expect(await storage.load()).toEqual({ family: null, damaged: true });
  await storage.save(family);
  expect(data["smartspenders/damaged"]).toBe("{oops");
});

describe("quick changes in a row", () => {
  test("the last one wins even when an earlier write is slow", async () => {
    const { kv, data } = memory();
    const delays = [30, 0, 0];
    const slow: KeyValue = {
      ...kv,
      setItem: async (k, v) => {
        await new Promise((r) => setTimeout(r, delays.shift()));
        await kv.setItem(k, v);
      },
    };
    const storage = createStorage(slow);
    await Promise.all(["A", "B", "C"].map((parentName) => storage.save({ ...family, parentName })));
    expect(JSON.parse(data["smartspenders/family"]).parentName).toBe("C");
  });
});

test("reports when the device refuses to save", async () => {
  const { kv } = memory();
  const full: KeyValue = { ...kv, setItem: () => Promise.reject(new Error("quota")) };
  expect(await createStorage(full).save(family)).toBe(false);
  expect(await createStorage(kv).save(family)).toBe(true);
});

test("clearing removes the family", async () => {
  const { kv } = memory();
  const storage = createStorage(kv);
  await storage.save(family);
  await storage.save(null);
  expect((await storage.load()).family).toBeNull();
});
