import { StatusBar } from "expo-status-bar";
import React, { useEffect } from "react";
import { Platform } from "react-native";
import { useTheme } from "../theme/ThemeContext";

/** Matches the phone's status bar, or the browser's edges, to the theme. */
export function Bars() {
  const t = useTheme();
  useEffect(() => {
    if (Platform.OS !== "web") return;
    document.body.style.backgroundColor = t.background;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", t.background);
  }, [t.background]);
  return <StatusBar style={t.dark ? "light" : "dark"} />;
}
