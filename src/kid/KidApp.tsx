import React, { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { AVATARS } from "../content/kid";
import type { GoalInput } from "../domain/goals";
import { dueReflections, tierFor } from "../domain/selectors";
import { ageNow } from "../domain/time";
import type { Kid } from "../domain/types";
import { useKid } from "../state/AppState";
import type { SkinId } from "../theme/skins";
import { ThemeProvider, useTheme } from "../theme/ThemeContext";
import { buildTheme } from "../theme/tiers";
import { Bars } from "../ui/Bars";
import { Button } from "../ui/Button";
import { EmojiPicker } from "../ui/Field";
import { Icon, type IconName } from "../ui/Icon";
import { Sheet } from "../ui/Sheet";
import { ToastHost } from "../ui/ToastHost";
import { Txt } from "../ui/Txt";
import { Earn } from "./Earn";
import { GiveSheet } from "./Give";
import { GoalSheet, Goals, NewGoalSheet } from "./Goals";
import { Home } from "./Home";
import { LookBack } from "./LookBack";
import { Setup, SkinPicker } from "./Setup";
import { SpendCheckSheet, type SpendCheckStart } from "./SpendCheck";
import { Vault } from "./Vault";

type TabId = "home" | "goals" | "earn" | "look" | "vault";

const TABS: { id: TabId; label: string; icon: IconName }[] = [
  { id: "home", label: "Home", icon: "home" },
  { id: "goals", label: "Goals", icon: "target" },
  { id: "earn", label: "Earn", icon: "bolt" },
  { id: "look", label: "Look back", icon: "mirror" },
  { id: "vault", label: "Vault", icon: "lock" },
];

/** What any kid screen can open. */
export type KidNav = {
  go: (tab: TabId) => void;
  openGoal: (id: string) => void;
  newGoal: (draft?: Partial<GoalInput>) => void;
  spendCheck: (start: SpendCheckStart) => void;
  give: () => void;
};

export function KidApp({ onSwitch }: { onSwitch: () => void }) {
  const { kid, now } = useKid();
  const tier = tierFor(ageNow(kid, now));
  const theme = useMemo(() => buildTheme(tier, kid.skin), [tier, kid.skin]);
  return (
    <ThemeProvider theme={theme}>
      <Bars />
      <View style={{ flex: 1, backgroundColor: theme.background }}>
        <SafeAreaView style={{ flex: 1 }} edges={["top", "left", "right"]}>
          {kid.onboarded ? <Tabs onSwitch={onSwitch} /> : <Setup />}
        </SafeAreaView>
        <ToastHost />
      </View>
    </ThemeProvider>
  );
}

function Tabs({ onSwitch }: { onSwitch: () => void }) {
  const { kid, now } = useKid();
  const [tab, setTab] = useState<TabId>("home");
  const [goalId, setGoalId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Partial<GoalInput> | null>(null);
  const [check, setCheck] = useState<SpendCheckStart | null>(null);
  const [giving, setGiving] = useState(false);
  const nav: KidNav = useMemo(
    () => ({ go: setTab, openGoal: setGoalId, newGoal: (d = {}) => setDraft(d), spendCheck: setCheck, give: () => setGiving(true) }),
    []
  );
  const badges: Partial<Record<TabId, number>> = { look: dueReflections(kid, now).length };
  return (
    <>
      <Header onSwitch={onSwitch} />
      <View style={{ flex: 1 }}>
        {tab === "home" && <Home nav={nav} covered={!!goalId || !!draft || !!check || giving} />}
        {tab === "goals" && <Goals nav={nav} />}
        {tab === "earn" && <Earn />}
        {tab === "look" && <LookBack nav={nav} />}
        {tab === "vault" && <Vault />}
      </View>
      <TabBar current={tab} badges={badges} onChange={setTab} />
      <GoalSheet goalId={goalId} onClose={() => setGoalId(null)} />
      <NewGoalSheet draft={draft} onClose={() => setDraft(null)} />
      <SpendCheckSheet start={check} onClose={() => setCheck(null)} onMakeGoal={nav.newGoal} onEarn={() => nav.go("earn")} />
      <GiveSheet open={giving} onClose={() => setGiving(false)} />
    </>
  );
}

function Header({ onSwitch }: { onSwitch: () => void }) {
  const t = useTheme();
  const { kid } = useKid();
  const [look, setLook] = useState(false);
  return (
    <View style={{ alignItems: "center" }}>
      <View style={{ width: "100%", maxWidth: 600, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingVertical: 8 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Change your look" onPress={() => setLook(true)} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <View style={{ width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center", backgroundColor: t.accentSoft, borderWidth: 2, borderColor: t.accent }}>
            <Txt style={{ fontSize: 22, lineHeight: 30 }}>{kid.avatar}</Txt>
          </View>
          <Txt size="heading">{kid.name}</Txt>
        </Pressable>
        <Button small kind="secondary" label="Switch" accessibilityLabel="Switch person" onPress={onSwitch} />
      </View>
      <Sheet open={look} onClose={() => setLook(false)} title="Your look">
        {look && <Look />}
      </Sheet>
    </View>
  );
}

const setLook = (kid: Kid, look: { avatar?: string; skin?: SkinId }): Kid => ({ ...kid, ...look });

function Look() {
  const { kid, now, act } = useKid();
  return (
    <>
      <EmojiPicker label="You" options={AVATARS[tierFor(ageNow(kid, now))]} value={kid.avatar} onChange={(avatar) => act(setLook, { avatar })} />
      <SkinPicker value={kid.skin} onChange={(skin) => act(setLook, { skin })} />
    </>
  );
}

function TabBar({ current, badges, onChange }: { current: TabId; badges: Partial<Record<TabId, number>>; onChange: (t: TabId) => void }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ backgroundColor: t.surface, borderTopWidth: 1, borderTopColor: t.border, alignItems: "center", paddingBottom: Math.max(insets.bottom, 8) }}>
      <View accessibilityRole="tablist" style={{ width: "100%", maxWidth: 600, flexDirection: "row", paddingTop: 6 }}>
        {TABS.map((tab) => {
          const on = tab.id === current;
          const count = badges[tab.id] ?? 0;
          return (
            <Pressable
              key={tab.id}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              aria-selected={on}
              accessibilityLabel={count ? `${tab.label}, ${count} waiting` : tab.label}
              onPress={() => onChange(tab.id)}
              style={{ flex: 1, alignItems: "center", gap: 2, minHeight: 48, justifyContent: "center" }}
            >
              <View>
                <Icon name={tab.icon} color={on ? t.accentText : t.textMuted} strokeWidth={on ? 2.5 : 2} />
                {count > 0 && <View style={{ position: "absolute", top: -2, right: -5, width: 10, height: 10, borderRadius: 5, backgroundColor: t.warning, borderWidth: 2, borderColor: t.surface }} />}
              </View>
              <Txt bold={on} tone={on ? "accent" : "muted"} style={{ fontSize: 12, lineHeight: 16 }} numberOfLines={1}>
                {tab.label}
              </Txt>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
