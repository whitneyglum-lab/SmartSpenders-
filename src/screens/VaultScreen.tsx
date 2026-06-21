import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "../theme/ThemeContext";
import { PROFILES, projectGrowth, opportunityCostAt } from "../data/mockData";
import { Card } from "../components/Card";

export function VaultScreen() {
  const { theme, tier } = useTheme();
  const profile = PROFILES[tier];

  const maxYears = tier === "littles" ? 5 : tier === "tweens" ? 20 : 40;
  const defaultYears = tier === "littles" ? 1 : tier === "tweens" ? 10 : 20;
  const [years, setYears] = useState(defaultYears);
  const [revealBalance, setRevealBalance] = useState(false);

  const weeklyDeposit = profile.weeklyEarning * profile.allocation.growth;
  const projected = projectGrowth({
    startingBalance: profile.growthBalance,
    weeklyDeposit,
    years,
    apy: profile.growthApy,
  });
  const contributed = profile.growthBalance + weeklyDeposit * 52 * years;
  const interest = projected - contributed;

  return (
    <ScrollView
      contentContainerStyle={{ padding: 20, paddingBottom: 40, gap: 16 }}
      showsVerticalScrollIndicator={false}
    >
      <View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text style={{ fontSize: 22 }}>🔒</Text>
          <Text
            style={[
              styles.title,
              { color: theme.text, fontWeight: theme.fontWeightHeading },
            ]}
          >
            The Vault
          </Text>
        </View>
        <Text style={{ color: theme.textMuted, marginTop: 4 }}>
          {vaultIntro(tier)}
        </Text>
      </View>

      <LinearGradient
        colors={["#241a4a", "#0E1116"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.vaultHero, { borderRadius: theme.radius }]}
      >
        <Text style={styles.heroSmall}>
          {tier === "littles" ? "Your magic tree" : "Future You's Vault"}
        </Text>

        {tier === "littles" ? (
          <LittlesTree years={years} maxYears={maxYears} />
        ) : (
          <>
            <Text style={styles.heroValue}>
              ${Math.round(projected).toLocaleString()}
            </Text>
            <Text style={styles.heroSub}>
              at age {profile.age + years} · in {years} {years === 1 ? "year" : "years"}
            </Text>
          </>
        )}

        {tier !== "littles" && (
          <View style={styles.heroBreakdown}>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroBkLabel}>You put in</Text>
              <Text style={styles.heroBkValue}>
                ${Math.round(contributed).toLocaleString()}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroBkLabel}>Growth gave you</Text>
              <Text style={[styles.heroBkValue, { color: "#7CF5C5" }]}>
                +${Math.round(interest).toLocaleString()}
              </Text>
            </View>
          </View>
        )}
      </LinearGradient>

      <Card>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Text style={[styles.cardTitle, { color: theme.text }]}>
            {tier === "littles" ? "Time machine" : "How many years from now?"}
          </Text>
          <Text style={{ color: theme.accent, fontWeight: "700", fontSize: 16 }}>
            {years}y
          </Text>
        </View>

        <View style={{ marginTop: 14 }}>
          <View style={styles.tickRow}>
            {yearTicks(maxYears).map((t) => {
              const active = years === t;
              return (
                <Pressable
                  key={t}
                  onPress={() => setYears(t)}
                  style={[
                    styles.tick,
                    {
                      backgroundColor: active ? theme.accent : theme.surfaceAlt,
                      borderRadius: theme.buttonRadius,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: active ? "white" : theme.textMuted,
                      fontWeight: "700",
                      fontSize: 13,
                    }}
                  >
                    {t}y
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <Text style={{ color: theme.textMuted, marginTop: 14, fontSize: 13, lineHeight: 19 }}>
          {sliderExplain(tier, years, profile.age)}
        </Text>
      </Card>

      <Card>
        <Text style={[styles.cardTitle, { color: theme.text, marginBottom: 8 }]}>
          {profile.growthDream.emoji} Future You's dream
        </Text>
        <Text style={{ color: theme.text, fontSize: 18, fontWeight: "700" }}>
          {profile.growthDream.name}
        </Text>
        <Text style={{ color: theme.textMuted, marginTop: 4 }}>
          at age {profile.growthDream.targetAge}
        </Text>
      </Card>

      <Card>
        <Text style={[styles.cardTitle, { color: theme.text, marginBottom: 10 }]}>
          What you're not seeing
        </Text>
        <Pressable
          onPress={() => setRevealBalance((s) => !s)}
          style={[
            styles.peekRow,
            {
              backgroundColor: theme.surfaceAlt,
              borderRadius: theme.buttonRadius,
            },
          ]}
        >
          <Text style={{ color: theme.text, fontSize: 14, fontWeight: "600", flex: 1 }}>
            {revealBalance
              ? `Today's Vault: $${profile.growthBalance.toLocaleString()}`
              : "Today's Vault is hidden on purpose"}
          </Text>
          <Text style={{ color: theme.accent, fontWeight: "700" }}>
            {revealBalance ? "Hide" : "Peek"}
          </Text>
        </Pressable>
        <Text style={{ color: theme.textMuted, fontSize: 12, marginTop: 10, lineHeight: 18 }}>
          {hideExplain(tier)}
        </Text>
      </Card>

      {tier !== "littles" && (
        <Card>
          <Text style={[styles.cardTitle, { color: theme.text, marginBottom: 10 }]}>
            Opportunity cost
          </Text>
          <Text style={{ color: theme.textMuted, fontSize: 13, marginBottom: 12 }}>
            What today's spend turns into if you let it grow instead.
          </Text>
          {opportunityExamples(tier).map((ex, i) => {
            const fv = opportunityCostAt(ex.amount, years, profile.growthApy);
            return (
              <View
                key={i}
                style={[
                  styles.oppRow,
                  i > 0 && { borderTopWidth: 1, borderTopColor: theme.border },
                ]}
              >
                <Text style={{ fontSize: 22 }}>{ex.emoji}</Text>
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={{ color: theme.text, fontWeight: "600" }}>
                    {ex.label}
                  </Text>
                  <Text style={{ color: theme.textMuted, fontSize: 12 }}>
                    ${ex.amount} today
                  </Text>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <Text style={{ color: theme.accent, fontWeight: "800", fontSize: 16 }}>
                    ${Math.round(fv).toLocaleString()}
                  </Text>
                  <Text style={{ color: theme.textMuted, fontSize: 11 }}>
                    in {years}y
                  </Text>
                </View>
              </View>
            );
          })}
        </Card>
      )}

      <Card>
        <Text style={[styles.cardTitle, { color: theme.text, marginBottom: 8 }]}>
          How the Vault works
        </Text>
        <View style={{ gap: 10 }}>
          <Bullet>
            {Math.round(profile.allocation.growth * 100)}% of every dollar you earn flows here
            automatically.
          </Bullet>
          <Bullet>
            It grows by about {Math.round(profile.growthApy * 100)}% per year
            {tier === "teens" ? " (like an S&P 500 index fund)" : ""}.
          </Bullet>
          <Bullet>
            You can peek, but the goal is to forget it's there.
          </Bullet>
        </View>
      </Card>
    </ScrollView>
  );
}

function LittlesTree({ years, maxYears }: { years: number; maxYears: number }) {
  // Tree size grows with time, no numbers
  const size = 60 + (years / maxYears) * 90;
  const tier = years <= 1 ? 1 : years <= 2 ? 2 : years <= 3 ? 3 : 4;
  const emoji = tier === 1 ? "🌱" : tier === 2 ? "🌿" : tier === 3 ? "🪴" : "🌳";
  const word = tier === 1 ? "sprouting" : tier === 2 ? "growing" : tier === 3 ? "strong" : "HUGE";

  return (
    <View style={{ alignItems: "center", paddingVertical: 18 }}>
      <Text style={{ fontSize: size }}>{emoji}</Text>
      <Text style={{ color: "white", fontSize: 22, fontWeight: "800", marginTop: 8 }}>
        {word.toUpperCase()}
      </Text>
      <Text style={{ color: "rgba(255,255,255,0.7)", fontSize: 13, marginTop: 4 }}>
        in {years} {years === 1 ? "year" : "years"}
      </Text>
    </View>
  );
}

function Bullet({ children }: { children: React.ReactNode }) {
  const { theme } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
      <View
        style={{
          width: 6,
          height: 6,
          borderRadius: 3,
          backgroundColor: theme.accent,
          marginTop: 7,
        }}
      />
      <Text style={{ color: theme.text, flex: 1, fontSize: 13, lineHeight: 19 }}>
        {children}
      </Text>
    </View>
  );
}

function yearTicks(max: number): number[] {
  if (max <= 5) return [1, 2, 3, 4, 5];
  if (max <= 20) return [1, 3, 5, 10, 15, 20];
  return [1, 5, 10, 20, 30, 40];
}

function vaultIntro(tier: string) {
  if (tier === "littles") return "The Vault is your magic money tree. Watch it grow!";
  if (tier === "tweens")
    return "Hidden money that quietly turns into bigger money. Move the slider to time-travel.";
  return "S&P 500–style growth. Untouched compounding. Move the slider to see Future You's balance.";
}

function sliderExplain(tier: string, years: number, age: number) {
  if (tier === "littles") {
    if (years <= 1) return "After 1 year of waiting, your tree gets stronger.";
    if (years <= 3) return "Wait a few years and it grows even bigger.";
    return "Wait longer = MUCH bigger tree. That's the magic.";
  }
  if (tier === "tweens") {
    return `That's you at age ${age + years}. Each year you don't touch it, it adds more than the year before. That's compounding.`;
  }
  return `Future You at age ${age + years}. Note: the gap between "what you put in" and "what it became" widens fast after year 15. That's compounding doing the work.`;
}

function hideExplain(tier: string) {
  if (tier === "littles")
    return "If you see the number, you might want to spend it. We keep it hidden so it can grow.";
  if (tier === "tweens")
    return "Out of sight, out of temptation. Tap Peek if you really need to — but the projection is what matters.";
  return "Behavioral research: if you see a balance, you spend a balance. Default-hidden so compounding can do its quiet thing.";
}

function opportunityExamples(tier: string): { emoji: string; label: string; amount: number }[] {
  if (tier === "tweens") {
    return [
      { emoji: "🍔", label: "Fast food lunch", amount: 12 },
      { emoji: "🎮", label: "Game skin pack", amount: 25 },
      { emoji: "👕", label: "Cool hoodie", amount: 60 },
    ];
  }
  return [
    { emoji: "🥤", label: "Daily energy drink", amount: 5 },
    { emoji: "👟", label: "Sneaker drop", amount: 180 },
    { emoji: "📱", label: "Phone upgrade", amount: 800 },
  ];
}

const styles = StyleSheet.create({
  title: { fontSize: 26 },
  vaultHero: {
    padding: 22,
    overflow: "hidden",
  },
  heroSmall: { color: "rgba(255,255,255,0.7)", fontSize: 12 },
  heroValue: { color: "#7CF5C5", fontSize: 44, fontWeight: "800", marginTop: 4 },
  heroSub: { color: "rgba(255,255,255,0.7)", fontSize: 13, marginTop: 4 },
  heroBreakdown: {
    flexDirection: "row",
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.15)",
  },
  heroBkLabel: { color: "rgba(255,255,255,0.7)", fontSize: 11 },
  heroBkValue: { color: "white", fontSize: 16, fontWeight: "700", marginTop: 2 },
  cardTitle: { fontSize: 16, fontWeight: "700" },
  tickRow: { flexDirection: "row", gap: 6, flexWrap: "wrap" },
  tick: {
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  peekRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
  },
  oppRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
  },
});
