import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "../theme/ThemeContext";
import { PROFILES, projectGrowth } from "../data/mockData";
import { Card } from "../components/Card";
import { Pill } from "../components/Pill";
import { ProgressBar } from "../components/ProgressBar";
import { SpendCheckCard } from "../components/SpendCheckCard";

export function HomeScreen({
  onOpenVault,
}: {
  onOpenVault: () => void;
}) {
  const { theme, tier } = useTheme();
  const profile = PROFILES[tier];
  const topGoal = profile.goals[0];
  const remaining = topGoal.target - topGoal.saved;
  const weeksOut = Math.max(1, Math.ceil(remaining / topGoal.weeklyContribution));
  const yearsToDream = Math.max(1, profile.growthDream.targetAge - profile.age);
  const projected = projectGrowth({
    startingBalance: profile.growthBalance,
    weeklyDeposit: profile.weeklyEarning * profile.allocation.growth,
    years: yearsToDream,
    apy: profile.growthApy,
  });

  return (
    <ScrollView
      contentContainerStyle={{ padding: 20, paddingBottom: 40, gap: 16 }}
      showsVerticalScrollIndicator={false}
    >
      <View>
        <Text style={[styles.hello, { color: theme.textMuted }]}>
          {greeting()}, {profile.name}
        </Text>
        <Text
          style={[
            styles.tagline,
            { color: theme.text, fontWeight: theme.fontWeightHeading },
          ]}
        >
          {theme.tagline}
        </Text>
      </View>

      <LinearGradient
        colors={theme.accentGradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.spendCard, { borderRadius: theme.radius }]}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Text style={styles.spendIcon}>🛍️</Text>
          <Text style={styles.spendLabel}>Spend money</Text>
        </View>
        <Text style={styles.spendValue}>${profile.spendBalance.toFixed(2)}</Text>
        <View style={styles.spendRow}>
          <View style={styles.spendStat}>
            <Text style={styles.spendStatVal}>${Math.round(profile.weeklyEarning * profile.allocation.spend)}</Text>
            <Text style={styles.spendStatLabel}>added weekly</Text>
          </View>
          <View style={styles.spendDivider} />
          <View style={styles.spendStat}>
            <Text style={styles.spendStatVal}>{profile.streakDays}🔥</Text>
            <Text style={styles.spendStatLabel}>day streak</Text>
          </View>
          <View style={styles.spendDivider} />
          <View style={styles.spendStat}>
            <Text style={styles.spendStatVal}>
              {Math.round(profile.parentMatchRate * 100)}%
            </Text>
            <Text style={styles.spendStatLabel}>parent match</Text>
          </View>
        </View>
      </LinearGradient>

      <View style={{ flexDirection: "row", gap: 12 }}>
        <View style={{ flex: 1 }}>
          <SmallBucket
            emoji={profile.giveCause.emoji}
            label="Give"
            value={`$${profile.giveBalance.toFixed(0)}`}
            sub={profile.giveCause.name}
          />
        </View>
        <View style={{ flex: 1 }}>
          <SealedVault
            yearsToDream={yearsToDream}
            targetAge={profile.growthDream.targetAge}
            projected={projected}
            onPress={onOpenVault}
          />
        </View>
      </View>

      <Card>
        <View style={styles.cardHeader}>
          <Text style={[styles.cardTitle, { color: theme.text }]}>
            Closest dream
          </Text>
          <Pill label={`${weeksOut} wk to go`} tone="accent" />
        </View>
        <View style={styles.goalRow}>
          <Text style={styles.goalEmoji}>{topGoal.emoji}</Text>
          <View style={{ flex: 1 }}>
            <Text style={[styles.goalTitle, { color: theme.text }]}>
              {topGoal.title}
            </Text>
            <Text style={{ color: theme.textMuted, marginTop: 2 }}>
              ${topGoal.saved.toFixed(0)} of ${topGoal.target}
            </Text>
          </View>
        </View>
        <View style={{ marginTop: 12 }}>
          <ProgressBar value={topGoal.saved / topGoal.target} />
        </View>
        <Text style={[styles.hint, { color: theme.textMuted }]}>
          Saving ${topGoal.weeklyContribution}/wk keeps you on track.
        </Text>
      </Card>

      <SpendCheckCard />

      <Card>
        <Text style={[styles.cardTitle, { color: theme.text, marginBottom: 8 }]}>
          What money is for
        </Text>
        <View style={{ gap: 8 }}>
          {moneyForCopy(tier).map((line, i) => (
            <View key={i} style={styles.bulletRow}>
              <View
                style={[styles.dot, { backgroundColor: theme.accent }]}
              />
              <Text style={{ color: theme.text, flex: 1 }}>{line}</Text>
            </View>
          ))}
        </View>
      </Card>
    </ScrollView>
  );
}

function SmallBucket({
  emoji,
  label,
  value,
  sub,
}: {
  emoji: string;
  label: string;
  value: string;
  sub: string;
}) {
  const { theme } = useTheme();
  return (
    <View
      style={[
        styles.smallBucket,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
          borderRadius: theme.radius,
        },
      ]}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <Text style={{ fontSize: 18 }}>{emoji}</Text>
        <Text style={{ color: theme.textMuted, fontSize: 13, fontWeight: "600" }}>{label}</Text>
      </View>
      <Text
        style={{
          color: theme.text,
          fontSize: 22,
          fontWeight: "800",
          marginTop: 6,
        }}
      >
        {value}
      </Text>
      <Text style={{ color: theme.textMuted, fontSize: 12, marginTop: 2 }} numberOfLines={1}>
        {sub}
      </Text>
    </View>
  );
}

function SealedVault({
  yearsToDream,
  targetAge,
  projected,
  onPress,
}: {
  yearsToDream: number;
  targetAge: number;
  projected: number;
  onPress: () => void;
}) {
  const { theme } = useTheme();
  return (
    <Pressable onPress={onPress}>
      <LinearGradient
        colors={["#241a4a", "#0E1116"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[
          styles.vaultCard,
          { borderRadius: theme.radius },
        ]}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Text style={{ fontSize: 18 }}>🔒</Text>
          <Text style={styles.vaultLabel}>Vault</Text>
        </View>
        <Text style={styles.vaultProjected}>
          ${shortMoney(projected)}
        </Text>
        <Text style={styles.vaultProjectedSub}>at age {targetAge}</Text>
        <Text style={styles.vaultHint}>tap to peek →</Text>
      </LinearGradient>
    </Pressable>
  );
}

function shortMoney(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1) + "k";
  return Math.round(n).toString();
}

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return "Late night";
  if (h < 12) return "Good morning";
  if (h < 18) return "Hey";
  return "Good evening";
}

function moneyForCopy(tier: string) {
  if (tier === "littles") {
    return [
      "🎁 Things you really love",
      "💛 Helping someone who needs it",
      "🔒 A quiet jar that grows for later",
    ];
  }
  if (tier === "tweens") {
    return [
      "Buying things that still matter a month later",
      "Saying yes to experiences",
      "Letting the Vault grow without peeking",
    ];
  }
  return [
    "Freedom and optionality",
    "Backing the version of you that's coming",
    "Letting compounding do the boring miracle",
  ];
}

const styles = StyleSheet.create({
  hello: { fontSize: 14 },
  tagline: { fontSize: 28, marginTop: 4 },
  spendCard: {
    padding: 22,
    overflow: "hidden",
  },
  spendIcon: { fontSize: 16 },
  spendLabel: { color: "rgba(255,255,255,0.9)", fontSize: 13, fontWeight: "600" },
  spendValue: {
    color: "white",
    fontSize: 44,
    fontWeight: "800",
    marginTop: 4,
  },
  spendRow: {
    flexDirection: "row",
    marginTop: 18,
    alignItems: "center",
  },
  spendStat: { flex: 1 },
  spendDivider: {
    width: 1,
    height: 28,
    backgroundColor: "rgba(255,255,255,0.3)",
  },
  spendStatVal: { color: "white", fontSize: 16, fontWeight: "700" },
  spendStatLabel: { color: "rgba(255,255,255,0.85)", fontSize: 11 },
  smallBucket: {
    padding: 14,
    borderWidth: 1,
    height: 110,
  },
  vaultCard: {
    padding: 14,
    overflow: "hidden",
    height: 110,
  },
  vaultLabel: { color: "rgba(255,255,255,0.9)", fontSize: 13, fontWeight: "600" },
  vaultProjected: { color: "#7CF5C5", fontSize: 22, fontWeight: "800", marginTop: 6 },
  vaultProjectedSub: { color: "rgba(255,255,255,0.7)", fontSize: 12, marginTop: 2 },
  vaultHint: { color: "rgba(255,255,255,0.55)", fontSize: 11, marginTop: 6 },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  cardTitle: { fontSize: 16, fontWeight: "700" },
  goalRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 12,
  },
  goalEmoji: { fontSize: 40 },
  goalTitle: { fontSize: 18, fontWeight: "700" },
  hint: { fontSize: 12, marginTop: 10 },
  bulletRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
