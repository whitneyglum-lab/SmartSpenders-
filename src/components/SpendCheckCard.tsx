import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "../theme/ThemeContext";
import { PROFILES, opportunityCostAt } from "../data/mockData";

type Temptation = {
  emoji: string;
  label: string;
  price: number;
};

const TEMPTATIONS: Record<string, Temptation[]> = {
  littles: [
    { emoji: "🍭", label: "Candy at checkout", price: 3 },
    { emoji: "🧸", label: "Mystery blind bag", price: 6 },
    { emoji: "🦄", label: "Plushie at the store", price: 12 },
    { emoji: "🎨", label: "Sticker pack", price: 5 },
  ],
  tweens: [
    { emoji: "🍔", label: "Fast food run", price: 12 },
    { emoji: "🎮", label: "Game skin pack", price: 25 },
    { emoji: "🎬", label: "Movie + snacks", price: 30 },
    { emoji: "👕", label: "Cool hoodie", price: 60 },
  ],
  teens: [
    { emoji: "🥤", label: "Energy drink habit", price: 5 },
    { emoji: "🍕", label: "DoorDash dinner", price: 28 },
    { emoji: "👟", label: "Sneaker drop", price: 180 },
    { emoji: "📱", label: "Phone upgrade", price: 800 },
  ],
};

export function SpendCheckCard({
  embedded = false,
}: {
  embedded?: boolean;
}) {
  const { theme, tier } = useTheme();
  const profile = PROFILES[tier];
  const [picked, setPicked] = useState<Temptation | null>(null);
  const [decision, setDecision] = useState<null | "skip" | "buy">(null);

  const items = TEMPTATIONS[tier];

  function pick(t: Temptation) {
    setPicked(t);
    setDecision(null);
  }
  function close() {
    setPicked(null);
    setDecision(null);
  }

  return (
    <>
      <View
        style={[
          styles.cardWrap,
          {
            backgroundColor: theme.surface,
            borderColor: theme.border,
            borderRadius: theme.radius,
          },
          embedded && { padding: 16 },
        ]}
      >
        <Text style={[styles.title, { color: theme.text }]}>
          {checkTitle(tier)}
        </Text>
        <Text style={{ color: theme.textMuted, fontSize: 13, marginTop: 4 }}>
          {checkSub(tier)}
        </Text>
        <View style={styles.grid}>
          {items.map((t) => (
            <Pressable
              key={t.label}
              onPress={() => pick(t)}
              style={[
                styles.gridCell,
                {
                  backgroundColor: theme.surfaceAlt,
                  borderRadius: theme.radius,
                },
              ]}
            >
              <Text style={{ fontSize: 28 }}>{t.emoji}</Text>
              <Text
                style={{
                  color: theme.text,
                  fontSize: 12,
                  fontWeight: "700",
                  marginTop: 6,
                  textAlign: "center",
                }}
                numberOfLines={2}
              >
                {t.label}
              </Text>
              <Text
                style={{
                  color: theme.textMuted,
                  fontSize: 11,
                  marginTop: 2,
                }}
              >
                ${t.price}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {picked && (
        <SpendCheckOverlay
          item={picked}
          decision={decision}
          onDecide={setDecision}
          onClose={close}
        />
      )}
    </>
  );
}

function SpendCheckOverlay({
  item,
  decision,
  onDecide,
  onClose,
}: {
  item: Temptation;
  decision: null | "skip" | "buy";
  onDecide: (d: "skip" | "buy") => void;
  onClose: () => void;
}) {
  const { theme, tier } = useTheme();
  const profile = PROFILES[tier];
  const topGoal = profile.goals[0];
  const weeksDelayed = Math.ceil(item.price / Math.max(1, topGoal.weeklyContribution));
  const yearsToDream = Math.max(1, profile.growthDream.targetAge - profile.age);
  const fvAtDream = opportunityCostAt(item.price, yearsToDream, profile.growthApy);
  const fvAt65 = opportunityCostAt(item.price, Math.max(1, 65 - profile.age), profile.growthApy);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="auto">
      <Pressable
        onPress={onClose}
        style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(14,17,22,0.7)" }]}
      />
      <View style={styles.sheetWrap}>
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: theme.background,
              borderTopLeftRadius: theme.radius + 8,
              borderTopRightRadius: theme.radius + 8,
              borderColor: theme.border,
            },
          ]}
        >
          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.sheetHandle} />

            <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
              <Text style={{ fontSize: 48 }}>{item.emoji}</Text>
              <View style={{ flex: 1 }}>
                <Text style={[styles.sheetTitle, { color: theme.text }]}>
                  {item.label}
                </Text>
                <Text style={{ color: theme.textMuted, fontSize: 14, marginTop: 2 }}>
                  ${item.price} today
                </Text>
              </View>
            </View>

            {decision === null && (
              <>
                <View style={{ marginTop: 24, gap: 14 }}>
                  <CostRow
                    icon="🎯"
                    label={`Delays "${topGoal.title}"`}
                    value={`+${weeksDelayed} ${weeksDelayed === 1 ? "week" : "weeks"}`}
                    tone="warn"
                  />
                  <CostRow
                    icon={profile.growthDream.emoji}
                    label={`At age ${profile.growthDream.targetAge}, this could be`}
                    value={`$${Math.round(fvAtDream).toLocaleString()}`}
                    tone="accent"
                  />
                  {tier !== "littles" && (
                    <CostRow
                      icon="📈"
                      label="At retirement (age 65), this could be"
                      value={`$${Math.round(fvAt65).toLocaleString()}`}
                      tone="accent"
                    />
                  )}
                </View>

                <View style={{ marginTop: 24, gap: 10 }}>
                  <Pressable
                    onPress={() => onDecide("skip")}
                    style={[
                      styles.primaryBtn,
                      {
                        backgroundColor: theme.accent,
                        borderRadius: theme.buttonRadius,
                      },
                    ]}
                  >
                    <Text style={styles.primaryText}>
                      I'll skip it — save the ${item.price}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => onDecide("buy")}
                    style={[
                      styles.secondaryBtn,
                      {
                        borderColor: theme.border,
                        borderRadius: theme.buttonRadius,
                      },
                    ]}
                  >
                    <Text style={{ color: theme.textMuted, fontWeight: "600" }}>
                      Buy it anyway
                    </Text>
                  </Pressable>
                </View>
              </>
            )}

            {decision === "skip" && (
              <View style={{ marginTop: 24, gap: 14 }}>
                <LinearGradient
                  colors={theme.accentGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[
                    styles.celebrate,
                    { borderRadius: theme.radius },
                  ]}
                >
                  <Text style={styles.celebrateEmoji}>🎉</Text>
                  <Text style={styles.celebrateBig}>Nice move.</Text>
                  <Text style={styles.celebrateSub}>
                    +${item.price} stays with you. Future You says thanks.
                  </Text>
                </LinearGradient>
                <Text
                  style={{
                    color: theme.text,
                    fontSize: 14,
                    lineHeight: 21,
                    textAlign: "center",
                  }}
                >
                  Try this again next time you're tempted. The Vault doesn't care
                  what you skipped — only that you did.
                </Text>
                <Pressable
                  onPress={onClose}
                  style={[
                    styles.primaryBtn,
                    {
                      backgroundColor: theme.accent,
                      borderRadius: theme.buttonRadius,
                    },
                  ]}
                >
                  <Text style={styles.primaryText}>Done</Text>
                </Pressable>
              </View>
            )}

            {decision === "buy" && (
              <View style={{ marginTop: 24, gap: 14 }}>
                <View
                  style={[
                    styles.softBox,
                    {
                      backgroundColor: theme.surfaceAlt,
                      borderRadius: theme.radius,
                    },
                  ]}
                >
                  <Text style={{ color: theme.text, fontSize: 15, lineHeight: 22 }}>
                    Cool — you bought it on purpose, with eyes open. That's the
                    whole point of Spend money.
                  </Text>
                  <Text
                    style={{
                      color: theme.textMuted,
                      fontSize: 13,
                      marginTop: 10,
                      lineHeight: 19,
                    }}
                  >
                    Come back here next time you're tempted. The check itself
                    builds the muscle — not the answer.
                  </Text>
                </View>
                <Pressable
                  onPress={onClose}
                  style={[
                    styles.primaryBtn,
                    {
                      backgroundColor: theme.accent,
                      borderRadius: theme.buttonRadius,
                    },
                  ]}
                >
                  <Text style={styles.primaryText}>Done</Text>
                </Pressable>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </View>
  );
}

function CostRow({
  icon,
  label,
  value,
  tone,
}: {
  icon: string;
  label: string;
  value: string;
  tone: "warn" | "accent";
}) {
  const { theme } = useTheme();
  return (
    <View
      style={[
        styles.costRow,
        {
          backgroundColor: theme.surfaceAlt,
          borderRadius: theme.radius,
        },
      ]}
    >
      <Text style={{ fontSize: 22 }}>{icon}</Text>
      <Text
        style={{
          color: theme.text,
          fontSize: 14,
          flex: 1,
          marginLeft: 10,
        }}
      >
        {label}
      </Text>
      <Text
        style={{
          color: tone === "warn" ? theme.warning : theme.accent,
          fontSize: 16,
          fontWeight: "800",
        }}
      >
        {value}
      </Text>
    </View>
  );
}

function checkTitle(tier: string) {
  if (tier === "littles") return "Thinking of buying?";
  if (tier === "tweens") return "Quick spend check";
  return "Pause + check";
}
function checkSub(tier: string) {
  if (tier === "littles") return "Tap a thing. See what it really costs.";
  if (tier === "tweens") return "Tap any temptation to see what skipping it would be worth.";
  return "30 seconds of pause = different decisions. Tap one.";
}

const styles = StyleSheet.create({
  cardWrap: {
    padding: 16,
    borderWidth: 1,
  },
  title: { fontSize: 16, fontWeight: "700" },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 14,
  },
  gridCell: {
    flexBasis: "47%",
    flexGrow: 1,
    padding: 14,
    alignItems: "center",
    minHeight: 100,
  },
  sheetWrap: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    top: 0,
    justifyContent: "flex-end",
  },
  sheet: {
    paddingHorizontal: 22,
    paddingTop: 10,
    paddingBottom: 32,
    borderWidth: 1,
    maxHeight: "92%",
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(120,120,140,0.4)",
    alignSelf: "center",
    marginBottom: 18,
  },
  sheetTitle: { fontSize: 22, fontWeight: "800" },
  costRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
  },
  primaryBtn: {
    paddingVertical: 14,
    alignItems: "center",
  },
  primaryText: { color: "white", fontWeight: "700", fontSize: 15 },
  secondaryBtn: {
    paddingVertical: 14,
    alignItems: "center",
    borderWidth: 1,
  },
  celebrate: {
    padding: 24,
    alignItems: "center",
  },
  celebrateEmoji: { fontSize: 48 },
  celebrateBig: {
    color: "white",
    fontSize: 26,
    fontWeight: "800",
    marginTop: 8,
  },
  celebrateSub: {
    color: "rgba(255,255,255,0.9)",
    fontSize: 14,
    marginTop: 6,
    textAlign: "center",
  },
  softBox: {
    padding: 18,
  },
});
