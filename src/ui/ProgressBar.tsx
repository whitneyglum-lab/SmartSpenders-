import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { View } from "react-native";
import { useTheme } from "../theme/ThemeContext";
import { useGlide } from "./useGlide";

export function ProgressBar({ value, label }: { value: number; label: string }) {
  const t = useTheme();
  const target = Math.max(0, Math.min(1, value));
  const pct = useGlide(target);
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(target * 100) }}
      style={{ height: 12, borderRadius: 999, overflow: "hidden", backgroundColor: t.surfaceAlt }}
    >
      <LinearGradient colors={t.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ height: "100%", borderRadius: 999, width: `${pct * 100}%` }} />
    </View>
  );
}
