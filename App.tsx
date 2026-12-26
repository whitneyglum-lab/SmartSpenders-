import { Figtree_400Regular } from "@expo-google-fonts/figtree/400Regular";
import { Figtree_600SemiBold } from "@expo-google-fonts/figtree/600SemiBold";
import { Figtree_700Bold } from "@expo-google-fonts/figtree/700Bold";
import { Fredoka_600SemiBold } from "@expo-google-fonts/fredoka/600SemiBold";
import { Lexend_400Regular } from "@expo-google-fonts/lexend/400Regular";
import { Lexend_600SemiBold } from "@expo-google-fonts/lexend/600SemiBold";
import { Lexend_700Bold } from "@expo-google-fonts/lexend/700Bold";
import { Sora_600SemiBold } from "@expo-google-fonts/sora/600SemiBold";
import { useFonts } from "expo-font";
import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { keepForOffline } from "./src/entry/offline";
import { People } from "./src/entry/People";
import { Waiting } from "./src/entry/Waiting";
import { Welcome } from "./src/entry/Welcome";
import { KidApp } from "./src/kid/KidApp";
import { ParentApp } from "./src/parent/ParentApp";
import { KidProvider, StoreProvider, useStore } from "./src/state/AppState";
import { ThemeProvider } from "./src/theme/ThemeContext";
import { grownupTheme } from "./src/theme/tiers";

export default function App() {
  const [fontsReady, fontsFailed] = useFonts({
    Figtree_400Regular,
    Figtree_600SemiBold,
    Figtree_700Bold,
    Fredoka_600SemiBold,
    Lexend_400Regular,
    Lexend_600SemiBold,
    Lexend_700Bold,
    Sora_600SemiBold,
  });
  useEffect(() => {
    if (fontsReady) keepForOffline();
  }, [fontsReady]);
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <ThemeProvider theme={grownupTheme}>{fontsReady || fontsFailed ? <Places /> : <Blank />}</ThemeProvider>
      </StoreProvider>
    </SafeAreaProvider>
  );
}

const Blank = () => <View style={{ flex: 1, backgroundColor: grownupTheme.background }} />;

/** Welcome, then "who's here?", then that person's side of the app. */
function Places() {
  const { ready, family, link, remember } = useStore();
  const [place, setPlace] = useState<"people" | "kid" | "parent" | null>(null);

  // Reopening goes straight back to the last kid. Never to the grown-up side, which sits behind the PIN,
  // except on a grown-up's own phone.
  const first = link?.kidId ? "kid" : link?.mine ? "parent" : family?.lastKidId ? "kid" : "people";
  const open = ready && !!family;
  useEffect(() => {
    setPlace((now) => (open ? (now ?? first) : null));
  }, [open, first]);

  if (!ready) return <Blank />;
  if (!family) return link ? <Waiting /> : <Welcome />;

  const only = link?.kidId;
  const kid = family.kids.find((k) => k.id === (only ?? family.lastKidId));
  if (place === null) return <Blank />;
  if (place === "parent") return <ParentApp onLeave={() => setPlace("people")} />;
  if (place === "kid" && kid) {
    return (
      <KidProvider key={kid.id} kid={kid}>
        <KidApp onSwitch={only ? undefined : () => setPlace("people")} />
      </KidProvider>
    );
  }
  return (
    <People
      onParent={() => setPlace("parent")}
      onKid={(id) => {
        remember(id);
        setPlace("kid");
      }}
    />
  );
}
