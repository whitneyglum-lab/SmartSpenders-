import { LinearGradient } from "expo-linear-gradient";
import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { AVATARS, CAUSES, DREAM_PICKS, GOAL_PICKS, SETUP_COPY, SPLITS } from "../content/kid";
import { finishSetup } from "../domain/family";
import type { GoalInput } from "../domain/goals";
import { projectVault } from "../domain/growth";
import { fmt, fmtShort } from "../domain/money";
import { tierFor, weeklyIncome } from "../domain/selectors";
import { ageNow } from "../domain/time";
import type { Cause, Cents, Dream, Split } from "../domain/types";
import { useKid } from "../state/AppState";
import { SKIN_IDS, SKINS, type SkinId } from "../theme/skins";
import { ThemeProvider, useTheme } from "../theme/ThemeContext";
import { buildTheme } from "../theme/tiers";
import { Button } from "../ui/Button";
import { Row } from "../ui/Card";
import { EmojiPicker, Field, MoneyField, PickCard } from "../ui/Field";
import { Jar } from "../ui/Jar";
import { Page } from "../ui/Page";
import { SplitBar } from "../ui/SplitBar";
import { Txt } from "../ui/Txt";
import { WeeklyPlan } from "./GoalForm";

export function SkinPicker({ value, onChange }: { value: SkinId; onChange: (s: SkinId) => void }) {
  const t = useTheme();
  const { kid, now } = useKid();
  const tier = tierFor(ageNow(kid, now));
  return (
    <View style={{ gap: 8 }}>
      <Txt bold size="small">
        Your colors
      </Txt>
      <View accessibilityRole="radiogroup" accessibilityLabel="Your colors" style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {SKIN_IDS.map((id) => {
          const skin = buildTheme(tier, id);
          const label = id === "classic" ? "Classic" : SKINS[id].label;
          const on = id === value;
          return (
            <Pressable
              key={id}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              aria-checked={on}
              accessibilityLabel={label}
              onPress={() => onChange(id)}
              style={{ width: 82, alignItems: "center", gap: 6, padding: 8, borderRadius: Math.min(t.radius, 20), borderWidth: 2, borderColor: on ? t.accent : "transparent", backgroundColor: on ? t.accentSoft : "transparent" }}
            >
              <LinearGradient colors={skin.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" }}>
                <Txt style={{ fontSize: 22, lineHeight: 30 }}>{skin.emoji}</Txt>
              </LinearGradient>
              <Txt size="small" center>
                {label}
              </Txt>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** A kid's first few minutes: jars, look, goal, who to help, big dream, split, and the payoff. */
export function Setup() {
  const { kid, now, act } = useKid();
  const tier = tierFor(ageNow(kid, now));
  const age = ageNow(kid, now);
  const copy = SETUP_COPY[tier];

  const [step, setStep] = useState(0);
  const [avatar, setAvatar] = useState(kid.avatar);
  const [skin, setSkin] = useState<SkinId>(kid.skin);
  const [goalPick, setGoalPick] = useState<number | null>(null); // index into picks, or -1 for their own
  const [goalTitle, setGoalTitle] = useState("");
  const [price, setPrice] = useState<Cents | null>(null);
  const [weekly, setWeekly] = useState<Cents | null>(null);
  const [cause, setCause] = useState<Cause>(CAUSES[0]);
  const [dreamPick, setDreamPick] = useState<number | null>(null);
  const [dreamTitle, setDreamTitle] = useState("");
  const [dreamAge, setDreamAge] = useState("");
  const [split, setSplit] = useState<Split>(SPLITS.some((s) => same(s.split, kid.split)) ? kid.split : SPLITS[1].split);

  const picks = GOAL_PICKS[tier];
  const dreams = DREAM_PICKS[tier].filter((d) => d.age > age);

  const goal: GoalInput | null = (() => {
    if (goalPick === null || !price) return null;
    const own = goalPick === -1;
    if (own && !goalTitle.trim()) return null;
    const base = own ? ({ title: goalTitle, emoji: "🎁", category: "thing", visual: "rocket" } as const) : picks[goalPick];
    return { title: base.title, emoji: base.emoji, category: base.category, visual: base.visual, target: price, weekly: weekly ?? 0 };
  })();

  const dream: Dream | null = (() => {
    if (dreamPick === null) return null;
    if (dreamPick >= 0) return dreams[dreamPick];
    const by = Number(dreamAge);
    return dreamTitle.trim() && Number.isInteger(by) && by > age && by <= 99 ? { title: dreamTitle.trim(), emoji: "🌟", age: by } : null;
  })();

  const steps = [
    { title: `Hi ${kid.name}! ${copy.welcome}`, intro: copy.welcomeSub, ready: true },
    { title: copy.look, intro: "You can change this whenever you like.", ready: true },
    { title: copy.goal, intro: "Something soon, something fun.", ready: !!goal },
    { title: copy.cause, intro: "A small slice of every dollar goes to someone else.", ready: true },
    { title: copy.dream, intro: "This goes in the Vault. You won't see the number day to day, only the future it's building.", ready: !!dream },
    { title: copy.split, intro: "You and your grown-up can change this later.", ready: true },
    { title: copy.reveal, intro: "", ready: true },
  ];
  const { title, intro, ready } = steps[step];
  const last = step === steps.length - 1;

  // With no weekly money yet, show the idea with a small example instead of a row of zeros.
  const income = weeklyIncome(kid, now) || 500;
  const example = weeklyIncome(kid, now) === 0;
  const intoVault = Math.round((income * split.vault) / 100);
  const years = dream ? dream.age - age : 5;

  return (
    <ThemeProvider theme={buildTheme(tier, skin)}>
      <SetupFrame step={step} count={steps.length}>
        <Page title={title} intro={intro} key={step}>
          {step === 0 && <Jars />}

          {step === 1 && (
            <>
              <EmojiPicker label="You" options={AVATARS[tier]} value={avatar} onChange={setAvatar} />
              <SkinPicker value={skin} onChange={setSkin} />
            </>
          )}

          {step === 2 && (
            <>
              <View style={{ gap: 10 }}>
                {picks.map((p, i) => (
                  <PickCard
                    key={p.title}
                    emoji={p.emoji}
                    title={p.title}
                    right={`about ${fmt(p.price)}`}
                    on={goalPick === i}
                    onPress={() => {
                      setGoalPick(i);
                      setPrice(p.price);
                    }}
                  />
                ))}
                <PickCard
                  emoji="🎁"
                  title="Something else"
                  on={goalPick === -1}
                  onPress={() => {
                    setGoalPick(-1);
                    setPrice(null);
                  }}
                />
              </View>
              {goalPick !== null && (
                <>
                  {goalPick === -1 && <Field label="What is it?" value={goalTitle} onChangeText={setGoalTitle} placeholder="A drum kit" />}
                  <MoneyField key={goalPick} label="How much does it cost?" value={price} onChange={setPrice} />
                  <WeeklyPlan target={price} value={weekly} onChange={setWeekly} />
                </>
              )}
            </>
          )}

          {step === 3 && (
            <View style={{ gap: 10 }}>
              {CAUSES.map((c) => (
                <PickCard key={c.title} emoji={c.emoji} title={c.title} on={cause.title === c.title} onPress={() => setCause(c)} />
              ))}
            </View>
          )}

          {step === 4 && (
            <>
              <View style={{ gap: 10 }}>
                {dreams.map((d, i) => (
                  <PickCard key={d.title} emoji={d.emoji} title={d.title} right={`at ${d.age}`} on={dreamPick === i} onPress={() => setDreamPick(i)} />
                ))}
                <PickCard emoji="🌟" title="My own dream" on={dreamPick === -1} onPress={() => setDreamPick(-1)} />
              </View>
              {dreamPick === -1 && (
                <>
                  <Field label="What is it?" value={dreamTitle} onChangeText={setDreamTitle} placeholder="See the northern lights" />
                  <Field label="How old will you be?" value={dreamAge} onChangeText={setDreamAge} inputMode="numeric" maxLength={2} placeholder={String(age + 6)} hint={`Older than ${age}, so it has time to grow.`} />
                </>
              )}
            </>
          )}

          {step === 5 && <SplitPicker value={split} onChange={setSplit} />}

          {step === 6 && (
            <>
              <Reveal years={years} age={age} amount={projectVault({ start: 0, weekly: intoVault, years, rate: kid.vaultRate })} />
              <Txt>
                {example ? `Say you earn ${fmt(income)} a week. ` : ""}
                That's {fmt(intoVault)} a week going into the Vault, growing {kid.vaultRate}% a year, starting from nothing. All you do is leave it alone.
              </Txt>
              {dream && <PickCard emoji={dream.emoji} title={dream.title} right={`at ${dream.age}`} on={false} onPress={() => setStep(4)} />}
            </>
          )}

          <Row style={{ marginTop: 8 }}>
            {step > 0 && <Button kind="secondary" label="Back" onPress={() => setStep(step - 1)} />}
            <Button
              style={{ flex: 1 }}
              label={last ? "Start" : "Next"}
              disabled={!ready}
              onPress={() => (last ? act(finishSetup, { avatar, skin, goal, cause, dream, split }) : setStep(step + 1))}
            />
          </Row>
        </Page>
      </SetupFrame>
    </ThemeProvider>
  );
}

const same = (a: Split, b: Split) => a.spend === b.spend && a.give === b.give && a.vault === b.vault;

export function SplitPicker({ value, onChange }: { value: Split; onChange: (s: Split) => void }) {
  const t = useTheme();
  return (
    <View style={{ gap: 10 }}>
      {SPLITS.map((s) => {
        const on = same(s.split, value);
        return (
          <Pressable
            key={s.label}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            aria-checked={on}
            accessibilityLabel={s.label}
            onPress={() => onChange(s.split)}
            style={{ padding: 14, gap: 10, borderRadius: t.radius, borderWidth: 2, borderColor: on ? t.accent : t.border, backgroundColor: on ? t.accentSoft : t.surface }}
          >
            <Row style={{ justifyContent: "space-between" }}>
              <Txt bold>{s.label}</Txt>
              <Txt size="small" tone="muted">
                {s.detail}
              </Txt>
            </Row>
            <SplitBar split={s.split} />
          </Pressable>
        );
      })}
    </View>
  );
}

function SetupFrame({ step, count, children }: { step: number; count: number; children: React.ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: t.background }}>
      <View accessible accessibilityLabel={`Step ${step + 1} of ${count}`} style={{ flexDirection: "row", justifyContent: "center", gap: 6, paddingVertical: 14 }}>
        {Array.from({ length: count }, (_, i) => (
          <View key={i} style={{ height: 8, width: i === step ? 26 : 8, borderRadius: 999, backgroundColor: i <= step ? t.accent : t.border }} />
        ))}
      </View>
      <View style={{ flex: 1 }}>{children}</View>
    </View>
  );
}

function Jars() {
  const t = useTheme();
  const jars = [
    { label: "Spend", text: "What you can spend now. The fun stuff.", color: t.buckets.spend, level: 0.75 },
    { label: "Give", text: "A small slice that helps someone else.", color: t.buckets.give, level: 0.4 },
    { label: "Vault", text: "Hidden. Grows quietly. Future You will thank you.", color: t.buckets.vault, level: 1, sealed: true },
  ];
  return (
    <View style={{ gap: 14 }}>
      {jars.map((j) => (
        <Row key={j.label} gap={16} style={{ padding: 14, borderRadius: t.radius, backgroundColor: t.surface, borderWidth: 1, borderColor: t.border }}>
          <Jar level={j.level} color={j.color} size={88} sealed={j.sealed} />
          <View style={{ flex: 1 }}>
            <Txt size="heading">{j.label}</Txt>
            <Txt tone="muted">{j.text}</Txt>
          </View>
        </Row>
      ))}
    </View>
  );
}

function Reveal({ years, age, amount }: { years: number; age: number; amount: Cents }) {
  const t = useTheme();
  return (
    <LinearGradient colors={t.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 24, borderRadius: t.radius, gap: 2 }}>
      <Txt tone="onGradient">Your Vault at age {age + years}</Txt>
      <Txt size="hero" tone="onGradient">
        {fmtShort(amount)}
      </Txt>
    </LinearGradient>
  );
}
