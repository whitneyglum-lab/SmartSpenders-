import React from "react";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTask } from "../account/useTask";
import { useStore } from "../state/AppState";
import { useTheme } from "../theme/ThemeContext";
import { Button } from "../ui/Button";
import { Page } from "../ui/Page";
import { ToastHost } from "../ui/ToastHost";
import { Txt } from "../ui/Txt";

/** This device is connected to a family but doesn't have a copy it can read. Rare: the server has a good one. */
export function Waiting() {
  const t = useTheme();
  const { account, offline } = useStore();
  const { busy, run } = useTask();
  return (
    <View style={{ flex: 1, backgroundColor: t.background }}>
      <SafeAreaView style={{ flex: 1 }}>
        <Page title="Getting your family">
          <Txt tone="muted">{offline ? "There's no connection right now. This will carry on by itself when it's back." : "One moment."}</Txt>
          {offline && <Button kind="quiet" label="Start over on this device" disabled={busy} onPress={() => run(account!.signOut)} />}
        </Page>
      </SafeAreaView>
      <ToastHost />
    </View>
  );
}
