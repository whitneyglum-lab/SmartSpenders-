import React, { useState } from "react";
import { View } from "react-native";
import { CAUSES } from "../content/kid";
import { giveAway } from "../domain/bank";
import { balances } from "../domain/ledger";
import { fmt } from "../domain/money";
import { ago } from "../domain/time";
import type { Cause, Cents } from "../domain/types";
import { useKid } from "../state/AppState";
import { Button } from "../ui/Button";
import { Card, Line, Pill } from "../ui/Card";
import { Chips, Field, MoneyField, PickCard } from "../ui/Field";
import { buzz } from "../ui/haptics";
import { Section } from "../ui/Page";
import { Sheet } from "../ui/Sheet";
import { Txt } from "../ui/Txt";

export function GiveSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Give">
      {open && <Give />}
    </Sheet>
  );
}

function Give() {
  const { kid, now, act } = useKid();
  const { give } = balances(kid);
  const causes = kid.cause && !CAUSES.some((c) => c.title === kid.cause!.title) ? [kid.cause, ...CAUSES] : CAUSES;
  const [cause, setCause] = useState<Cause>(kid.cause ?? CAUSES[0]);
  const [own, setOwn] = useState<string | null>(null);
  const [amount, setAmount] = useState<Cents | null>(null);
  const [sent, setSent] = useState<{ amount: Cents; to: string } | null>(null);
  const to: Cause = own === null ? cause : { title: own, emoji: "💛" };
  const gifts = kid.handoffs.filter((h) => h.kind === "give");
  const amounts = [100, 200, 500, 1000, 2000].filter((a) => a < give).slice(-3);

  return (
    <>
      {sent ? (
        <Card style={{ gap: 6 }}>
          <Txt style={{ fontSize: 34, lineHeight: 44 }}>💛</Txt>
          <Txt size="heading">
            {fmt(sent.amount)} for {sent.to}
          </Txt>
          <Txt tone="muted">Your grown-up will send it on, and you'll hear when it gets there.</Txt>
        </Card>
      ) : give === 0 ? (
        <Card>
          <Txt>Your Give jar is empty for now. A slice of every payday and everything you earn lands here.</Txt>
        </Card>
      ) : (
        <>
          <Txt tone="muted">You have {fmt(give)} to give. Who should it help?</Txt>
          <View style={{ gap: 8 }}>
            {causes.map((c) => (
              <PickCard
                key={c.title}
                emoji={c.emoji}
                title={c.title}
                on={own === null && cause.title === c.title}
                onPress={() => {
                  setCause(c);
                  setOwn(null);
                }}
              />
            ))}
            <PickCard emoji="💛" title="Someone else" on={own !== null} onPress={() => setOwn(own ?? "")} />
          </View>
          {own !== null && <Field label="Who?" value={own} onChangeText={setOwn} placeholder="My school library" />}
          <MoneyField label="How much?" value={amount} onChange={setAmount} />
          <Chips options={[...amounts.map((a) => ({ value: a, label: fmt(a) })), { value: give, label: `All ${fmt(give)}` }]} value={amount} onChange={setAmount} />
          <Button
            label={amount ? `Give ${fmt(amount)}` : "Give"}
            disabled={!amount || !to.title.trim()}
            onPress={() => {
              if (act(giveAway, { amount: amount!, cause: { ...to, title: to.title.trim() } })) {
                buzz("yes");
                setSent({ amount: amount!, to: to.title.trim() });
              }
            }}
          />
        </>
      )}
      {gifts.length > 0 && (
        <Section title="What you've given">
          <Card style={{ gap: 12 }}>
            {gifts.map((h) => (
              <Line key={h.id} emoji={h.emoji} title={`${fmt(h.amount)} to ${h.label}`} detail={ago(h.at, now)} right={<Pill label={h.settledAt ? "Sent" : "On its way"} tone={h.settledAt ? "positive" : "neutral"} />} />
            ))}
          </Card>
        </Section>
      )}
    </>
  );
}
