import React from "react";
import { Text, View, StyleSheet } from "react-native";
import { useTheme } from "../theme/ThemeContext";

export function Pill({
  label,
  tone = "neutral",
}: {
  label: string;
  tone?: "neutral" | "accent" | "positive" | "warning";
}) {
  const { theme } = useTheme();
  const bg =
    tone === "accent"
      ? theme.accentSoft
      : tone === "positive"
      ? theme.id === "teens"
        ? "#1F3A30"
        : "#D6F3E2"
      : tone === "warning"
      ? theme.id === "teens"
        ? "#3A1F22"
        : "#FBE2E0"
      : theme.surfaceAlt;
  const fg =
    tone === "accent"
      ? theme.accent
      : tone === "positive"
      ? theme.positive
      : tone === "warning"
      ? theme.warning
      : theme.textMuted;
  return (
    <View style={[styles.pill, { backgroundColor: bg }]}>
      <Text style={[styles.text, { color: fg }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    alignSelf: "flex-start",
  },
  text: {
    fontSize: 12,
    fontWeight: "600",
  },
});
