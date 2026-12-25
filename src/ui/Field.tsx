import React, { useState } from "react";
import { Pressable, TextInput, View, type TextInputProps } from "react-native";
import { parseMoney } from "../domain/money";
import type { Cents } from "../domain/types";
import { useTheme } from "../theme/ThemeContext";
import { Txt } from "./Txt";

type FieldProps = TextInputProps & { label: string; hint?: string; prefix?: string };

export function Field({ label, hint, prefix, style, ...input }: FieldProps) {
  const t = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Txt bold size="small">
        {label}
      </Txt>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          backgroundColor: t.surface,
          borderWidth: focused ? 2 : 1,
          margin: focused ? -1 : 0,
          borderColor: focused ? t.accentText : t.border,
          borderRadius: Math.min(t.radius, 18),
          paddingHorizontal: 14,
        }}
      >
        {!!prefix && (
          <Txt bold tone="muted" style={{ marginRight: 4, fontSize: 17 }}>
            {prefix}
          </Txt>
        )}
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={t.textMuted}
          maxLength={60}
          {...input}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          // The border above is the focus ring.
          style={[{ flex: 1, minWidth: 0, color: t.text, fontFamily: t.fonts.body, fontSize: 16, minHeight: input.multiline ? 84 : 48, paddingVertical: 10, outlineStyle: "none" } as object, style]}
        />
      </View>
      {!!hint && (
        <Txt size="small" tone="muted">
          {hint}
        </Txt>
      )}
    </View>
  );
}

const asText = (c: Cents | null) => (c === null || c === 0 ? "" : c % 100 ? (c / 100).toFixed(2) : String(c / 100));

/** Keeps what was typed, and reports cents (or null while it isn't an amount). */
export function MoneyField({ value, onChange, ...rest }: Omit<FieldProps, "value" | "onChangeText" | "onChange"> & { value: Cents | null; onChange: (cents: Cents | null) => void }) {
  const [text, setText] = useState(() => asText(value));
  // Follow changes made elsewhere (quick-pick buttons), without fighting the person typing.
  const shown = parseMoney(text) === value || (value === null && text !== "") ? text : asText(value);
  return (
    <Field
      prefix="$"
      placeholder="0"
      inputMode="decimal"
      {...rest}
      value={shown}
      onChangeText={(v) => {
        setText(v);
        onChange(parseMoney(v));
      }}
    />
  );
}

export function Chips<T extends string | number>({ label, options, value, onChange }: { label?: string; options: { value: T; label: string }[]; value: T | null; onChange: (v: T) => void }) {
  const t = useTheme();
  return (
    <View style={{ gap: 8 }}>
      {!!label && (
        <Txt bold size="small">
          {label}
        </Txt>
      )}
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <Pressable
              key={o.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              aria-checked={on}
              accessibilityLabel={o.label}
              onPress={() => onChange(o.value)}
              style={{ minHeight: 40, justifyContent: "center", paddingHorizontal: 14, borderRadius: t.buttonRadius, borderWidth: 1, borderColor: on ? t.accent : t.border, backgroundColor: on ? t.accent : t.surface }}
            >
              <Txt size="small" bold style={{ color: on ? t.onAccent : t.text }}>
                {o.label}
              </Txt>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function EmojiPicker({ label, options, value, onChange }: { label: string; options: string[]; value: string; onChange: (e: string) => void }) {
  const t = useTheme();
  const all = options.includes(value) ? options : [value, ...options];
  return (
    <View style={{ gap: 8 }}>
      <Txt bold size="small">
        {label}
      </Txt>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {all.map((e) => {
          const on = e === value;
          return (
            <Pressable
              key={e}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              aria-checked={on}
              accessibilityLabel={e}
              onPress={() => onChange(e)}
              style={{ width: 46, height: 46, alignItems: "center", justifyContent: "center", borderRadius: Math.min(t.radius, 16), borderWidth: 2, borderColor: on ? t.accent : "transparent", backgroundColor: on ? t.accentSoft : t.surface }}
            >
              <Txt style={{ fontSize: 24, lineHeight: 32 }}>{e}</Txt>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** A big tappable option, for picking one from a short list. */
export function PickCard({ emoji, title, detail, right, on, onPress }: { emoji?: string; title: string; detail?: string; right?: string; on: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      aria-checked={on}
      accessibilityLabel={title}
      onPress={onPress}
      style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: t.radius, borderWidth: 2, borderColor: on ? t.accent : t.border, backgroundColor: on ? t.accentSoft : t.surface }}
    >
      {!!emoji && <Txt style={{ fontSize: 28, lineHeight: 36 }}>{emoji}</Txt>}
      <View style={{ flex: 1 }}>
        <Txt bold>{title}</Txt>
        {!!detail && (
          <Txt size="small" tone="muted">
            {detail}
          </Txt>
        )}
      </View>
      {!!right && (
        <Txt size="small" tone="muted">
          {right}
        </Txt>
      )}
    </Pressable>
  );
}
