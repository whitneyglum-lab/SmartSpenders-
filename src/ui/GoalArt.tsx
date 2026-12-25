import React from "react";
import Svg, { Circle, Ellipse, G, Path, Rect } from "react-native-svg";
import type { GoalVisual } from "../domain/types";
import { Jar } from "./Jar";
import { useGlide } from "./useGlide";

/** A goal you can watch grow. `progress` runs 0 to 1. */
export function GoalArt({ visual, progress, size = 96 }: { visual: GoalVisual; progress: number; size?: number }) {
  const p = useGlide(Math.max(0, Math.min(1, progress)), 900);
  if (visual === "coins") return <Jar level={p} color="#F2B632" size={size} />;
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120">
      {visual === "tree" ? <Tree p={p} /> : <Rocket p={p} />}
    </Svg>
  );
}

const grow = (p: number, from: number, to: number) => Math.max(0, Math.min(1, (p - from) / (to - from)));

function Tree({ p }: { p: number }) {
  const top = 98 - 14 - 34 * p;
  // Each clump pushes outwards from the top of the trunk as it fills in, so it never floats on its own.
  const leaf = (out: number, dy: number, r: number, from: number, color: string) => {
    const s = grow(p, from, from + 0.4);
    return s > 0 ? <Circle cx={60 + out * s} cy={top + dy * s} r={r * s} fill={color} /> : null;
  };
  return (
    <G>
      <Rect width={120} height={120} rx={26} fill="#DDF1F7" />
      <Circle cx={94} cy={26} r={9} fill="#FFD56B" />
      <Path d="M0 98 Q60 86 120 98 V94 Q120 120 94 120 H26 Q0 120 0 94 Z" fill="#8CC98A" />
      <Path d={`M${60 - 2 - 4 * p} 100 L${60 - 1.5 - 1.5 * p} ${top} H${60 + 1.5 + 1.5 * p} L${60 + 2 + 4 * p} 100 Z`} fill="#8A5A3B" />
      {/* A seedling's two leaves, which the canopy grows over. */}
      <Ellipse cx={53} cy={top + 3} rx={8} ry={4.5} fill="#5DB56A" transform={`rotate(24 53 ${top + 3})`} />
      <Ellipse cx={67} cy={top + 3} rx={8} ry={4.5} fill="#4AA35A" transform={`rotate(-24 67 ${top + 3})`} />
      {leaf(-18, 6, 17, 0.3, "#3F9A55")}
      {leaf(18, 6, 17, 0.36, "#358A4B")}
      {leaf(0, -6, 24, 0.08, "#4FB064")}
      {leaf(-10, -12, 9, 0.5, "#6CC57E")}
      {[[46, 4], [70, -10], [78, 10], [58, 6]].map(([x, dy], i) => {
        const s = grow(p, 0.7 + i * 0.08, 0.76 + i * 0.08);
        return s > 0 ? <Circle key={i} cx={x} cy={top + dy} r={4 * s} fill="#F0544F" /> : null;
      })}
    </G>
  );
}

function Rocket({ p }: { p: number }) {
  const y = 82 - 50 * p;
  const x = 46 + 22 * p;
  return (
    <G>
      <Rect width={120} height={120} rx={26} fill="#232A63" />
      {[[18, 30, 1.6], [34, 14, 1.2], [52, 34, 1], [28, 62, 1.2], [104, 56, 1.6], [88, 78, 1], [70, 16, 1.2], [14, 84, 1]].map(([cx, cy, r]) => (
        <Circle key={`${cx}`} cx={cx} cy={cy} r={r} fill="#FFFFFF" opacity={0.8} />
      ))}
      <Circle cx={92} cy={26} r={16} fill="#F6E7B4" />
      <Circle cx={87} cy={22} r={3.2} fill="#E2CE8E" />
      <Circle cx={97} cy={31} r={2.2} fill="#E2CE8E" />
      <Path d="M0 104 Q60 94 120 104 Q118 120 94 120 H26 Q2 120 0 104 Z" fill="#4C5AB8" />
      {p > 0.02 && <Path d={`M${x} ${y + 18} Q${x - 10} ${(y + 122) / 2} 44 104`} stroke="#FFB55A" strokeWidth={5} strokeLinecap="round" fill="none" opacity={0.75} />}
      <G transform={`translate(${x} ${y}) rotate(${22 * p})`}>
        <Path d="M-6 12 L0 24 L6 12 Z" fill="#FF8A3D" />
        <Path d="M-9 4 L-16 15 L-7 13 Z M9 4 L16 15 L7 13 Z" fill="#E4475B" />
        <Path d="M0 -22 C10 -13 11 2 8 13 H-8 C-11 2 -10 -13 0 -22 Z" fill="#F4F6FF" />
        <Path d="M0 -22 C5.5 -17 8 -12 9 -7 H-9 C-8 -12 -5.5 -17 0 -22 Z" fill="#E4475B" />
        <Circle cy={1} r={4} fill="#5AB6F0" stroke="#232A63" strokeWidth={1.4} />
      </G>
    </G>
  );
}
