import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { SyncNote } from "../account/SyncNote";
import { cancelPinReset, requestPinReset } from "../domain/family";
import { inbox, tierFor } from "../domain/selectors";
import { ageNow } from "../domain/time";
import { PinPad } from "../parent/PinPad";
import { useFamily, useStore } from "../state/AppState";
import { useTheme } from "../theme/ThemeContext";
import { buildTheme } from "../theme/tiers";
import { Bars } from "../ui/Bars";
import { Button } from "../ui/Button";
import { Card, Pill, Row } from "../ui/Card";
import { Page } from "../ui/Page";
import { Sheet } from "../ui/Sheet";
import { ToastHost } from "../ui/ToastHost";
import { Txt } from "../ui/Txt";
import { SaveWarning } from "./Welcome";

/** "Who's here?" Each kid's card already wears their colors. */
export function People({ onKid, onParent }: { onKid: (id: string) => void; onParent: () => void }) {
  const t = useTheme();
  const family = useFamily();
  const { now, change, replace, say, cannotSave, link } = useStore();
  const [asking, setAsking] = useState(false);
  const [forgot, setForgot] = useState(false);
  const waiting = family.kids.reduce((n, k) => n + inbox(k).length, 0);

  const close = () => {
    setAsking(false);
    setForgot(false);
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.background }}>
      <Bars />
      <SafeAreaView style={{ flex: 1 }}>
        <SyncNote />
        <Page title="Who's here?">
          {cannotSave && <SaveWarning />}
          {family.pinResetAt && (
            <Card>
              <Txt>
                Someone asked to reset the grown-up PIN. It clears {new Date(family.pinResetAt).toLocaleString(undefined, { weekday: "long", hour: "numeric", minute: "2-digit" })}. Entering the PIN before then cancels it.
              </Txt>
            </Card>
          )}
          {family.kids.map((k) => {
            const theme = buildTheme(tierFor(ageNow(k, now)), k.skin);
            return (
              <Pressable
                key={k.id}
                accessibilityRole="button"
                accessibilityLabel={k.name}
                onPress={() => onKid(k.id)}
                style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 16, padding: 18, borderRadius: 24, backgroundColor: theme.background, borderWidth: 2, borderColor: theme.accent, opacity: pressed ? 0.85 : 1 })}
              >
                <View style={{ width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center", backgroundColor: theme.accentSoft }}>
                  <Txt style={{ fontSize: 34, lineHeight: 44 }}>{k.avatar}</Txt>
                </View>
                <View style={{ flex: 1 }}>
                  <Txt style={{ fontFamily: theme.fonts.display, fontSize: 24, lineHeight: 30, color: theme.text }}>{k.name}</Txt>
                  <Txt style={{ fontFamily: theme.fonts.body, color: theme.textMuted }}>{k.onboarded ? theme.tagline : "Tap to get started"}</Txt>
                </View>
              </Pressable>
            );
          })}
          {link?.role === "kid" ? (
            <Txt tone="muted" center>
              Grown-ups approve things from their own phone.
            </Txt>
          ) : (
            <Card onPress={() => (family.pin && !link?.mine ? setAsking(true) : onParent())} label="Grown-ups">
              <Row gap={16}>
                <View style={{ flex: 1 }}>
                  <Txt size="heading">Grown-ups</Txt>
                  <Txt tone="muted">Approvals, chores and settings</Txt>
                </View>
                {waiting > 0 && <Pill label={`${waiting} waiting`} tone="accent" />}
              </Row>
            </Card>
          )}
          {family.sample && (
            <View style={{ gap: 10, marginTop: 8 }}>
              <Txt tone="muted" center>
                This is a sample family. Try anything, nothing here is real.
              </Txt>
              <Button label="Set up our own family" onPress={() => replace(null)} />
            </View>
          )}
        </Page>
      </SafeAreaView>
      <Sheet open={asking} onClose={close} title={forgot ? "Forgot the PIN?" : "Grown-ups"}>
        {asking && !forgot && (
          <>
            <PinPad
              title="Enter your PIN"
              onDone={(pin) => {
                if (pin !== family.pin) return false;
                if (family.pinResetAt) change(cancelPinReset, {});
                close();
                onParent();
              }}
            />
            <Button kind="quiet" label="Forgot PIN" onPress={() => setForgot(true)} />
          </>
        )}
        {forgot && (
          <>
            <Txt>We can clear it, but not right away. It takes 24 hours, and a notice stays on the family screen the whole time, so nobody can do it quietly.</Txt>
            <Button
              label="Clear it in 24 hours"
              disabled={!!family.pinResetAt}
              onPress={() => {
                change(requestPinReset, {});
                close();
                say("The PIN clears in 24 hours.");
              }}
            />
            <Button kind="secondary" label="I remember it" onPress={() => setForgot(false)} />
          </>
        )}
      </Sheet>
      <ToastHost />
    </View>
  );
}
