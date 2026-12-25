import React from "react";
import { View } from "react-native";
import type { Bucket, Split } from "../domain/types";
import { useTheme } from "../theme/ThemeContext";
import { Txt } from "./Txt";

export const BUCKETS: { id: Bucket; label: string; emoji: string }[] = [
  { id: "spend", label: "Spend", emoji: "🛍️" },
  { id: "give", label: "Give", emoji: "💛" },
  { id: "vault", label: "Vault", emoji: "🔒" },
];

/** How every dollar divides, always in the same order and colors. */
export function SplitBar({ split, amounts }: { split: Split; amounts?: Record<Bucket, string> }) {
  const t = useTheme();
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", gap: 2 }} accessible accessibilityLabel={BUCKETS.map((b) => `${split[b.id]}% ${b.label}`).join(", ")}>
        {BUCKETS.filter((b) => split[b.id] > 0).map((b) => (
          <View key={b.id} style={{ flex: split[b.id], height: 12, borderRadius: 4, backgroundColor: t.buckets[b.id] }} />
        ))}
      </View>
      <View style={{ flexDirection: "row", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
        {BUCKETS.map((b) => (
          <View key={b.id} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: t.buckets[b.id] }} />
            <Txt size="small" tone="muted">
              {b.label} {amounts ? amounts[b.id] : `${split[b.id]}%`}
            </Txt>
          </View>
        ))}
      </View>
    </View>
  );
}
