import { LinearGradient } from "expo-linear-gradient";
import React, { useState } from "react";
import { View } from "react-native";
import { DREAM_PICKS, TEMPTATIONS } from "../content/kid";
import { feedVault } from "../domain/bank";
import { futureValue, growthSeries } from "../domain/growth";
import { balances } from "../domain/ledger";
import { fmt, fmtShort, perDollar } from "../domain/money";
import { tierFor, vaultGrown, vaultMatched, vaultWeekly } from "../domain/selectors";
import { ageNow } from "../domain/time";
import type { Cents, Dream, Kid } from "../domain/types";
import { useKid } from "../state/AppState";
import { byTier, useTheme } from "../theme/ThemeContext";
import { Button } from "../ui/Button";
import { Card, Divider, Line, Row } from "../ui/Card";
import { Chips, Field, MoneyField, PickCard } from "../ui/Field";
import { GoalArt } from "../ui/GoalArt";
import { GrowthChart } from "../ui/GrowthChart";
import { buzz } from "../ui/haptics";
import { Page } from "../ui/Page";
import { ProgressBar } from "../ui/ProgressBar";
import { Sheet } from "../ui/Sheet";
import { Txt } from "../ui/Txt";
import { Challenges, GuessGame } from "./VaultPlay";

const HERO: [string, string] = ["#2B2358", "#12101F"];
const PALE = { color: "#D6D0F2" };
const MINT = { color: "#7CF5C5" };

export function Vault() {
  const t = useTheme();
  const { kid, now } = useKid();
  const age = ageNow(kid, now);
  const little = t.tier === "littles";
  const horizon = byTier(t, { littles: 5, tweens: 20, teens: 40 });
  const toDream = kid.dream && kid.dream.age > age ? Math.min(horizon, kid.dream.age - age) : byTier(t, { littles: 2, tweens: 10, teens: 20 });
  const [years, setYears] = useState(toDream);
  const [dreaming, setDreaming] = useState(false);

  const { vault } = balances(kid);
  const weekly = vaultWeekly(kid, now);
  const points = growthSeries({ start: vault, weekly, years: horizon, rate: kid.vaultRate });
  const at = points[years];
  const jumps = [...new Set([1, 5, toDream, 10, 20, 30, 40])].filter((y) => y <= horizon).sort((a, b) => a - b);

  return (
    <Page
      title="The Vault"
      intro={byTier(t, {
        littles: "Your magic money tree. Watch it grow!",
        tweens: "Money you leave alone, quietly turning into more money.",
        teens: "Left alone and compounding. Drag through the years to meet Future You's balance.",
      })}
    >
      <Today />

      <LinearGradient colors={HERO} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 22, borderRadius: t.radius, gap: 2 }}>
        {little ? (
          <View style={{ alignItems: "center", gap: 8 }}>
            <GoalArt visual="tree" progress={0.1 + 0.9 * (years / horizon)} size={190} />
            <Txt size="title" style={{ color: "#FFFFFF" }}>
              {["Sprouting", "Growing", "Strong", "Big", "HUGE"][years - 1]}
            </Txt>
            <Txt style={PALE}>
              in {years} {years === 1 ? "year" : "years"}
            </Txt>
          </View>
        ) : (
          <>
            <Txt style={PALE}>Future You, at age {age + years}</Txt>
            <Txt size="hero" style={MINT}>
              {fmtShort(at.total)}
            </Txt>
            <Row style={{ marginTop: 12 }}>
              <View style={{ flex: 1 }}>
                <Txt size="small" style={PALE}>
                  You put in
                </Txt>
                <Txt bold style={{ color: "#FFFFFF" }}>
                  {fmtShort(at.putIn)}
                </Txt>
              </View>
              <View style={{ flex: 1 }}>
                <Txt size="small" style={PALE}>
                  Growth added
                </Txt>
                <Txt bold style={MINT}>
                  {fmtShort(at.total - at.putIn)}
                </Txt>
              </View>
            </Row>
          </>
        )}
      </LinearGradient>

      <Card style={{ gap: 14 }}>
        <Txt size="heading">{little ? "Time machine" : "Travel through the years"}</Txt>
        {!little && <GrowthChart points={points} year={years} onYear={setYears} startAge={age} />}
        <Chips options={(little ? [1, 2, 3, 4, 5] : jumps).map((y) => ({ value: y, label: y === 1 ? "1 year" : `${y} years` }))} value={years} onChange={setYears} />
        <Txt tone="muted" size="small">
          {byTier(t, {
            littles: years <= 1 ? "After 1 year of waiting, your tree gets stronger." : years <= 3 ? "Wait a few years and it grows even bigger." : "Wait longer and the tree gets MUCH bigger. That's the magic.",
            tweens: "Each year you leave it alone, it adds more than the year before. That's compounding.",
            teens: "Watch the gap between the two lines. It barely shows at first, then it does most of the work.",
          })}
        </Txt>
      </Card>

      <GuessGame />
      <Challenges />

      <Card style={{ gap: 12 }}>
        <Txt size="heading">Future You's dream</Txt>
        {kid.dream ? (
          <Line emoji={kid.dream.emoji} title={kid.dream.title} detail={kid.dream.age > age ? `At age ${kid.dream.age}, ${kid.dream.age - age} ${kid.dream.age - age === 1 ? "year" : "years"} from now` : "It's time. Ask your grown-up to open the Vault."} right={<Button small kind="quiet" label="Change" accessibilityLabel="Change dream" onPress={() => setDreaming(true)} />} />
        ) : (
          <Button kind="secondary" label="Pick a big dream" onPress={() => setDreaming(true)} />
        )}
      </Card>

      {!little && (
        <Card style={{ gap: 12 }}>
          <View>
            <Txt size="heading">What skipping is worth</Txt>
            <Txt size="small" tone="muted">
              If the money grew for {years} {years === 1 ? "year" : "years"} instead.
            </Txt>
          </View>
          {TEMPTATIONS[tierFor(age)].slice(1).map((ex, i) => (
            <View key={ex.title} style={{ gap: 12 }}>
              {i > 0 && <Divider />}
              <Line emoji={ex.emoji} title={ex.title} detail={`${fmt(ex.price)} today`} right={<Txt size="heading" tone="accent">{fmtShort(futureValue(ex.price, years, kid.vaultRate))}</Txt>} />
            </View>
          ))}
        </Card>
      )}

      <Card style={{ gap: 8 }}>
        <Txt size="heading">How it works</Txt>
        <Txt>{kid.split.vault > 0 ? `${kid.split.vault}¢ of every dollar you earn lands here by itself.` : "You add to it whenever you like."}</Txt>
        <Txt>It works like a savings account that pays you well: leave money here and it grows {kid.vaultRate}% a year, a little every payday. Then the growth grows too.</Txt>
        <Txt>For now your grown-up is the bank. They keep the real money safe and pay the growth.</Txt>
        {t.tier === "teens" && <Txt>A real bank version of this is called a high-yield savings account. Its rate moves up and down. Index funds have averaged about 7% a year after inflation over the long run, but some years they drop, which is why time matters so much.</Txt>}
        <Txt>When your dream arrives, you and your grown-up open it together.</Txt>
      </Card>

      <Sheet open={dreaming} onClose={() => setDreaming(false)} title="Your big dream">
        {dreaming && <DreamForm onClose={() => setDreaming(false)} />}
      </Sheet>
    </Page>
  );
}

/** What's there now, and where it came from. */
function Today() {
  const t = useTheme();
  const { kid } = useKid();
  const [feeding, setFeeding] = useState(false);
  const { vault } = balances(kid);
  const grown = vaultGrown(kid);
  const matched = vaultMatched(kid);
  const { percent, cap } = kid.vaultMatch;
  const parts = [
    { label: "You put in", value: vault - grown - matched },
    ...(percent > 0 || matched > 0 ? [{ label: "Matched", value: matched }] : []),
    { label: "Grew by itself", value: grown },
  ];
  return (
    <Card style={{ gap: 14 }}>
      <Row style={{ justifyContent: "space-between" }}>
        <View style={{ flex: 1 }}>
          <Txt size="small" tone="muted">
            In your Vault today
          </Txt>
          <Txt size="hero">{fmt(vault)}</Txt>
        </View>
        <Button small icon="plus" label="Add" accessibilityLabel="Feed the Vault" onPress={() => setFeeding(true)} />
      </Row>
      <Row style={{ alignItems: "flex-start" }}>
        {parts.map((p) => (
          <View key={p.label} style={{ flex: 1 }}>
            <Txt size="small" tone="muted">
              {p.label}
            </Txt>
            <Txt bold>{fmt(p.value)}</Txt>
          </View>
        ))}
      </Row>
      {percent > 0 && (
        <View style={{ gap: 10, padding: 14, borderRadius: Math.min(t.radius, 20), backgroundColor: t.positiveSoft }}>
          <Row>
            <Txt style={{ fontSize: 24, lineHeight: 32 }}>🤝</Txt>
            <Txt style={{ flex: 1 }}>
              {matched >= cap ? `You filled the whole match. That's ${fmt(cap)} of extra money!` : `For every $1 you save here, your grown-up adds ${perDollar(percent)}, up to ${fmt(cap)}.`}
            </Txt>
          </Row>
          <ProgressBar value={matched / cap} label={`Matched ${fmt(matched)} of ${fmt(cap)}`} />
          <Txt size="small" bold>
            Matched {fmt(matched)} of {fmt(cap)}
          </Txt>
        </View>
      )}
      <Sheet open={feeding} onClose={() => setFeeding(false)} title="Feed the Vault">
        {feeding && <Feed onClose={() => setFeeding(false)} />}
      </Sheet>
    </Card>
  );
}

function Feed({ onClose }: { onClose: () => void }) {
  const { kid, now, act } = useKid();
  const [amount, setAmount] = useState<Cents | null>(null);
  const { spend } = balances(kid);
  const age = ageNow(kid, now);
  const by = kid.dream && kid.dream.age > age ? kid.dream.age : age + 10;
  const { percent, cap } = kid.vaultMatch;
  const match = Math.min(Math.max(0, cap - vaultMatched(kid)), Math.round(((amount ?? 0) * percent) / 100));
  const quick = [100, 200, 500, 1000, 2000, 5000].filter((c) => c <= spend).slice(-4);
  if (spend === 0) return <Txt>No Fun money right now. The next payday feeds the Vault by itself.</Txt>;
  return (
    <>
      <Txt tone="muted">You have {fmt(spend)} of Fun money. Once it's in the Vault, it stays until your dream arrives.</Txt>
      <MoneyField
        label="How much?"
        value={amount}
        onChange={setAmount}
        hint={amount ? `${match ? `Your grown-up adds ${fmt(match)}. ` : ""}Together it could be ${fmtShort(futureValue(amount + match, by - age, kid.vaultRate))} by the time you're ${by}.` : undefined}
      />
      {quick.length > 0 && <Chips options={quick.map((c) => ({ value: c, label: fmt(c) }))} value={amount} onChange={setAmount} />}
      <Button
        label={amount ? `Lock away ${fmt(amount)}` : "Lock it away"}
        disabled={!amount}
        onPress={() => {
          if (act(feedVault, { amount: amount! })) {
            buzz("yes");
            onClose();
          }
        }}
      />
    </>
  );
}

const setDream = (kid: Kid, dream: Dream): Kid => ({ ...kid, dream });

function DreamForm({ onClose }: { onClose: () => void }) {
  const { kid, now, act } = useKid();
  const age = ageNow(kid, now);
  const [title, setTitle] = useState(kid.dream?.title ?? "");
  const [by, setBy] = useState(kid.dream ? String(kid.dream.age) : "");
  const [emoji, setEmoji] = useState(kid.dream?.emoji ?? "🌟");
  const at = Number(by);
  const ready = title.trim() !== "" && Number.isInteger(at) && at > age && at <= 99;
  return (
    <>
      <View style={{ gap: 8 }}>
        {DREAM_PICKS[tierFor(age)]
          .filter((d) => d.age > age)
          .map((d) => (
            <PickCard
              key={d.title}
              emoji={d.emoji}
              title={d.title}
              right={`at ${d.age}`}
              on={title === d.title}
              onPress={() => {
                setTitle(d.title);
                setBy(String(d.age));
                setEmoji(d.emoji);
              }}
            />
          ))}
      </View>
      <Field label="Or your own" value={title} onChangeText={setTitle} placeholder="See the northern lights" />
      <Field label="How old will you be?" value={by} onChangeText={setBy} inputMode="numeric" maxLength={2} hint={`Older than ${age}, so it has time to grow.`} />
      <Button label="Save" disabled={!ready} onPress={() => act(setDream, { title: title.trim(), age: at, emoji }) && onClose()} />
    </>
  );
}
