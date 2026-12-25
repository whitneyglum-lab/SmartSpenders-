import React, { useState } from "react";
import { View } from "react-native";
import { settleHandoff } from "../domain/bank";
import { approveBonus, approveMatch } from "../domain/goals";
import { fmt } from "../domain/money";
import { acceptProposal, approveOpportunity, declineProposal, sendBack } from "../domain/opportunities";
import { inbox, type InboxItem } from "../domain/selectors";
import { ago } from "../domain/time";
import type { Cents, Kid, Opportunity } from "../domain/types";
import { KidProvider, useKid, useStore } from "../state/AppState";
import { Button } from "../ui/Button";
import { Card, Line, Row } from "../ui/Card";
import { Field, MoneyField } from "../ui/Field";
import { Section } from "../ui/Page";
import { KeptPhoto } from "../ui/Photo";
import { Sheet } from "../ui/Sheet";
import { Txt } from "../ui/Txt";

/** Everything waiting on a grown-up, for one kid or the whole family. */
export function Inbox({ kids }: { kids: Kid[] }) {
  const total = kids.reduce((n, k) => n + inbox(k).length, 0);
  return (
    <Section title={total ? `Needs you (${total})` : "Needs you"}>
      {total === 0 && (
        <Card>
          <Txt tone="muted">All caught up. Finished chores and challenges, pitches, matches and gifts to send show up here.</Txt>
        </Card>
      )}
      {kids.map((kid) => (
        <KidProvider key={kid.id} kid={kid}>
          {inbox(kid).map((item) => (
            <Item key={item.id} item={item} />
          ))}
        </KidProvider>
      ))}
    </Section>
  );
}

type Ask = { type: "yes" | "no" | "back"; opp: Opportunity };

function Item({ item }: { item: InboxItem }) {
  const { kid, now, act } = useKid();
  const { say } = useStore();
  const [ask, setAsk] = useState<Ask | null>(null);
  const done = (ok: boolean, text: string) => {
    if (ok) say(text);
  };
  const when = ago(item.at, now);

  let line: { emoji: string; title: string; detail: string; right?: React.ReactNode };
  let photo: React.ReactNode = null;
  let buttons: React.ReactNode = null;
  switch (item.type) {
    case "finished": {
      const { opp } = item;
      line = { emoji: opp.emoji, title: `${kid.name} finished ${opp.title}`, detail: `${fmt(opp.payout)}${opp.source === "world" ? " earned from someone else" : ""}, ${when}` };
      photo = opp.photoId && <KeptPhoto id={opp.photoId} label={`${kid.name}'s photo of ${opp.title}`} />;
      buttons = (
        <>
          <Button small style={{ flex: 1 }} label={`Approve ${fmt(opp.payout)}`} onPress={() => done(act(approveOpportunity, { id: opp.id }), `${fmt(opp.payout)} split up for ${kid.name}.`)} />
          <Button small kind="secondary" label="Not quite yet" onPress={() => setAsk({ type: "back", opp })} />
        </>
      );
      break;
    }
    case "proposal": {
      const { opp } = item;
      line = { emoji: opp.emoji, title: `${kid.name} pitched ${opp.title}`, detail: `For ${fmt(opp.payout)}, ${when}` };
      buttons = (
        <>
          <Button small style={{ flex: 1 }} label="Say yes" onPress={() => setAsk({ type: "yes", opp })} />
          <Button small kind="secondary" label="Not this time" onPress={() => setAsk({ type: "no", opp })} />
        </>
      );
      break;
    }
    case "match":
      line = {
        emoji: "🤝",
        title: `Match ${kid.name}'s saving`,
        detail: `${kid.match.percent}% of what went into ${item.goal.title}`,
        right: <Button small label={`Add ${fmt(item.amount)}`} accessibilityLabel={`Add ${fmt(item.amount)} match to ${item.goal.title}`} onPress={() => done(act(approveMatch, { goalId: item.goal.id }), "Match added.")} />,
      };
      break;
    case "bonus":
      line = {
        emoji: "🏅",
        title: `${kid.name} is halfway to ${item.goal.title}`,
        detail: "Time for your halfway bonus",
        right: <Button small label={`Send ${fmt(item.amount)}`} accessibilityLabel={`Send ${fmt(item.amount)} bonus for ${item.goal.title}`} onPress={() => done(act(approveBonus, { goalId: item.goal.id }), "Bonus sent.")} />,
      };
      break;
    case "handoff": {
      const { handoff: h } = item;
      const gift = h.kind === "give";
      line = {
        emoji: h.emoji,
        title: gift ? `Send ${fmt(h.amount)} to ${h.label}` : `${kid.name} reached ${h.label}!`,
        detail: gift ? `From ${kid.name}'s Give money, ${when}` : `${fmt(h.amount)} saved. Go make it real together.`,
        right: <Button small label={gift ? "I sent it" : "We did it"} onPress={() => done(act(settleHandoff, { id: h.id }), `${kid.name} will see it.`)} />,
      };
    }
  }

  return (
    <Card style={{ gap: 12 }}>
      <Line {...line} />
      {photo}
      {buttons && <Row>{buttons}</Row>}
      <Sheet open={!!ask} onClose={() => setAsk(null)} title={ask?.opp.title ?? ""}>
        {ask && <Answer ask={ask} onClose={() => setAsk(null)} />}
      </Sheet>
    </Card>
  );
}

function Answer({ ask: { type, opp }, onClose }: { ask: Ask; onClose: () => void }) {
  const { kid, act } = useKid();
  const [payout, setPayout] = useState<Cents | null>(opp.payout);
  const [note, setNote] = useState("");
  if (type === "yes") {
    return (
      <>
        <MoneyField label="You'll pay" value={payout} onChange={setPayout} hint={`${kid.name} asked for ${fmt(opp.payout)}.`} />
        <Button label={payout ? `Post it for ${fmt(payout)}` : "Post it"} disabled={!payout} onPress={() => act(acceptProposal, { id: opp.id, payout: payout! }) && onClose()} />
      </>
    );
  }
  const back = type === "back";
  return (
    <View style={{ gap: 16 }}>
      <Field label={back ? "What's left to do?" : "Say why (optional)"} value={note} onChangeText={setNote} multiline maxLength={140} placeholder={back ? "Just the edges left" : "Let's wait until spring for that one"} />
      <Button label={back ? "Send it back" : "Send"} onPress={() => act(back ? sendBack : declineProposal, { id: opp.id, note }) && onClose()} />
    </View>
  );
}
