import React, { useState } from "react";
import { View } from "react-native";
import { AVATARS } from "../content/kid";
import { addMoney, correctBalance, releaseVault, sendCheer, sendGift, takeGiftBack } from "../domain/bank";
import { removeKid } from "../domain/family";
import { ageFrom, MAX_AGE, updateKid, type KidPatch } from "../domain/kid";
import { balances } from "../domain/ledger";
import { fmt } from "../domain/money";
import { editOpportunity, postOpportunity, removeOpportunity } from "../domain/opportunities";
import { activeGoals, dueReflections, goalSaved, insights, pourOrder, tierFor, vaultMatched, weekStreak } from "../domain/selectors";
import { conversationStarters } from "../domain/starters";
import { ageNow, ago, WEEKDAYS } from "../domain/time";
import type { Bucket, Cents, Opportunity, Share, Split } from "../domain/types";
import { OpportunityForm } from "../kid/Earn";
import { ToGo } from "../kid/Goals";
import { Seen } from "../kid/LookBack";
import { SplitPicker } from "../kid/Setup";
import { useKid, useMyName, useStore } from "../state/AppState";
import { useTheme } from "../theme/ThemeContext";
import { Button, IconButton } from "../ui/Button";
import { Card, Divider, Line, Pill, Row } from "../ui/Card";
import { EntryList } from "../ui/EntryList";
import { Chips, EmojiPicker, Field, MoneyField } from "../ui/Field";
import { Page, Section } from "../ui/Page";
import { ProgressBar } from "../ui/ProgressBar";
import { Confirm, Sheet } from "../ui/Sheet";
import { BUCKETS, SHARES, SplitBar } from "../ui/SplitBar";
import { Txt } from "../ui/Txt";
import { Inbox } from "./Inbox";
import { paydayOptions } from "./KidForm";

type Tab = "now" | "work" | "look" | "setup";

export function KidDetail({ onBack }: { onBack: () => void }) {
  const t = useTheme();
  const { kid, now } = useKid();
  const [tab, setTab] = useState<Tab>("now");
  const [sheet, setSheet] = useState<"cheer" | "money" | null>(null);
  const b = balances(kid);
  const streak = weekStreak(kid, now);
  return (
    <Page width={720}>
      <Row gap={4} style={{ marginLeft: -10 }}>
        <IconButton icon="back" label="Back to family" onPress={onBack} />
        <Txt style={{ fontSize: 28, lineHeight: 36 }}>{kid.avatar}</Txt>
        <Txt size="title" style={{ marginLeft: 6, flex: 1 }}>
          {kid.name}
        </Txt>
        {streak > 0 && (
          <View>
            <Pill label={`${streak}-week streak`} tone="positive" />
          </View>
        )}
      </Row>

      <Card style={{ gap: 14 }}>
        <View>
          <Txt size="small" tone="muted">
            You're holding for {kid.name}
          </Txt>
          <Txt size="hero">{fmt(b.total)}</Txt>
        </View>
        <Row style={{ alignItems: "flex-start", flexWrap: "wrap" }}>
          {[
            { label: "Goals", value: b.goals, color: t.buckets.goal },
            { label: "Fun", value: b.spend, color: t.buckets.spend },
            { label: "Give", value: b.give, color: t.buckets.give },
            { label: "Vault", value: b.vault, color: t.buckets.vault },
          ].map((x) => (
            <View key={x.label} style={{ flexGrow: 1, minWidth: 64 }}>
              <Row gap={6}>
                <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: x.color }} />
                <Txt size="small" tone="muted">
                  {x.label}
                </Txt>
              </Row>
              <Txt bold>{fmt(x.value)}</Txt>
            </View>
          ))}
        </Row>
        <Row>
          <Button small style={{ flex: 1 }} label="Send a cheer" onPress={() => setSheet("cheer")} />
          <Button small style={{ flex: 1 }} kind="secondary" label="Add money" onPress={() => setSheet("money")} />
        </Row>
      </Card>

      <Chips<Tab>
        options={[
          { value: "now", label: "Right now" },
          { value: "work", label: "Chores" },
          { value: "look", label: "Look back" },
          { value: "setup", label: "Money setup" },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === "now" && <RightNow />}
      {tab === "work" && <Work />}
      {tab === "look" && <Looks />}
      {tab === "setup" && <MoneySetup onRemoved={onBack} />}

      <Sheet open={sheet === "cheer"} onClose={() => setSheet(null)} title={`Cheer ${kid.name} on`}>
        {sheet === "cheer" && <Cheer onClose={() => setSheet(null)} />}
      </Sheet>
      <Sheet open={sheet === "money"} onClose={() => setSheet(null)} title="Add money">
        {sheet === "money" && <AddMoney onClose={() => setSheet(null)} />}
      </Sheet>
    </Page>
  );
}

function RightNow() {
  const { kid, now, act } = useKid();
  const goals = pourOrder(kid);
  return (
    <>
      <Inbox kids={[kid]} />
      {kid.gifts.length > 0 && (
        <Section title="Waiting to be opened">
          <Card style={{ gap: 12 }}>
            {kid.gifts.map((g) => (
              <Line key={g.id} emoji="🎁" title={`${fmt(g.amount)} from ${g.from}`} detail={ago(g.at, now)} right={<Button small kind="quiet" label="Take back" accessibilityLabel={`Take back ${fmt(g.amount)} from ${g.from}`} onPress={() => act(takeGiftBack, { id: g.id })} />} />
            ))}
          </Card>
        </Section>
      )}
      <Section title="Talk about it">
        <Card style={{ gap: 12 }}>
          {conversationStarters(kid, now).map((s, i) => (
            <View key={s} style={{ gap: 12 }}>
              {i > 0 && <Divider />}
              <Txt>{s}</Txt>
            </View>
          ))}
        </Card>
      </Section>
      <Section title="Saving for">
        {goals.length === 0 && (
          <Card>
            <Txt tone="muted">No goals yet. Ask what {kid.name} would love to wait for.</Txt>
          </Card>
        )}
        {goals.map((g) => (
          <Card key={g.id} style={{ gap: 10 }}>
            <Line emoji={g.emoji} title={g.title} detail={`${fmt(goalSaved(kid, g.id))} of ${fmt(g.target)}`} right={<ToGo kid={kid} goal={g} />} />
            <ProgressBar value={goalSaved(kid, g.id) / g.target} label={`${g.title} progress`} />
          </Card>
        ))}
        {goals.length > 0 && kid.split.goal === 0 && (
          <Card>
            <Txt>
              Nothing {kid.name} earns goes to a goal by itself, because the goal share is 0%. You can change that in Money setup.
            </Txt>
          </Card>
        )}
        {kid.dream && (
          <Card>
            <Line
              emoji={kid.dream.emoji}
              title={kid.dream.title}
              detail={`In the Vault, for age ${kid.dream.age}${kid.vaultMatch.percent > 0 ? `. You've matched ${fmt(vaultMatched(kid))} of ${fmt(kid.vaultMatch.cap)}.` : ""}`}
            />
          </Card>
        )}
      </Section>
      <Section title="Lately">
        <EntryList entries={[...kid.ledger].reverse().slice(0, 12)} now={now} />
      </Section>
    </>
  );
}

const STATUS: Record<Opportunity["status"], string> = { proposed: "Pitched", open: "Open", taken: "In progress", submitted: "Finished", done: "Paid" };

function Work() {
  const { kid, act } = useKid();
  const [editing, setEditing] = useState<Opportunity | "new" | null>(null);
  const live = kid.opportunities.filter((o) => o.status !== "done");
  const done = kid.opportunities.filter((o) => o.status === "done").slice(0, 10);
  return (
    <>
      <Button icon="plus" label="Post a chore or challenge" onPress={() => setEditing("new")} />
      {live.length === 0 && (
        <Card>
          <Txt tone="muted">Nothing posted. Think of something that really helps, and pay what it's worth to you.</Txt>
        </Card>
      )}
      {live.map((o) => (
        <Card key={o.id} style={{ gap: 10 }}>
          <Line emoji={o.emoji} title={o.title} detail={`${fmt(o.payout)}${o.repeats ? ", reopens every time" : ""}${o.needsPhoto ? ", photo needed" : ""}${o.source === "world" ? ", self-started" : ""}`} right={<Pill label={STATUS[o.status]} tone={o.status === "open" ? "neutral" : "accent"} />} />
          {o.source === "parent" && o.status === "open" && (
            <Row>
              <Button small kind="secondary" label="Edit" accessibilityLabel={`Edit ${o.title}`} onPress={() => setEditing(o)} />
              <Button small kind="quiet" label="Remove" accessibilityLabel={`Remove ${o.title}`} onPress={() => act(removeOpportunity, { id: o.id })} />
            </Row>
          )}
        </Card>
      ))}
      {done.length > 0 && (
        <Section title="Finished">
          <Card style={{ gap: 12 }}>
            {done.map((o) => (
              <Line key={o.id} emoji={o.emoji} title={o.title} right={<Txt bold tone="positive">{fmt(o.payout)}</Txt>} />
            ))}
          </Card>
        </Section>
      )}
      <Sheet open={!!editing} onClose={() => setEditing(null)} title={editing === "new" ? "Post a chore or challenge" : "Edit this one"}>
        {editing && (
          <OpportunityForm
            grownup
            initial={editing === "new" ? undefined : editing}
            submitLabel={editing === "new" ? `Post it for ${kid.name}` : "Save changes"}
            onSubmit={(input) => (editing === "new" ? act(postOpportunity, input) : act(editOpportunity, { id: editing.id, patch: input })) && setEditing(null)}
          />
        )}
      </Sheet>
    </>
  );
}

function Looks() {
  const { kid, now } = useKid();
  const t = useTheme();
  const seen = kid.purchases.filter((p) => p.reflection);
  const due = dueReflections(kid, now).length;
  return (
    <>
      <Txt tone="muted">
        {kid.name}'s own answers, in their own words. Curiosity works better here than advice.
        {due > 0 ? ` ${due} more ${due === 1 ? "is" : "are"} ready for them to answer.` : ""}
      </Txt>
      {insights(kid).map((i) => (
        <Row key={i.id} style={{ padding: 14, borderRadius: t.radius, backgroundColor: t.accentSoft }}>
          <Txt style={{ fontSize: 24, lineHeight: 32 }}>{i.emoji}</Txt>
          {/* Written to the kid, so it's quoted here rather than reworded. */}
          <View style={{ flex: 1 }}>
            <Txt bold>What {kid.name} sees: “{i.title}”</Txt>
            <Txt>{i.body}</Txt>
          </View>
        </Row>
      ))}
      {seen.length === 0 ? (
        <Card>
          <Txt tone="muted">Nothing yet. {kid.name} is asked about each purchase a few days after buying it.</Txt>
        </Card>
      ) : (
        seen.map((p) => <Seen key={p.id} p={p} now={now} />)
      )}
    </>
  );
}

function Cheer({ onClose }: { onClose: () => void }) {
  const { kid, act } = useKid();
  const { say } = useStore();
  const from = useMyName();
  const [emoji, setEmoji] = useState("👏");
  const [text, setText] = useState("");
  return (
    <>
      <Txt tone="muted">Name something you noticed. It lands on {kid.name}'s Home.</Txt>
      <EmojiPicker label="With" options={["👏", "💛", "🌟", "💪", "🥳", "🌱"]} value={emoji} onChange={setEmoji} />
      <Field label="Say it" value={text} onChangeText={setText} multiline maxLength={200} placeholder="You waited a whole week on that. I noticed." />
      <Button label="Send" disabled={!text.trim()} onPress={() => act(sendCheer, { emoji, text, from }) && (onClose(), say("Sent."))} />
    </>
  );
}

const WHERE: { value: Bucket | "split"; label: string }[] = [
  { value: "split", label: "Split it as usual" },
  { value: "spend", label: "Fun" },
  { value: "give", label: "Give" },
  { value: "vault", label: "Vault" },
];

function AddMoney({ onClose }: { onClose: () => void }) {
  const { kid, act } = useKid();
  const { say } = useStore();
  const [how, setHow] = useState<"gift" | "straight">("gift");
  const [amount, setAmount] = useState<Cents | null>(null);
  const [from, setFrom] = useState("");
  const [note, setNote] = useState("");
  const [label, setLabel] = useState("");
  const [to, setTo] = useState<Bucket | "split">("split");
  const gift = how === "gift";
  return (
    <>
      <Chips
        options={[
          { value: "gift", label: "🎁 A gift to open" },
          { value: "straight", label: "Straight in" },
        ]}
        value={how}
        onChange={setHow}
      />
      <Txt tone="muted">
        {gift
          ? `For money from Grandma, a birthday, or you. ${kid.name} unwraps it. It's all Fun money unless they choose to save or give some.`
          : "For savings they already have, or anything handed to you to look after."}
      </Txt>
      <MoneyField label="How much?" value={amount} onChange={setAmount} />
      {gift ? (
        <>
          <Field label="Who's it from?" value={from} onChangeText={setFrom} placeholder="Grandma" maxLength={30} />
          <Field label="A note (optional)" value={note} onChangeText={setNote} multiline maxLength={140} placeholder="Happy birthday! Do something fun." />
          <Button label="Wrap it up" disabled={!amount || !from.trim()} onPress={() => act(sendGift, { amount: amount!, from, note }) && (onClose(), say(`It's waiting for ${kid.name} to open.`))} />
        </>
      ) : (
        <>
          <Field label="What's it from?" value={label} onChangeText={setLabel} placeholder="Their piggy bank" />
          <Chips label="Where should it go?" options={WHERE} value={to} onChange={setTo} />
          <Button label={amount ? `Add ${fmt(amount)} for ${kid.name}` : "Add it"} disabled={!amount} onPress={() => act(addMoney, { amount: amount!, label: label.trim() || "Added money", to }) && onClose()} />
        </>
      )}
    </>
  );
}

type Setting = "weekly" | "split" | "match" | "later" | "bonus" | "rate" | "open" | "fix" | "profile";

function MoneySetup({ onRemoved }: { onRemoved: () => void }) {
  const { kid, now } = useKid();
  const { change, link } = useStore();
  const [open, setOpen] = useState<Setting | null>(null);
  const [removing, setRemoving] = useState(false);
  const rows: { id: Setting; title: string; value: string }[] = [
    { id: "weekly", title: "Weekly money", value: kid.weekly ? `${fmt(kid.weekly)} every ${WEEKDAYS[kid.payday]}` : "Off" },
    { id: "later", title: "Long-term match", value: kid.vaultMatch.percent ? `${kid.vaultMatch.percent}% on the Vault, ${fmt(vaultMatched(kid))} of ${fmt(kid.vaultMatch.cap)} so far` : "Off" },
    { id: "match", title: "Goal match", value: kid.match.percent ? `${kid.match.percent}% on ${kid.match.scope === "all" ? "every goal" : "experiences only"}` : "Off" },
    { id: "bonus", title: "Halfway bonus", value: kid.bonus ? `${fmt(kid.bonus)} when a goal passes 50%` : "Off" },
    { id: "rate", title: "Vault growth", value: `You pay ${kid.vaultRate}% a year` },
    { id: "open", title: "Open the Vault", value: "When the big dream arrives" },
    { id: "fix", title: "Fix a balance", value: "For mistakes, or cash spent without the app" },
    { id: "profile", title: "Name, age and picture", value: `${kid.name}, ${ageNow(kid, now)}` },
  ];
  const close = () => setOpen(null);
  return (
    <>
      <Card style={{ gap: 12 }}>
        <Row style={{ justifyContent: "space-between" }}>
          <Txt bold>How every dollar splits</Txt>
          <Button small kind="quiet" label="Change" accessibilityLabel="Change split" onPress={() => setOpen("split")} />
        </Row>
        <SplitBar split={kid.split} />
      </Card>
      <Card style={{ gap: 12 }}>
        {rows.map((r, i) => (
          <View key={r.id} style={{ gap: 12 }}>
            {i > 0 && <Divider />}
            <Row>
              <View style={{ flex: 1 }}>
                <Txt bold>{r.title}</Txt>
                <Txt size="small" tone="muted">
                  {r.value}
                </Txt>
              </View>
              <Button small kind="quiet" label={r.id === "open" ? "Open" : r.id === "fix" ? "Fix" : "Change"} accessibilityLabel={r.id === "open" || r.id === "fix" ? r.title : `Change ${r.title.toLowerCase()}`} onPress={() => setOpen(r.id)} />
            </Row>
          </View>
        ))}
      </Card>
      <Button kind="quiet" label={`Remove ${kid.name} from the family`} onPress={() => setRemoving(true)} />

      <Sheet open={open === "weekly"} onClose={close} title="Weekly money">{open === "weekly" && <Weekly onClose={close} />}</Sheet>
      <Sheet open={open === "split"} onClose={close} title="How every dollar splits">{open === "split" && <SplitEditor onClose={close} />}</Sheet>
      <Sheet open={open === "later"} onClose={close} title="Long-term match">{open === "later" && <LaterMatch onClose={close} />}</Sheet>
      <Sheet open={open === "match"} onClose={close} title="Goal match">{open === "match" && <Match onClose={close} />}</Sheet>
      <Sheet open={open === "bonus"} onClose={close} title="Halfway bonus">{open === "bonus" && <Bonus onClose={close} />}</Sheet>
      <Sheet open={open === "rate"} onClose={close} title="Vault growth">{open === "rate" && <Rate onClose={close} />}</Sheet>
      <Sheet open={open === "open"} onClose={close} title="Open the Vault">{open === "open" && <OpenVault onClose={close} />}</Sheet>
      <Sheet open={open === "fix"} onClose={close} title="Fix a balance">{open === "fix" && <Fix onClose={close} />}</Sheet>
      <Sheet open={open === "profile"} onClose={close} title="About them">{open === "profile" && <Profile onClose={close} />}</Sheet>
      <Confirm
        open={removing}
        onClose={() => setRemoving(false)}
        title={`Remove ${kid.name}?`}
        body={`This deletes ${kid.name}'s goals, history and look-backs${link ? " from every device" : ""}. It can't be undone, so save a backup first if you might want them.`}
        yes={`Remove ${kid.name}`}
        onYes={() => {
          onRemoved();
          change(removeKid, { id: kid.id });
        }}
      />
    </>
  );
}

type FormProps = { onClose: () => void };

function useSave(onClose: () => void) {
  const { act } = useKid();
  return (patch: KidPatch) => act(updateKid, patch) && onClose();
}

function Weekly({ onClose }: FormProps) {
  const { kid } = useKid();
  const save = useSave(onClose);
  const [weekly, setWeekly] = useState<Cents | null>(kid.weekly);
  const [payday, setPayday] = useState(kid.payday);
  return (
    <>
      <MoneyField label="Each week" value={weekly} onChange={setWeekly} hint="Set to 0 to turn it off." />
      <Chips label="Payday" options={paydayOptions} value={payday} onChange={setPayday} />
      <Button label="Save" onPress={() => save({ weekly: weekly ?? 0, payday })} />
    </>
  );
}

function SplitEditor({ onClose }: FormProps) {
  const { kid } = useKid();
  const save = useSave(onClose);
  const [split, setSplit] = useState<Split>(kid.split);
  const step = (share: Exclude<Share, "spend">, by: number) => {
    const next = { ...split, [share]: split[share] + by };
    next.spend = 100 - next.goal - next.give - next.vault;
    if (next[share] >= 0 && next.spend >= 0) setSplit(next);
  };
  return (
    <>
      <SplitPicker value={split} onChange={setSplit} />
      <Card style={{ gap: 12 }}>
        <Txt bold>Or set your own</Txt>
        {SHARES.flatMap((b) => (b.id === "spend" ? [] : [{ ...b, id: b.id }])).map((b) => (
          <Row key={b.id}>
            <Txt style={{ flex: 1 }}>
              {b.emoji} {b.label}
            </Txt>
            <IconButton icon="minus" label={`Less ${b.label}`} onPress={() => step(b.id, -5)} />
            <Txt bold style={{ width: 48 }} center>
              {split[b.id]}%
            </Txt>
            <IconButton icon="plus" label={`More ${b.label}`} onPress={() => step(b.id, 5)} />
          </Row>
        ))}
        <Txt size="small" tone="muted">
          Fun gets the rest: {split.spend}%. Gifts skip the split and go to Fun.
        </Txt>
        <SplitBar split={split} />
      </Card>
      <Button label="Save" onPress={() => save({ split })} />
    </>
  );
}

const percents = (ns: number[]) => ns.map((n) => ({ value: n, label: n === 0 ? "Off" : `${n}%` }));

function LaterMatch({ onClose }: FormProps) {
  const { kid } = useKid();
  const save = useSave(onClose);
  const [percent, setPercent] = useState(kid.vaultMatch.percent);
  const [cap, setCap] = useState<Cents | null>(kid.vaultMatch.cap || null);
  const on = percent > 0;
  return (
    <>
      <Txt tone="muted">
        For the big things: college, a first car. When {kid.name}'s money goes in the Vault, yours goes in too, and it all grows together.
      </Txt>
      <Chips label="You add" options={percents([0, 25, 50, 100, 200])} value={percent} onChange={setPercent} />
      {on && (
        <>
          <MoneyField label="Up to, in total" value={cap} onChange={setCap} hint={`You've matched ${fmt(vaultMatched(kid))} so far.`} />
          <Txt>
            When {kid.name} saves $10, you add {fmt(percent * 10)}. It happens by itself, so {kid.name} sees it right away.
          </Txt>
        </>
      )}
      <Button label="Save" disabled={on && !cap} onPress={() => save({ vaultMatch: { percent, cap: cap ?? 0 } })} />
    </>
  );
}

function Match({ onClose }: FormProps) {
  const { kid } = useKid();
  const save = useSave(onClose);
  const [percent, setPercent] = useState(kid.match.percent);
  const [scope, setScope] = useState(kid.match.scope);
  return (
    <>
      <Txt tone="muted">When {kid.name} saves toward a goal, you add a share. Each match waits for your OK.</Txt>
      <Chips label="You add" options={percents([0, 10, 15, 25, 50, 100])} value={percent} onChange={setPercent} />
      <Chips
        label="On"
        options={[
          { value: "all", label: "Every goal" },
          { value: "experiences", label: "Experiences only" },
        ]}
        value={scope}
        onChange={setScope}
      />
      {percent > 0 && <Txt>When {kid.name} saves $10, you'll be asked to add {fmt(percent * 10)}.</Txt>}
      <Button label="Save" onPress={() => save({ match: { percent, scope } })} />
    </>
  );
}

function Bonus({ onClose }: FormProps) {
  const save = useSave(onClose);
  const { kid } = useKid();
  const [bonus, setBonus] = useState<Cents | null>(kid.bonus);
  return (
    <>
      <Txt tone="muted">The middle of a long goal is the hardest part. A one-time bonus at halfway keeps it moving.</Txt>
      <MoneyField label="Bonus for each goal" value={bonus} onChange={setBonus} hint="Set to 0 to turn it off." />
      <Button label="Save" onPress={() => save({ bonus: bonus ?? 0 })} />
    </>
  );
}

function Rate({ onClose }: FormProps) {
  const { kid } = useKid();
  const save = useSave(onClose);
  const [rate, setRate] = useState(kid.vaultRate);
  const { vault } = balances(kid);
  return (
    <>
      <Txt tone="muted">You're the bank here. This is what you pay on the Vault, added a little every payday, like a high-yield savings account.</Txt>
      <Chips label="Per year" options={percents([0, 3, 5, 7, 10])} value={rate} onChange={setRate} />
      <Txt>On today's {fmt(vault)}, that costs you about {fmt(Math.round((vault * rate) / 100))} over the next year.</Txt>
      <Button label="Save" onPress={() => save({ vaultRate: rate })} />
    </>
  );
}

function OpenVault({ onClose }: FormProps) {
  const { kid, act } = useKid();
  const [amount, setAmount] = useState<Cents | null>(null);
  const { vault } = balances(kid);
  return (
    <>
      <Txt tone="muted">
        Moves money from the Vault to Fun. {kid.dream ? `${kid.name} is waiting for ${kid.dream.title} at age ${kid.dream.age}, so make it a moment.` : "Do it together."}
      </Txt>
      <MoneyField label="How much?" value={amount} onChange={setAmount} hint={`${fmt(vault)} in the Vault.`} />
      {vault > 0 && <Chips options={[{ value: vault, label: `All ${fmt(vault)}` }]} value={amount} onChange={setAmount} />}
      <Button label={amount ? `Move ${fmt(amount)} to Fun` : "Move to Fun"} disabled={!amount} onPress={() => act(releaseVault, { amount: amount! }) && onClose()} />
    </>
  );
}

function Fix({ onClose }: FormProps) {
  const { kid, act } = useKid();
  const [bucket, setBucket] = useState<Bucket>("spend");
  const [way, setWay] = useState<"add" | "take">("take");
  const [amount, setAmount] = useState<Cents | null>(null);
  const [label, setLabel] = useState("");
  return (
    <>
      <Chips label="Which one?" options={BUCKETS.map((b) => ({ value: b.id, label: `${b.label} ${fmt(balances(kid)[b.id])}` }))} value={bucket} onChange={setBucket} />
      <Chips
        label="Do what?"
        options={[
          { value: "take", label: "Take off" },
          { value: "add", label: "Add" },
        ]}
        value={way}
        onChange={setWay}
      />
      <MoneyField label="How much?" value={amount} onChange={setAmount} />
      <Field label="Why? (they'll see this)" value={label} onChangeText={setLabel} placeholder="Paid cash at the book fair" />
      <Button label="Fix it" disabled={!amount || !label.trim()} onPress={() => act(correctBalance, { bucket, amount: way === "add" ? amount! : -amount!, label: label.trim() }) && onClose()} />
    </>
  );
}

function Profile({ onClose }: FormProps) {
  const { kid, now } = useKid();
  const save = useSave(onClose);
  const [name, setName] = useState(kid.name);
  const [ageText, setAgeText] = useState(String(ageNow(kid, now)));
  const [avatar, setAvatar] = useState(kid.avatar);
  const age = ageFrom(ageText);
  return (
    <>
      <Field label="First name" value={name} onChangeText={setName} maxLength={24} />
      <Field label="Age" value={ageText} onChangeText={setAgeText} inputMode="numeric" maxLength={2} hint={age === null ? `Any age up to ${MAX_AGE}. Put 0 for a baby.` : "Goes up by itself each year. The app's look follows it at 9 and 13."} />
      <EmojiPicker label="Picture" options={AVATARS[tierFor(age ?? 0)]} value={avatar} onChange={setAvatar} />
      <Button label="Save" disabled={age === null} onPress={() => age !== null && save({ name, avatar, ...(age !== ageNow(kid, now) && { age }) })} />
    </>
  );
}
