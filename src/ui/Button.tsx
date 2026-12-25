import React from "react";
import { Pressable, type StyleProp, type ViewStyle } from "react-native";
import { useTheme } from "../theme/ThemeContext";
import { buzz } from "./haptics";
import { Icon, type IconName } from "./Icon";
import { Txt } from "./Txt";

type Props = {
  label: string;
  onPress: () => void;
  kind?: "primary" | "secondary" | "quiet" | "danger";
  small?: boolean;
  disabled?: boolean;
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

export function Button({ label, onPress, kind = "primary", small, disabled, icon, style, accessibilityLabel }: Props) {
  const t = useTheme();
  const fill = { primary: t.accent, secondary: t.surface, quiet: "transparent", danger: t.warningSoft }[kind];
  const ink = { primary: t.onAccent, secondary: t.text, quiet: t.accentText, danger: t.warning }[kind];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={() => {
        buzz("tap");
        onPress();
      }}
      hitSlop={small ? 6 : 0}
      style={({ pressed }) => [
        {
          minHeight: small ? 36 : 50,
          paddingHorizontal: small ? 14 : 20,
          paddingVertical: small ? 6 : 12,
          borderRadius: t.buttonRadius,
          backgroundColor: fill,
          borderWidth: kind === "secondary" ? 1 : 0,
          borderColor: t.border,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 6,
          opacity: disabled ? 0.45 : pressed ? 0.8 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
        style,
      ]}
    >
      {icon && <Icon name={icon} size={small ? 16 : 18} color={ink} strokeWidth={2.4} />}
      <Txt bold size={small ? "small" : "body"} center style={{ color: ink, flexShrink: 1 }}>
        {label}
      </Txt>
    </Pressable>
  );
}

export function IconButton({ icon, label, onPress, color }: { icon: IconName; label: string; onPress: () => void; color?: string }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => ({ width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: 20, opacity: pressed ? 0.6 : 1 })}
    >
      <Icon name={icon} size={22} color={color ?? t.textMuted} />
    </Pressable>
  );
}
