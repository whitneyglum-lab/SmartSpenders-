import React, { useState } from "react";
import { StatusBar } from "expo-status-bar";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

import { ThemeProvider, useTheme } from "./src/theme/ThemeContext";
import { TierSwitcher } from "./src/components/TierSwitcher";
import { TabBar, TabId } from "./src/components/TabBar";
import { HomeScreen } from "./src/screens/HomeScreen";
import { GoalsScreen } from "./src/screens/GoalsScreen";
import { EarnScreen } from "./src/screens/EarnScreen";
import { VaultScreen } from "./src/screens/VaultScreen";
import { ParentScreen } from "./src/screens/ParentScreen";
import { OnboardingScreen } from "./src/screens/OnboardingScreen";

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider initial="tweens">
        <Shell />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function Shell() {
  const { theme } = useTheme();
  const [tab, setTab] = useState<TabId>("home");
  const [onboarded, setOnboarded] = useState(false);

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <StatusBar style={theme.id === "teens" ? "light" : "dark"} />
      <SafeAreaView style={{ flex: 1 }} edges={["top"]}>
        <View style={styles.header}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Text style={styles.logoEmoji}>{theme.emoji}</Text>
            <Text
              style={[
                styles.logoText,
                { color: theme.text, fontWeight: theme.fontWeightHeading },
              ]}
            >
              SmartSpenders
            </Text>
          </View>
          {onboarded ? (
            <Pressable onPress={() => setOnboarded(false)}>
              <Text style={{ color: theme.textMuted, fontSize: 12 }}>
                {theme.ageRange} · Replay intro
              </Text>
            </Pressable>
          ) : (
            <Text style={{ color: theme.textMuted, fontSize: 12 }}>
              {theme.ageRange}
            </Text>
          )}
        </View>

        <View style={{ paddingHorizontal: 20, paddingBottom: 8 }}>
          <TierSwitcher />
        </View>

        {!onboarded ? (
          <View style={{ flex: 1 }}>
            <OnboardingScreen onDone={() => setOnboarded(true)} />
          </View>
        ) : (
          <>
            <View style={{ flex: 1 }}>
              {tab === "home" && (
                <HomeScreen onOpenVault={() => setTab("vault")} />
              )}
              {tab === "goals" && <GoalsScreen />}
              {tab === "earn" && <EarnScreen />}
              {tab === "vault" && <VaultScreen />}
              {tab === "parent" && <ParentScreen />}
            </View>

            <TabBar current={tab} onChange={setTab} />
          </>
        )}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  logoEmoji: { fontSize: 22 },
  logoText: { fontSize: 18 },
});
