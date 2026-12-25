import type { TierId } from "../domain/selectors";
import type { Cause, Dream, GoalCategory, GoalVisual, Opportunity, Split, Temptation } from "../domain/types";

type ByTier<T> = Record<TierId, T>;

export type GoalPick = { emoji: string; title: string; price: number; category: GoalCategory; visual: GoalVisual };

const pick = (emoji: string, title: string, dollars: number, category: GoalCategory, visual: GoalVisual): GoalPick => ({
  emoji, title, price: dollars * 100, category, visual,
});

export const GOAL_PICKS: ByTier<GoalPick[]> = {
  littles: [
    pick("🦄", "Sparkle unicorn", 25, "thing", "tree"),
    pick("🎨", "Big art kit", 30, "thing", "coins"),
    pick("🦁", "Zoo day", 40, "experience", "tree"),
    pick("🧱", "Building set", 35, "thing", "rocket"),
  ],
  tweens: [
    pick("🎮", "Video game", 60, "thing", "rocket"),
    pick("🛹", "New skateboard", 80, "thing", "rocket"),
    pick("🎟️", "Concert tickets", 90, "experience", "coins"),
    pick("🏕️", "Summer camp", 200, "experience", "tree"),
  ],
  teens: [
    pick("🎟️", "Festival tickets", 180, "experience", "rocket"),
    pick("📷", "Camera lens", 320, "thing", "coins"),
    pick("✈️", "Trip with friends", 500, "experience", "rocket"),
    pick("💻", "Laptop", 900, "freedom", "coins"),
  ],
};

export const DREAM_PICKS: ByTier<Dream[]> = {
  littles: [
    { emoji: "🚲", title: "First real bike", age: 10 },
    { emoji: "🎸", title: "A real guitar", age: 11 },
    { emoji: "🐕", title: "Care for a pet", age: 12 },
    { emoji: "🚗", title: "A car of my own", age: 17 },
    { emoji: "🎓", title: "College", age: 18 },
  ],
  tweens: [
    { emoji: "🚗", title: "Used car", age: 17 },
    { emoji: "🎓", title: "College", age: 18 },
    { emoji: "🎒", title: "Trip after high school", age: 18 },
  ],
  teens: [
    { emoji: "🎓", title: "College", age: 18 },
    { emoji: "🚗", title: "First car", age: 18 },
    { emoji: "🏠", title: "First apartment", age: 22 },
    { emoji: "✈️", title: "Year of travel", age: 21 },
    { emoji: "💼", title: "Starting a business", age: 25 },
    { emoji: "📈", title: "Retire at 50", age: 50 },
  ],
};

export const CAUSES: Cause[] = [
  { emoji: "🐾", title: "Animal shelter" },
  { emoji: "🥫", title: "Food bank" },
  { emoji: "🌍", title: "The planet" },
  { emoji: "🧸", title: "Kids in hospital" },
  { emoji: "🏘️", title: "Someone we know" },
];

const treat = (emoji: string, title: string, dollars: number, kind: Temptation["kind"] = "treat"): Temptation => ({
  emoji, title, price: dollars * 100, kind,
});

export const TEMPTATIONS: ByTier<Temptation[]> = {
  littles: [
    treat("🍭", "Candy at checkout", 3),
    treat("🧸", "Mystery blind bag", 6),
    treat("🦄", "Plushie at the store", 12, "thing"),
    treat("🎨", "Sticker pack", 5),
  ],
  tweens: [
    treat("🍔", "Fast food run", 12),
    treat("🎮", "Game skin pack", 25),
    treat("🎬", "Movie and snacks", 30, "experience"),
    treat("👕", "Cool hoodie", 60, "thing"),
  ],
  teens: [
    treat("🥤", "Energy drink", 5),
    treat("🍕", "Dinner delivery", 28),
    treat("👟", "Sneaker drop", 180, "thing"),
    treat("📱", "Phone upgrade", 800, "thing"),
  ],
};

export type Idea = Pick<Opportunity, "title" | "emoji" | "payout" | "effort"> & { start: string };

const idea = (emoji: string, title: string, dollars: number, effort: Opportunity["effort"], start: string): Idea => ({
  emoji, title, payout: dollars * 100, effort, start,
});

/** Ways to earn that nobody has to assign. Each comes with a first step small enough to do today. */
export const IDEAS: ByTier<Idea[]> = {
  littles: [
    idea("🍋", "Lemonade stand", 10, "medium", "Draw your sign first. What will it say?"),
    idea("🥫", "Collect cans to recycle", 4, "easy", "Find a big bag and check the kitchen."),
    idea("🧸", "Sell toys you've outgrown", 8, "medium", "Pick three toys you don't play with now."),
    idea("🖍️", "Make cards to sell", 5, "easy", "Make one birthday card and show someone."),
  ],
  tweens: [
    idea("🐕", "Walk a neighbor's dog", 12, "easy", "Think of one neighbor with a dog. Ask together."),
    idea("🐈", "Pet sitting", 20, "medium", "Write down what you'd do on a visit."),
    idea("📦", "Resell outgrown stuff", 40, "stretch", "Take good photos of three things."),
    idea("🧶", "Sell something you make", 25, "stretch", "Make one, then ask someone what they'd pay."),
    idea("🚗", "Wash cars on your street", 15, "medium", "Check you have a bucket, soap and two cloths."),
  ],
  teens: [
    idea("👶", "Babysitting", 45, "medium", "Tell two families you're free on weekends."),
    idea("📐", "Tutor your best subject", 30, "medium", "Offer one free session, then set a price."),
    idea("📸", "Photo sessions", 60, "stretch", "Shoot one friend for free to build a sample."),
    idea("🎨", "Design logos or flyers", 50, "stretch", "Redesign one local flyer and show the owner."),
    idea("♻️", "Flip second-hand finds", 40, "stretch", "Compare sold prices before you buy anything."),
    idea("☕", "Pick up a weekend shift", 100, "stretch", "List three places you'd like to work."),
  ],
};

export const SPLITS: { label: string; detail: string; split: Split }[] = [
  { label: "Goal getter", detail: "Get there sooner", split: { goal: 60, spend: 20, give: 10, vault: 10 } },
  { label: "Balanced", detail: "A bit of everything", split: { goal: 40, spend: 30, give: 10, vault: 20 } },
  { label: "Future-focused", detail: "Big things later", split: { goal: 30, spend: 20, give: 10, vault: 40 } },
];

export const AVATARS: ByTier<string[]> = {
  littles: ["🦄", "🦊", "🐼", "🦖", "🐸", "🐙", "🐰", "🦋", "🐯", "🐢", "🐶", "🐝"],
  tweens: ["🛹", "🦊", "🐺", "🎮", "⚽", "🏀", "🎸", "🦈", "🐉", "🦉", "🎨", "🤖"],
  teens: ["🎧", "📷", "🎸", "🏀", "🌵", "🦉", "🐺", "🛹", "☕", "🎬", "🌊", "⚡"],
};

export const GOAL_EMOJI = ["🎁", "🎮", "🧱", "🦄", "🚲", "🛹", "👟", "📱", "💻", "📷", "🎧", "🎸", "🎨", "📚", "⚽", "🎟️", "🎡", "🏕️", "🏖️", "✈️", "🐶", "💛", "🎓", "💼"];
export const BUY_EMOJI = ["🛍️", "🍭", "🍦", "🍕", "🥤", "🧸", "🎮", "👕", "👟", "💄", "📱", "📚", "🎬", "🎳", "🎢", "🎁"];
export const WORK_EMOJI = ["💼", "🧹", "🧺", "🍽️", "🧽", "🌱", "🐕", "🧸", "👶", "🍋", "🧁", "📦", "🎨", "📐", "💻", "🖼️"];

export const FACES = ["😞", "😕", "😐", "🙂", "😍"] as const;
export const FACE_WORDS = ["Not happy", "A bit let down", "It's okay", "Happy", "Love it"] as const;

export const SETUP_COPY = {
  littles: {
    welcome: "Let's set up your money.",
    welcomeSub: "Every dollar you earn has four places to go.",
    look: "Pick your look.",
    goal: "Pick something you'd LOVE to save up for first.",
    cause: "Who would you like to help?",
    dream: "Now pick something BIG for later.",
    split: "How should your money split up?",
    reveal: "Look what happens if you stick with it!",
  },
  tweens: {
    welcome: "Let's build your money plan.",
    welcomeSub: "Every dollar you earn has four jobs.",
    look: "Make it yours.",
    goal: "What's the first thing you want to save up for?",
    cause: "Who do you want to help?",
    dream: "Now pick something BIG. Years out, not weeks.",
    split: "Choose how every dollar gets split.",
    reveal: "Here's what “just keep going” actually looks like.",
  },
  teens: {
    welcome: "Let's design the Future You fund.",
    welcomeSub: "Every dollar you earn has four jobs.",
    look: "Make it yours.",
    goal: "What's the short-term thing you actually want?",
    cause: "What's worth backing?",
    dream: "Now the long one. What does Future You need money for?",
    split: "Four jobs, one dollar. This is your strategy.",
    reveal: "If you don't touch the Vault, here's where you land.",
  },
} as const;

export const MONEY_IS_FOR: ByTier<string[]> = {
  littles: ["Things you really love", "Helping someone who needs it", "Later, when you're bigger"],
  tweens: ["Things that still matter a month later", "Saying yes to experiences", "Growing something big for later"],
  teens: ["Freedom and options", "Backing the version of you that's coming", "Letting compounding do the boring miracle"],
};
