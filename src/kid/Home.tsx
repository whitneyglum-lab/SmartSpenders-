import { LinearGradient } from "expo-linear-gradient";
import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { MONEY_IS_FOR } from "../content/kid";
import { BoardCard } from "../board/BoardCard";
import { dismissNews } from "../domain/bank";
import { setView } from "../domain/kid";
import { projectVault } from "../domain/growth";
import { balances } from "../domain/ledger";
import { fmt, fmtShort } from "../domain/money";
import { dueReflections, goalRoom, goalSaved, mainGoal, readyWaits, vaultWeekly, viewFor, weeklyIncome, weekStreak } from "../domain/selectors";
import { ageNow, daysBetween } from "../domain/time";
import type { Gift, Goal, Kid, View as HomeView } from "../domain/types";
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
import { GiftCards, GiftSheet } from "./Gifts";
import { ToGo } from "./Goals";
import { SpendCheckCard } from "./SpendCheck";

/** What the Vault is heading for: the kid's dream age, or five years out. */
export function vaultOutlook(kid: Kid, now: number) {
  const age = ageNow(kid, now);
  const years = kid.dream && kid.dream.age > age ? kid.dream.age - age : 5;
  const amount = projectVault({ start: balances(kid).vault, weekly: vaultWeekly(kid, now), years, rate: kid.vaultRate });
  return { age: age + years, years, amount };
}

/** `covered` means a sheet from another part of the app is open on top. */
export function Home({ nav, covered }: { nav: KidNav; covered: boolean }) {
  const t = useTheme();
  const { kid, now, act } = useKid();
  const [story, setStory] = useState(false);
  const [gift, setGift] = useState<Gift | null>(null);
  const goal = mainGoal(kid);
  const waits = readyWaits(kid, now);
  const due = dueReflections(kid, now);
  const game = viewFor(kid, now) === "game";
  const plain = (
    <>
      {t.tier === "littles" ? <JarShelf nav={nav} onStory={() => setStory(true)} /> : <MoneyHero nav={nav} onStory={() => setStory(true)} />}
      {goal && <GoalCard goal={goal} onOpen={() => nav.openGoal(goal.id)} />}
    </>
  );

  return (
    <Page>
      <Row>
        <Txt tone="muted" style={{ flex: 1 }}>
          {greeting(now)}, {kid.name}
        </Txt>
        <ViewSwitch value={game ? "game" : "regular"} onChange={(view) => act(setView, { view })} />
      </Row>
      {!game && <Txt size="title">{t.tagline}</Txt>}

      <GiftCards onOpen={setGift} />

      {game && goal ? (
        <BoardCard
          goal={goal}
          hold={covered || story || !!gift}
          onDoor={(door) => (door === "goal" ? nav.openGoal(goal.id) : door === "vault" ? nav.go("vault") : door === "give" ? nav.give() : nav.spendCheck({}))}
          fallback={plain}
        />
      ) : (
        plain
      )}
      {game && goal && <GameButtons nav={nav} goal={goal} onStory={() => setStory(true)} />}

      {!goal && (
        <Card style={{ gap: 12 }}>
          <Line emoji="🎯" title="What are you dreaming about?" detail={game ? "Pick something to save for, and it becomes your game board." : "Pick something to save for and watch it grow."} />
          <Button label="Start a goal" icon="plus" onPress={() => nav.newGoal()} />
        </Card>
      )}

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
      <GiftSheet gift={gift} onClose={() => setGift(null)} />
    </Page>
  );
}

const VIEWS: { value: HomeView; label: string }[] = [
  { value: "game", label: "Game" },
  { value: "regular", label: "Regular" },
];

function ViewSwitch({ value, onChange }: { value: HomeView; onChange: (v: HomeView) => void }) {
  const t = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="How Home looks" style={{ flexDirection: "row", padding: 3, borderRadius: 999, backgroundColor: t.surfaceAlt }}>
      {VIEWS.map((v) => {
        const on = v.value === value;
        return (
          <Pressable
            key={v.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            aria-checked={on}
            accessibilityLabel={v.label}
            onPress={() => onChange(v.value)}
            style={{ minHeight: 38, justifyContent: "center", paddingHorizontal: 14, borderRadius: 999, backgroundColor: on ? t.accent : "transparent" }}
          >
            <Txt size="small" bold style={{ color: on ? t.onAccent : t.textMuted }}>
              {v.label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

function GoalCard({ goal, onOpen }: { goal: Goal; onOpen: () => void }) {
  const { kid } = useKid();
  const saved = goalSaved(kid, goal.id);
  return (
    <Card onPress={onOpen} label={`Open ${goal.title}`} style={{ gap: 14 }}>
      <Row gap={16}>
        <GoalArt visual={goal.visual} progress={saved / goal.target} size={104} />
        <View style={{ flex: 1, gap: 4 }}>
          <Txt size="small" tone="muted">
            Saving for
          </Txt>
          <Txt size="heading">
            {goal.emoji} {goal.title}
          </Txt>
          <Txt tone="muted">
            {fmt(saved)} of {fmt(goal.target)}
          </Txt>
          <ToGo kid={kid} goal={goal} />
        </View>
      </Row>
      <ProgressBar value={saved / goal.target} label={`${goal.title} progress`} />
    </Card>
  );
}

/** Under the board: the four amounts, and the two ways to move the piece. */
function GameButtons({ nav, goal, onStory }: { nav: KidNav; goal: Goal; onStory: () => void }) {
  const t = useTheme();
  const { kid } = useKid();
  const b = balances(kid);
  const parts = [
    { label: "Goal", value: goalSaved(kid, goal.id), color: t.buckets.goal, onPress: () => nav.openGoal(goal.id) },
    { label: "Fun", value: b.spend, color: t.buckets.spend, onPress: onStory },
    { label: "Give", value: b.give, color: t.buckets.give, onPress: nav.give },
    { label: "Vault", value: b.vault, color: t.buckets.vault, onPress: () => nav.go("vault") },
  ];
  return (
    <View style={{ gap: 12 }}>
      <Row gap={8} style={{ alignItems: "stretch" }}>
        {parts.map((p) => (
          <Pressable
            key={p.label}
            accessibilityRole="button"
            accessibilityLabel={`${p.label}, ${fmt(p.value)}`}
            onPress={p.onPress}
            style={({ pressed }) => ({ flex: 1, minWidth: 0, paddingVertical: 10, alignItems: "center", borderRadius: Math.min(t.radius, 18), backgroundColor: t.surface, borderWidth: 1, borderColor: t.border, opacity: pressed ? 0.85 : 1 })}
          >
            <Row gap={5}>
              <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: p.color }} />
              <Txt size="small" tone="muted">
                {p.label}
              </Txt>
            </Row>
            <Txt bold numberOfLines={1}>
              {fmtShort(p.value)}
            </Txt>
          </Pressable>
        ))}
      </Row>
      {goalRoom(kid, goal) === 0 ? (
        <Button label={`Claim ${goal.title}`} onPress={() => nav.openGoal(goal.id)} />
      ) : (
        <Row>
          <Button style={{ flex: 1 }} label="Earn more" onPress={() => nav.go("earn")} />
          <Button style={{ flex: 1 }} kind="secondary" label="Buy something" onPress={() => nav.spendCheck({})} />
        </Row>
      )}
      <Facts />
    </View>
  );
}

function JarShelf({ nav, onStory }: { nav: KidNav; onStory: () => void }) {
  const t = useTheme();
  const { kid } = useKid();
  const b = balances(kid);
  // A jar looks full at $20 or at the biggest jar's amount, whichever is more, so small wins still show.
  const full = Math.max(2000, b.spend, b.give);
  const jars = [
    { label: "Fun", level: b.spend / full, color: t.buckets.spend, text: fmt(b.spend), onPress: onStory },
    { label: "Give", level: b.give / full, color: t.buckets.give, text: fmt(b.give), onPress: nav.give },
    { label: "Vault", level: 1, color: t.buckets.vault, text: fmt(b.vault), sealed: true, onPress: () => nav.go("vault") },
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
      <Pressable accessibilityRole="button" accessibilityLabel={`Fun money, ${fmt(b.spend)}. Open your money story.`} onPress={onStory}>
        <LinearGradient colors={t.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 22, borderRadius: t.radius, gap: 2 }}>
          <Row style={{ justifyContent: "space-between" }}>
            <Txt tone="onGradient" bold>
              Fun money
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
              at age {outlook.age}, {fmt(b.vault)} today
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
