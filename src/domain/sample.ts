import { addMoney, feedVault, giveAway, openGift, runPaydays, sendCheer, sendGift, settleHandoff } from "./bank";
import { addGoal, approveMatch, boostGoal, type GoalInput } from "./goals";
import { newKid, type NewKid } from "./kid";
import { approveOpportunity, postOpportunity, proposeOpportunity, startIdea, submitOpportunity, takeOpportunity } from "./opportunities";
import { buy, reflect, skipIt, sleepOnIt } from "./spending";
import { matchDue } from "./selectors";
import { DAY_MS, nextWeekday } from "./time";
import type { Ctx, Family, Kid, Reflection, Temptation } from "./types";

/**
 * Ada, Jules and Rio. Their history is played through the same rules as a real
 * family, so every number on a sample screen is one the app actually computed.
 */
export function sampleFamily(now: number): Family {
  const start = now - 45 * DAY_MS;
  return {
    version: 2, sample: true, createdAt: start, parentName: "Sam",
    pin: null, pinResetAt: null, lastKidId: null,
    kids: [ada(now), jules(now), rio(now)],
  };
}

type Rule<A> = (kid: Kid, args: A, ctx: Ctx) => Kid;

type Step = { daysAgo: number; run: (kid: Kid, ctx: Ctx) => Kid };

const titled = (list: { id: string; title: string }[], title: string) => list.find((x) => x.title === title)!.id;

/** A kid's story, told in any order and replayed oldest first, with paydays along the way. */
class Story {
  private n = 0;
  private steps: Step[] = [];
  private start: Kid;
  constructor(private prefix: string, private now: number, input: NewKid, look: Partial<Kid>) {
    const ctx = this.ctx(45);
    this.start = { ...newKid(input, ctx), ...look, onboarded: true, nextPaydayAt: nextWeekday(ctx.now, input.payday) };
  }
  private ctx(daysAgo: number): Ctx {
    return { now: this.now - daysAgo * DAY_MS, id: () => `${this.prefix}-${++this.n}` };
  }
  private step(daysAgo: number, run: Step["run"]): this {
    this.steps.push({ daysAgo, run });
    return this;
  }
  day<A>(daysAgo: number, rule: Rule<A>, args: A): this {
    return this.step(daysAgo, (kid, ctx) => rule(kid, args, ctx));
  }
  boost(daysAgo: number, title: string, amount: number) {
    return this.step(daysAgo, (kid, ctx) => boostGoal(kid, { goalId: titled(kid.goals, title), amount }, ctx));
  }
  matchAll(daysAgo: number) {
    return this.step(daysAgo, (kid, ctx) =>
      kid.goals.reduce((k, g) => (matchDue(k, g.id) > 0 ? approveMatch(k, { goalId: g.id }, ctx) : k), kid));
  }
  took(daysAgo: number, title: string) {
    return this.step(daysAgo, (kid, ctx) => takeOpportunity(kid, { id: titled(kid.opportunities, title) }, ctx));
  }
  submitted(daysAgo: number, title: string, earned?: number) {
    return this.step(daysAgo, (kid, ctx) => submitOpportunity(kid, { id: titled(kid.opportunities, title), earned }, ctx));
  }
  worked(daysAgo: number, input: Parameters<typeof postOpportunity>[1], source: "parent" | "world") {
    if (source === "parent") this.day(daysAgo + 1, postOpportunity, input).took(daysAgo + 1, input.title);
    else this.day(daysAgo + 1, startIdea, input);
    return this.submitted(daysAgo, input.title).step(daysAgo, (kid, ctx) => approveOpportunity(kid, { id: titled(kid.opportunities, input.title) }, ctx));
  }
  bought(daysAgo: number, item: Temptation, look?: Omit<Reflection, "at">) {
    this.day(daysAgo, buy, { item });
    if (look) this.step(Math.max(0, daysAgo - 8), (kid, ctx) => reflect(kid, { id: titled(kid.purchases, item.title), ...look }, ctx));
    return this;
  }
  gave(daysAgo: number, amount: number) {
    return this.step(daysAgo, (kid, ctx) => giveAway(kid, { amount, cause: kid.cause! }, ctx))
      .step(daysAgo - 1, (kid, ctx) => settleHandoff(kid, { id: kid.handoffs[0].id }, ctx));
  }
  gift(daysAgo: number, from: string, note: string, amount: number, to: { goal?: number; give?: number; vault?: number }) {
    return this.day(daysAgo, sendGift, { from, note, amount }).step(daysAgo, (kid, ctx) => openGift(kid, { id: kid.gifts[0].id, ...to }, ctx));
  }
  finish(cheer: string, emoji: string): Kid {
    this.day(0, sendCheer, { emoji, text: cheer, from: "Sam" });
    const oldestFirst = [...this.steps].sort((a, b) => b.daysAgo - a.daysAgo);
    const end = oldestFirst.reduce((kid, { daysAgo, run }) => {
      const ctx = this.ctx(daysAgo);
      return run(runPaydays(kid, ctx), ctx);
    }, this.start);
    return { ...end, news: end.news.slice(0, 1) };
  }
}

const goal = (title: string, emoji: string, target: number, category: GoalInput["category"], visual: GoalInput["visual"]): GoalInput => ({
  title, emoji, target: target * 100, category, visual,
});

const item = (title: string, emoji: string, price: number, kind: Temptation["kind"]): Temptation => ({ title, emoji, price: price * 100, kind });

function ada(now: number): Kid {
  const s = new Story("ada", now, { name: "Ada", age: 7, weekly: 500, payday: 6, vaultRate: 5, match: { percent: 50, scope: "all" } }, {
    avatar: "🦄", bonus: 200, vaultMatch: { percent: 100, cap: 5000, upTo: 0 },
    cause: { title: "Puppy rescue", emoji: "🐶" }, dream: { title: "First real bike", emoji: "🚲", age: 10 },
  });
  s.day(44, addGoal, goal("Zoo day with Grandma", "🦁", 60, "experience", "coins"))
    .day(44, addGoal, goal("Sparkle unicorn", "🦄", 35, "thing", "tree"))
    .gift(43, "Uncle Ben", "Happy birthday, Ada!", 2000, { goal: 500, vault: 500 })
    .worked(33, { title: "Rake the leaves", emoji: "🍂", payout: 400, effort: "medium" }, "parent")
    .matchAll(22)
    .bought(21, item("Surprise blind bag", "🎁", 6, "treat"), { happiness: 2, again: false, worthIt: false, note: "I got the same one again" })
    .worked(15, { title: "Water the plants all week", emoji: "🪴", payout: 300, effort: "easy", repeats: true }, "parent")
    .bought(5, item("Sticker pack", "🎨", 4, "treat"))
    .boost(8, "Zoo day with Grandma", 200)
    .day(3, postOpportunity, { title: "Feed the dog all week", emoji: "🐶", payout: 300, effort: "easy", repeats: true })
    .day(2, postOpportunity, { title: "Tidy the toy bin", emoji: "🧸", payout: 200, effort: "easy", needsPhoto: true })
    .day(2, postOpportunity, { title: "Set the table for dinner", emoji: "🍽️", payout: 100, effort: "easy", repeats: true })
    .took(1, "Set the table for dinner")
    .submitted(0, "Set the table for dinner")
    .day(0, sendGift, { from: "Grandma", note: "For my favorite zoo buddy. Love you!", amount: 2500 })
    .day(0, proposeOpportunity, { title: "Lemonade stand Saturday", emoji: "🍋", payout: 1000, effort: "medium" });
  return s.finish("I saw you share your snack with Theo today. That was kind.", "💛");
}

function jules(now: number): Kid {
  const s = new Story("jules", now, { name: "Jules", age: 11, weekly: 1800, payday: 6, vaultRate: 5, match: { percent: 25, scope: "all" } }, {
    avatar: "🛹", split: { goal: 50, spend: 20, give: 10, vault: 20 }, bonus: 1000, vaultMatch: { percent: 50, cap: 20_000, upTo: 0 },
    cause: { title: "Animal shelter", emoji: "🐾" }, dream: { title: "Used car", emoji: "🚗", age: 17 },
  });
  s.day(45, addMoney, { amount: 4000, label: "Moved over from the piggy bank", to: "spend" })
    .day(45, addMoney, { amount: 18000, label: "Moved over from savings", to: "vault" })
    .day(44, addGoal, goal("Summer skate camp", "🛹", 180, "experience", "tree"))
    .day(44, addGoal, goal("Nintendo Switch 2", "🎮", 449, "thing", "rocket"))
    .worked(33, { title: "Mow the front lawn", emoji: "🌱", payout: 1500, effort: "medium", repeats: true }, "parent")
    .bought(30, item("Movie night with Kai", "🎬", 22, "experience"), { happiness: 5, again: true, worthIt: true, note: "We still quote it" })
    .matchAll(28)
    .worked(24, { title: "Walk the Petersons' dog", emoji: "🐕", payout: 1200, effort: "easy" }, "world")
    .bought(20, item("Roblox skin pack", "👾", 14, "treat"), { happiness: 2, again: false, worthIt: false })
    .bought(19, item("Slime kit", "🫧", 6, "thing"), { happiness: 3, again: false, worthIt: true })
    .gave(16, 500)
    .gift(14, "Aunt Mei", "Have some fun with this", 4000, { goal: 1000, vault: 1000 })
    .day(12, skipIt, { item: item("Cool hoodie", "👕", 60, "thing") })
    .bought(11, item("Climbing gym", "🧗", 15, "experience"), { happiness: 4, again: true, worthIt: true })
    .bought(9, item("Phone charm", "🔗", 8, "thing"))
    .boost(6, "Summer skate camp", 300)
    .day(3, postOpportunity, { title: "Clean out the garage", emoji: "🧹", payout: 2000, effort: "stretch", needsPhoto: true })
    .day(2, sleepOnIt, { item: item("New skate wheels", "🛞", 28, "thing") })
    .day(1, proposeOpportunity, { title: "Wash the car", emoji: "🧽", payout: 1000, effort: "medium" })
    .day(1, startIdea, { title: "Resell outgrown Legos", emoji: "🧱", payout: 4000, effort: "stretch" });
  return s.finish("You slept on those wheels instead of grabbing them. Proud of you, whatever you pick.", "👏");
}

function rio(now: number): Kid {
  const s = new Story("rio", now, { name: "Rio", age: 16, weekly: 3500, payday: 5, vaultRate: 5, match: { percent: 15, scope: "experiences" } }, {
    avatar: "🎧", split: { goal: 40, spend: 25, give: 5, vault: 30 }, bonus: 2000, vaultMatch: { percent: 100, cap: 50_000, upTo: 0 },
    cause: { title: "Climate fund", emoji: "🌍" }, dream: { title: "College", emoji: "🎓", age: 18 },
  });
  s.day(45, addMoney, { amount: 9000, label: "Summer job savings", to: "spend" })
    .day(45, addMoney, { amount: 160000, label: "Summer job savings", to: "vault" })
    .day(44, addGoal, goal("Photography lens", "📷", 320, "thing", "coins"))
    .day(44, addGoal, goal("Concert with friends", "🎟️", 180, "experience", "rocket"))
    .worked(37, { title: "Tutor algebra", emoji: "📐", payout: 6000, effort: "medium" }, "world")
    .bought(34, item("Bowling with the team", "🎳", 25, "experience"), { happiness: 5, again: true, worthIt: true })
    .worked(26, { title: "Detail the neighbor's car", emoji: "🧽", payout: 7500, effort: "medium" }, "world")
    .bought(22, item("Late-night delivery", "🍕", 28, "treat"), { happiness: 1, again: false, worthIt: false, note: "Cold by the time it came" })
    .day(19, skipIt, { item: item("Sneaker drop", "👟", 180, "thing") })
    .bought(17, item("Second-hand film camera", "📸", 45, "thing"), { happiness: 3, again: true, worthIt: true })
    .gave(15, 500)
    .day(12, feedVault, { amount: 1500 })
    .bought(10, item("Beach day", "🏖️", 20, "experience"), { happiness: 5, again: true, worthIt: true })
    .bought(9, item("Phone case", "📱", 24, "thing"))
    .boost(5, "Concert with friends", 1000)
    .day(3, postOpportunity, { title: "Build the family photo book", emoji: "🖼️", payout: 4500, effort: "stretch" })
    .day(2, startIdea, { title: "Weekend cafe shift", emoji: "☕", payout: 11000, effort: "stretch" })
    .submitted(0, "Weekend cafe shift", 11000);
  return s.finish("The photos you took last week are really good. Print one for the hallway?", "📷");
}
