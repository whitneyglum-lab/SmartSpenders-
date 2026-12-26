import React from "react";
import { View } from "react-native";
import { useStore } from "../state/AppState";
import { useTheme } from "../theme/ThemeContext";
import { Txt } from "../ui/Txt";

/** Only when this device can't reach the rest of the family. Nothing to do about it, but good to know. */
export function SyncNote() {
  const t = useTheme();
  const { link, offline, waiting } = useStore();
  if (!link || !offline) return null;
  return (
    <View accessibilityLiveRegion="polite" style={{ backgroundColor: t.surfaceAlt, paddingHorizontal: 20, paddingVertical: 8 }}>
      <Txt size="small" tone="muted" center>
        {waiting ? "No connection. What you did is saved here and will send itself." : "No connection. This is how things were last time."}
      </Txt>
    </View>
  );
}
