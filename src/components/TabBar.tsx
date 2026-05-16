import React from "react";
import { Pressable, Text, View, StyleSheet } from "react-native";
import { useTheme } from "../theme/ThemeContext";

export type TabId = "home" | "goals" | "earn" | "reflect" | "parent";

const TABS: { id: TabId; label: string; icon: string }[] = [
  { id: "home", label: "Home", icon: "🏠" },
  { id: "goals", label: "Goals", icon: "🎯" },
  { id: "earn", label: "Earn", icon: "💼" },
  { id: "reflect", label: "Reflect", icon: "💭" },
  { id: "parent", label: "Parent", icon: "👪" },
];

export function TabBar({
  current,
  onChange,
}: {
  current: TabId;
  onChange: (t: TabId) => void;
}) {
  const { theme } = useTheme();
  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: theme.surface,
          borderTopColor: theme.border,
        },
      ]}
    >
      {TABS.map((t) => {
        const active = current === t.id;
        return (
          <Pressable
            key={t.id}
            onPress={() => onChange(t.id)}
            style={styles.tab}
          >
            <Text style={[styles.icon, { opacity: active ? 1 : 0.45 }]}>
              {t.icon}
            </Text>
            <Text
              style={{
                fontSize: 11,
                marginTop: 2,
                color: active ? theme.accent : theme.textMuted,
                fontWeight: active ? "700" : "500",
              }}
            >
              {t.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    borderTopWidth: 1,
    paddingTop: 8,
    paddingBottom: 18,
  },
  tab: {
    flex: 1,
    alignItems: "center",
  },
  icon: {
    fontSize: 22,
  },
});
