import { LinearGradient } from "expo-linear-gradient";
import React, { useState } from "react";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { SignIn } from "../account/SignIn";
import { newFamily, sampleFamily } from "../domain/family";
import { newKid } from "../domain/kid";
import { KidForm } from "../parent/KidForm";
import { NewPin } from "../parent/PinPad";
import { Restore } from "../parent/Restore";
import { makeCtx, useStore } from "../state/AppState";
import { useTheme } from "../theme/ThemeContext";
import { Button, IconButton } from "../ui/Button";
import { Card, Row } from "../ui/Card";
import { Field } from "../ui/Field";
import { GoalArt } from "../ui/GoalArt";
import { Jar } from "../ui/Jar";
import { Page } from "../ui/Page";
import { Sheet } from "../ui/Sheet";
import { ToastHost } from "../ui/ToastHost";
import { Txt } from "../ui/Txt";

export function Welcome() {
  const t = useTheme();
  const { replace, damaged, cannotSave, account } = useStore();
  const [setup, setSetup] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [joining, setJoining] = useState(false);

  if (setup) return <FamilySetup onBack={() => setSetup(false)} />;
  return (
    <View style={{ flex: 1, backgroundColor: t.background }}>
      <SafeAreaView style={{ flex: 1 }}>
        <Page>
          <LinearGradient colors={["#1D5C4D", "#123C46"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 28, paddingTop: 30, paddingHorizontal: 24, overflow: "hidden", gap: 22 }}>
            <View style={{ gap: 10 }}>
              <Txt bold style={{ color: "#CFE9DF" }}>
                SmartSpenders
              </Txt>
              <Txt size="title" style={{ color: "#FFFFFF", fontSize: 34, lineHeight: 39 }}>
                Kids who think before they spend.
              </Txt>
              <Txt style={{ color: "#DDEFE8", fontSize: 16, lineHeight: 24 }}>A family money app for kids of any age, up to 18. They save for real dreams, earn by being useful, and look back at what was worth it.</Txt>
            </View>
            <Row gap={0} style={{ justifyContent: "space-between", alignItems: "flex-end", marginBottom: -6 }}>
              <Jar level={0.75} color="#E9743C" size={98} />
              <GoalArt visual="tree" progress={1} size={112} />
              <Jar level={1} color="#8B74F0" size={98} sealed />
            </Row>
          </LinearGradient>

          {damaged && (
            <Card>
              <Txt>The family saved on this device couldn't be read, so it was set aside instead of being replaced. If you have a backup, restore it below.</Txt>
            </Card>
          )}
          {cannotSave && <SaveWarning />}

          <View style={{ gap: 10 }}>
            <Button label="Set up our family" onPress={() => setSetup(true)} />
            {account && <Button kind="secondary" label="Join our family" onPress={() => setJoining(true)} />}
            <Button kind="secondary" label="Look around with a sample family" onPress={() => replace(sampleFamily(Date.now()))} />
            <Button kind="quiet" label="I have a backup" onPress={() => setRestoring(true)} />
          </View>
          <Txt size="small" tone="muted" center>
            {account ? "No ads, no real bank. Everything stays on this device until you choose to make a family account." : "No account, no ads, no real bank. Everything stays on this device."}
          </Txt>
        </Page>
      </SafeAreaView>
      <Sheet open={restoring} onClose={() => setRestoring(false)} title="Restore a backup">
        {restoring && <Restore onDone={() => setRestoring(false)} />}
      </Sheet>
      <Sheet open={joining} onClose={() => setJoining(false)} title="Join our family">
        {joining && <SignIn onDone={() => setJoining(false)} />}
      </Sheet>
      <ToastHost />
    </View>
  );
}

export function SaveWarning() {
  const t = useTheme();
  return (
    <View style={{ padding: 14, borderRadius: t.radius, backgroundColor: t.warningSoft }}>
      <Txt tone="warning">This device isn't letting the app save, so changes will be lost when you close it. Private browsing or full storage can cause this.</Txt>
    </View>
  );
}

function FamilySetup({ onBack }: { onBack: () => void }) {
  const t = useTheme();
  const { replace } = useStore();
  const [step, setStep] = useState<"you" | "pin" | "kid">("you");
  const [name, setName] = useState("");
  const [pin, setPin] = useState<string | null>(null);
  const back = { you: onBack, pin: () => setStep("you"), kid: () => setStep("pin") }[step];
  const head = {
    you: { title: "First, you", intro: "You'll look after the real money. The app keeps track of whose is whose." },
    pin: { title: "Lock the grown-up side", intro: "Kids get their own space. This keeps approvals and settings with you." },
    kid: { title: "Now, your first kid", intro: "Just the basics. They'll pick their goals and colors themselves." },
  }[step];
  return (
    <View style={{ flex: 1, backgroundColor: t.background }}>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={{ alignItems: "center" }}>
          <View style={{ width: "100%", maxWidth: 600, paddingHorizontal: 10 }}>
            <IconButton icon="back" label="Back" onPress={back} />
          </View>
        </View>
        <View style={{ flex: 1 }}>
          <Page key={step} title={head.title} intro={head.intro}>
            {step === "you" && (
              <>
                <Field label="What do the kids call you?" value={name} onChangeText={setName} placeholder="Mom, Dad, Nana, Sam" autoCapitalize="words" maxLength={24} />
                <Button label="Next" disabled={!name.trim()} onPress={() => setStep("pin")} />
              </>
            )}
            {step === "pin" && (
              <>
                <NewPin
                  onDone={(p) => {
                    setPin(p);
                    setStep("kid");
                  }}
                />
                <Button
                  kind="quiet"
                  label="Skip for now"
                  onPress={() => {
                    setPin(null);
                    setStep("kid");
                  }}
                />
              </>
            )}
            {step === "kid" && (
              <KidForm
                submitLabel="Create our family"
                onSubmit={(input) => {
                  const ctx = makeCtx();
                  replace({ ...newFamily({ parentName: name, pin }, ctx), kids: [newKid(input, ctx)] });
                }}
              />
            )}
          </Page>
        </View>
      </SafeAreaView>
    </View>
  );
}
