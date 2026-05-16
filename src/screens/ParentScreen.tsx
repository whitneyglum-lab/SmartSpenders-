import React from "react";
import { ScrollView, Text, View, StyleSheet, Pressable } from "react-native";
import { useTheme } from "../theme/ThemeContext";
import { PROFILES } from "../data/mockData";
import { Card } from "../components/Card";
import { Pill } from "../components/Pill";

export function ParentScreen() {
  const { theme, tier } = useTheme();
  const profile = PROFILES[tier];
  const totalSaved = profile.goals.reduce((s, g) => s + g.saved, 0);
  const totalTarget = profile.goals.reduce((s, g) => s + g.target, 0);
  const matchOwed = totalSaved * profile.parentMatchRate;

  return (
    <ScrollView
      contentContainerStyle={{ padding: 20, paddingBottom: 40, gap: 16 }}
      showsVerticalScrollIndicator={false}
    >
      <View>
        <Text
          style={[
            styles.title,
            { color: theme.text, fontWeight: theme.fontWeightHeading },
          ]}
        >
          Parent view
        </Text>
        <Text style={{ color: theme.textMuted, marginTop: 4 }}>
          Visibility — not surveillance. Encourage, don't control.
        </Text>
      </View>

      <Card>
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: theme.textMuted, fontSize: 12 }}>
              Tracking
            </Text>
            <Text style={[styles.kidName, { color: theme.text }]}>
              {profile.name}
            </Text>
            <Pill
              label={`${profile.streakDays}-day streak`}
              tone="positive"
            />
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={{ color: theme.textMuted, fontSize: 12 }}>
              Across all goals
            </Text>
            <Text
              style={{ color: theme.text, fontSize: 22, fontWeight: "800" }}
            >
              ${totalSaved.toFixed(0)} / ${totalTarget.toFixed(0)}
            </Text>
          </View>
        </View>
      </Card>

      <Card>
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.matchTitle, { color: theme.text }]}>
              Parent match
            </Text>
            <Text style={{ color: theme.textMuted, fontSize: 13, marginTop: 4 }}>
              You're matching{" "}
              <Text style={{ fontWeight: "700", color: theme.text }}>
                {Math.round(profile.parentMatchRate * 100)}%
              </Text>{" "}
              of what {profile.name} saves.
            </Text>
          </View>
          <Text style={{ fontSize: 28 }}>🤝</Text>
        </View>
        <View
          style={[
            styles.matchOwed,
            { backgroundColor: theme.surfaceAlt, borderRadius: 12 },
          ]}
        >
          <Text style={{ color: theme.textMuted, fontSize: 12 }}>
            Match earned this cycle
          </Text>
          <Text
            style={{ color: theme.text, fontSize: 22, fontWeight: "800" }}
          >
            ${matchOwed.toFixed(2)}
          </Text>
        </View>
        <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>
          <Pressable
            style={[
              styles.primaryBtn,
              { backgroundColor: theme.accent, borderRadius: theme.buttonRadius },
            ]}
          >
            <Text style={styles.primaryText}>Approve match</Text>
          </Pressable>
          <Pressable
            style={[
              styles.secondaryBtn,
              {
                borderColor: theme.border,
                borderRadius: theme.buttonRadius,
              },
            ]}
          >
            <Text style={{ color: theme.text, fontWeight: "600" }}>
              Adjust rate
            </Text>
          </Pressable>
        </View>
      </Card>

      <Card>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          Conversation starters
        </Text>
        <View style={{ gap: 10, marginTop: 10 }}>
          {conversationStarters(profile.name, tier).map((s, i) => (
            <View
              key={i}
              style={[
                styles.starter,
                { backgroundColor: theme.surfaceAlt, borderRadius: 12 },
              ]}
            >
              <Text style={{ color: theme.text }}>{s}</Text>
            </View>
          ))}
        </View>
      </Card>

      <Card>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          Pending from {profile.name}
        </Text>
        <View style={{ gap: 10, marginTop: 10 }}>
          <PendingRow title="Marked: Tidy the toy bin" amount={2} />
          <PendingRow title="Asked: post lemonade stand" amount={null} />
        </View>
      </Card>
    </ScrollView>
  );
}

function PendingRow({
  title,
  amount,
}: {
  title: string;
  amount: number | null;
}) {
  const { theme } = useTheme();
  return (
    <View style={styles.pendingRow}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: theme.text, fontWeight: "600" }}>{title}</Text>
        {amount !== null && (
          <Text style={{ color: theme.textMuted, fontSize: 12, marginTop: 2 }}>
            ${amount} payout
          </Text>
        )}
      </View>
      <Pressable
        style={[
          styles.pendingBtn,
          { backgroundColor: theme.accent, borderRadius: theme.buttonRadius },
        ]}
      >
        <Text style={{ color: "white", fontWeight: "700", fontSize: 12 }}>
          Approve
        </Text>
      </Pressable>
    </View>
  );
}

function conversationStarters(name: string, tier: string) {
  if (tier === "littles") {
    return [
      `What dream is ${name} most excited about this week?`,
      `Pick one purchase together — was it worth it?`,
    ];
  }
  if (tier === "tweens") {
    return [
      `${name} flagged a purchase as "faded fast." Ask what they learned.`,
      `Which goal is closest — and how can you celebrate it together?`,
    ];
  }
  return [
    `${name}'s "freedom" goal is moving. Talk through what freedom means to them.`,
    `Discuss: trading time for money vs. building something that pays passively.`,
  ];
}

const styles = StyleSheet.create({
  title: { fontSize: 26 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  kidName: { fontSize: 22, fontWeight: "800", marginVertical: 4 },
  matchTitle: { fontSize: 17, fontWeight: "700" },
  matchOwed: { marginTop: 14, padding: 12 },
  primaryBtn: { flex: 1, paddingVertical: 12, alignItems: "center" },
  primaryText: { color: "white", fontWeight: "700" },
  secondaryBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: "center",
    borderWidth: 1,
  },
  sectionTitle: { fontSize: 16, fontWeight: "700" },
  starter: { padding: 12 },
  pendingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  pendingBtn: { paddingHorizontal: 14, paddingVertical: 8 },
});
