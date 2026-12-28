import type { TierId } from "../domain/selectors";
import type { Share } from "../domain/types";
import { inkFor, mix, readable } from "./color";
import { SKINS, type SkinId } from "./skins";

export type Fonts = { display: string; body: string; bold: string };

export type Theme = {
  tier: TierId | "grownup";
  dark: boolean;
  tagline: string;
  emoji: string;

  background: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textMuted: string;

  /** Fill color. Put `onAccent` text on it. */
  accent: string;
  onAccent: string;
  /** The accent as readable text on any surface. */
  accentText: string;
  accentSoft: string;
  gradient: [string, string];
  onGradient: string;

  positive: string;
  positiveSoft: string;
  warning: string;
  warningSoft: string;

  /** Goal, Fun, Give and Vault keep one color each, whatever the skin. */
  buckets: Record<Share, string>;

  radius: number;
  buttonRadius: number;
  fonts: Fonts;
};

const LIGHT_BUCKETS = { goal: "#2F6FDE", spend: "#E0602A", give: "#0E9A8A", vault: "#6A4BD8" };
const DARK_BUCKETS = { goal: "#4C8DF5", spend: "#E9743C", give: "#1FA37A", vault: "#8B74F0" };

type Base = Pick<
  Theme,
  "tier" | "dark" | "tagline" | "emoji" | "background" | "surface" | "surfaceAlt" | "border" | "text" | "textMuted" | "accent" | "accentSoft" | "gradient" | "radius" | "buttonRadius" | "fonts"
>;

const BASES: Record<TierId | "grownup", Base> = {
  littles: {
    tier: "littles",
    dark: false,
    tagline: "Big dreams, little coins.",
    emoji: "🌈",
    background: "#FFF7E6",
    surface: "#FFFFFF",
    surfaceAlt: "#FFEBC8",
    border: "#F2D49A",
    text: "#3A2A12",
    textMuted: "#8A6E45",
    accent: "#FF8A3D",
    accentSoft: "#FFE0C4",
    gradient: ["#FFB347", "#FF8E6B"],
    radius: 28,
    buttonRadius: 999,
    fonts: { display: "Fredoka_600SemiBold", body: "Lexend_400Regular", bold: "Lexend_600SemiBold" },
  },
  tweens: {
    tier: "tweens",
    dark: false,
    tagline: "Decide what you really want.",
    emoji: "🚀",
    background: "#F2F6FF",
    surface: "#FFFFFF",
    surfaceAlt: "#E3ECFF",
    border: "#D4DEF7",
    text: "#0F1A33",
    textMuted: "#5E6A85",
    accent: "#4460F0",
    accentSoft: "#DCE3FF",
    gradient: ["#4460F0", "#7048E8"],
    radius: 20,
    buttonRadius: 16,
    fonts: { display: "Lexend_700Bold", body: "Lexend_400Regular", bold: "Lexend_600SemiBold" },
  },
  teens: {
    tier: "teens",
    dark: true,
    tagline: "Build the life you want.",
    emoji: "⚡",
    background: "#0E1116",
    surface: "#161B22",
    surfaceAlt: "#1F2630",
    border: "#2A3340",
    text: "#F2F4F7",
    textMuted: "#98A1B3",
    accent: "#7CF5C5",
    accentSoft: "#1B3A31",
    gradient: ["#7CF5C5", "#3DA8E8"],
    radius: 16,
    buttonRadius: 12,
    fonts: { display: "Sora_600SemiBold", body: "Figtree_400Regular", bold: "Figtree_600SemiBold" },
  },
  grownup: {
    tier: "grownup",
    dark: false,
    tagline: "Visibility, not surveillance.",
    emoji: "👪",
    background: "#F3F5F4",
    surface: "#FFFFFF",
    surfaceAlt: "#E8EDEB",
    border: "#D5DDDA",
    text: "#14211D",
    textMuted: "#56655F",
    accent: "#1D5C4D",
    accentSoft: "#DCEBE5",
    gradient: ["#1D5C4D", "#174A5C"],
    radius: 16,
    buttonRadius: 12,
    fonts: { display: "Figtree_700Bold", body: "Figtree_400Regular", bold: "Figtree_600SemiBold" },
  },
};

function finish(base: Base): Theme {
  const { dark, text, surface, background, surfaceAlt } = base;
  const surfaces = [background, surface, surfaceAlt];
  const toward = dark ? "#FFFFFF" : "#000000";
  const positiveSoft = dark ? "#173528" : "#DDF4E7";
  const warningSoft = dark ? "#3A2324" : "#FCE7E2";
  const ink = dark ? "#0E1116" : text;
  return {
    ...base,
    textMuted: readable(base.textMuted, surfaces, toward),
    accentText: readable(base.accent, [...surfaces, base.accentSoft], toward),
    onAccent: inkFor([base.accent], ink),
    onGradient: inkFor(base.gradient, ink),
    positive: readable(dark ? "#7CF5C5" : "#1E7F52", [surface, positiveSoft], toward),
    positiveSoft,
    warning: readable(dark ? "#FF9C94" : "#B5402F", [surface, warningSoft], toward),
    warningSoft,
    buckets: dark ? DARK_BUCKETS : LIGHT_BUCKETS,
  };
}

/** A tier sets how grown-up the app feels; a skin sets its colors. */
export function buildTheme(tier: TierId, skinId: SkinId): Theme {
  const base = BASES[tier];
  // Falls back to classic so a backup from a version with other skins still opens.
  if (skinId === "classic" || !SKINS[skinId]) return finish(base);
  const skin = SKINS[skinId];
  const accent = base.dark ? skin.dark : skin.light;
  const tint = (amount: number) => mix(accent, base.dark ? "#0B0E13" : "#FFFFFF", amount);
  return finish({
    ...base,
    emoji: skin.emoji,
    accent,
    gradient: skin.gradient,
    background: tint(0.94),
    surface: base.dark ? tint(0.89) : "#FFFFFF",
    surfaceAlt: tint(base.dark ? 0.83 : 0.87),
    border: tint(base.dark ? 0.75 : 0.76),
    accentSoft: tint(base.dark ? 0.76 : 0.84),
  });
}

export const grownupTheme = finish(BASES.grownup);

export const TIER_AGES: Record<TierId, string> = { littles: "Ages 8 and under", tweens: "Ages 9–12", teens: "Ages 13–18" };
