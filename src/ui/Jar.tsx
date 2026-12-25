import React, { useId } from "react";
import Svg, { ClipPath, Defs, Ellipse, G, Path, Rect } from "react-native-svg";
import { mix } from "../theme/color";
import { useGlide } from "./useGlide";

const GLASS = "M28 30 H92 Q104 36 104 50 V96 Q104 112 88 112 H32 Q16 112 16 96 V50 Q16 36 28 30 Z";
const ROWS = 6;

/** A jar filled with coins to `level` (0 to 1). A sealed one hides what's inside. */
export function Jar({ level, color, size = 96, sealed }: { level: number; color: string; size?: number; sealed?: boolean }) {
  const clip = `jar${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const shown = useGlide(Math.max(0, Math.min(1, level)), 900);
  const edge = mix(color, "#000000", 0.22);
  const shine = mix(color, "#FFFFFF", 0.4);
  const coins = [];
  for (let row = 0; row < ROWS; row++) {
    if (shown * ROWS <= row + 0.05) break;
    for (let i = 0; i < 4; i++) {
      const cx = 27 + i * 22 + (row % 2 ? 9 : 0) - 4;
      const cy = 104 - row * 12.4;
      coins.push(
        <G key={`${row}-${i}`}>
          <Ellipse cx={cx} cy={cy + 3} rx={14} ry={7} fill={edge} />
          <Ellipse cx={cx} cy={cy} rx={14} ry={7} fill={color} />
          <Ellipse cx={cx} cy={cy} rx={8.5} ry={3.8} fill="none" stroke={shine} strokeWidth={1.6} />
        </G>
      );
    }
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120">
      <Defs>
        <ClipPath id={clip}>
          <Path d={GLASS} />
        </ClipPath>
      </Defs>
      <Path d={GLASS} fill={sealed ? "#2B2358" : mix(color, "#FFFFFF", 0.86)} />
      {sealed ? (
        <G>
          <Path d="M60 98 V74" stroke="#7CF5C5" strokeWidth={4} strokeLinecap="round" />
          <Path d="M60 82 C46 82 42 72 42 66 C54 66 60 72 60 82 Z M60 76 C60 64 68 58 80 58 C80 70 72 76 60 76 Z" fill="#7CF5C5" />
        </G>
      ) : (
        <G clipPath={`url(#${clip})`}>{coins}</G>
      )}
      <Path d={GLASS} fill="none" stroke={sealed ? "#6A4BD8" : mix(color, "#FFFFFF", 0.45)} strokeWidth={3} />
      <Path d="M27 50 V84" stroke="#FFFFFF" strokeWidth={5} strokeLinecap="round" opacity={sealed ? 0.18 : 0.7} />
      <Rect x={26} y={14} width={68} height={16} rx={6} fill={sealed ? "#6A4BD8" : edge} />
      <Rect x={26} y={14} width={68} height={6} rx={3} fill={sealed ? "#8B74F0" : color} />
    </Svg>
  );
}
