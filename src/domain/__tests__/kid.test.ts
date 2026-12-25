import { describe, expect, test } from "vitest";
import { updateKid } from "../kid";
import { conversationStarters } from "../starters";
import { ageNow } from "../time";
import type { Purchase } from "../types";
import { ctx, DAY, makeKid, NOW } from "./helpers";

describe("updateKid", () => {
  test("moving payday reschedules the next one", () => {
    const kid = updateKid(makeKid({ payday: 6 }), { payday: 5 }, ctx());
    expect(new Date(kid.nextPaydayAt).getDay()).toBe(5);
    expect(kid.nextPaydayAt).toBeGreaterThan(NOW);
  });
  test("changing anything else leaves the next payday alone", () => {
    const kid = makeKid();
    expect(updateKid(kid, { weekly: 500, payday: kid.payday }, ctx()).nextPaydayAt).toBe(kid.nextPaydayAt);
  });
  test("a new age counts from today", () => {
    const later = NOW + 400 * DAY;
    const kid = updateKid(makeKid({ age: 8 }), { age: 10 }, ctx(later));
    expect(ageNow(kid, later)).toBe(10);
  });
  test("refuses an empty name, an age outside 5 to 18, or a split that isn't 100%", () => {
    expect(() => updateKid(makeKid(), { name: "  " }, ctx())).toThrow();
    expect(() => updateKid(makeKid(), { age: 3 }, ctx())).toThrow();
    expect(() => updateKid(makeKid(), { split: { spend: 50, give: 20, vault: 20 } }, ctx())).toThrow();
  });
});

describe("conversationStarters", () => {
  const bought = (title: string, happiness: 1 | 5) =>
    ({ id: title, at: NOW, title, price: 1000, kind: "thing", how: "now", reflection: { at: NOW, happiness, again: false, worthIt: false } }) as Purchase;

  test("come from what actually happened", () => {
    const text = conversationStarters(makeKid({ purchases: [bought("Slime kit", 1), bought("Zoo day", 5)] }), NOW).join("\n");
    expect(text).toContain("Slime kit");
    expect(text).toContain("Zoo day");
  });
  test("always offer something, even on day one, and never more than three", () => {
    expect(conversationStarters(makeKid(), NOW).length).toBeGreaterThan(0);
    const busy = makeKid({ purchases: [bought("A", 1), bought("B", 5)], dream: { title: "Car", emoji: "🚗", age: 17 }, skips: [{ id: "s", at: NOW, title: "Hoodie", emoji: "👕", price: 6000, kind: "thing" }], waits: [{ id: "w", at: NOW, readyAt: NOW, title: "Wheels", emoji: "🛞", price: 100, kind: "thing" }] });
    expect(conversationStarters(busy, NOW)).toHaveLength(3);
  });
  test("leave old news behind", () => {
    const text = conversationStarters(makeKid({ purchases: [bought("Slime kit", 1)] }), NOW + 60 * DAY).join("\n");
    expect(text).not.toContain("Slime kit");
  });
});
