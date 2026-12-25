import React, { useState } from "react";
import { View } from "react-native";
import { IDEAS, WORK_EMOJI, type Idea } from "../content/kid";
import { closerBy } from "../domain/board";
import { fmt } from "../domain/money";
import { dropOpportunity, proposeOpportunity, startIdea, takeOpportunity, type OpportunityInput } from "../domain/opportunities";
import { tierFor, viewFor } from "../domain/selectors";
import { ageNow } from "../domain/time";
import type { Cents, Kid, Opportunity } from "../domain/types";
import { useKid, useStore } from "../state/AppState";
import { byTier, useTheme } from "../theme/ThemeContext";
import { Button } from "../ui/Button";
import { Card, Line, Pill, Row } from "../ui/Card";
import { Chips, EmojiPicker, Field, MoneyField } from "../ui/Field";
import { Page, Section } from "../ui/Page";
import { Sheet } from "../ui/Sheet";
import { Txt } from "../ui/Txt";
import { ShowWork } from "./ShowWork";

export const EFFORTS: { value: Opportunity["effort"]; label: string }[] = [
  { value: "easy", label: "Easy" },
  { value: "medium", label: "Medium" },
  { value: "stretch", label: "Stretch" },
];

/** What some pay does for the goal, like "3 steps closer to Zoo day". */
function closer(kid: Kid, pay: Cents, now: number): string {
  const c = closerBy(kid, pay, now);
  if (!c) return "";
  const inSteps = tierFor(ageNow(kid, now)) === "littles" && viewFor(kid, now) === "game" && c.spaces > 0;
  return `${inSteps ? `${c.spaces} ${c.spaces === 1 ? "step" : "steps"}` : fmt(c.cents)} closer to ${c.goal.title}`;
}
const effortLabel = (e: Opportunity["effort"]) => EFFORTS.find((x) => x.value === e)!.label;

export function Earn() {
  const t = useTheme();
  const { kid, now, act } = useKid();
  const { say } = useStore();
  const [pitching, setPitching] = useState(false);
  const [idea, setIdea] = useState<Idea | null>(null);
  const [finishing, setFinishing] = useState<Opportunity | null>(null);

  const by = (status: Opportunity["status"]) => kid.opportunities.filter((o) => o.status === status);
  const mine = by("taken");
  const waiting = [...by("submitted"), ...by("proposed")];
  const open = by("open");
  const done = by("done").length;

  return (
    <Page
      title="Challenges"
      intro={byTier(t, {
        littles: "Pick a challenge and move your goal closer.",
        tweens: "Pick a challenge, or invent your own.",
        teens: "Trade time for money, or build something that pays while you sleep.",
      })}
      action={<Button small icon="plus" label="Pitch" accessibilityLabel="Pitch your own idea" onPress={() => setPitching(true)} />}
    >
      {mine.length > 0 && (
        <Section title="You're on it">
          {mine.map((o) => (
            <Card key={o.id} style={{ gap: 12 }}>
              <Line emoji={o.emoji} title={o.title} detail={[o.source === "world" ? `Aiming for ${fmt(o.payout)}` : `Pays ${fmt(o.payout)}`, closer(kid, o.payout, now)].filter(Boolean).join(", ")} />
              {o.note && (
                <View style={{ padding: 12, borderRadius: 12, backgroundColor: t.surfaceAlt }}>
                  <Txt>“{o.note}”</Txt>
                </View>
              )}
              <Row>
                <Button small style={{ flex: 1 }} label={o.source === "world" ? "I got paid" : o.needsPhoto ? "Show it's done" : "It's done"} onPress={() => setFinishing(o)} />
                <Button small kind="secondary" label={o.source === "world" ? "Drop it" : "Put it back"} onPress={() => act(dropOpportunity, { id: o.id })} />
              </Row>
            </Card>
          ))}
        </Section>
      )}

      {waiting.length > 0 && (
        <Section title="Waiting on your grown-up">
          <Card style={{ gap: 12 }}>
            {waiting.map((o) => (
              <Line key={o.id} emoji={o.emoji} title={o.title} detail={o.status === "submitted" ? `${fmt(o.payout)} once it's confirmed` : `You asked for ${fmt(o.payout)}`} right={<Pill label={o.status === "submitted" ? "Done" : "Pitched"} tone="accent" />} />
            ))}
          </Card>
        </Section>
      )}

      <Section title="From home">
        {open.length === 0 ? (
          <Card>
            <Txt tone="muted">Nothing posted right now. See something that needs doing? Pitch it and name your price.</Txt>
          </Card>
        ) : (
          open.map((o) => (
            <Card key={o.id} style={{ gap: 12 }}>
              <Line
                emoji={o.emoji}
                title={o.title}
                detail={[closer(kid, o.payout, now) || effortLabel(o.effort), o.needsPhoto && "needs a photo"].filter(Boolean).join(", ")}
                right={
                  <Txt size="heading" tone="positive">
                    +{fmt(o.payout)}
                  </Txt>
                }
              />
              <Button small label="I'll do it" accessibilityLabel={`I'll do it: ${o.title}`} onPress={() => act(takeOpportunity, { id: o.id })} />
            </Card>
          ))
        )}
      </Section>

      <Section title="Out in the world">
        {IDEAS[tierFor(ageNow(kid, now))].map((i) => (
          <Card key={i.title} onPress={() => setIdea(i)} label={`${i.title}, could earn about ${fmt(i.payout)}`}>
            <Line emoji={i.emoji} title={i.title} detail={`${effortLabel(i.effort)}, could earn about ${fmt(i.payout)}`} right={<Txt bold tone="accent">Look</Txt>} />
          </Card>
        ))}
      </Section>

      {done > 0 && (
        <Txt tone="muted" center>
          {done} {done === 1 ? "challenge" : "challenges"} finished so far.
        </Txt>
      )}

      <Sheet open={!!idea} onClose={() => setIdea(null)} title={idea ? `${idea.emoji} ${idea.title}` : ""}>
        {idea && <IdeaStart idea={idea} onStart={(input) => act(startIdea, input) && setIdea(null)} />}
      </Sheet>

      <Sheet open={pitching} onClose={() => setPitching(false)} title="Pitch your own">
        {pitching && (
          <OpportunityForm
            intro="What could you do that's worth paying for? Your grown-up can say yes, or suggest a different price."
            submitLabel="Send it"
            onSubmit={(input) => {
              if (act(proposeOpportunity, input)) {
                setPitching(false);
                say("Pitched! Watch for an answer.");
              }
            }}
          />
        )}
      </Sheet>

      <ShowWork opp={finishing} onClose={() => setFinishing(null)} />
    </Page>
  );
}

function IdeaStart({ idea, onStart }: { idea: Idea; onStart: (i: OpportunityInput) => void }) {
  const [aim, setAim] = useState<Cents | null>(idea.payout);
  return (
    <>
      <Card style={{ gap: 4 }}>
        <Txt size="small" tone="muted">
          A first step for today
        </Txt>
        <Txt size="heading">{idea.start}</Txt>
      </Card>
      <MoneyField label="What are you aiming to make?" value={aim} onChange={setAim} hint="A guess is fine. You'll put in the real amount when you're paid." />
      <Button label="I'm doing it" disabled={!aim} onPress={() => onStart({ title: idea.title, emoji: idea.emoji, effort: idea.effort, payout: aim! })} />
    </>
  );
}

export function OpportunityForm({ initial, intro, submitLabel, onSubmit, grownup }: { initial?: OpportunityInput; intro?: string; submitLabel: string; onSubmit: (i: OpportunityInput) => void; grownup?: boolean }) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [emoji, setEmoji] = useState(initial?.emoji ?? "💼");
  const [payout, setPayout] = useState<Cents | null>(initial?.payout ?? null);
  const [effort, setEffort] = useState<Opportunity["effort"]>(initial?.effort ?? "easy");
  const [repeats, setRepeats] = useState(initial?.repeats ?? false);
  const [needsPhoto, setNeedsPhoto] = useState(initial?.needsPhoto ?? false);
  return (
    <>
      {intro && <Txt tone="muted">{intro}</Txt>}
      <Field label="What's the challenge?" value={title} onChangeText={setTitle} placeholder="Wash the car" />
      <MoneyField label="Pays" value={payout} onChange={setPayout} />
      <Chips label="How much effort?" options={EFFORTS} value={effort} onChange={setEffort} />
      {grownup && (
        <>
          <Chips
            label="How often?"
            options={[
              { value: "once", label: "Just once" },
              { value: "again", label: "Reopens every time" },
            ]}
            value={repeats ? "again" : "once"}
            onChange={(v) => setRepeats(v === "again")}
          />
          <Chips
            label="Show you when it's done?"
            options={[
              { value: "no", label: "Photo if they like" },
              { value: "yes", label: "Photo needed" },
            ]}
            value={needsPhoto ? "yes" : "no"}
            onChange={(v) => setNeedsPhoto(v === "yes")}
          />
        </>
      )}
      <EmojiPicker label="Looks like" options={WORK_EMOJI} value={emoji} onChange={setEmoji} />
      <Button label={submitLabel} disabled={!title.trim() || !payout} onPress={() => onSubmit({ title, emoji, payout: payout!, effort, repeats, needsPhoto })} />
    </>
  );
}
