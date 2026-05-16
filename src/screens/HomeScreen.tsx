import React from "react";
import { ScrollView, Text, View, StyleSheet } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "../theme/ThemeContext";
import { PROFILES } from "../data/mockData";
import { Card } from "../components/Card";
import { Pill } from "../components/Pill";
import { ProgressBar } from "../components/ProgressBar";

export function HomeScreen() {
  const { theme, tier } = useTheme();
  const profile = PROFILES[tier];
  const topGoal = profile.goals[0];
  const remaining = topGoal.target - topGoal.saved;
  const weeksOut = Math.max(1, Math.ceil(remaining / topGoal.weeklyContribution));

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
        style={[
          styles.balanceCard,
          { borderRadius: theme.radius },
        ]}
      >
        <Text style={styles.balanceLabel}>You have</Text>
        <Text style={styles.balanceValue}>${profile.balance.toFixed(2)}</Text>
        <View style={styles.balanceRow}>
          <View style={styles.balanceStat}>
            <Text style={styles.balanceStatVal}>${profile.weeklyEarning}</Text>
            <Text style={styles.balanceStatLabel}>per week earning</Text>
          </View>
          <View style={styles.balanceDivider} />
          <View style={styles.balanceStat}>
            <Text style={styles.balanceStatVal}>{profile.streakDays}🔥</Text>
            <Text style={styles.balanceStatLabel}>day streak</Text>
          </View>
          <View style={styles.balanceDivider} />
          <View style={styles.balanceStat}>
            <Text style={styles.balanceStatVal}>
              {Math.round(profile.parentMatchRate * 100)}%
            </Text>
            <Text style={styles.balanceStatLabel}>parent match</Text>
          </View>
        </View>
      </LinearGradient>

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
      "🎢 Adventures with people you love",
      "💛 Helping someone who needs it",
    ];
  }
  if (tier === "tweens") {
    return [
      "Buying things that still matter a month later",
      "Saying yes to experiences",
      "Building something of your own",
    ];
  }
  return [
    "Freedom and optionality",
    "Compounding what you already have",
    "Backing the version of you that's coming",
  ];
}

const styles = StyleSheet.create({
  hello: { fontSize: 14 },
  tagline: { fontSize: 28, marginTop: 4 },
  balanceCard: {
    padding: 22,
    overflow: "hidden",
  },
  balanceLabel: { color: "rgba(255,255,255,0.85)", fontSize: 13 },
  balanceValue: {
    color: "white",
    fontSize: 44,
    fontWeight: "800",
    marginTop: 4,
  },
  balanceRow: {
    flexDirection: "row",
    marginTop: 18,
    alignItems: "center",
  },
  balanceStat: { flex: 1 },
  balanceDivider: {
    width: 1,
    height: 28,
    backgroundColor: "rgba(255,255,255,0.3)",
  },
  balanceStatVal: { color: "white", fontSize: 16, fontWeight: "700" },
  balanceStatLabel: { color: "rgba(255,255,255,0.85)", fontSize: 11 },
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
