import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

/** A small physical nudge on phones. Does nothing on the web. */
export function buzz(kind: "tap" | "yes" | "no") {
  if (Platform.OS === "web") return;
  const { ImpactFeedbackStyle, NotificationFeedbackType } = Haptics;
  const done =
    kind === "tap"
      ? Haptics.impactAsync(ImpactFeedbackStyle.Light)
      : Haptics.notificationAsync(kind === "yes" ? NotificationFeedbackType.Success : NotificationFeedbackType.Warning);
  done.catch(() => {});
}
