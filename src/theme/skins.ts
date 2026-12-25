export type SkinId = "classic" | "adventure" | "space" | "sparkle" | "hero" | "nature" | "gamer";

export type Skin = {
  label: string;
  emoji: string;
  /** Accent for light tiers, and for the dark teen tier. */
  light: string;
  dark: string;
  gradient: [string, string];
};

/** "Classic" is each age tier's own look, so it has no colors here. */
export const SKINS: Record<Exclude<SkinId, "classic">, Skin> = {
  adventure: { label: "Adventure", emoji: "🧭", light: "#B8472A", dark: "#FF9B6A", gradient: ["#B8472A", "#8C3B5E"] },
  space: { label: "Space", emoji: "🪐", light: "#4B3FC9", dark: "#A79BFF", gradient: ["#2E2A8F", "#6D3FC0"] },
  sparkle: { label: "Sparkle", emoji: "✨", light: "#B8287F", dark: "#FF8CCB", gradient: ["#B8287F", "#7B3FC4"] },
  hero: { label: "Hero mode", emoji: "🦸", light: "#C4232F", dark: "#FF8585", gradient: ["#C4232F", "#23408F"] },
  nature: { label: "Nature", emoji: "🌿", light: "#2C7A3F", dark: "#86DB8E", gradient: ["#2C7A3F", "#17696F"] },
  gamer: { label: "Gamer", emoji: "🕹️", light: "#0E6A8C", dark: "#5CD6E6", gradient: ["#0E5A8C", "#0A766A"] },
};

export const SKIN_IDS: SkinId[] = ["classic", "adventure", "space", "sparkle", "hero", "nature", "gamer"];
