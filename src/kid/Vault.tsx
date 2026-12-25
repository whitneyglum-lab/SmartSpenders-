import { LinearGradient } from "expo-linear-gradient";
import React, { useState } from "react";
import { View } from "react-native";
import { DREAM_PICKS, TEMPTATIONS } from "../content/kid";
import { feedVault } from "../domain/bank";
import { futureValue, growthSeries } from "../domain/growth";
import { balances } from "../domain/ledger";
import { fmt, fmtShort } from "../domain/money";
import { tierFor, vaultWeekly } from "../domain/selectors";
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
import { Sheet } from "../ui/Sheet";
import { Txt } from "../ui/Txt";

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
  const [peek, setPeek] = useState(false);
  const [sheet, setSheet] = useState<"feed" | "dream" | null>(null);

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
        tweens: "Hidden money that quietly turns into bigger money.",
        teens: "Untouched and compounding. Drag through the years to meet Future You's balance.",
      })}
    >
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

      <Button icon="plus" label="Feed the Vault" onPress={() => setSheet("feed")} />

      <Card style={{ gap: 12 }}>
        <Txt size="heading">Future You's dream</Txt>
        {kid.dream ? (
          <Line emoji={kid.dream.emoji} title={kid.dream.title} detail={kid.dream.age > age ? `At age ${kid.dream.age}, ${kid.dream.age - age} ${kid.dream.age - age === 1 ? "year" : "years"} from now` : "It's time. Ask your grown-up to open the Vault."} right={<Button small kind="quiet" label="Change" accessibilityLabel="Change dream" onPress={() => setSheet("dream")} />} />
        ) : (
          <Button kind="secondary" label="Pick a big dream" onPress={() => setSheet("dream")} />
        )}
      </Card>

      <Card style={{ gap: 10 }}>
        <Row style={{ justifyContent: "space-between" }}>
          <Txt bold style={{ flex: 1 }}>
            {peek ? `Today's Vault: ${fmt(vault)}` : "Today's number is hidden on purpose"}
          </Txt>
          <Button small kind="quiet" label={peek ? "Hide" : "Peek"} onPress={() => setPeek(!peek)} />
        </Row>
        <Txt size="small" tone="muted">
          {byTier(t, {
            littles: "If you see the number, you might want to spend it. Hidden, it can grow.",
            tweens: "Out of sight, out of temptation. The future is the part that matters.",
            teens: "See a balance, spend a balance. Hidden by default so compounding can do its quiet thing.",
          })}
        </Txt>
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
        <Txt>{kid.split.vault}¢ of every dollar you get lands here by itself.</Txt>
        <Txt>Your grown-up grows it {kid.vaultRate}% a year, a little every payday.</Txt>
        {t.tier === "teens" && <Txt>Real index funds have averaged about 7% a year after inflation over the long run. Some years go down, which is why time matters so much.</Txt>}
        <Txt>When your dream arrives, you and your grown-up open it together.</Txt>
      </Card>

      <Sheet open={sheet === "feed"} onClose={() => setSheet(null)} title="Feed the Vault">
        {sheet === "feed" && <Feed onClose={() => setSheet(null)} years={toDream} />}
      </Sheet>
      <Sheet open={sheet === "dream"} onClose={() => setSheet(null)} title="Your big dream">
        {sheet === "dream" && <DreamForm onClose={() => setSheet(null)} />}
      </Sheet>
    </Page>
  );
}

function Feed({ onClose, years }: { onClose: () => void; years: number }) {
  const { kid, now, act } = useKid();
  const [amount, setAmount] = useState<Cents | null>(null);
  const { spend } = balances(kid);
  const quick = [100, 200, 500, 1000, 2000, 5000].filter((c) => c <= spend).slice(-4);
  if (spend === 0) return <Txt>Nothing in Spend right now. The next payday feeds the Vault by itself.</Txt>;
  return (
    <>
      <Txt tone="muted">{fmt(spend)} in Spend. Once it's in the Vault, it stays until your dream arrives.</Txt>
      <MoneyField
        label="How much?"
        value={amount}
        onChange={setAmount}
        hint={amount ? `Could be ${fmtShort(futureValue(amount, years, kid.vaultRate))} by the time you're ${ageNow(kid, now) + years}.` : undefined}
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
