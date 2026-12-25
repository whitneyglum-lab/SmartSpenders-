import React, { useRef, useState } from "react";
import { View, type GestureResponderEvent } from "react-native";
import Svg, { Circle, Line as SvgLine, Path, Text as SvgText } from "react-native-svg";
import type { GrowthPoint } from "../domain/growth";
import { fmtShort } from "../domain/money";
import { useTheme } from "../theme/ThemeContext";
import { Txt } from "./Txt";

const H = 190;
const PAD = { top: 12, right: 14, bottom: 26, left: 50 };

/** A round step that gives two to four gridlines. */
function niceStep(max: number): number {
  const rough = Math.max(max, 100) / 3;
  const mag = Math.pow(10, Math.floor(Math.log10(rough)));
  return [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= rough)!;
}

/** What you put in, against what it became. Drag or hover to travel through the years. */
export function GrowthChart({ points, year, onYear, startAge }: { points: GrowthPoint[]; year: number; onYear: (y: number) => void; startAge: number }) {
  const t = useTheme();
  const [w, setW] = useState(0);
  const box = useRef<View>(null);
  const last = points[points.length - 1];
  const step = niceStep(last.total);
  const top = Math.ceil(last.total / step) * step;
  const x = (yr: number) => PAD.left + (yr / last.year) * (w - PAD.left - PAD.right);
  const y = (v: number) => PAD.top + (1 - v / top) * (H - PAD.top - PAD.bottom);
  const line = (key: "total" | "putIn") => points.map((p, i) => `${i ? "L" : "M"}${x(p.year).toFixed(1)} ${y(p[key]).toFixed(1)}`).join(" ");
  const at = points[Math.min(year, last.year)];
  const growth = t.buckets.vault;

  const pick = (locationX: number) => {
    const yr = Math.round(((locationX - PAD.left) / (w - PAD.left - PAD.right)) * last.year);
    onYear(Math.max(1, Math.min(last.year, yr)));
  };
  const drag = (e: GestureResponderEvent) => pick(e.nativeEvent.locationX);
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  const ages = [0, Math.round(last.year / 2), last.year];

  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", gap: 16, flexWrap: "wrap" }}>
        <Key color={growth} label="What it becomes" />
        <Key color={t.textMuted} label="What you put in" />
      </View>
      <View
        ref={box}
        onLayout={(e) => setW(e.nativeEvent.layout.width)}
        accessible
        accessibilityRole="image"
        accessibilityLabel={`By age ${startAge + at.year}, putting in ${fmtShort(at.putIn)} becomes ${fmtShort(at.total)}.`}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={drag}
        onResponderMove={drag}
        onPointerMove={(e) => e.nativeEvent.pointerType === "mouse" && pick(e.nativeEvent.offsetX)}
        style={{ height: H }}
      >
        {w > 0 && (
          // Touches belong to the wrapper, so positions are always measured from its edge.
          <View pointerEvents="none">
            <Svg width={w} height={H}>
              {ticks.map((v) => (
                <React.Fragment key={v}>
                  <SvgLine x1={PAD.left} x2={w - PAD.right} y1={y(v)} y2={y(v)} stroke={t.border} strokeWidth={1} />
                  <SvgText x={PAD.left - 8} y={y(v) + 4} fontSize={11} fill={t.textMuted} textAnchor="end" fontFamily={t.fonts.body}>
                    {fmtShort(v)}
                  </SvgText>
                </React.Fragment>
              ))}
              {ages.map((a, i) => (
                <SvgText key={a} x={x(a)} y={H - 6} fontSize={11} fill={t.textMuted} textAnchor={i === 0 ? "start" : i === 2 ? "end" : "middle"} fontFamily={t.fonts.body}>
                  {i === 0 ? "Now" : `Age ${startAge + a}`}
                </SvgText>
              ))}
              <Path d={`${line("total")} L${x(last.year)} ${y(0)} L${x(0)} ${y(0)} Z`} fill={growth} opacity={0.12} />
              <Path d={line("putIn")} stroke={t.textMuted} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" fill="none" />
              <Path d={line("total")} stroke={growth} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" fill="none" />
              <SvgLine x1={x(at.year)} x2={x(at.year)} y1={PAD.top} y2={y(0)} stroke={t.textMuted} strokeWidth={1} />
              <Circle cx={x(at.year)} cy={y(at.putIn)} r={5} fill={t.textMuted} stroke={t.surface} strokeWidth={2} />
              <Circle cx={x(at.year)} cy={y(at.total)} r={6} fill={growth} stroke={t.surface} strokeWidth={2} />
            </Svg>
          </View>
        )}
      </View>
    </View>
  );
}

function Key({ color, label }: { color: string; label: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <View style={{ width: 14, height: 3, borderRadius: 2, backgroundColor: color }} />
      <Txt size="small" tone="muted">
        {label}
      </Txt>
    </View>
  );
}
