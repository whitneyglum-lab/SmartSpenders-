import React from "react";
import { Pressable, View, type StyleProp, type ViewStyle } from "react-native";
import { useTheme } from "../theme/ThemeContext";
import { Txt } from "./Txt";

type Props = {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Makes the whole card one button. */
  onPress?: () => void;
  label?: string;
};

export function Card({ children, style, onPress, label }: Props) {
  const t = useTheme();
  const look: ViewStyle = {
    padding: 16,
    backgroundColor: t.surface,
    borderRadius: t.radius,
    borderColor: t.border,
    borderWidth: 1,
  };
  if (!onPress) return <View style={[look, style]}>{children}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [look, style, pressed && { opacity: 0.85 }]}>
      {children}
    </Pressable>
  );
}

export function Pill({ label, tone = "neutral" }: { label: string; tone?: "neutral" | "accent" | "positive" | "warning" }) {
  const t = useTheme();
  const [bg, fg] = {
    neutral: [t.surfaceAlt, t.textMuted],
    accent: [t.accentSoft, t.accentText],
    positive: [t.positiveSoft, t.positive],
    warning: [t.warningSoft, t.warning],
  }[tone];
  return (
    <View style={{ paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, backgroundColor: bg, alignSelf: "flex-start" }}>
      <Txt size="small" bold style={{ color: fg }}>
        {label}
      </Txt>
    </View>
  );
}

export function Row({ children, gap = 12, style }: { children: React.ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: "row", alignItems: "center", gap }, style]}>{children}</View>;
}

export function Divider() {
  const t = useTheme();
  return <View style={{ height: 1, backgroundColor: t.border }} />;
}

/** The standard list line: emoji, title, detail, and something on the right. */
export function Line({ emoji, title, detail, right, muted }: { emoji: string; title: string; detail?: string; right?: React.ReactNode; muted?: boolean }) {
  return (
    <Row>
      <Txt style={{ fontSize: 26, lineHeight: 34, opacity: muted ? 0.6 : 1 }}>{emoji}</Txt>
      <View style={{ flex: 1 }}>
        <Txt bold>{title}</Txt>
        {!!detail && (
          <Txt size="small" tone="muted">
            {detail}
          </Txt>
        )}
      </View>
      {!!right && <View>{right}</View>}
    </Row>
  );
}
