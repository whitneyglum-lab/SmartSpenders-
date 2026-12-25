/** Small color maths so themes can promise readable text instead of hoping for it. */

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** `amount` 0 gives `from`, 1 gives `to`. */
export function mix(from: string, to: string, amount: number): string {
  const a = channels(from);
  const b = channels(to);
  const hex = a.map((c, i) => Math.round(c + (b[i] - c) * amount).toString(16).padStart(2, "0"));
  return `#${hex.join("")}`.toUpperCase();
}

/** The same color, nudged toward black or white only as far as it takes to be readable on every background. */
export function readable(color: string, backgrounds: string[], toward: string): string {
  for (let step = 0; step <= 1; step += 0.04) {
    const c = mix(color, toward, step);
    if (backgrounds.every((bg) => contrast(c, bg) >= 4.5)) return c;
  }
  return toward;
}

/** Whichever ink reads better across all the given fills. */
export function inkFor(fills: string[], dark: string, light = "#FFFFFF"): string {
  const worst = (ink: string) => Math.min(...fills.map((f) => contrast(ink, f)));
  return worst(light) >= worst(dark) ? light : dark;
}
