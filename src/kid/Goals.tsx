import React, { useState } from "react";
import { View } from "react-native";
import { addGoal, boostGoal, closeGoal, editGoal, pickMainGoal, reachGoal, takeBack, type GoalInput } from "../domain/goals";
import { balances } from "../domain/ledger";
import { fmt, perDollar } from "../domain/money";
import { activeGoals, goalRoom, goalSaved, isMatched, mainGoal, matchDue, ownSaved, pourOrder } from "../domain/selectors";
import { ago } from "../domain/time";
import type { Cents, Goal, Kid } from "../domain/types";
import { useKid } from "../state/AppState";
import { useTheme } from "../theme/ThemeContext";
import { Button } from "../ui/Button";
import { Card, Line, Pill, Row } from "../ui/Card";
import { Confetti } from "../ui/Confetti";
import { Chips, MoneyField } from "../ui/Field";
import { GoalArt } from "../ui/GoalArt";
import { buzz } from "../ui/haptics";
import { Page, Section } from "../ui/Page";
import { ProgressBar } from "../ui/ProgressBar";
import { Confirm, Sheet } from "../ui/Sheet";
import { Txt } from "../ui/Txt";
import { CATEGORIES, GoalForm } from "./GoalForm";
import type { KidNav } from "./KidApp";

export function Goals({ nav }: { nav: KidNav }) {
  const { kid, now } = useKid();
  const active = pourOrder(kid);
  const reached = kid.goals.filter((g) => g.reachedAt).sort((a, b) => b.reachedAt! - a.reachedAt!);
  return (
    <Page title="Your dreams" intro={
        kid.split.goal === 0
          ? "Nothing you earn goes to a goal by itself yet. Ask your grown-up to change your split, or boost a goal yourself."
          : `${kid.split.goal}¢ of every dollar you earn goes to ${active.length > 1 ? "the one that's up first" : "your goal"}.`
      } action={<Button small icon="plus" label="New" accessibilityLabel="New goal" onPress={() => nav.newGoal()} />}>
      {active.length === 0 && (
        <Card style={{ alignItems: "center", gap: 12, paddingVertical: 28 }}>
          <GoalArt visual="tree" progress={0.05} size={110} />
          <Txt size="heading" center>
            Every tree starts like this.
          </Txt>
          <Txt tone="muted" center>
            Pick something worth waiting for.
          </Txt>
          <Button label="Start a goal" onPress={() => nav.newGoal()} />
        </Card>
      )}
      {active.map((g) => (
        <GoalCard key={g.id} goal={g} onOpen={() => nav.openGoal(g.id)} />
      ))}
      {reached.length > 0 && (
        <Section title="Dreams you made real">
          <Card style={{ gap: 12 }}>
            {reached.map((g) => (
              <Line key={g.id} emoji={g.emoji} title={g.title} detail={`${fmt(g.target)}, ${ago(g.reachedAt!, now)}`} right={<Pill label="Done" tone="positive" />} />
            ))}
          </Card>
        </Section>
      )}
    </Page>
  );
}

function GoalCard({ goal, onOpen }: { goal: Goal; onOpen: () => void }) {
  const { kid } = useKid();
  const saved = goalSaved(kid, goal.id);
  const first = activeGoals(kid).length > 1 && mainGoal(kid)?.id === goal.id;
  return (
    <Card onPress={onOpen} label={`${goal.title}, ${fmt(saved)} of ${fmt(goal.target)}`} style={{ gap: 14 }}>
      <Row gap={16}>
        <GoalArt visual={goal.visual} progress={saved / goal.target} size={92} />
        <View style={{ flex: 1, gap: 4 }}>
          <Txt size="heading">
            {goal.emoji} {goal.title}
          </Txt>
          <Txt tone="muted">
            {fmt(saved)} of {fmt(goal.target)}
          </Txt>
          <Row gap={6} style={{ flexWrap: "wrap" }}>
            <ToGo kid={kid} goal={goal} />
            {first && <Pill label="Up first" tone="accent" />}
            {isMatched(kid, goal) && <Pill label={`${kid.match.percent}% match`} tone="positive" />}
          </Row>
        </View>
      </Row>
      <ProgressBar value={saved / goal.target} label={`${goal.title} progress`} />
    </Card>
  );
}

export function ToGo({ kid, goal }: { kid: Kid; goal: Goal }) {
  const left = goalRoom(kid, goal);
  return left ? <Pill label={`${fmt(left)} to go`} /> : <Pill label="Ready!" tone="positive" />;
}

export function NewGoalSheet({ draft, onClose }: { draft: Partial<GoalInput> | null; onClose: () => void }) {
  const { act } = useKid();
  return (
    <Sheet open={!!draft} onClose={onClose} title="New goal">
      {draft && <GoalForm initial={draft} submitLabel="Start saving" onSubmit={(g) => act(addGoal, g) && onClose()} />}
    </Sheet>
  );
}

export function GoalSheet({ goalId, onClose }: { goalId: string | null; onClose: () => void }) {
  const { kid } = useKid();
  const goal = kid.goals.find((g) => g.id === goalId);
  return (
    <Sheet open={!!goal} onClose={onClose} title={goal ? `${goal.emoji} ${goal.title}` : ""}>
      {goal && <Detail key={goal.id} goal={goal} onClose={onClose} />}
    </Sheet>
  );
}

function Detail({ goal, onClose }: { goal: Goal; onClose: () => void }) {
  const t = useTheme();
  const { kid, act } = useKid();
  const [mode, setMode] = useState<"view" | "edit" | "back">("view");
  const [amount, setAmount] = useState<Cents | null>(null);
  const [letGo, setLetGo] = useState(false);

  const saved = goalSaved(kid, goal.id);
  const own = ownSaved(kid, goal.id);
  const left = Math.max(0, goal.target - saved);
  const { spend } = balances(kid);
  const due = matchDue(kid, goal.id);
  const isMain = mainGoal(kid)?.id === goal.id;

  if (goal.reachedAt) {
    return (
      <View style={{ alignItems: "center", gap: 14 }}>
        <Confetti />
        <GoalArt visual={goal.visual} progress={1} size={170} />
        <Txt size="title" center>
          You did it.
        </Txt>
        <Txt center>
          {fmt(goal.target)}, one choice at a time. Your grown-up knows it's time to make {goal.title} happen.
        </Txt>
        <Button label="Take a bow" onPress={onClose} style={{ alignSelf: "stretch" }} />
      </View>
    );
  }

  if (mode === "edit") {
    return (
      <>
        <GoalForm initial={goal} submitLabel="Save changes" onSubmit={(patch) => act(editGoal, { goalId: goal.id, patch }) && setMode("view")} />
        <Button kind="quiet" label="Let this goal go" onPress={() => setLetGo(true)} />
        <Confirm
          open={letGo}
          onClose={() => setLetGo(false)}
          title="Let it go?"
          body={
            saved === 0
              ? "Changing your mind is part of it. Nothing's been saved here yet."
              : `Changing your mind is part of it. ${fmt(own)} goes back to Fun${saved > own ? `, and the ${fmt(saved - own)} your grown-up added moves to your Vault` : ""}.`
          }
          yes="Let it go"
          onYes={() => act(closeGoal, { goalId: goal.id }) && onClose()}
        />
      </>
    );
  }

  const taking = mode === "back";
  const most = taking ? own : Math.min(spend, left);
  const quick = [100, 200, 500, 1000, 2000, 5000].filter((c) => c < most).slice(-3);
  const move = () => {
    if (!amount) return;
    const ok = taking ? act(takeBack, { goalId: goal.id, amount }) : act(boostGoal, { goalId: goal.id, amount });
    if (!ok) return;
    buzz("yes");
    setAmount(null);
    setMode("view");
  };

  return (
    <>
      <View style={{ alignItems: "center", gap: 10 }}>
        <GoalArt visual={goal.visual} progress={saved / goal.target} size={170} />
        <Txt size="title">
          {fmt(saved)} <Txt tone="muted">of {fmt(goal.target)}</Txt>
        </Txt>
      </View>
      <ProgressBar value={saved / goal.target} label={`${goal.title} progress`} />
      <Row gap={6} style={{ flexWrap: "wrap", justifyContent: "center" }}>
        <ToGo kid={kid} goal={goal} />
        {kid.split.goal > 0 && isMain && <Pill label={`Gets ${kid.split.goal}% of what you earn`} tone="accent" />}
        <Pill label={CATEGORIES.find((c) => c.value === goal.category)?.label ?? "A goal"} />
      </Row>

      {left === 0 ? (
        <Card style={{ gap: 12 }}>
          <Txt size="heading" center>
            It's all there.
          </Txt>
          <Txt tone="muted" center>
            You waited, you saved, and now it's yours to finish.
          </Txt>
          <Button label="Make it real" onPress={() => act(reachGoal, { goalId: goal.id }) && buzz("yes")} />
        </Card>
      ) : (
        <Card style={{ gap: 12 }}>
          <Txt size="heading">{taking ? "Take some back" : "Boost it"}</Txt>
          <Txt tone="muted" size="small">
            {taking ? `You can move back up to ${fmt(own)}, the part you saved.` : `Move some Fun money here. You have ${fmt(spend)}.`}
          </Txt>
          {most > 0 ? (
            <>
              <MoneyField label="How much?" value={amount} onChange={setAmount} />
              <Chips options={[...quick.map((c) => ({ value: c, label: fmt(c) })), { value: most, label: `${!taking && most === left ? "Finish it, " : "All "}${fmt(most)}` }]} value={amount} onChange={setAmount} />
              <Button disabled={!amount} label={taking ? "Move to Fun" : amount ? `Move ${fmt(amount)}` : "Move it"} onPress={move} />
            </>
          ) : (
            <Txt>No Fun money right now. Payday or a challenge will fix that.</Txt>
          )}
        </Card>
      )}

      {isMatched(kid, goal) && (
        <Row style={{ padding: 14, borderRadius: Math.min(t.radius, 20), backgroundColor: t.positiveSoft }}>
          <Txt style={{ fontSize: 24, lineHeight: 32 }}>🤝</Txt>
          <Txt style={{ flex: 1 }}>
            {due > 0 ? `${fmt(due)} match is waiting for your grown-up.` : `For every $1 you save here, your grown-up adds ${perDollar(kid.match.percent)}.`}
          </Txt>
        </Row>
      )}

      {!isMain && left > 0 && <Button kind="secondary" label="Put this goal first" onPress={() => act(pickMainGoal, { goalId: goal.id })} />}

      <Row style={{ justifyContent: "center", flexWrap: "wrap" }}>
        <Button small kind="quiet" icon="pencil" label="Change goal" onPress={() => setMode("edit")} />
        {own > 0 && (
          <Button
            small
            kind="quiet"
            label={taking ? "Boost instead" : "Take some back"}
            onPress={() => {
              setAmount(null);
              setMode(taking ? "view" : "back");
            }}
          />
        )}
      </Row>
    </>
  );
}
