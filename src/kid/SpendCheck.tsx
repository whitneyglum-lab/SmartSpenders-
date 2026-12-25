import { LinearGradient } from "expo-linear-gradient";
import React, { useState } from "react";
import { Platform, Pressable, View } from "react-native";
import { BUY_EMOJI, TEMPTATIONS } from "../content/kid";
import { feedVault } from "../domain/bank";
import { boostGoal, type GoalInput } from "../domain/goals";
import { futureValue } from "../domain/growth";
import { balances } from "../domain/ledger";
import { fmt, fmtShort } from "../domain/money";
import { spaceSize } from "../domain/board";
import { costOf, goalRoom, mainGoal, tierFor, viewFor } from "../domain/selectors";
import { buy, skipIt, sleepOnIt } from "../domain/spending";
import { ageNow } from "../domain/time";
import type { Cents, Goal, Kid, PurchaseKind, Temptation } from "../domain/types";
import { useKid } from "../state/AppState";
import { byTier, useTheme } from "../theme/ThemeContext";
import { Button } from "../ui/Button";
import { Card, Row } from "../ui/Card";
import { Confetti } from "../ui/Confetti";
import { Chips, EmojiPicker, Field, MoneyField } from "../ui/Field";
import { buzz } from "../ui/haptics";
import { Sheet } from "../ui/Sheet";
import { Txt } from "../ui/Txt";

export type SpendCheckStart = { item?: Temptation; waitId?: string };

const KINDS: { value: PurchaseKind; label: string }[] = [
  { value: "treat", label: "A treat" },
  { value: "thing", label: "A thing" },
  { value: "experience", label: "Something to do" },
];

export function SpendCheckCard({ onStart }: { onStart: (s: SpendCheckStart) => void }) {
  const t = useTheme();
  const { kid, now } = useKid();
  return (
    <Card style={{ gap: 14 }}>
      <View style={{ gap: 2 }}>
        <Txt size="heading">{byTier(t, { littles: "Thinking of buying?", tweens: "Quick spend check", teens: "Pause and check" })}</Txt>
        <Txt tone="muted" size="small">
          {byTier(t, {
            littles: "Tap a thing. See if your fun money covers it.",
            tweens: "See if Fun covers it, or if it would move your goal.",
            teens: "See if Fun covers it, and what it costs you if it doesn't.",
          })}
        </Txt>
      </View>
      <Button icon="plus" label="Check something" onPress={() => onStart({})} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {TEMPTATIONS[tierFor(ageNow(kid, now))].map((item) => (
          <Pressable
            key={item.title}
            accessibilityRole="button"
            accessibilityLabel={`${item.title}, ${fmt(item.price)}`}
            onPress={() => onStart({ item })}
            style={({ pressed }) => ({ flexBasis: "46%", flexGrow: 1, flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: Math.min(t.radius, 20), backgroundColor: t.surfaceAlt, opacity: pressed ? 0.8 : 1 })}
          >
            <Txt style={{ fontSize: 24, lineHeight: 32 }}>{item.emoji}</Txt>
            <View style={{ flex: 1 }}>
              <Txt size="small" bold>
                {item.title}
              </Txt>
              <Txt size="small" tone="muted">
                {fmt(item.price)}
              </Txt>
            </View>
          </Pressable>
        ))}
      </View>
    </Card>
  );
}

type Step = "what" | "check" | "skipped" | "waiting" | "bought";

type Props = { onClose: () => void; onMakeGoal: (g: Partial<GoalInput>) => void; onEarn: () => void };

export function SpendCheckSheet({ start, ...rest }: Props & { start: SpendCheckStart | null }) {
  return (
    <Sheet open={!!start} onClose={rest.onClose} title={start?.waitId ? "Still want it?" : "Spend check"}>
      {start && <Flow start={start} {...rest} />}
    </Sheet>
  );
}

function Flow({ start, onClose, onMakeGoal, onEarn }: Props & { start: SpendCheckStart }) {
  const { act } = useKid();
  const [step, setStep] = useState<Step>(start.item ? "check" : "what");
  const [item, setItem] = useState<Temptation>(start.item ?? { title: "", emoji: "🛍️", price: 0, kind: "treat" });

  const go = (rule: typeof buy, next: Step) => {
    if (act(rule, { item, waitId: start.waitId })) {
      buzz("yes");
      setStep(next);
    }
  };

  if (step === "what") return <What item={item} onChange={setItem} onCheck={() => setStep("check")} onBought={() => go(buy, "bought")} />;
  if (step === "check")
    return (
      <Check
        item={item}
        slept={!!start.waitId}
        onEdit={() => setStep("what")}
        onSkip={() => go(skipIt, "skipped")}
        onSleep={() => go(sleepOnIt, "waiting")}
        onBuy={() => go(buy, "bought")}
        onMakeGoal={() => {
          onClose();
          const draft: Partial<GoalInput> = { title: item.title, emoji: item.emoji, target: item.price, category: item.kind === "experience" ? "experience" : "thing" };
          // iOS won't show a sheet while another is still sliding away.
          setTimeout(() => onMakeGoal(draft), Platform.OS === "ios" ? 500 : 0);
        }}
      />
    );
  if (step === "skipped") return <Skipped price={item.price} onClose={onClose} />;
  if (step === "waiting") return <Waiting title={item.title} onClose={onClose} />;
  return (
    <Bought
      title={item.title}
      onClose={onClose}
      onEarn={() => {
        onClose();
        onEarn();
      }}
    />
  );
}

function What({ item, onChange, onCheck, onBought }: { item: Temptation; onChange: (i: Temptation) => void; onCheck: () => void; onBought: () => void }) {
  const ready = item.title.trim() !== "" && item.price > 0;
  return (
    <>
      <Field label="What is it?" value={item.title} onChangeText={(title) => onChange({ ...item, title })} placeholder="New headphones" />
      <MoneyField label="How much?" value={item.price || null} onChange={(price) => onChange({ ...item, price: price ?? 0 })} />
      <Chips label="It's" options={KINDS} value={item.kind} onChange={(kind) => onChange({ ...item, kind })} />
      <EmojiPicker label="Looks like" options={BUY_EMOJI} value={item.emoji} onChange={(emoji) => onChange({ ...item, emoji })} />
      <View style={{ gap: 10 }}>
        <Button label="Check it" disabled={!ready} onPress={onCheck} />
        <Button kind="secondary" label="I already bought it" disabled={!ready} onPress={onBought} />
      </View>
    </>
  );
}

/** What using some goal money does. Little ones on the board count steps, everyone else counts dollars. */
function moved(kid: Kid, goal: Goal, cents: Cents, now: number): string {
  const exact = cents / spaceSize(goal.target);
  const spaces = Math.round(exact);
  const inSteps = tierFor(ageNow(kid, now)) === "littles" && viewFor(kid, now) === "game" && spaces > 0;
  return inSteps ? `You'd walk back ${exact === spaces ? "" : "about "}${spaces} ${spaces === 1 ? "step" : "steps"}.` : `${goal.title} moves ${fmt(cents)} farther away.`;
}

function Check(p: { item: Temptation; slept: boolean; onEdit: () => void; onSkip: () => void; onSleep: () => void; onBuy: () => void; onMakeGoal: () => void }) {
  const t = useTheme();
  const { kid, now } = useKid();
  const { price } = p.item;
  const age = ageNow(kid, now);
  const { spend } = balances(kid);
  const cost = costOf(kid, price);
  const goal = cost.from;
  const covered = price <= cost.fun;
  const dream = kid.dream && kid.dream.age > age ? kid.dream : null;
  return (
    <>
      <Row gap={14}>
        <Txt style={{ fontSize: 46, lineHeight: 56 }}>{p.item.emoji}</Txt>
        <View style={{ flex: 1 }}>
          <Txt size="heading">{p.item.title}</Txt>
          <Txt tone="muted">
            {fmt(price)}. You have {fmt(spend)} of Fun money.
          </Txt>
        </View>
        <Button small kind="quiet" label="Change" onPress={p.onEdit} />
      </Row>

      {covered && (
        <View style={{ gap: 4, padding: 16, borderRadius: t.radius, backgroundColor: t.positiveSoft }}>
          <Txt size="heading">Your Fun money covers it.</Txt>
          <Txt>
            {goal ? `${goal.title} stays right where it is. ` : ""}You'd have {fmt(spend - price)} of Fun left.
          </Txt>
        </View>
      )}

      {!covered && cost.short === 0 && goal && (
        <View style={{ gap: 10 }}>
          <View style={{ gap: 4, padding: 16, borderRadius: t.radius, backgroundColor: t.warningSoft }}>
            <Txt size="heading">{moved(kid, goal, cost.goal, now)}</Txt>
            <Txt>
              {cost.fun > 0 ? `Fun covers ${fmt(cost.fun)}. The other ${fmt(cost.goal)}` : `You're out of Fun money, so all ${fmt(cost.goal)}`} would come out of your goal.
            </Txt>
          </View>
          <Cost emoji={goal.emoji} label={`${goal.title}, still to go`} value={`${fmt(goalRoom(kid, goal))} → ${fmt(goalRoom(kid, goal) + cost.goal)}`} tone="warning" />
          {dream && t.tier !== "littles" && <Cost emoji={dream.emoji} label={`In the Vault until you're ${dream.age}, ${fmt(price)} could become`} value={fmtShort(futureValue(price, dream.age - age, kid.vaultRate))} tone="accent" />}
          {t.tier === "teens" && <Cost emoji="📈" label="Left alone until you're 65" value={fmtShort(futureValue(price, 65 - age, kid.vaultRate))} tone="accent" />}
        </View>
      )}

      {cost.short > 0 && (
        <Card>
          <Txt>
            You're {fmt(cost.short)} short right now{cost.goal > 0 ? `, even with everything you've saved for ${goal!.title}` : ""}. If you really want it, make it a goal and watch it get closer.
          </Txt>
        </Card>
      )}

      <View style={{ gap: 10 }}>
        {covered && <Button label={p.slept ? "Yes, I still want it" : "Buy it and enjoy it"} onPress={p.onBuy} />}
        {cost.short > 0 && <Button label="Make it a goal" onPress={p.onMakeGoal} />}
        <Button kind={covered || cost.short > 0 ? "secondary" : "primary"} label={`Skip it, keep ${fmt(price)}`} onPress={p.onSkip} />
        {!p.slept && <Button kind={covered ? "quiet" : "secondary"} label={covered ? "Sleep on it" : "Wait for more Fun money"} onPress={p.onSleep} />}
        {!covered && cost.short === 0 && goal && <Button kind="quiet" label={`Buy it with ${fmt(cost.goal)} from ${goal.title}`} onPress={p.onBuy} />}
      </View>
    </>
  );
}

function Cost({ emoji, label, value, tone }: { emoji: string; label: string; value: string; tone: "warning" | "accent" }) {
  const t = useTheme();
  return (
    <Row style={{ padding: 14, borderRadius: Math.min(t.radius, 20), backgroundColor: t.surface, borderWidth: 1, borderColor: t.border }}>
      <Txt style={{ fontSize: 22, lineHeight: 30 }}>{emoji}</Txt>
      <Txt style={{ flex: 1 }}>{label}</Txt>
      <Txt size="heading" tone={tone}>
        {value}
      </Txt>
    </Row>
  );
}

function Skipped({ price, onClose }: { price: Cents; onClose: () => void }) {
  const t = useTheme();
  const { kid, act } = useKid();
  const [before] = useState(kid);
  const { spend } = balances(before);
  const goal = mainGoal(before);
  const toGoal = goal ? Math.min(price, spend, goalRoom(before, goal)) : 0;
  const toVault = Math.min(price, spend);
  return (
    <>
      <LinearGradient colors={t.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 24, borderRadius: t.radius, alignItems: "center", gap: 4 }}>
        <Txt style={{ fontSize: 46, lineHeight: 58 }}>🎉</Txt>
        <Txt size="title" tone="onGradient">
          Nice move.
        </Txt>
        <Txt tone="onGradient" center>
          {fmt(price)} stays with you. Future You says thanks.
        </Txt>
      </LinearGradient>
      {toVault > 0 && <Txt center>Want to put it to work while you're feeling it?</Txt>}
      <View style={{ gap: 10 }}>
        {goal && toGoal > 0 && <Button label={`Move ${fmt(toGoal)} to ${goal.title}`} onPress={() => act(boostGoal, { goalId: goal.id, amount: toGoal }) && onClose()} />}
        {toVault > 0 && <Button kind="secondary" label={`Feed the Vault ${fmt(toVault)}`} onPress={() => act(feedVault, { amount: toVault }) && onClose()} />}
        <Button kind={toVault > 0 ? "quiet" : "primary"} label={toVault > 0 ? "Leave it in Fun" : "Done"} onPress={onClose} />
      </View>
    </>
  );
}

function Waiting({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <>
      <Card style={{ gap: 10 }}>
        <Txt style={{ fontSize: 34, lineHeight: 44 }}>🌙</Txt>
        <Txt size="heading">Good call. It'll keep.</Txt>
        <Txt tone="muted">Tomorrow we'll ask if you still want {title}. Lots of wants are gone by morning.</Txt>
      </Card>
      <Button label="Done" onPress={onClose} />
    </>
  );
}

function Bought({ title, onClose, onEarn }: { title: string; onClose: () => void; onEarn: () => void }) {
  const t = useTheme();
  const { kid } = useKid();
  const took = kid.purchases[0]?.fromGoal;
  const goal = took && kid.goals.find((g) => g.id === took.goalId);
  const later = `In ${t.tier === "littles" ? "a few days" : "a week"} we'll ask how ${title} actually feels.`;
  if (!took || !goal) {
    return (
      <>
        <Confetti />
        <Card style={{ gap: 10 }}>
          <Txt style={{ fontSize: 34, lineHeight: 44 }}>🎈</Txt>
          <Txt size="heading">Enjoy it!</Txt>
          <Txt tone="muted">That's what Fun money is for. {later}</Txt>
        </Card>
        <Button label="Done" onPress={onClose} />
      </>
    );
  }
  return (
    <>
      <Card style={{ gap: 10 }}>
        <Txt style={{ fontSize: 34, lineHeight: 44 }}>{goal.emoji}</Txt>
        <Txt size="heading">
          {goal.title} is {fmt(goalRoom(kid, goal))} away now.
        </Txt>
        <Txt tone="muted">
          It gave you {fmt(took.amount)} for {title}. Challenges can win that back. {later}
        </Txt>
      </Card>
      <Button label="Win it back" onPress={onEarn} />
      <Button kind="secondary" label="Done" onPress={onClose} />
    </>
  );
}
