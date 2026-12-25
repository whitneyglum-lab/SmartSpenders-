import { describe, expect, test } from "vitest";
import { contrast, mix } from "../color";
import { SKIN_IDS } from "../skins";
import { buildTheme, grownupTheme, type Theme } from "../tiers";

test("contrast matches the WCAG reference points", () => {
  expect(contrast("#000000", "#FFFFFF")).toBeCloseTo(21, 1);
  expect(contrast("#777777", "#FFFFFF")).toBeCloseTo(4.48, 1);
});

test("mix blends toward the second color", () => {
  expect(mix("#000000", "#FFFFFF", 0)).toBe("#000000");
  expect(mix("#000000", "#FFFFFF", 0.5)).toBe("#808080");
});

const combos: [string, Theme][] = [
  ...(["littles", "tweens", "teens"] as const).flatMap((tier) =>
    SKIN_IDS.map((skin): [string, Theme] => [`${tier} / ${skin}`, buildTheme(tier, skin)])
  ),
  ["grown-up", grownupTheme],
];

describe.each(combos)("%s is readable", (_name, t) => {
  const pairs: [string, string, string][] = [
    ...[t.background, t.surface, t.surfaceAlt].flatMap((bg): [string, string, string][] => [
      ["text", t.text, bg],
      ["muted text", t.textMuted, bg],
      ["accent text", t.accentText, bg],
    ]),
    ["accent text on its tint", t.accentText, t.accentSoft],
    ["text on accent", t.onAccent, t.accent],
    ["text on gradient start", t.onGradient, t.gradient[0]],
    ["text on gradient end", t.onGradient, t.gradient[1]],
    ["positive", t.positive, t.positiveSoft],
    ["warning", t.warning, t.warningSoft],
    ["warning on surface", t.warning, t.surface],
    ["positive on surface", t.positive, t.surface],
  ];
  test.each(pairs)("%s", (_what, fg, bg) => expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5));
});
