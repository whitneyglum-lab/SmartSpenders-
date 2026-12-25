import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { GOAL_EMOJI } from "../content/kid";
import type { GoalInput } from "../domain/goals";
import type { Cents, GoalCategory, GoalVisual } from "../domain/types";
import { useTheme } from "../theme/ThemeContext";
import { Button } from "../ui/Button";
import { Row } from "../ui/Card";
import { Chips, EmojiPicker, Field, MoneyField } from "../ui/Field";
import { GoalArt } from "../ui/GoalArt";
import { Txt } from "../ui/Txt";

export const CATEGORIES: { value: GoalCategory; label: string }[] = [
  { value: "thing", label: "A thing" },
  { value: "experience", label: "An experience" },
  { value: "freedom", label: "Freedom" },
  { value: "give", label: "For someone" },
];

const VISUALS: { value: GoalVisual; label: string }[] = [
  { value: "tree", label: "Tree" },
  { value: "rocket", label: "Rocket" },
  { value: "coins", label: "Coin jar" },
];

export function GoalForm({ initial, submitLabel, onSubmit }: { initial?: Partial<GoalInput>; submitLabel: string; onSubmit: (g: GoalInput) => void }) {
  const t = useTheme();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [emoji, setEmoji] = useState(initial?.emoji ?? "🎁");
  const [target, setTarget] = useState<Cents | null>(initial?.target ?? null);
  const [category, setCategory] = useState<GoalCategory>(initial?.category ?? "thing");
  const [visual, setVisual] = useState<GoalVisual>(initial?.visual ?? "rocket");
  const ready = title.trim() !== "" && !!target;
  return (
    <View style={{ gap: 18 }}>
      <Field label="What are you saving for?" value={title} onChangeText={setTitle} placeholder="Skate camp" />
      <EmojiPicker label="Give it a face" options={GOAL_EMOJI} value={emoji} onChange={setEmoji} />
      <MoneyField label="How much does it cost?" value={target} onChange={setTarget} />
      <Chips label="What kind of goal is it?" options={CATEGORIES} value={category} onChange={setCategory} />
      <View style={{ gap: 8 }}>
        <Txt bold size="small">
          Watch it grow as a
        </Txt>
        <Row gap={10}>
          {VISUALS.map((v) => {
            const on = v.value === visual;
            return (
              <Pressable
                key={v.value}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                aria-checked={on}
                accessibilityLabel={v.label}
                onPress={() => setVisual(v.value)}
                style={{ flex: 1, alignItems: "center", gap: 6, padding: 10, borderRadius: Math.min(t.radius, 20), borderWidth: 2, borderColor: on ? t.accent : t.border, backgroundColor: on ? t.accentSoft : t.surface }}
              >
                <GoalArt visual={v.value} progress={0.7} size={64} />
                <Txt size="small" bold>
                  {v.label}
                </Txt>
              </Pressable>
            );
          })}
        </Row>
      </View>
      <Button label={submitLabel} disabled={!ready} onPress={() => onSubmit({ title, emoji, target: target!, category, visual })} />
    </View>
  );
}
