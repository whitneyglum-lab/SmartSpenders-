import React, { createContext, useContext, useMemo, useState } from "react";
import { AgeTierId, TIERS, Theme } from "./tiers";

type ThemeContextValue = {
  tier: AgeTierId;
  theme: Theme;
  setTier: (id: AgeTierId) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({
  initial = "tweens",
  children,
}: {
  initial?: AgeTierId;
  children: React.ReactNode;
}) {
  const [tier, setTier] = useState<AgeTierId>(initial);
  const value = useMemo(
    () => ({ tier, theme: TIERS[tier], setTier }),
    [tier]
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}
