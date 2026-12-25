import { LinearGradient } from "expo-linear-gradient";
import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { openGift } from "../domain/bank";
import { fmt, perDollar } from "../domain/money";
import { goalRoom, mainGoal, pourOrder, vaultMatched } from "../domain/selectors";
import type { Cents, Gift } from "../domain/types";
import { useKid, useStore } from "../state/AppState";
import { byTier, useTheme } from "../theme/ThemeContext";
import { Button } from "../ui/Button";
import { Card, Divider, Row } from "../ui/Card";
import { Confetti } from "../ui/Confetti";
import { buzz } from "../ui/haptics";
import { Share, stepFor } from "../ui/Money";
import { Sheet } from "../ui/Sheet";
import { Txt } from "../ui/Txt";

/** Wrapped money waiting on Home. */
export function GiftCards({ onOpen }: { onOpen: (g: Gift) => void }) {
  const t = useTheme();
  const { kid } = useKid();
  return kid.gifts.map((g) => (
    <Pressable key={g.id} accessibilityRole="button" accessibilityLabel={`Open your gift from ${g.from}`} onPress={() => onOpen(g)} style={({ pressed }) => ({ opacity: pressed ? 0.9 : 1 })}>
      <LinearGradient colors={t.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flexDirection: "row", alignItems: "center", gap: 14, padding: 16, borderRadius: t.radius }}>
        <Txt style={{ fontSize: 40, lineHeight: 50 }}>🎁</Txt>
        <View style={{ flex: 1 }}>
          <Txt size="heading" tone="onGradient">
            {g.from} sent you a gift!
          </Txt>
          <Txt tone="onGradient">Tap to open it</Txt>
        </View>
      </LinearGradient>
    </Pressable>
  ));
}

export function GiftSheet({ gift, onClose }: { gift: Gift | null; onClose: () => void }) {
  return (
    <Sheet open={!!gift} onClose={onClose} title={gift ? `From ${gift.from}` : ""}>
      {gift && <Open key={gift.id} gift={gift} onClose={onClose} />}
    </Sheet>
  );
}

function Open({ gift, onClose }: { gift: Gift; onClose: () => void }) {
  const t = useTheme();
  const { kid, act } = useKid();
  const { say } = useStore();
  const [sharing, setSharing] = useState(false);
  const [put, setPut] = useState<{ goal: Cents; give: Cents; vault: Cents }>({ goal: 0, give: 0, vault: 0 });
  const fun = gift.amount - put.goal - put.give - put.vault;
  const step = stepFor(gift.amount);
  const goal = mainGoal(kid);
  const room = pourOrder(kid).reduce((s, g) => s + goalRoom(kid, g), 0);
  const { percent, cap } = kid.vaultMatch;
  const matchLeft = percent > 0 ? Math.max(0, cap - vaultMatched(kid)) : 0;
  const match = Math.min(matchLeft, Math.round((put.vault * percent) / 100));
  const change = (key: keyof typeof put) => (c: Cents) => setPut({ ...put, [key]: c });

  const open = () => {
    if (!act(openGift, { id: gift.id, ...put })) return;
    buzz("yes");
    say(match ? `All yours, and ${fmt(match)} extra from your grown-up.` : fun === gift.amount ? "All yours. Have fun with it!" : "All set. You chose where it went.");
    onClose();
  };

  return (
    <>
      <Confetti />
      <View style={{ alignItems: "center", gap: 4 }}>
        <Txt style={{ fontSize: 56, lineHeight: 70 }}>🎁</Txt>
        <Txt size="hero">{fmt(gift.amount)}</Txt>
        {!!gift.note && <Txt center>“{gift.note}”</Txt>}
      </View>
      <Txt center tone="muted">
        {byTier(t, {
          littles: "A gift is for you to enjoy! It's all fun money, unless you want to share it out.",
          tweens: "Gifts are for enjoying, so it's all Fun money. You can put some to work if you want to.",
          teens: "Gifts are yours to enjoy, so all of it is Fun by default. Put some to work if you'd rather.",
        })}
      </Txt>
      {sharing && (
        <Card style={{ gap: 12 }}>
          <Row style={{ justifyContent: "space-between" }}>
            <Txt bold>🎈 Fun</Txt>
            <Txt size="heading">{fmt(fun)}</Txt>
          </Row>
          <Divider />
          {goal && room > 0 && <Share emoji={goal.emoji} label={goal.title} detail={`${fmt(goalRoom(kid, goal))} to go`} value={put.goal} most={Math.min(room, put.goal + fun)} step={step} onChange={change("goal")} />}
          <Share
            emoji="🔒"
            label="Vault"
            detail={match ? `Your grown-up adds ${fmt(match)}` : matchLeft ? `Your grown-up adds ${perDollar(percent)} per $1` : `Grows ${kid.vaultRate}% a year`}
            value={put.vault}
            most={put.vault + fun}
            step={step}
            onChange={change("vault")}
          />
          <Share emoji="💛" label="Give" detail={kid.cause?.title} value={put.give} most={put.give + fun} step={step} onChange={change("give")} />
        </Card>
      )}
      <View style={{ gap: 10 }}>
        <Button label={fun === gift.amount ? `Keep all ${fmt(gift.amount)} for fun` : fun > 0 ? `Keep ${fmt(fun)} for fun` : "Put it all to work"} onPress={open} />
        {!sharing && <Button kind="secondary" label="Share it out" onPress={() => setSharing(true)} />}
      </View>
    </>
  );
}
