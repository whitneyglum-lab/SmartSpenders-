import React from "react";
import { ScrollView, Text, View, StyleSheet, Pressable } from "react-native";
import { useTheme } from "../theme/ThemeContext";
import { PROFILES, Goal } from "../data/mockData";
import { Card } from "../components/Card";
import { Pill } from "../components/Pill";
import { ProgressBar } from "../components/ProgressBar";

export function GoalsScreen() {
  const { theme, tier } = useTheme();
  const profile = PROFILES[tier];

  return (
    <ScrollView
      contentContainerStyle={{ padding: 20, paddingBottom: 40, gap: 16 }}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text
            style={[
              styles.title,
              { color: theme.text, fontWeight: theme.fontWeightHeading },
            ]}
          >
            Your dreams
          </Text>
          <Text style={{ color: theme.textMuted, marginTop: 4 }}>
            {profile.goals.length} active · ${profile.spendBalance.toFixed(0)} in
            Spend ready to assign
          </Text>
        </View>
        <Pressable
          style={[
            styles.newBtn,
            {
              backgroundColor: theme.accent,
              borderRadius: theme.buttonRadius,
            },
          ]}
        >
          <Text style={styles.newBtnText}>+ New</Text>
        </Pressable>
      </View>

      {profile.goals.map((g) => (
        <GoalCard key={g.id} goal={g} />
      ))}
    </ScrollView>
  );
}

function GoalCard({ goal }: { goal: Goal }) {
  const { theme } = useTheme();
  const pct = goal.saved / goal.target;
  const remaining = goal.target - goal.saved;
  const weeksOut = Math.max(1, Math.ceil(remaining / goal.weeklyContribution));

  return (
    <Card>
      <View style={styles.goalHeader}>
        <Text style={styles.emoji}>{goal.emoji}</Text>
        <View style={{ flex: 1 }}>
          <Text style={[styles.goalTitle, { color: theme.text }]}>
            {goal.title}
          </Text>
          <View style={{ flexDirection: "row", gap: 6, marginTop: 4 }}>
            <Pill label={categoryLabel(goal.category)} tone="accent" />
            <Pill label={`${weeksOut} wk`} />
          </View>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <Text style={[styles.amount, { color: theme.text }]}>
            ${goal.saved.toFixed(0)}
          </Text>
          <Text style={{ color: theme.textMuted, fontSize: 12 }}>
            of ${goal.target}
          </Text>
        </View>
      </View>

      <View style={{ marginTop: 14 }}>
        <ProgressBar value={pct} />
      </View>

      <View style={styles.footer}>
        <Text style={{ color: theme.textMuted, fontSize: 12 }}>
          ${goal.weeklyContribution}/wk · {Math.round(pct * 100)}% there
        </Text>
        <Pressable
          style={[
            styles.boostBtn,
            { backgroundColor: theme.surfaceAlt, borderRadius: 999 },
          ]}
        >
          <Text style={{ color: theme.accent, fontWeight: "600", fontSize: 12 }}>
            Boost goal
          </Text>
        </Pressable>
      </View>
    </Card>
  );
}

function categoryLabel(c: Goal["category"]) {
  switch (c) {
    case "thing":
      return "Thing";
    case "experience":
      return "Experience";
    case "freedom":
      return "Freedom";
    case "give":
      return "Give";
  }
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  title: { fontSize: 26 },
  newBtn: { paddingHorizontal: 14, paddingVertical: 10 },
  newBtnText: { color: "white", fontWeight: "700" },
  goalHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  emoji: { fontSize: 36 },
  goalTitle: { fontSize: 17, fontWeight: "700" },
  amount: { fontSize: 18, fontWeight: "700" },
  footer: {
    marginTop: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  boostBtn: { paddingHorizontal: 12, paddingVertical: 6 },
});
