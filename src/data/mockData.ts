import { AgeTierId } from "../theme/tiers";

export type Goal = {
  id: string;
  title: string;
  emoji: string;
  target: number;
  saved: number;
  weeklyContribution: number;
  category: "thing" | "experience" | "freedom" | "give";
};

export type Opportunity = {
  id: string;
  title: string;
  payout: number;
  source: "parent" | "world";
  effort: "easy" | "medium" | "stretch";
  emoji: string;
};

export type Reflection = {
  id: string;
  itemTitle: string;
  price: number;
  daysSince: number;
  stillHappy: 1 | 2 | 3 | 4 | 5;
  wouldBuyAgain: boolean;
  daysGoalDelayed: number;
};

export type Allocation = {
  spend: number;
  give: number;
  growth: number;
};

export type Cause = { name: string; emoji: string };
export type GrowthDream = { name: string; emoji: string; targetAge: number };

export type ProfileData = {
  name: string;
  age: number;
  spendBalance: number;
  giveBalance: number;
  growthBalance: number;
  giveCause: Cause;
  growthDream: GrowthDream;
  weeklyEarning: number;
  parentMatchRate: number;
  allocation: Allocation;
  growthApy: number;
  goals: Goal[];
  opportunities: Opportunity[];
  reflections: Reflection[];
  streakDays: number;
};

const LITTLES: ProfileData = {
  name: "Ada",
  age: 7,
  spendBalance: 18.5,
  giveBalance: 4,
  growthBalance: 32,
  giveCause: { name: "Puppy rescue", emoji: "🐶" },
  growthDream: { name: "First real bike", emoji: "🚲", targetAge: 10 },
  weeklyEarning: 6,
  parentMatchRate: 0.5,
  allocation: { spend: 0.5, give: 0.1, growth: 0.4 },
  growthApy: 0.05,
  streakDays: 4,
  goals: [
    {
      id: "g1",
      title: "Sparkle unicorn",
      emoji: "🦄",
      target: 35,
      saved: 18.5,
      weeklyContribution: 4,
      category: "thing",
    },
    {
      id: "g2",
      title: "Zoo day with Grandma",
      emoji: "🦁",
      target: 60,
      saved: 12,
      weeklyContribution: 2,
      category: "experience",
    },
  ],
  opportunities: [
    { id: "o1", title: "Feed the dog all week", payout: 3, source: "parent", effort: "easy", emoji: "🐶" },
    { id: "o2", title: "Tidy the toy bin", payout: 2, source: "parent", effort: "easy", emoji: "🧸" },
    { id: "o3", title: "Lemonade stand Saturday", payout: 10, source: "world", effort: "medium", emoji: "🍋" },
  ],
  reflections: [
    {
      id: "r1",
      itemTitle: "Surprise blind bag",
      price: 6,
      daysSince: 11,
      stillHappy: 2,
      wouldBuyAgain: false,
      daysGoalDelayed: 10,
    },
  ],
};

const TWEENS: ProfileData = {
  name: "Jules",
  age: 11,
  spendBalance: 84,
  giveBalance: 12,
  growthBalance: 215,
  giveCause: { name: "Animal shelter", emoji: "🐾" },
  growthDream: { name: "College ramen fund", emoji: "🎓", targetAge: 18 },
  weeklyEarning: 18,
  parentMatchRate: 0.25,
  allocation: { spend: 0.6, give: 0.1, growth: 0.3 },
  growthApy: 0.07,
  streakDays: 12,
  goals: [
    {
      id: "g1",
      title: "Nintendo Switch 2",
      emoji: "🎮",
      target: 449,
      saved: 64,
      weeklyContribution: 12,
      category: "thing",
    },
    {
      id: "g2",
      title: "Summer skate camp",
      emoji: "🛹",
      target: 280,
      saved: 20,
      weeklyContribution: 6,
      category: "experience",
    },
  ],
  opportunities: [
    { id: "o1", title: "Mow the front lawn", payout: 15, source: "parent", effort: "medium", emoji: "🌱" },
    { id: "o2", title: "Walk the Petersons' dog", payout: 12, source: "world", effort: "easy", emoji: "🐕" },
    { id: "o3", title: "Resell outgrown Legos", payout: 40, source: "world", effort: "stretch", emoji: "🧱" },
    { id: "o4", title: "Babysit little cousins", payout: 25, source: "world", effort: "medium", emoji: "👶" },
  ],
  reflections: [
    {
      id: "r1",
      itemTitle: "Roblox skin pack",
      price: 14,
      daysSince: 9,
      stillHappy: 2,
      wouldBuyAgain: false,
      daysGoalDelayed: 5,
    },
    {
      id: "r2",
      itemTitle: "Movie night with Kai",
      price: 22,
      daysSince: 20,
      stillHappy: 5,
      wouldBuyAgain: true,
      daysGoalDelayed: 8,
    },
  ],
};

const TEENS: ProfileData = {
  name: "Rio",
  age: 16,
  spendBalance: 612,
  giveBalance: 48,
  growthBalance: 1840,
  giveCause: { name: "Climate fund", emoji: "🌍" },
  growthDream: { name: "First apartment", emoji: "🏠", targetAge: 22 },
  weeklyEarning: 95,
  parentMatchRate: 0.15,
  allocation: { spend: 0.5, give: 0.05, growth: 0.45 },
  growthApy: 0.07,
  streakDays: 38,
  goals: [
    {
      id: "g1",
      title: "Concert tickets w/ friends",
      emoji: "🎟️",
      target: 180,
      saved: 95,
      weeklyContribution: 25,
      category: "experience",
    },
    {
      id: "g2",
      title: "Photography starter lens",
      emoji: "📷",
      target: 320,
      saved: 110,
      weeklyContribution: 30,
      category: "thing",
    },
  ],
  opportunities: [
    { id: "o1", title: "Tutor algebra (2 sessions)", payout: 60, source: "world", effort: "medium", emoji: "📐" },
    { id: "o2", title: "Detail neighbor's car", payout: 75, source: "world", effort: "medium", emoji: "🧽" },
    { id: "o3", title: "Sell prints on Etsy", payout: 150, source: "world", effort: "stretch", emoji: "🖼️" },
    { id: "o4", title: "Weekend cafe shift", payout: 110, source: "world", effort: "stretch", emoji: "☕" },
  ],
  reflections: [
    {
      id: "r1",
      itemTitle: "Late-night DoorDash run",
      price: 28,
      daysSince: 4,
      stillHappy: 1,
      wouldBuyAgain: false,
      daysGoalDelayed: 2,
    },
    {
      id: "r2",
      itemTitle: "Concert with friends",
      price: 95,
      daysSince: 31,
      stillHappy: 5,
      wouldBuyAgain: true,
      daysGoalDelayed: 7,
    },
  ],
};

export const PROFILES: Record<AgeTierId, ProfileData> = {
  littles: LITTLES,
  tweens: TWEENS,
  teens: TEENS,
};

export function projectGrowth({
  startingBalance,
  weeklyDeposit,
  years,
  apy,
}: {
  startingBalance: number;
  weeklyDeposit: number;
  years: number;
  apy: number;
}): number {
  const periods = years * 52;
  const r = apy / 52;
  const fvLump = startingBalance * Math.pow(1 + r, periods);
  const fvStream =
    r === 0
      ? weeklyDeposit * periods
      : weeklyDeposit * ((Math.pow(1 + r, periods) - 1) / r);
  return fvLump + fvStream;
}

export function opportunityCostAt(amount: number, years: number, apy: number) {
  return amount * Math.pow(1 + apy, years);
}
