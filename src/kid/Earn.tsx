import React, { useState } from "react";
import { View } from "react-native";
import { IDEAS, WORK_EMOJI, type Idea } from "../content/kid";
import { fmt } from "../domain/money";
import { dropOpportunity, proposeOpportunity, startIdea, submitOpportunity, takeOpportunity, type OpportunityInput } from "../domain/opportunities";
import { tierFor } from "../domain/selectors";
import { ageNow } from "../domain/time";
import type { Cents, Opportunity } from "../domain/types";
import { useKid, useStore } from "../state/AppState";
import { byTier, useTheme } from "../theme/ThemeContext";
import { Button } from "../ui/Button";
import { Card, Line, Pill, Row } from "../ui/Card";
import { Chips, EmojiPicker, Field, MoneyField } from "../ui/Field";
import { buzz } from "../ui/haptics";
import { Page, Section } from "../ui/Page";
import { Sheet } from "../ui/Sheet";
import { Txt } from "../ui/Txt";

export const EFFORTS: { value: Opportunity["effort"]; label: string }[] = [
  { value: "easy", label: "Easy" },
  { value: "medium", label: "Medium" },
  { value: "stretch", label: "Stretch" },
];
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

  const finish = (o: Opportunity) => {
    if (o.source === "world") return setFinishing(o);
    if (act(submitOpportunity, { id: o.id })) {
      buzz("yes");
      say("Nice. Your grown-up will take a look.");
    }
  };

  return (
    <Page
      title="Opportunities"
      intro={byTier(t, {
        littles: "Choose a way to grow your coins.",
        tweens: "Pick one, or invent your own.",
        teens: "Trade time for money, or build something that pays while you sleep.",
      })}
      action={<Button small icon="plus" label="Pitch" accessibilityLabel="Pitch your own idea" onPress={() => setPitching(true)} />}
    >
      {mine.length > 0 && (
        <Section title="You're on it">
          {mine.map((o) => (
            <Card key={o.id} style={{ gap: 12 }}>
              <Line emoji={o.emoji} title={o.title} detail={o.source === "world" ? `Aiming for ${fmt(o.payout)}` : `Pays ${fmt(o.payout)}`} />
              {o.note && (
                <View style={{ padding: 12, borderRadius: 12, backgroundColor: t.surfaceAlt }}>
                  <Txt>“{o.note}”</Txt>
                </View>
              )}
              <Row>
                <Button small style={{ flex: 1 }} label={o.source === "world" ? "I got paid" : "It's done"} onPress={() => finish(o)} />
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
                detail={`${effortLabel(o.effort)}${o.repeats ? ", comes back each time" : ""}`}
                right={
                  <Txt size="heading" tone="positive">
                    +{fmt(o.payout)}
                  </Txt>
                }
              />
              <Button small label="Take it" accessibilityLabel={`Take it: ${o.title}`} onPress={() => act(takeOpportunity, { id: o.id })} />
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
          {done} {done === 1 ? "opportunity" : "opportunities"} finished so far.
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

      <Sheet open={!!finishing} onClose={() => setFinishing(null)} title="How did it go?">
        {finishing && (
          <Earned
            opp={finishing}
            onDone={(earned) => {
              if (act(submitOpportunity, { id: finishing.id, earned })) {
                buzz("yes");
                setFinishing(null);
                say("Nice work. Your grown-up will confirm it.");
              }
            }}
          />
        )}
      </Sheet>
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

function Earned({ opp, onDone }: { opp: Opportunity; onDone: (c: Cents) => void }) {
  const [earned, setEarned] = useState<Cents | null>(null);
  return (
    <>
      <Txt>
        How much did you make from {opp.title}? Count what's left after anything you had to buy.
      </Txt>
      <MoneyField label="I made" value={earned} onChange={setEarned} hint={`You were aiming for ${fmt(opp.payout)}.`} />
      <Button label="Send to my grown-up" disabled={!earned} onPress={() => onDone(earned!)} />
    </>
  );
}

export function OpportunityForm({ initial, intro, submitLabel, onSubmit, repeatable }: { initial?: OpportunityInput; intro?: string; submitLabel: string; onSubmit: (i: OpportunityInput) => void; repeatable?: boolean }) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [emoji, setEmoji] = useState(initial?.emoji ?? "💼");
  const [payout, setPayout] = useState<Cents | null>(initial?.payout ?? null);
  const [effort, setEffort] = useState<Opportunity["effort"]>(initial?.effort ?? "easy");
  const [repeats, setRepeats] = useState(initial?.repeats ?? false);
  return (
    <>
      {intro && <Txt tone="muted">{intro}</Txt>}
      <Field label="What's the opportunity?" value={title} onChangeText={setTitle} placeholder="Wash the car" />
      <MoneyField label="Pays" value={payout} onChange={setPayout} />
      <Chips label="How much effort?" options={EFFORTS} value={effort} onChange={setEffort} />
      {repeatable && (
        <Chips
          label="How often?"
          options={[
            { value: "once", label: "Just once" },
            { value: "again", label: "Reopens every time" },
          ]}
          value={repeats ? "again" : "once"}
          onChange={(v) => setRepeats(v === "again")}
        />
      )}
      <EmojiPicker label="Looks like" options={WORK_EMOJI} value={emoji} onChange={setEmoji} />
      <Button label={submitLabel} disabled={!title.trim() || !payout} onPress={() => onSubmit({ title, emoji, payout: payout!, effort, repeats })} />
    </>
  );
}
