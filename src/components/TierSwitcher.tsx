import React from "react";
import { Pressable, Text, View, StyleSheet } from "react-native";
import { useTheme } from "../theme/ThemeContext";
import { TIERS, TIER_ORDER } from "../theme/tiers";

export function TierSwitcher() {
  const { tier, setTier, theme } = useTheme();
  return (
    <View
      style={[
        styles.row,
        {
          backgroundColor: theme.surfaceAlt,
          borderRadius: theme.buttonRadius,
        },
      ]}
    >
      {TIER_ORDER.map((id) => {
        const active = tier === id;
        return (
          <Pressable
            key={id}
            onPress={() => setTier(id)}
            style={[
              styles.btn,
              {
                backgroundColor: active ? theme.surface : "transparent",
                borderRadius: theme.buttonRadius - 2,
              },
            ]}
          >
            <Text
              style={[
                styles.label,
                {
                  color: active ? theme.accent : theme.textMuted,
                  fontWeight: active ? "700" : "500",
                },
              ]}
            >
              {TIERS[id].label}
            </Text>
            <Text style={[styles.sub, { color: theme.textMuted }]}>
              {TIERS[id].ageRange.replace("Ages ", "")}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    padding: 4,
    gap: 4,
  },
  btn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: 6,
  },
  label: {
    fontSize: 13,
  },
  sub: {
    fontSize: 10,
    marginTop: 2,
  },
});
