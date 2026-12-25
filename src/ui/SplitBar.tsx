import React from "react";
import { View } from "react-native";
import type { Bucket, Share, Split } from "../domain/types";
import { useTheme } from "../theme/ThemeContext";
import { Txt } from "./Txt";

export const BUCKETS: { id: Bucket; label: string; emoji: string }[] = [
  { id: "spend", label: "Fun", emoji: "🎈" },
  { id: "give", label: "Give", emoji: "💛" },
  { id: "vault", label: "Vault", emoji: "🔒" },
];
export const SHARES: { id: Share; label: string; emoji: string }[] = [{ id: "goal", label: "Goal", emoji: "🎯" }, ...BUCKETS];

/** How every dollar divides, always in the same order and colors. */
export function SplitBar({ split }: { split: Split }) {
  const t = useTheme();
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", gap: 2 }} accessible accessibilityLabel={SHARES.map((b) => `${split[b.id]}% ${b.label}`).join(", ")}>
        {SHARES.filter((b) => split[b.id] > 0).map((b) => (
          <View key={b.id} style={{ flex: split[b.id], height: 12, borderRadius: 4, backgroundColor: t.buckets[b.id] }} />
        ))}
      </View>
      <View style={{ flexDirection: "row", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
        {SHARES.map((b) => (
          <View key={b.id} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: t.buckets[b.id] }} />
            <Txt size="small" tone="muted">
              {b.label} {split[b.id]}%
            </Txt>
          </View>
        ))}
      </View>
    </View>
  );
}
