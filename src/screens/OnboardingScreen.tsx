import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "../theme/ThemeContext";
import { PROFILES, projectGrowth } from "../data/mockData";

const SPEND_PICKS: Record<string, { emoji: string; label: string }[]> = {
  littles: [
    { emoji: "🦄", label: "Sparkle unicorn" },
    { emoji: "🎨", label: "Big art kit" },
    { emoji: "🦁", label: "Zoo day" },
    { emoji: "🍦", label: "Ice cream Saturdays" },
  ],
  tweens: [
    { emoji: "🎮", label: "Switch 2" },
    { emoji: "🛹", label: "New skateboard" },
    { emoji: "🎟️", label: "Concert tickets" },
    { emoji: "🚲", label: "Mountain bike" },
  ],
  teens: [
    { emoji: "🎟️", label: "Festival tickets" },
    { emoji: "📷", label: "Camera lens" },
    { emoji: "✈️", label: "Trip with friends" },
    { emoji: "👟", label: "Sneaker drop" },
  ],
};

const DREAM_PICKS: Record<string, { emoji: string; label: string; age: number }[]> = {
  littles: [
    { emoji: "🚲", label: "First real bike", age: 10 },
    { emoji: "🎸", label: "A real guitar", age: 11 },
    { emoji: "🐕", label: "Care for a pet", age: 12 },
  ],
  tweens: [
    { emoji: "🎓", label: "College ramen fund", age: 18 },
    { emoji: "🚗", label: "Used car", age: 17 },
    { emoji: "🎒", label: "Trip after high school", age: 18 },
  ],
  teens: [
    { emoji: "🏠", label: "First apartment", age: 22 },
    { emoji: "✈️", label: "Year of travel", age: 21 },
    { emoji: "💼", label: "Starting a business", age: 25 },
    { emoji: "📈", label: "Retire at 50", age: 50 },
  ],
};

const COPY = {
  littles: {
    welcome: "Hi! Let's set up your money jars.",
    welcomeSub: "Three jars. Each one does a different job.",
    spendStep: "Pick something you'd LOVE to save up for first.",
    dreamStep: "Now pick something BIG for later.",
    splitStep: "Every dollar splits 3 ways. Pick your style.",
    revealHead: "Look what happens if you stick with it!",
  },
  tweens: {
    welcome: "Welcome. Let's build your money plan.",
    welcomeSub: "Three buckets. Each one for a different version of you.",
    spendStep: "What's the first thing you want to save up for?",
    dreamStep: "Now pick something BIG. Years out, not weeks.",
    splitStep: "Choose how every dollar gets split.",
    revealHead: "Here's what 'just keep going' actually looks like.",
  },
  teens: {
    welcome: "Welcome. Let's design the Future You fund.",
    welcomeSub: "Three buckets: Spend, Give, and the Vault that grows quietly.",
    spendStep: "What's the short-term thing you actually want?",
    dreamStep: "Now the long one. What does Future You need money for?",
    splitStep: "Every dollar splits 3 ways. This is your strategy.",
    revealHead: "If you don't touch the Vault, here's where you land.",
  },
} as const;

const SPLITS: { label: string; spend: number; give: number; growth: number }[] = [
  { label: "Spender", spend: 0.7, give: 0.05, growth: 0.25 },
  { label: "Balanced", spend: 0.5, give: 0.1, growth: 0.4 },
  { label: "Future-focused", spend: 0.3, give: 0.1, growth: 0.6 },
];

export function OnboardingScreen({ onDone }: { onDone: () => void }) {
  const { theme, tier } = useTheme();
  const profile = PROFILES[tier];
  const copy = COPY[tier];
  const [step, setStep] = useState(0);
  const [spendPick, setSpendPick] = useState<string | null>(null);
  const [dreamPick, setDreamPick] = useState<string | null>(null);
  const [splitIdx, setSplitIdx] = useState(1);

  const spendPicks = SPEND_PICKS[tier];
  const dreamPicks = DREAM_PICKS[tier];
  const split = SPLITS[splitIdx];

  const yearsToDream = Math.max(
    1,
    (dreamPicks.find((d) => d.label === dreamPick)?.age ?? profile.growthDream.targetAge) -
      profile.age
  );
  const projected = projectGrowth({
    startingBalance: 0,
    weeklyDeposit: profile.weeklyEarning * split.growth,
    years: yearsToDream,
    apy: profile.growthApy,
  });

  function next() {
    if (step < 4) setStep(step + 1);
    else onDone();
  }
  function back() {
    if (step > 0) setStep(step - 1);
  }

  const canAdvance =
    (step === 0) ||
    (step === 1 && !!spendPick) ||
    (step === 2 && !!dreamPick) ||
    (step === 3) ||
    (step === 4);

  return (
    <ScrollView
      contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.stepDots}>
        {[0, 1, 2, 3, 4].map((i) => (
          <View
            key={i}
            style={[
              styles.dot,
              {
                backgroundColor: i <= step ? theme.accent : theme.surfaceAlt,
                width: i === step ? 24 : 8,
              },
            ]}
          />
        ))}
      </View>

      {step === 0 && (
        <View style={{ gap: 18, marginTop: 12 }}>
          <Text style={[styles.big, { color: theme.text, fontWeight: theme.fontWeightHeading }]}>
            {copy.welcome}
          </Text>
          <Text style={{ color: theme.textMuted, fontSize: 16 }}>{copy.welcomeSub}</Text>

          <View style={{ gap: 12, marginTop: 12 }}>
            <BucketIntro
              emoji="🛍️"
              title="Spend"
              sub="What you can spend now. The fun stuff."
              accent={theme.accent}
            />
            <BucketIntro
              emoji="💛"
              title="Give"
              sub="A small slice that helps someone else."
              accent={theme.positive}
            />
            <BucketIntro
              emoji="🔒"
              title="Vault"
              sub="Hidden. Grows quietly. Future You will thank you."
              accent="#7C5CFF"
            />
          </View>
        </View>
      )}

      {step === 1 && (
        <View style={{ gap: 18, marginTop: 12 }}>
          <Text style={[styles.big, { color: theme.text, fontWeight: theme.fontWeightHeading }]}>
            {copy.spendStep}
          </Text>
          <Text style={{ color: theme.textMuted }}>
            This is your Spend goal — something soon, something fun.
          </Text>
          <View style={{ gap: 10, marginTop: 8 }}>
            {spendPicks.map((p) => (
              <PickCard
                key={p.label}
                emoji={p.emoji}
                label={p.label}
                selected={spendPick === p.label}
                onPress={() => setSpendPick(p.label)}
              />
            ))}
          </View>
        </View>
      )}

      {step === 2 && (
        <View style={{ gap: 18, marginTop: 12 }}>
          <Text style={[styles.big, { color: theme.text, fontWeight: theme.fontWeightHeading }]}>
            {copy.dreamStep}
          </Text>
          <Text style={{ color: theme.textMuted }}>
            This goes in the Vault. You won't see it — until it's HUGE.
          </Text>
          <View style={{ gap: 10, marginTop: 8 }}>
            {dreamPicks.map((p) => (
              <PickCard
                key={p.label}
                emoji={p.emoji}
                label={p.label}
                trailing={`at ${p.age}`}
                selected={dreamPick === p.label}
                onPress={() => setDreamPick(p.label)}
              />
            ))}
          </View>
        </View>
      )}

      {step === 3 && (
        <View style={{ gap: 18, marginTop: 12 }}>
          <Text style={[styles.big, { color: theme.text, fontWeight: theme.fontWeightHeading }]}>
            {copy.splitStep}
          </Text>
          <Text style={{ color: theme.textMuted }}>
            Each style splits every $1 you earn. You can change this later.
          </Text>
          <View style={{ gap: 10, marginTop: 8 }}>
            {SPLITS.map((s, idx) => (
              <SplitCard
                key={s.label}
                {...s}
                selected={splitIdx === idx}
                onPress={() => setSplitIdx(idx)}
              />
            ))}
          </View>
        </View>
      )}

      {step === 4 && (
        <View style={{ gap: 18, marginTop: 12 }}>
          <Text style={[styles.big, { color: theme.text, fontWeight: theme.fontWeightHeading }]}>
            {copy.revealHead}
          </Text>
          <LinearGradient
            colors={theme.accentGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.revealCard, { borderRadius: theme.radius }]}
          >
            <Text style={styles.revealLabel}>Your Vault at age {profile.age + yearsToDream}</Text>
            <Text style={styles.revealValue}>${Math.round(projected).toLocaleString()}</Text>
            <Text style={styles.revealSub}>
              starting from $0 · adding ${Math.round(profile.weeklyEarning * split.growth)} per week
              · {Math.round(profile.growthApy * 100)}% growth
            </Text>
          </LinearGradient>

          <Text style={{ color: theme.text, fontSize: 15, lineHeight: 22 }}>
            That's what happens if you just don't touch it.{"\n\n"}
            The Vault lives on its own page. You won't see the number day-to-day — only the future
            it's building.
          </Text>
        </View>
      )}

      <View style={styles.navRow}>
        {step > 0 ? (
          <Pressable
            onPress={back}
            style={[styles.backBtn, { borderColor: theme.border }]}
          >
            <Text style={{ color: theme.text, fontWeight: "600" }}>Back</Text>
          </Pressable>
        ) : (
          <View style={{ flex: 1 }} />
        )}
        <Pressable
          onPress={canAdvance ? next : undefined}
          style={[
            styles.nextBtn,
            {
              backgroundColor: canAdvance ? theme.accent : theme.surfaceAlt,
              borderRadius: theme.buttonRadius,
              opacity: canAdvance ? 1 : 0.6,
            },
          ]}
        >
          <Text style={{ color: "white", fontWeight: "700", fontSize: 15 }}>
            {step === 4 ? "Start" : "Next"}
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

function BucketIntro({
  emoji,
  title,
  sub,
  accent,
}: {
  emoji: string;
  title: string;
  sub: string;
  accent: string;
}) {
  const { theme } = useTheme();
  return (
    <View
      style={[
        styles.bucketIntro,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
          borderRadius: theme.radius,
        },
      ]}
    >
      <View style={[styles.bucketBadge, { backgroundColor: accent + "22" }]}>
        <Text style={{ fontSize: 22 }}>{emoji}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: theme.text, fontSize: 16, fontWeight: "700" }}>{title}</Text>
        <Text style={{ color: theme.textMuted, fontSize: 13, marginTop: 2 }}>{sub}</Text>
      </View>
    </View>
  );
}

function PickCard({
  emoji,
  label,
  trailing,
  selected,
  onPress,
}: {
  emoji: string;
  label: string;
  trailing?: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { theme } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.pickCard,
        {
          backgroundColor: selected ? theme.accentSoft : theme.surface,
          borderColor: selected ? theme.accent : theme.border,
          borderRadius: theme.radius,
          borderWidth: selected ? 2 : 1,
        },
      ]}
    >
      <Text style={{ fontSize: 28 }}>{emoji}</Text>
      <Text
        style={{
          color: theme.text,
          fontSize: 16,
          fontWeight: "700",
          flex: 1,
          marginLeft: 12,
        }}
      >
        {label}
      </Text>
      {trailing && (
        <Text style={{ color: theme.textMuted, fontSize: 13 }}>{trailing}</Text>
      )}
    </Pressable>
  );
}

function SplitCard({
  label,
  spend,
  give,
  growth,
  selected,
  onPress,
}: {
  label: string;
  spend: number;
  give: number;
  growth: number;
  selected: boolean;
  onPress: () => void;
}) {
  const { theme } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.splitCard,
        {
          backgroundColor: selected ? theme.accentSoft : theme.surface,
          borderColor: selected ? theme.accent : theme.border,
          borderRadius: theme.radius,
          borderWidth: selected ? 2 : 1,
        },
      ]}
    >
      <Text style={{ color: theme.text, fontSize: 16, fontWeight: "700" }}>{label}</Text>
      <View style={{ flexDirection: "row", marginTop: 10, gap: 6 }}>
        <View
          style={{
            flex: spend,
            height: 10,
            backgroundColor: theme.accent,
            borderRadius: 999,
          }}
        />
        <View
          style={{
            flex: give,
            height: 10,
            backgroundColor: theme.positive,
            borderRadius: 999,
          }}
        />
        <View
          style={{
            flex: growth,
            height: 10,
            backgroundColor: "#7C5CFF",
            borderRadius: 999,
          }}
        />
      </View>
      <View style={{ flexDirection: "row", marginTop: 8, justifyContent: "space-between" }}>
        <Text style={{ color: theme.textMuted, fontSize: 12 }}>
          {Math.round(spend * 100)}% Spend
        </Text>
        <Text style={{ color: theme.textMuted, fontSize: 12 }}>
          {Math.round(give * 100)}% Give
        </Text>
        <Text style={{ color: theme.textMuted, fontSize: 12 }}>
          {Math.round(growth * 100)}% Vault
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stepDots: { flexDirection: "row", gap: 6, justifyContent: "center", marginTop: 4 },
  dot: { height: 8, borderRadius: 999 },
  big: { fontSize: 26, lineHeight: 32 },
  bucketIntro: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderWidth: 1,
    gap: 12,
  },
  bucketBadge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  pickCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
  },
  splitCard: {
    padding: 14,
  },
  revealCard: {
    padding: 22,
    overflow: "hidden",
  },
  revealLabel: { color: "rgba(255,255,255,0.85)", fontSize: 13 },
  revealValue: { color: "white", fontSize: 44, fontWeight: "800", marginTop: 4 },
  revealSub: { color: "rgba(255,255,255,0.85)", fontSize: 12, marginTop: 8 },
  navRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 28,
    alignItems: "center",
  },
  backBtn: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 999,
    borderWidth: 1,
  },
  nextBtn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 14,
  },
});
