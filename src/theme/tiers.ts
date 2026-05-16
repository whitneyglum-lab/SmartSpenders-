export type AgeTierId = "littles" | "tweens" | "teens";

export type Theme = {
  id: AgeTierId;
  label: string;
  ageRange: string;
  tagline: string;
  background: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textMuted: string;
  accent: string;
  accentSoft: string;
  accentGradient: [string, string];
  positive: string;
  warning: string;
  radius: number;
  buttonRadius: number;
  fontWeightHeading: "600" | "700" | "800";
  emoji: string;
};

export const TIERS: Record<AgeTierId, Theme> = {
  littles: {
    id: "littles",
    label: "Littles",
    ageRange: "Ages 5–8",
    tagline: "Big dreams, little coins.",
    background: "#FFF7E6",
    surface: "#FFFFFF",
    surfaceAlt: "#FFE7BD",
    border: "#F2D49A",
    text: "#3A2A12",
    textMuted: "#8A6E45",
    accent: "#FF8A3D",
    accentSoft: "#FFD7B0",
    accentGradient: ["#FFB347", "#FF7E5F"],
    positive: "#2EA66B",
    warning: "#E2574C",
    radius: 28,
    buttonRadius: 999,
    fontWeightHeading: "800",
    emoji: "🌈",
  },
  tweens: {
    id: "tweens",
    label: "Tweens",
    ageRange: "Ages 9–12",
    tagline: "Decide what you really want.",
    background: "#F2F6FF",
    surface: "#FFFFFF",
    surfaceAlt: "#E3ECFF",
    border: "#D4DEF7",
    text: "#0F1A33",
    textMuted: "#5E6A85",
    accent: "#4F6BFF",
    accentSoft: "#C9D3FF",
    accentGradient: ["#6A8DFF", "#7C5CFF"],
    positive: "#19A974",
    warning: "#E2574C",
    radius: 20,
    buttonRadius: 16,
    fontWeightHeading: "700",
    emoji: "🚀",
  },
  teens: {
    id: "teens",
    label: "Teens",
    ageRange: "Ages 13–18",
    tagline: "Build the life you want.",
    background: "#0E1116",
    surface: "#161B22",
    surfaceAlt: "#1F2630",
    border: "#252D38",
    text: "#F2F4F7",
    textMuted: "#8A93A6",
    accent: "#7CF5C5",
    accentSoft: "#1F3A30",
    accentGradient: ["#7CF5C5", "#3DA8E8"],
    positive: "#7CF5C5",
    warning: "#FF8A8A",
    radius: 16,
    buttonRadius: 12,
    fontWeightHeading: "700",
    emoji: "⚡",
  },
};

export const TIER_ORDER: AgeTierId[] = ["littles", "tweens", "teens"];
