import React from "react";
import { ScrollView, Text, View, StyleSheet } from "react-native";
import { useTheme } from "../theme/ThemeContext";
import { PROFILES, Reflection } from "../data/mockData";
import { Card } from "../components/Card";
import { Pill } from "../components/Pill";

export function ReflectScreen() {
  const { theme, tier } = useTheme();
  const profile = PROFILES[tier];

  const happyAvg =
    profile.reflections.reduce((s, r) => s + r.stillHappy, 0) /
    Math.max(1, profile.reflections.length);
  const wouldBuyAgainPct =
    (profile.reflections.filter((r) => r.wouldBuyAgain).length /
      Math.max(1, profile.reflections.length)) *
    100;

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
          Look back
        </Text>
        <Text style={{ color: theme.textMuted, marginTop: 4 }}>
          A few days after each purchase, we ask how it actually felt.
        </Text>
      </View>

      <View style={{ flexDirection: "row", gap: 12 }}>
        <StatCard label="Still happy" value={`${happyAvg.toFixed(1)}/5`} />
        <StatCard
          label="Would buy again"
          value={`${wouldBuyAgainPct.toFixed(0)}%`}
        />
      </View>

      {profile.reflections.length === 0 && (
        <Card>
          <Text style={{ color: theme.textMuted, textAlign: "center" }}>
            No reflections yet. After your next purchase, we'll check in.
          </Text>
        </Card>
      )}

      {profile.reflections.map((r) => (
        <ReflectionCard key={r.id} r={r} />
      ))}
    </ScrollView>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  const { theme } = useTheme();
  return (
    <Card style={{ flex: 1 }}>
      <Text style={{ color: theme.textMuted, fontSize: 12 }}>{label}</Text>
      <Text
        style={{
          color: theme.text,
          fontSize: 26,
          fontWeight: "800",
          marginTop: 4,
        }}
      >
        {value}
      </Text>
    </Card>
  );
}

function ReflectionCard({ r }: { r: Reflection }) {
  const { theme } = useTheme();
  const regret = r.stillHappy <= 2;
  return (
    <Card>
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.itemTitle, { color: theme.text }]}>
            {r.itemTitle}
          </Text>
          <Text style={{ color: theme.textMuted, marginTop: 2 }}>
            ${r.price} · {r.daysSince} days ago
          </Text>
        </View>
        <Pill
          label={regret ? "Faded fast" : "Still glowing"}
          tone={regret ? "warning" : "positive"}
        />
      </View>

      <View style={styles.scaleRow}>
        {[1, 2, 3, 4, 5].map((n) => (
          <View
            key={n}
            style={[
              styles.scaleDot,
              {
                backgroundColor:
                  n <= r.stillHappy ? theme.accent : theme.surfaceAlt,
              },
            ]}
          />
        ))}
        <Text style={{ marginLeft: 8, color: theme.textMuted, fontSize: 12 }}>
          {r.stillHappy}/5 still happy
        </Text>
      </View>

      {regret && (
        <View
          style={[
            styles.callout,
            { backgroundColor: theme.surfaceAlt, borderRadius: 12 },
          ]}
        >
          <Text style={{ color: theme.text, fontSize: 13 }}>
            This pushed your closest goal back by{" "}
            <Text style={{ fontWeight: "800" }}>{r.daysGoalDelayed} days</Text>.
            Worth it?
          </Text>
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 26 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  itemTitle: { fontSize: 16, fontWeight: "700" },
  scaleRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 14,
    gap: 6,
  },
  scaleDot: { width: 18, height: 18, borderRadius: 9 },
  callout: { marginTop: 12, padding: 12 },
});
