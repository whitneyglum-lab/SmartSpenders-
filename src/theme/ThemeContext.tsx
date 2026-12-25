import React, { createContext, useContext } from "react";
import { grownupTheme, type Theme } from "./tiers";

const ThemeContext = createContext<Theme>(grownupTheme);

export function ThemeProvider({ theme, children }: { theme: Theme; children: React.ReactNode }) {
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);

/** Picks the wording for a kid's age. */
export function byTier<T>(theme: Theme, options: { littles: T; tweens: T; teens: T }): T {
  return options[theme.tier === "grownup" ? "teens" : theme.tier];
}
