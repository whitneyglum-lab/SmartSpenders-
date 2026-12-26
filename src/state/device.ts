import { Platform } from "react-native";

/** What to call this device in the family's list, so a lost one is easy to spot. */
export function deviceKind(): string {
  if (Platform.OS === "ios") return Platform.isPad ? "iPad" : "iPhone";
  if (Platform.OS === "android") return "Android";
  const { userAgent, maxTouchPoints } = navigator;
  if (/iPhone/.test(userAgent)) return "iPhone";
  // An iPad's browser says it's a Mac, but no Mac has a touch screen.
  if (/iPad/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)) return "iPad";
  if (/Android/.test(userAgent)) return "Android";
  if (/CrOS/.test(userAgent)) return "Chromebook";
  return "Computer";
}
