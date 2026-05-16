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

export type ProfileData = {
  name: string;
  balance: number;
  weeklyEarning: number;
  parentMatchRate: number;
  goals: Goal[];
  opportunities: Opportunity[];
  reflections: Reflection[];
  streakDays: number;
};

const LITTLES: ProfileData = {
  name: "Ada",
  balance: 18.5,
  weeklyEarning: 6,
  parentMatchRate: 0.5,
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
  balance: 84,
  weeklyEarning: 18,
  parentMatchRate: 0.25,
  streakDays: 12,
  goals: [
    {
      id: "g1",
      title: "Nintendo Switch 2",
      emoji: "🎮",
      target: 449,
      saved: 212,
      weeklyContribution: 22,
      category: "thing",
    },
    {
      id: "g2",
      title: "Summer skate camp",
      emoji: "🛹",
      target: 280,
      saved: 95,
      weeklyContribution: 10,
      category: "experience",
    },
    {
      id: "g3",
      title: "Give: animal shelter",
      emoji: "🐾",
      target: 50,
      saved: 22,
      weeklyContribution: 2,
      category: "give",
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
  balance: 612,
  weeklyEarning: 95,
  parentMatchRate: 0.15,
  streakDays: 38,
  goals: [
    {
      id: "g1",
      title: "First car (down payment)",
      emoji: "🚗",
      target: 3500,
      saved: 1240,
      weeklyContribution: 80,
      category: "freedom",
    },
    {
      id: "g2",
      title: "Photography side hustle kit",
      emoji: "📷",
      target: 900,
      saved: 410,
      weeklyContribution: 30,
      category: "thing",
    },
    {
      id: "g3",
      title: "Index fund starter",
      emoji: "📈",
      target: 1000,
      saved: 320,
      weeklyContribution: 25,
      category: "freedom",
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
    {
      id: "r3",
      itemTitle: "Impulse Amazon order",
      price: 42,
      daysSince: 18,
      stillHappy: 2,
      wouldBuyAgain: false,
      daysGoalDelayed: 3,
    },
  ],
};

export const PROFILES: Record<AgeTierId, ProfileData> = {
  littles: LITTLES,
  tweens: TWEENS,
  teens: TEENS,
};
