import { StatusBar } from "expo-status-bar";
import React, { useState } from "react";
import { Platform, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { copyText, shareBackup } from "../entry/files";
import { writeBackup } from "../domain/family";
import { newKid } from "../domain/kid";
import { balances } from "../domain/ledger";
import { fmt } from "../domain/money";
import { closestGoal, goalSaved, inbox } from "../domain/selectors";
import { ageNow } from "../domain/time";
import type { Kid } from "../domain/types";
import { KidProvider, useFamily, useStore } from "../state/AppState";
import { useTheme } from "../theme/ThemeContext";
import { Button } from "../ui/Button";
import { Card, Divider, Line, Pill, Row } from "../ui/Card";
import { Field } from "../ui/Field";
import { Page, Section } from "../ui/Page";
import { ProgressBar } from "../ui/ProgressBar";
import { Confirm, Sheet } from "../ui/Sheet";
import { ToastHost } from "../ui/ToastHost";
import { Txt } from "../ui/Txt";
import { Inbox } from "./Inbox";
import { KidDetail } from "./KidDetail";
import { KidForm } from "./KidForm";
import { NewPin } from "./PinPad";
import { Restore } from "./Restore";

export function ParentApp({ onLeave }: { onLeave: () => void }) {
  const t = useTheme();
  const family = useFamily();
  const [kidId, setKidId] = useState<string | null>(null);
  const kid = family.kids.find((k) => k.id === kidId);
  return (
    <View style={{ flex: 1, backgroundColor: t.background }}>
      <StatusBar style="dark" />
      <SafeAreaView style={{ flex: 1 }}>
        {kid ? (
          <KidProvider kid={kid}>
            <KidDetail key={kid.id} onBack={() => setKidId(null)} />
          </KidProvider>
        ) : (
          <FamilyHome onOpen={setKidId} onLeave={onLeave} />
        )}
      </SafeAreaView>
      <ToastHost />
    </View>
  );
}

function FamilyHome({ onOpen, onLeave }: { onOpen: (id: string) => void; onLeave: () => void }) {
  const family = useFamily();
  const { change, say } = useStore();
  const [sheet, setSheet] = useState<"kid" | "settings" | null>(null);
  return (
    <Page width={720} title={`Hi ${family.parentName}`} intro="Encourage, don't control. They'll learn more from the choice than the rule." action={<Button small kind="secondary" label="Done" onPress={onLeave} />}>
      <Inbox kids={family.kids} />
      <Section title="Your kids">
        {family.kids.map((k) => (
          <KidCard key={k.id} kid={k} onOpen={() => onOpen(k.id)} />
        ))}
        <Row>
          <Button style={{ flex: 1 }} kind="secondary" icon="plus" label="Add a kid" onPress={() => setSheet("kid")} />
          <Button style={{ flex: 1 }} kind="secondary" icon="gear" label="Settings" accessibilityLabel="Family settings" onPress={() => setSheet("settings")} />
        </Row>
      </Section>
      <Sheet open={sheet === "kid"} onClose={() => setSheet(null)} title="Add a kid">
        {sheet === "kid" && (
          <KidForm
            submitLabel="Add them"
            onSubmit={(input) => {
              if (change((f, ctx) => ({ ...f, kids: [...f.kids, newKid(input, ctx)] }))) {
                setSheet(null);
                say(`${input.name} is in. They can set up their jars from the family screen.`);
              }
            }}
          />
        )}
      </Sheet>
      <Sheet open={sheet === "settings"} onClose={() => setSheet(null)} title="Family settings">
        {sheet === "settings" && <Settings onClose={() => setSheet(null)} onLeave={onLeave} />}
      </Sheet>
    </Page>
  );
}

function KidCard({ kid, onOpen }: { kid: Kid; onOpen: () => void }) {
  const { now } = useStore();
  const goal = closestGoal(kid);
  const waiting = inbox(kid).length;
  return (
    <Card onPress={onOpen} label={`Open ${kid.name}`} style={{ gap: 12 }}>
      <Line
        emoji={kid.avatar}
        title={`${kid.name}, ${ageNow(kid, now)}`}
        detail={kid.onboarded ? `${fmt(balances(kid).total)} with you` : "Hasn't set up their jars yet"}
        right={waiting > 0 ? <Pill label={`${waiting} waiting`} tone="accent" /> : undefined}
      />
      {goal && (
        <View style={{ gap: 6 }}>
          <Txt size="small" tone="muted">
            {goal.emoji} {goal.title}: {fmt(goalSaved(kid, goal.id))} of {fmt(goal.target)}
          </Txt>
          <ProgressBar value={goalSaved(kid, goal.id) / goal.target} label={`${goal.title} progress`} />
        </View>
      )}
    </Card>
  );
}

function Settings({ onClose, onLeave }: { onClose: () => void; onLeave: () => void }) {
  const family = useFamily();
  const { change, replace, say } = useStore();
  const [mode, setMode] = useState<"list" | "pin" | "restore">("list");
  const [name, setName] = useState(family.parentName);
  const [erasing, setErasing] = useState(false);

  if (mode === "pin") {
    return (
      <NewPin
        onDone={(pin) => {
          if (change((f) => ({ ...f, pin }))) {
            say("PIN saved.");
            setMode("list");
          }
        }}
      />
    );
  }
  if (mode === "restore") {
    return (
      <Restore
        onDone={() => {
          onClose();
          onLeave();
        }}
      />
    );
  }

  const backup = writeBackup(family);
  return (
    <>
      <Field label="What the kids call you" value={name} onChangeText={setName} maxLength={24} />
      {name.trim() !== "" && name.trim() !== family.parentName && <Button small label="Save name" onPress={() => change((f) => ({ ...f, parentName: name.trim() })) && say("Saved.")} />}
      <Divider />
      <Row>
        <View style={{ flex: 1 }}>
          <Txt bold>Grown-up PIN</Txt>
          <Txt size="small" tone="muted">
            {family.pin ? "On" : "Off, so anyone can open this side"}
          </Txt>
        </View>
        {family.pin && <Button small kind="quiet" label="Turn off" onPress={() => change((f) => ({ ...f, pin: null, pinResetAt: null }))} />}
        <Button small kind="secondary" label={family.pin ? "Change" : "Set a PIN"} onPress={() => setMode("pin")} />
      </Row>
      <Divider />
      <View style={{ gap: 10 }}>
        <Txt bold>Backup</Txt>
        <Txt size="small" tone="muted">
          Everything lives on this device only. Nothing is sent anywhere, so a backup is the only copy. It's also how you move to a new phone.
        </Txt>
        <Row style={{ flexWrap: "wrap" }}>
          <Button small label={Platform.OS === "web" ? "Save a file" : "Save or send"} onPress={() => shareBackup(backup)} />
          {Platform.OS === "web" && <Button small kind="secondary" label="Copy as text" onPress={() => copyText(backup).then((ok) => say(ok ? "Copied. Paste it somewhere safe." : "Copying is blocked here. Save a file instead.", ok ? "good" : "bad"))} />}
          <Button small kind="secondary" label="Restore" onPress={() => setMode("restore")} />
        </Row>
      </View>
      <Divider />
      <Button kind="danger" label={family.sample ? "Leave the sample family" : "Erase everything"} onPress={() => (family.sample ? replace(null) : setErasing(true))} />
      <Confirm
        open={erasing}
        onClose={() => setErasing(false)}
        title="Erase everything?"
        body={`This deletes ${family.kids.length ? family.kids.map((k) => k.name).join(", ") + " and all their history" : "your family"} from this device. There's no copy anywhere else unless you saved a backup.`}
        yes="Erase everything"
        onYes={() => replace(null)}
      />
    </>
  );
}
