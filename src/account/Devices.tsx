import React, { useCallback, useEffect, useState } from "react";
import { Platform, View } from "react-native";
import type { DeviceInfo } from "../../server/family";
import { ago } from "../domain/time";
import { useFamily, useStore } from "../state/AppState";
import { useTheme } from "../theme/ThemeContext";
import { Button } from "../ui/Button";
import { Card, Line } from "../ui/Card";
import { Field, PickCard } from "../ui/Field";
import { Confirm } from "../ui/Sheet";
import { Txt } from "../ui/Txt";
import { useTask } from "./useTask";

/** Every device in the family: who it's for, connecting another, and taking one off. */
export function Devices() {
  const { account, now, say } = useStore();
  const { busy, run } = useTask();
  const [list, setList] = useState<DeviceInfo[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<DeviceInfo | null>(null);

  const read = useCallback(() => account!.devices().then(setList, () => setList((l) => l ?? [])), [account]);
  useEffect(() => void read(), [read]);

  if (adding) {
    return (
      <Connect
        onBack={() => {
          setAdding(false);
          read();
        }}
      />
    );
  }
  return (
    <>
      <Button icon="plus" label="Connect a device" onPress={() => setAdding(true)} />
      {list?.map((d) => (
        <Card key={d.id}>
          <Line
            emoji={/Computer|Chromebook/.test(d.kind) ? "💻" : "📱"}
            title={d.kind ? `${d.name}, ${d.kind}` : d.name}
            detail={`${d.role === "grownup" ? "Can approve" : "Can't approve"} · ${d.here ? "this device" : `used ${ago(d.seenAt, now)}`}`}
            right={d.here ? undefined : <Button small kind="quiet" label="Remove" accessibilityLabel={`Remove ${d.name}, ${d.kind}`} disabled={busy} onPress={() => setRemoving(d)} />}
          />
        </Card>
      ))}
      {list?.length === 0 && <Txt tone="muted">Couldn't get the list. Check your connection.</Txt>}
      <Confirm
        open={!!removing}
        onClose={() => setRemoving(null)}
        title={`Remove ${removing?.name}'s device?`}
        body="It loses your family's information the next time it's online. Nothing else changes, and you can connect it again."
        yes="Remove it"
        onYes={() =>
          run(async () => {
            await account!.removeDevice(removing!.id);
            await read();
            say("Removed.");
          })
        }
      />
    </>
  );
}

const ME = "me";
const ALL_KIDS = "kids";
const GROWNUP = "grownup";

function Connect({ onBack }: { onBack: () => void }) {
  const family = useFamily();
  const { account, link } = useStore();
  const { busy, run } = useTask();
  const [who, setWho] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [code, setCode] = useState<string | null>(null);

  if (code) return <Code code={code} onDone={onBack} />;

  const kid = family.kids.find((k) => k.id === who);
  const get = () =>
    run(async () => {
      const invited = who === GROWNUP ? { role: "grownup" as const, kidId: null, name } : { role: "kid" as const, kidId: kid?.id ?? null, name: kid?.name ?? "The kids" };
      setCode((await account!.invite(invited)).code);
    });
  return (
    <>
      <View accessibilityRole="radiogroup" accessibilityLabel="Who is it for?" style={{ gap: 8 }}>
        <Txt bold size="small">
          Who is it for?
        </Txt>
        {!link?.mine && link?.email && <PickCard emoji="📱" title="Me" detail="Approve from your own phone." on={who === ME} onPress={() => setWho(ME)} />}
        {family.kids.map((k) => (
          <PickCard key={k.id} emoji={k.avatar} title={k.name} detail={`Only ${k.name}'s side. Can't approve anything.`} on={who === k.id} onPress={() => setWho(k.id)} />
        ))}
        {family.kids.length > 1 && <PickCard emoji="🏠" title="All the kids" detail="They share it. Can't approve anything." on={who === ALL_KIDS} onPress={() => setWho(ALL_KIDS)} />}
        <PickCard emoji="🤝" title="Another grown-up" detail="Can do everything you can." on={who === GROWNUP} onPress={() => setWho(GROWNUP)} />
      </View>
      {who === GROWNUP && <Field label="What do the kids call them?" value={name} onChangeText={setName} placeholder="Dad, Nana, Alex" autoCapitalize="words" maxLength={24} />}
      {who === ME ? (
        <Steps steps={[OPEN, "Tap “Join our family”, then “With email”.", `Sign in as ${link!.email} and choose “Just mine”.`]} />
      ) : (
        <Button label="Get a code" disabled={busy || !who || (who === GROWNUP && !name.trim())} onPress={get} />
      )}
      <Button kind="quiet" label="Back to devices" onPress={onBack} />
    </>
  );
}

// No full stop after the address, so nobody types one.
const OPEN = `On the other device, open ${Platform.OS === "web" ? location.host + location.pathname.replace(/\/$/, "") : "SmartSpenders"}`;

function Code({ code, onDone }: { code: string; onDone: () => void }) {
  const t = useTheme();
  const { account, say } = useStore();

  // Notices when the code has been used, so nobody has to wonder whether it worked.
  useEffect(() => {
    let before: number | null = null;
    const look = async () => {
      const list = await account!.devices().catch(() => null);
      if (!list) return;
      if (before !== null && list.length > before) {
        say("Connected.");
        onDone();
      }
      before = list.length;
    };
    look();
    const timer = setInterval(look, 4000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one watch per code
  }, [code]);

  return (
    <>
      <View accessible accessibilityLabel={`Code ${code.replace("-", "").split("").join(" ")}`} style={{ paddingVertical: 22, borderRadius: t.radius, backgroundColor: t.accentSoft }}>
        <Txt size="title" center selectable style={{ fontSize: 30, lineHeight: 38, letterSpacing: 2, color: t.accentText }}>
          {code}
        </Txt>
      </View>
      <Steps steps={[OPEN, "Tap “Join our family”.", "Type this code. It works once, for the next 15 minutes."]} />
      <Button kind="secondary" label="Done" onPress={onDone} />
    </>
  );
}

function Steps({ steps }: { steps: string[] }) {
  return (
    <View style={{ gap: 8 }}>
      {steps.map((s, i) => (
        <View key={s} style={{ flexDirection: "row", gap: 10 }}>
          <Txt bold tone="muted">
            {i + 1}
          </Txt>
          <Txt style={{ flex: 1, minWidth: 0 }}>{s}</Txt>
        </View>
      ))}
    </View>
  );
}
