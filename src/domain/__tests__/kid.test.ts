import { describe, expect, test } from "vitest";
import { ageFrom, newKid, setView, updateKid } from "../kid";
import { viewFor } from "../selectors";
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
  test("takes any age up to 18, babies too", () => {
    for (const age of [0, 1, 3, 18]) expect(ageNow(updateKid(makeKid(), { age }, ctx()), NOW)).toBe(age);
  });
  test("refuses an empty name, an age that isn't 0 to 18, or a split that isn't 100%", () => {
    expect(() => updateKid(makeKid(), { name: "  " }, ctx())).toThrow();
    for (const age of [-1, 3.5, 19]) expect(() => updateKid(makeKid(), { age }, ctx())).toThrow();
    expect(() => updateKid(makeKid(), { split: { goal: 10, spend: 50, give: 20, vault: 10 } }, ctx())).toThrow();
  });
});

test("an age box counts once it holds a whole number up to 18, and an empty one is not a baby", () => {
  expect(["0", "3", " 5 ", "18"].map(ageFrom)).toEqual([0, 3, 5, 18]);
  expect(["", " ", "19", "3.5", "-1", "two"].map(ageFrom)).toEqual([null, null, null, null, null, null]);
});

test("a new kid is held to the same ages", () => {
  expect(newKid({ name: "Bo", age: 3, weekly: 0, payday: 6 }, ctx()).age).toBe(3);
  expect(() => newKid({ name: "Bo", age: 40, weekly: 0, payday: 6 }, ctx())).toThrow();
});

test("a new kid saves most of what they earn for a goal, with some for fun", () =>
  expect(newKid({ name: "Mo", age: 9, weekly: 500, payday: 6 }, ctx()).split).toEqual({ goal: 60, spend: 20, give: 10, vault: 10 }));

describe("game or regular", () => {
  test("younger kids start with the board, teens with the plain view", () => {
    expect(viewFor(makeKid({ age: 6 }), NOW)).toBe("game");
    expect(viewFor(makeKid({ age: 11 }), NOW)).toBe("game");
    expect(viewFor(makeKid({ age: 14 }), NOW)).toBe("regular");
  });
  test("anyone can switch, and it sticks", () => {
    expect(viewFor(setView(makeKid({ age: 14 }), { view: "game" }), NOW)).toBe("game");
    expect(viewFor(setView(makeKid({ age: 6 }), { view: "regular" }), NOW)).toBe("regular");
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
