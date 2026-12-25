import React from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useStore } from "../state/AppState";
import { Txt } from "./Txt";

export function ToastHost() {
  const { toast } = useStore();
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="none" accessibilityLiveRegion="polite" style={{ position: "absolute", left: 16, right: 16, top: insets.top + 12, alignItems: "center", zIndex: 10 }}>
      {toast && (
        <View style={{ maxWidth: 460, paddingHorizontal: 18, paddingVertical: 12, borderRadius: 16, backgroundColor: toast.tone === "good" ? "#14211D" : "#7A2A1E", borderWidth: 1, borderColor: "rgba(255,255,255,0.18)" }}>
          <Txt bold center style={{ color: "#FFFFFF" }}>
            {toast.text}
          </Txt>
        </View>
      )}
    </View>
  );
}
