import React, { useState } from "react";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { SyncNote } from "../account/SyncNote";
import { addKid } from "../domain/family";
import { balances } from "../domain/ledger";
import { fmt } from "../domain/money";
import { goalSaved, inbox, mainGoal } from "../domain/selectors";
import { ageNow } from "../domain/time";
import type { Kid } from "../domain/types";
import { KidProvider, useFamily, useMyName, useStore } from "../state/AppState";
import { useTheme } from "../theme/ThemeContext";
import { Bars } from "../ui/Bars";
import { Button } from "../ui/Button";
import { Card, Line, Pill, Row } from "../ui/Card";
import { Page, Section } from "../ui/Page";
import { ProgressBar } from "../ui/ProgressBar";
import { Sheet } from "../ui/Sheet";
import { ToastHost } from "../ui/ToastHost";
import { Txt } from "../ui/Txt";
import { Inbox } from "./Inbox";
import { KidDetail } from "./KidDetail";
import { KidForm } from "./KidForm";
import { SettingsSheet, type SettingsPage } from "./Settings";

export function ParentApp({ onLeave }: { onLeave: () => void }) {
  const t = useTheme();
  const family = useFamily();
  const [kidId, setKidId] = useState<string | null>(null);
  const kid = family.kids.find((k) => k.id === kidId);
  return (
    <View style={{ flex: 1, backgroundColor: t.background }}>
      <Bars />
      <SafeAreaView style={{ flex: 1 }}>
        <SyncNote />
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
  const { change, say, account, link } = useStore();
  const name = useMyName();
  const [adding, setAdding] = useState(false);
  const [settings, setSettings] = useState<SettingsPage | null>(null);
  return (
    <Page width={720} title={`Hi ${name}`} intro="Encourage, don't control. They'll learn more from the choice than the rule." action={<Button small kind="secondary" label={link?.mine ? "Kids’ side" : "Done"} onPress={onLeave} />}>
      <Inbox kids={family.kids} />
      <Section title="Your kids">
        {family.kids.map((k) => (
          <KidCard key={k.id} kid={k} onOpen={() => onOpen(k.id)} />
        ))}
        <Row>
          <Button style={{ flex: 1 }} kind="secondary" icon="plus" label="Add a kid" onPress={() => setAdding(true)} />
          <Button style={{ flex: 1 }} kind="secondary" icon="gear" label="Settings" accessibilityLabel="Family settings" onPress={() => setSettings("list")} />
        </Row>
      </Section>
      {account && !link && !family.sample && (
        <Card style={{ gap: 12 }}>
          <Line emoji="📱" title="Approve from your own phone" detail="Make a free family account. You get your phone, they get their tablets, and everyone sees the same chores and money." />
          <Button kind="secondary" label="Set it up" onPress={() => setSettings("account")} />
        </Card>
      )}
      <Sheet open={adding} onClose={() => setAdding(false)} title="Add a kid">
        {adding && (
          <KidForm
            submitLabel="Add them"
            onSubmit={(input) => {
              if (change(addKid, input)) {
                setAdding(false);
                say(`${input.name} is in. They can set up their side from the family screen.`);
              }
            }}
          />
        )}
      </Sheet>
      <SettingsSheet page={settings} go={setSettings} onLeave={onLeave} />
    </Page>
  );
}

function KidCard({ kid, onOpen }: { kid: Kid; onOpen: () => void }) {
  const { now } = useStore();
  const goal = mainGoal(kid);
  const waiting = inbox(kid).length;
  return (
    <Card onPress={onOpen} label={`Open ${kid.name}`} style={{ gap: 12 }}>
      <Line
        emoji={kid.avatar}
        title={`${kid.name}, ${ageNow(kid, now)}`}
        detail={kid.onboarded ? `${fmt(balances(kid).total)} with you` : "Hasn't set up their side yet"}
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
