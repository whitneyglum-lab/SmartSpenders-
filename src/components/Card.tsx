import React from "react";
import { View, ViewProps, StyleSheet } from "react-native";
import { useTheme } from "../theme/ThemeContext";

export function Card({ style, children, ...rest }: ViewProps) {
  const { theme } = useTheme();
  return (
    <View
      {...rest}
      style={[
        styles.base,
        {
          backgroundColor: theme.surface,
          borderRadius: theme.radius,
          borderColor: theme.border,
          shadowColor: theme.id === "teens" ? "#000" : "#1a1a2e",
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    padding: 16,
    borderWidth: 1,
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
});
