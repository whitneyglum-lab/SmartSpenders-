import React from "react";
import { View } from "react-native";
import { fmt } from "../domain/money";
import type { Cents } from "../domain/types";
import { Row } from "./Card";
import { IconButton } from "./Button";
import { Txt } from "./Txt";

/** Round amounts for the plus and minus buttons, so sharing out $25 takes a few taps, not twenty-five. */
export const stepFor = (total: Cents): Cents => (total <= 500 ? 50 : total <= 2000 ? 100 : total <= 10_000 ? 500 : 1000);

/** One place money can go, with less and more. `most` is everything it could hold right now. */
export function Share({ emoji, label, detail, value, most, step, onChange }: { emoji: string; label: string; detail?: string; value: Cents; most: Cents; step: Cents; onChange: (c: Cents) => void }) {
  return (
    <Row>
      <Txt style={{ fontSize: 24, lineHeight: 32 }}>{emoji}</Txt>
      <View style={{ flex: 1 }}>
        <Txt bold>{label}</Txt>
        {!!detail && (
          <Txt size="small" tone="muted">
            {detail}
          </Txt>
        )}
      </View>
      <Row gap={2}>
        <IconButton icon="minus" label={`Less to ${label}`} onPress={() => onChange(Math.max(0, value - step))} />
        <Txt bold center style={{ minWidth: 48 }}>
          {fmt(value)}
        </Txt>
        <IconButton icon="plus" label={`More to ${label}`} onPress={() => onChange(Math.min(most, value + step))} />
      </Row>
    </Row>
  );
}
