import React, { useState } from "react";
import { View } from "react-native";
import { AVATARS } from "../content/kid";
import { MAX_AGE, MIN_AGE, type NewKid } from "../domain/kid";
import { tierFor } from "../domain/selectors";
import { WEEKDAYS } from "../domain/time";
import type { Cents } from "../domain/types";
import { TIER_AGES } from "../theme/tiers";
import { Button } from "../ui/Button";
import { Chips, EmojiPicker, Field, MoneyField } from "../ui/Field";

export const paydayOptions = WEEKDAYS.map((d, i) => ({ value: i, label: d.slice(0, 3) }));

const LOOKS = { littles: "bright and playful", tweens: "more independent", teens: "sleek, with investing ideas" };

export function KidForm({ submitLabel, onSubmit }: { submitLabel: string; onSubmit: (k: NewKid) => void }) {
  const [name, setName] = useState("");
  const [ageText, setAgeText] = useState("");
  const [avatar, setAvatar] = useState<string | null>(null);
  const [weekly, setWeekly] = useState<Cents | null>(null);
  const [payday, setPayday] = useState(6);
  const age = Number(ageText);
  const ageOk = Number.isInteger(age) && age >= MIN_AGE && age <= MAX_AGE;
  const tier = tierFor(ageOk ? age : MIN_AGE);
  const options = AVATARS[tier];
  const chosen = avatar && options.includes(avatar) ? avatar : options[0];
  return (
    <>
      <Field label="Their first name" value={name} onChangeText={setName} placeholder="Jules" autoCapitalize="words" maxLength={24} />
      <Field
        label="Age"
        value={ageText}
        onChangeText={setAgeText}
        inputMode="numeric"
        maxLength={2}
        placeholder="11"
        hint={ageOk ? `${TIER_AGES[tier]}: ${LOOKS[tier]}. It grows up with them.` : `Made for ages ${MIN_AGE} to ${MAX_AGE}. The app changes as they grow.`}
      />
      <EmojiPicker label="Their picture" options={options} value={chosen} onChange={setAvatar} />
      <View style={{ gap: 14 }}>
        <MoneyField label="Weekly money" value={weekly} onChange={setWeekly} hint="Added on its own each payday. Leave it at 0 if they only earn through chores and challenges." />
        <Chips label="Payday" options={paydayOptions} value={payday} onChange={setPayday} />
      </View>
      <Button label={submitLabel} disabled={!name.trim() || !ageOk} onPress={() => onSubmit({ name: name.trim(), age, avatar: chosen, weekly: weekly ?? 0, payday })} />
    </>
  );
}
