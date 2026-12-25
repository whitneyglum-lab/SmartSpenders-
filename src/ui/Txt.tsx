import React from "react";
import { Text, type TextProps, type TextStyle } from "react-native";
import { useTheme } from "../theme/ThemeContext";

const SIZES = {
  hero: { fontSize: 44, lineHeight: 50, letterSpacing: -0.8 },
  title: { fontSize: 27, lineHeight: 33, letterSpacing: -0.4 },
  heading: { fontSize: 18, lineHeight: 24 },
  body: { fontSize: 15, lineHeight: 22 },
  small: { fontSize: 13, lineHeight: 18 },
} satisfies Record<string, TextStyle>;

export type TxtProps = TextProps & {
  size?: keyof typeof SIZES;
  tone?: "text" | "muted" | "accent" | "positive" | "warning" | "onAccent" | "onGradient";
  bold?: boolean;
  center?: boolean;
};

export function Txt({ size = "body", tone = "text", bold, center, style, ...rest }: TxtProps) {
  const t = useTheme();
  const display = size === "hero" || size === "title" || size === "heading";
  const color = {
    text: t.text,
    muted: t.textMuted,
    accent: t.accentText,
    positive: t.positive,
    warning: t.warning,
    onAccent: t.onAccent,
    onGradient: t.onGradient,
  }[tone];
  return (
    <Text
      accessibilityRole={size === "title" ? "header" : undefined}
      {...rest}
      style={[
        SIZES[size],
        { color, fontFamily: display ? t.fonts.display : bold ? t.fonts.bold : t.fonts.body },
        center && { textAlign: "center" },
        style,
      ]}
    />
  );
}
