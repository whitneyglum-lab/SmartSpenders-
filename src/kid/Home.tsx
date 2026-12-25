import { LinearGradient } from "expo-linear-gradient";
import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { MONEY_IS_FOR } from "../content/kid";
import { dismissNews } from "../domain/bank";
import { projectVault } from "../domain/growth";
import { balances } from "../domain/ledger";
import { fmt, fmtShort } from "../domain/money";
import { closestGoal, dueReflections, goalSaved, readyWaits, vaultWeekly, weeklyIncome, weekStreak, weeksToGo } from "../domain/selectors";
import { ageNow, daysBetween, spell } from "../domain/time";
import type { Kid } from "../domain/types";
import { useKid } from "../state/AppState";
import { byTier, useTheme } from "../theme/ThemeContext";
import { Button, IconButton } from "../ui/Button";
import { Card, Line, Pill, Row } from "../ui/Card";
import { EntryList } from "../ui/EntryList";
import { GoalArt } from "../ui/GoalArt";
import { Jar } from "../ui/Jar";
import { Page } from "../ui/Page";
import { ProgressBar } from "../ui/ProgressBar";
import { Sheet } from "../ui/Sheet";
import { Txt } from "../ui/Txt";
import type { KidNav } from "./KidApp";
import { SpendCheckCard } from "./SpendCheck";

/** What the Vault is heading for: the kid's dream age, or five years out. */
export function vaultOutlook(kid: Kid, now: number) {
  const age = ageNow(kid, now);
  const years = kid.dream && kid.dream.age > age ? kid.dream.age - age : 5;
  const amount = projectVault({ start: balances(kid).vault, weekly: vaultWeekly(kid, now), years, rate: kid.vaultRate });
  return { age: age + years, years, amount };
}

export function Home({ nav }: { nav: KidNav }) {
  const t = useTheme();
  const { kid, now, act } = useKid();
  const [story, setStory] = useState(false);
  const goal = closestGoal(kid);
  const waits = readyWaits(kid, now);
  const due = dueReflections(kid, now);

  return (
    <Page>
      <View>
        <Txt tone="muted">
          {greeting(now)}, {kid.name}
        </Txt>
        <Txt size="title">{t.tagline}</Txt>
      </View>

      {kid.news.slice(0, 3).map((n) => (
        <Row key={n.id} style={{ alignItems: "flex-start", padding: 14, paddingRight: 6, borderRadius: t.radius, backgroundColor: t.accentSoft }}>
          <Txt style={{ fontSize: 24, lineHeight: 32 }}>{n.emoji}</Txt>
          <View style={{ flex: 1 }}>
            <Txt bold>{n.title}</Txt>
            <Txt>{n.body}</Txt>
          </View>
          <IconButton icon="close" label={`Dismiss: ${n.title}`} color={t.accentText} onPress={() => act(dismissNews, { id: n.id })} />
        </Row>
      ))}

      {t.tier === "littles" ? <JarShelf nav={nav} onStory={() => setStory(true)} /> : <MoneyHero nav={nav} onStory={() => setStory(true)} />}

      {waits.map((w) => (
        <Card key={w.id} style={{ gap: 12 }}>
          <Line emoji="🌙" title={`Still want ${w.title}?`} detail={`You slept on it. It's ${fmt(w.price)}.`} />
          <Button small label="Decide now" onPress={() => nav.spendCheck({ item: w, waitId: w.id })} />
        </Card>
      ))}

      {due.length > 0 && (
        <Card onPress={() => nav.go("look")} label="Look back at a purchase">
          <Line
            emoji={due[0].emoji}
            title={`How does ${due[0].title} feel now?`}
            detail={due.length > 1 ? `And ${due.length - 1} more to look back on` : "Ten seconds, no wrong answers"}
            right={<Txt tone="accent" bold>Look back</Txt>}
          />
        </Card>
      )}

      {goal ? (
        <Card onPress={() => nav.openGoal(goal.id)} label={`Open ${goal.title}`} style={{ gap: 14 }}>
          <Row gap={16}>
            <GoalArt visual={goal.visual} progress={goalSaved(kid, goal.id) / goal.target} size={104} />
            <View style={{ flex: 1, gap: 4 }}>
              <Txt size="small" tone="muted">
                Closest dream
              </Txt>
              <Txt size="heading">
                {goal.emoji} {goal.title}
              </Txt>
              <Txt tone="muted">
                {fmt(goalSaved(kid, goal.id))} of {fmt(goal.target)}
              </Txt>
              <TimeLeft weeks={weeksToGo(kid, goal.id)} />
            </View>
          </Row>
          <ProgressBar value={goalSaved(kid, goal.id) / goal.target} label={`${goal.title} progress`} />
        </Card>
      ) : (
        <Card style={{ gap: 12 }}>
          <Line emoji="🎯" title="What are you dreaming about?" detail="Pick something to save for and watch it grow." />
          <Button label="Start a goal" icon="plus" onPress={() => nav.newGoal()} />
        </Card>
      )}

      <SpendCheckCard onStart={nav.spendCheck} />

      <Card style={{ gap: 8 }}>
        <Txt size="heading">What money is for</Txt>
        {byTier(t, MONEY_IS_FOR).map((line) => (
          <Row key={line} gap={10}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: t.accent }} />
            <Txt style={{ flex: 1 }}>{line}</Txt>
          </Row>
        ))}
      </Card>

      <Sheet open={story} onClose={() => setStory(false)} title="Your money story">
        <EntryList entries={[...kid.ledger].reverse().slice(0, 60)} now={now} />
      </Sheet>
    </Page>
  );
}

export function TimeLeft({ weeks }: { weeks: number | null }) {
  if (weeks === null) return <Pill label="No weekly plan yet" />;
  if (weeks === 0) return <Pill label="Ready!" tone="positive" />;
  return <Pill label={`${spell(weeks)} to go`} tone="accent" />;
}

function JarShelf({ nav, onStory }: { nav: KidNav; onStory: () => void }) {
  const t = useTheme();
  const { kid } = useKid();
  const b = balances(kid);
  // A jar looks full at $20 or at the biggest jar's amount, whichever is more, so small wins still show.
  const full = Math.max(2000, b.spend, b.give);
  const jars = [
    { label: "Spend", level: b.spend / full, color: t.buckets.spend, text: fmt(b.spend), onPress: onStory },
    { label: "Give", level: b.give / full, color: t.buckets.give, text: fmt(b.give), onPress: nav.give },
    { label: "Vault", level: 1, color: t.buckets.vault, text: "Growing", sealed: true, onPress: () => nav.go("vault") },
  ];
  return (
    <View style={{ gap: 12 }}>
      <Row gap={8}>
        {jars.map((j) => (
          <Pressable
            key={j.label}
            accessibilityRole="button"
            accessibilityLabel={`${j.label} jar, ${j.text}`}
            onPress={j.onPress}
            style={({ pressed }) => ({ flex: 1, alignItems: "center", paddingVertical: 14, borderRadius: t.radius, backgroundColor: t.surface, borderWidth: 1, borderColor: t.border, opacity: pressed ? 0.85 : 1 })}
          >
            <Jar level={j.level} color={j.color} size={84} sealed={j.sealed} />
            <Txt size="heading">{j.text}</Txt>
            <Txt size="small" tone="muted">
              {j.label}
            </Txt>
          </Pressable>
        ))}
      </Row>
      <Facts />
    </View>
  );
}

function Facts() {
  const { kid, now } = useKid();
  const streak = weekStreak(kid, now);
  const days = daysBetween(now, kid.nextPaydayAt);
  return (
    <Row gap={8} style={{ flexWrap: "wrap" }}>
      {kid.weekly > 0 && <Pill label={days === 1 ? "Payday tomorrow" : `Payday in ${days} days`} tone="accent" />}
      {streak > 0 && <Pill label={`🔥 ${streak} ${streak === 1 ? "week" : "weeks"} in a row`} tone="positive" />}
    </Row>
  );
}

function MoneyHero({ nav, onStory }: { nav: KidNav; onStory: () => void }) {
  const t = useTheme();
  const { kid, now } = useKid();
  const b = balances(kid);
  const outlook = vaultOutlook(kid, now);
  const streak = weekStreak(kid, now);
  const stats = [
    { value: fmt(Math.round((weeklyIncome(kid, now) * kid.split.spend) / 10000) * 100), label: "a week lately" },
    streak > 0 ? { value: `${streak} 🔥`, label: streak === 1 ? "week in a row" : "weeks in a row" } : { value: "🌱", label: "a fresh start" },
    { value: kid.match.percent > 0 ? `${kid.match.percent}%` : fmt(b.goals), label: kid.match.percent > 0 ? (kid.match.scope === "all" ? "match on goals" : "match on experiences") : "in goals" },
  ];
  return (
    <View style={{ gap: 12 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Spend money, ${fmt(b.spend)}. Open your money story.`} onPress={onStory}>
        <LinearGradient colors={t.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 22, borderRadius: t.radius, gap: 2 }}>
          <Row style={{ justifyContent: "space-between" }}>
            <Txt tone="onGradient" bold>
              Spend money
            </Txt>
            <Txt tone="onGradient" size="small">
              See your story
            </Txt>
          </Row>
          <Txt size="hero" tone="onGradient">
            {fmt(b.spend)}
          </Txt>
          <Row style={{ marginTop: 14, alignItems: "flex-start" }}>
            {stats.map((s) => (
              <View key={s.label} style={{ flex: 1 }}>
                <Txt bold tone="onGradient">
                  {s.value}
                </Txt>
                <Txt size="small" tone="onGradient">
                  {s.label}
                </Txt>
              </View>
            ))}
          </Row>
        </LinearGradient>
      </Pressable>
      <Row style={{ alignItems: "stretch" }}>
        <Card style={{ flex: 1, gap: 2 }} onPress={nav.give} label={`Give, ${fmt(b.give)}`}>
          <Txt size="small" tone="muted">
            {kid.cause?.emoji ?? "💛"} Give
          </Txt>
          <Txt size="title">{fmt(b.give)}</Txt>
          <Txt size="small" tone="muted">
            {kid.cause ? `For ${kid.cause.title}` : "Who will it help?"}
          </Txt>
        </Card>
        <Pressable accessibilityRole="button" accessibilityLabel={`Vault, heading for ${fmtShort(outlook.amount)} at age ${outlook.age}`} onPress={() => nav.go("vault")} style={{ flex: 1 }}>
          <LinearGradient colors={["#2B2358", "#12101F"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1, padding: 16, borderRadius: t.radius, gap: 2 }}>
            <Txt size="small" style={{ color: "#D6D0F2" }}>
              🔒 Vault
            </Txt>
            <Txt size="title" style={{ color: "#7CF5C5" }}>
              {fmtShort(outlook.amount)}
            </Txt>
            <Txt size="small" style={{ color: "#D6D0F2" }}>
              at age {outlook.age}
            </Txt>
          </LinearGradient>
        </Pressable>
      </Row>
    </View>
  );
}

function greeting(now: number) {
  const h = new Date(now).getHours();
  if (h < 5) return "Late night";
  if (h < 12) return "Good morning";
  if (h < 18) return "Hey";
  return "Good evening";
}
