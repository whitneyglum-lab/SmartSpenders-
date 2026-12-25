import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { FACE_WORDS, FACES } from "../content/kid";
import { fmt } from "../domain/money";
import { dueReflections, insights, skippedTotal } from "../domain/selectors";
import { dropWait, reflect, removePurchase } from "../domain/spending";
import { ago } from "../domain/time";
import type { Purchase, Reflection } from "../domain/types";
import { useKid } from "../state/AppState";
import { useTheme } from "../theme/ThemeContext";
import { Button } from "../ui/Button";
import { Card, Line, Pill, Row } from "../ui/Card";
import { Chips, Field } from "../ui/Field";
import { buzz } from "../ui/haptics";
import { Page, Section } from "../ui/Page";
import { Confirm, Sheet } from "../ui/Sheet";
import { Txt } from "../ui/Txt";
import type { KidNav } from "./KidApp";

export function LookBack({ nav }: { nav: KidNav }) {
  const t = useTheme();
  const { kid, now, act } = useKid();
  const [asking, setAsking] = useState<Purchase | null>(null);
  const [removing, setRemoving] = useState<Purchase | null>(null);
  const due = dueReflections(kid, now);
  const seen = kid.purchases.filter((p) => p.reflection);
  const resting = kid.purchases.filter((p) => !p.reflection && p.reflectAt > now);
  const kept = skippedTotal(kid);
  // Under three, a percentage says nothing (and "0%" from one bad buy just stings).
  const again = seen.length >= 3 ? Math.round((seen.filter((p) => p.reflection!.again).length / seen.length) * 100) : null;

  return (
    <Page title="Look back" intro="A little while after you buy something, see how it really felt.">
      {due.length > 0 && (
        <Section title="Ready for you">
          {due.map((p) => (
            <Card key={p.id} style={{ gap: 12 }}>
              <Line emoji={p.emoji} title={p.title} detail={`${fmt(p.price)}, ${ago(p.at, now)}`} />
              <Button small label="How does it feel now?" accessibilityLabel={`Look back at ${p.title}`} onPress={() => setAsking(p)} />
            </Card>
          ))}
        </Section>
      )}

      {(again !== null || kept > 0) && (
        <Row style={{ alignItems: "stretch" }}>
          {again !== null && <Stat value={`${again}%`} label="you'd buy again" />}
          {kept > 0 && <Stat value={fmt(kept)} label={`kept by skipping ${kid.skips.length} ${kid.skips.length === 1 ? "thing" : "things"}`} />}
        </Row>
      )}

      {insights(kid).map((i) => (
        <Row key={i.id} style={{ alignItems: "flex-start", padding: 16, borderRadius: t.radius, backgroundColor: t.accentSoft }}>
          <Txt style={{ fontSize: 26, lineHeight: 34 }}>{i.emoji}</Txt>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt size="heading">{i.title}</Txt>
            <Txt>{i.body}</Txt>
          </View>
        </Row>
      ))}

      {kid.waits.length > 0 && (
        <Section title="Sleeping on it">
          {kid.waits.map((w) => (
            <Card key={w.id} style={{ gap: 12 }}>
              <Line emoji={w.emoji} title={w.title} detail={`${fmt(w.price)}${w.readyAt > now ? ", ask me tomorrow" : ", ready to decide"}`} />
              <Row>
                <Button small style={{ flex: 1 }} label="Decide" accessibilityLabel={`Decide on ${w.title}`} onPress={() => nav.spendCheck({ item: w, waitId: w.id })} />
                <Button small kind="secondary" label="Forget it" accessibilityLabel={`Forget ${w.title}`} onPress={() => act(dropWait, { id: w.id })} />
              </Row>
            </Card>
          ))}
        </Section>
      )}

      {seen.length > 0 && (
        <Section title="What you've learned">
          {seen.map((p) => (
            <Seen key={p.id} p={p} now={now} />
          ))}
        </Section>
      )}

      {resting.length > 0 && (
        <Section title="Bought lately">
          <Card style={{ gap: 12 }}>
            {resting.map((p) => (
              <Line key={p.id} emoji={p.emoji} title={p.title} detail={`${fmt(p.price)}, ${ago(p.at, now)}`} right={p.how !== "goal" && <Button small kind="quiet" label="Undo" accessibilityLabel={`Undo ${p.title}`} onPress={() => setRemoving(p)} />} />
            ))}
          </Card>
        </Section>
      )}

      {kid.purchases.length === 0 && (
        <Card style={{ gap: 12 }}>
          <Txt>Nothing to look back on yet. When you buy something, check it here first and we'll follow up later.</Txt>
          <Button label="Check something" onPress={() => nav.spendCheck({})} />
        </Card>
      )}

      <Sheet open={!!asking} onClose={() => setAsking(null)} title={asking ? `${asking.emoji} ${asking.title}` : ""}>
        {asking && (
          <Ask
            p={asking}
            onDone={(answers) => {
              if (act(reflect, { id: asking.id, ...answers })) {
                buzz("yes");
                setAsking(null);
              }
            }}
          />
        )}
      </Sheet>
      <Confirm
        open={!!removing}
        onClose={() => setRemoving(null)}
        title="Take this off your list?"
        body={removing ? `For something you returned or added by mistake. ${fmt(removing.price)} goes back to Spend.` : ""}
        yes="Take it off"
        onYes={() => removing && act(removePurchase, { id: removing.id })}
      />
    </Page>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <Card style={{ flex: 1 }}>
      <Txt size="title">{value}</Txt>
      <Txt size="small" tone="muted">
        {label}
      </Txt>
    </Card>
  );
}

function Ask({ p, onDone }: { p: Purchase; onDone: (a: Omit<Reflection, "at">) => void }) {
  const t = useTheme();
  const [happiness, setHappiness] = useState<Reflection["happiness"] | null>(null);
  const [again, setAgain] = useState<"yes" | "no" | null>(null);
  const [worth, setWorth] = useState<"yes" | "no" | null>(null);
  const [note, setNote] = useState("");
  const yesNo: { value: "yes" | "no"; label: string }[] = [
    { value: "yes", label: "Yes" },
    { value: "no", label: "Not really" },
  ];
  return (
    <>
      <View style={{ gap: 10 }}>
        <Txt bold>How happy does it make you now?</Txt>
        <Row gap={6} style={{ justifyContent: "space-between" }}>
          {FACES.map((f, i) => {
            const on = happiness === i + 1;
            return (
              <Pressable
                key={f}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                aria-checked={on}
                accessibilityLabel={FACE_WORDS[i]}
                onPress={() => setHappiness((i + 1) as Reflection["happiness"])}
                style={{ flex: 1, height: 60, alignItems: "center", justifyContent: "center", borderRadius: Math.min(t.radius, 18), borderWidth: 2, borderColor: on ? t.accent : "transparent", backgroundColor: on ? t.accentSoft : t.surface }}
              >
                <Txt style={{ fontSize: 30, lineHeight: 40 }}>{f}</Txt>
              </Pressable>
            );
          })}
        </Row>
        <Txt size="small" tone="muted" center>
          {happiness ? FACE_WORDS[happiness - 1] : "No wrong answers"}
        </Txt>
      </View>
      <Chips label="Would you buy it again?" options={yesNo} value={again} onChange={setAgain} />
      <Chips label={p.delayDays > 0 && p.delayedGoal ? `It moved ${p.delayedGoal} about ${p.delayDays} ${p.delayDays === 1 ? "day" : "days"} back. Worth it?` : `Was it worth ${fmt(p.price)}?`} options={yesNo} value={worth} onChange={setWorth} />
      <Field label="Anything to remember? (optional)" value={note} onChangeText={setNote} multiline maxLength={140} placeholder="What would you tell a friend?" />
      <Button label="Save" disabled={!happiness || !again || !worth} onPress={() => onDone({ happiness: happiness!, again: again === "yes", worthIt: worth === "yes", note })} />
    </>
  );
}

export function Seen({ p, now }: { p: Purchase; now: number }) {
  const r = p.reflection!;
  const faded = r.happiness <= 2;
  return (
    <Card style={{ gap: 8 }}>
      <Line emoji={p.emoji} title={p.title} detail={`${fmt(p.price)}, ${ago(p.at, now)}`} right={<Pill label={faded ? "Faded fast" : r.happiness === 3 ? "It's okay" : "Still glowing"} tone={faded ? "warning" : r.happiness === 3 ? "neutral" : "positive"} />} />
      <Txt size="small" tone="muted">
        {FACES[r.happiness - 1]} {FACE_WORDS[r.happiness - 1]}. {r.again ? "Would buy again." : "Wouldn't buy again."}
        {!r.worthIt && p.delayedGoal ? ` Not worth moving ${p.delayedGoal} back ${p.delayDays} days.` : ""}
      </Txt>
      {r.note && <Txt>“{r.note}”</Txt>}
    </Card>
  );
}
