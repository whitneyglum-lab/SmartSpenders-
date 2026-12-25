import { describe, expect, test } from "vitest";
import { addGoal } from "../goals";
import { balances } from "../ledger";
import {
  acceptProposal, approveOpportunity, dropOpportunity, postOpportunity, proposeOpportunity,
  sendBack, startIdea, submitOpportunity, takeOpportunity,
} from "../opportunities";
import { inbox, photoIds, weeklyIncome, weekStreak } from "../selectors";
import type { Kid } from "../types";
import { ctx, DAY, makeKid, NOW } from "./helpers";

const LAWN = { title: "Mow the lawn", emoji: "🌱", payout: 1500, effort: "medium", repeats: false } as const;
const only = (k: Kid) => k.opportunities[0];

function finished(repeats = false) {
  let kid = postOpportunity(makeKid(), { ...LAWN, repeats }, ctx());
  const id = only(kid).id;
  kid = takeOpportunity(kid, { id }, ctx());
  return { kid: submitOpportunity(kid, { id }, ctx()), id };
}

describe("from home", () => {
  test("no money moves until a grown-up says it's done", () => {
    const { kid, id } = finished();
    expect(balances(kid).total).toBe(0);
    const paid = approveOpportunity(kid, { id }, ctx());
    expect(balances(paid)).toMatchObject({ spend: 900, give: 150, vault: 450 });
    expect(only(paid).status).toBe("done");
  });
  test("can't be paid twice", () => {
    const { kid, id } = finished();
    const paid = approveOpportunity(kid, { id }, ctx());
    expect(() => approveOpportunity(paid, { id }, ctx())).toThrow();
  });
  test("a repeating one opens again after it's paid", () => {
    const { kid, id } = finished(true);
    expect(only(approveOpportunity(kid, { id }, ctx())).status).toBe("open");
  });
  test("not quite yet goes back to the kid with a kind note", () => {
    const { kid, id } = finished();
    const back = sendBack(kid, { id, note: "Just the edges left" }, ctx());
    expect(only(back)).toMatchObject({ status: "taken", note: "Just the edges left" });
    expect(back.news[0].body).toContain("Just the edges left");
  });
});

describe("showing your work", () => {
  const taken = (needsPhoto: boolean) => {
    const kid = postOpportunity(makeKid(), { ...LAWN, needsPhoto, repeats: true }, ctx());
    return { kid: takeOpportunity(kid, { id: only(kid).id }, ctx()), id: only(kid).id };
  };

  test("when a grown-up asks for a photo, it can't be handed in without one", () => {
    const { kid, id } = taken(true);
    expect(() => submitOpportunity(kid, { id }, ctx())).toThrow(/photo/);
    expect(only(submitOpportunity(kid, { id, photoId: "p1" }, ctx()))).toMatchObject({ status: "submitted", photoId: "p1" });
  });
  test("otherwise a photo is welcome but not needed", () => {
    const { kid, id } = taken(false);
    expect(only(submitOpportunity(kid, { id }, ctx())).status).toBe("submitted");
    expect(photoIds(submitOpportunity(kid, { id, photoId: "p1" }, ctx()))).toEqual(["p1"]);
  });
  test("the photo is let go as soon as a grown-up has answered", () => {
    const { kid, id } = taken(true);
    const sent = submitOpportunity(kid, { id, photoId: "p1" }, ctx());
    expect(photoIds(approveOpportunity(sent, { id }, ctx()))).toEqual([]);
    expect(photoIds(sendBack(sent, { id, note: "" }, ctx()))).toEqual([]);
  });
});

describe("from the kid", () => {
  test("a proposal needs a yes before it can be taken, and the grown-up can change the price", () => {
    let kid = proposeOpportunity(makeKid(), LAWN, ctx());
    const id = only(kid).id;
    expect(() => takeOpportunity(kid, { id }, ctx())).toThrow();
    kid = acceptProposal(kid, { id, payout: 1200 }, ctx());
    expect(only(kid)).toMatchObject({ status: "open", payout: 1200 });
  });
  test("a self-started idea reports what it actually earned", () => {
    let kid = startIdea(makeKid(), { title: "Lemonade stand", emoji: "🍋", payout: 1000, effort: "medium" }, ctx());
    const id = only(kid).id;
    expect(only(kid)).toMatchObject({ source: "world", status: "taken" });
    kid = submitOpportunity(kid, { id, earned: 1750 }, ctx());
    expect(balances(approveOpportunity(kid, { id }, ctx())).total).toBe(1750);
  });
  test("putting one back: from home it reopens, a self-started one goes away", () => {
    let home = postOpportunity(makeKid(), LAWN, ctx());
    home = takeOpportunity(home, { id: only(home).id }, ctx());
    expect(only(dropOpportunity(home, { id: only(home).id }, ctx())).status).toBe("open");
    const world = startIdea(makeKid(), LAWN, ctx());
    expect(dropOpportunity(world, { id: only(world).id }, ctx()).opportunities).toHaveLength(0);
  });
});

test("the inbox holds everything waiting on a grown-up, oldest first", () => {
  const { kid } = finished();
  const more = proposeOpportunity(kid, LAWN, ctx(NOW + 1000));
  expect(inbox(more).map((i) => i.type)).toEqual(["finished", "proposal"]);
});

describe("weeklyIncome", () => {
  test("adds recent earnings to weekly money", () => {
    const { kid, id } = finished();
    const paid = approveOpportunity({ ...kid, createdAt: NOW - 28 * DAY }, { id }, ctx());
    expect(weeklyIncome(paid, NOW)).toBe(1000 + 375);
  });
  test("counts the part that went to a goal too", () => {
    let kid = addGoal(makeKid({ createdAt: NOW - 28 * DAY, split: { goal: 60, spend: 20, give: 10, vault: 10 } }), { title: "Camp", emoji: "🛹", target: 9000, category: "experience", visual: "tree" }, ctx());
    kid = startIdea(kid, LAWN, ctx());
    kid = submitOpportunity(kid, { id: only(kid).id }, ctx());
    expect(weeklyIncome(approveOpportunity(kid, { id: only(kid).id }, ctx()), NOW)).toBe(1000 + 375);
  });
  test("ignores work from more than four weeks ago", () => {
    const { kid, id } = finished();
    const paid = approveOpportunity(kid, { id }, ctx());
    expect(weeklyIncome(paid, NOW + 29 * DAY)).toBe(1000);
  });
});

describe("weekStreak", () => {
  const skipAt = (at: number) => ({ id: `${at}`, at, title: "x", emoji: "x", price: 100, kind: "treat" as const });
  test("counts back-to-back weeks with an on-purpose money move", () =>
    expect(weekStreak(makeKid({ skips: [NOW, NOW - 7 * DAY, NOW - 14 * DAY].map(skipAt) }), NOW)).toBe(3));
  test("this week not having one yet doesn't break it", () =>
    expect(weekStreak(makeKid({ skips: [NOW - 7 * DAY, NOW - 14 * DAY].map(skipAt) }), NOW)).toBe(2));
  test("a missed week does", () =>
    expect(weekStreak(makeKid({ skips: [NOW, NOW - 14 * DAY].map(skipAt) }), NOW)).toBe(1));
  test("starts at zero", () => expect(weekStreak(makeKid(), NOW)).toBe(0));
});
