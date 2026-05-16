import React from "react";
import { ScrollView, Text, View, StyleSheet, Pressable } from "react-native";
import { useTheme } from "../theme/ThemeContext";
import { PROFILES, Opportunity } from "../data/mockData";
import { Card } from "../components/Card";
import { Pill } from "../components/Pill";

export function EarnScreen() {
  const { theme, tier } = useTheme();
  const profile = PROFILES[tier];

  const parentOpps = profile.opportunities.filter((o) => o.source === "parent");
  const worldOpps = profile.opportunities.filter((o) => o.source === "world");

  return (
    <ScrollView
      contentContainerStyle={{ padding: 20, paddingBottom: 40, gap: 18 }}
      showsVerticalScrollIndicator={false}
    >
      <View>
        <Text
          style={[
            styles.title,
            { color: theme.text, fontWeight: theme.fontWeightHeading },
          ]}
        >
          Opportunities
        </Text>
        <Text style={{ color: theme.textMuted, marginTop: 4 }}>
          {earnCopy(tier)}
        </Text>
      </View>

      {parentOpps.length > 0 && (
        <View style={{ gap: 12 }}>
          <SectionHeader title="From home" />
          {parentOpps.map((o) => (
            <OpportunityCard key={o.id} opp={o} />
          ))}
        </View>
      )}

      {worldOpps.length > 0 && (
        <View style={{ gap: 12 }}>
          <SectionHeader title="From the world" />
          {worldOpps.map((o) => (
            <OpportunityCard key={o.id} opp={o} />
          ))}
        </View>
      )}
    </ScrollView>
  );
}

function SectionHeader({ title }: { title: string }) {
  const { theme } = useTheme();
  return (
    <Text
      style={[
        styles.section,
        { color: theme.textMuted },
      ]}
    >
      {title.toUpperCase()}
    </Text>
  );
}

function OpportunityCard({ opp }: { opp: Opportunity }) {
  const { theme } = useTheme();
  return (
    <Card>
      <View style={styles.row}>
        <Text style={styles.emoji}>{opp.emoji}</Text>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title2, { color: theme.text }]}>
            {opp.title}
          </Text>
          <View style={{ flexDirection: "row", gap: 6, marginTop: 6 }}>
            <Pill
              label={effortLabel(opp.effort)}
              tone={opp.effort === "stretch" ? "warning" : "neutral"}
            />
            <Pill
              label={opp.source === "parent" ? "Parent posted" : "Self-started"}
              tone="accent"
            />
          </View>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <Text style={[styles.payout, { color: theme.positive }]}>
            +${opp.payout}
          </Text>
          <Pressable
            style={[
              styles.takeBtn,
              {
                backgroundColor: theme.accent,
                borderRadius: theme.buttonRadius,
              },
            ]}
          >
            <Text style={styles.takeText}>Take it</Text>
          </Pressable>
        </View>
      </View>
    </Card>
  );
}

function effortLabel(e: Opportunity["effort"]) {
  if (e === "easy") return "Easy";
  if (e === "medium") return "Medium";
  return "Stretch";
}

function earnCopy(tier: string) {
  if (tier === "littles") return "Choose a way to grow your coins.";
  if (tier === "tweens") return "Pick a job, or invent your own.";
  return "Trade time for money — or build something that pays you while you sleep.";
}

const styles = StyleSheet.create({
  title: { fontSize: 26 },
  section: { fontSize: 11, fontWeight: "700", letterSpacing: 1.2 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  emoji: { fontSize: 32 },
  title2: { fontSize: 16, fontWeight: "700" },
  payout: { fontSize: 16, fontWeight: "800" },
  takeBtn: { marginTop: 6, paddingHorizontal: 12, paddingVertical: 6 },
  takeText: { color: "white", fontWeight: "700", fontSize: 12 },
});
