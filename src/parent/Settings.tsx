import React, { useState } from "react";
import { Platform, View } from "react-native";
import { Devices } from "../account/Devices";
import { MakeAccount, Password } from "../account/SignIn";
import { useTask } from "../account/useTask";
import { renameParent, setPin, writeBackup } from "../domain/family";
import { copyText, shareBackup } from "../entry/files";
import { useFamily, useStore } from "../state/AppState";
import { Button } from "../ui/Button";
import { Divider, Row } from "../ui/Card";
import { Field } from "../ui/Field";
import { Confirm, Sheet } from "../ui/Sheet";
import { Txt } from "../ui/Txt";
import { NewPin } from "./PinPad";
import { Restore } from "./Restore";

export type SettingsPage = "list" | "pin" | "restore" | "account" | "devices" | "password" | "delete";

const TITLES: Record<SettingsPage, string> = {
  list: "Family settings",
  pin: "Grown-up PIN",
  restore: "Restore a backup",
  account: "Family account",
  devices: "Devices",
  password: "Change password",
  delete: "Delete everything",
};

/** One sheet, with a page for each thing that needs more room. */
export function SettingsSheet({ page, go, onLeave }: { page: SettingsPage | null; go: (page: SettingsPage | null) => void; onLeave: () => void }) {
  const { change, say } = useStore();
  const close = () => go(null);
  return (
    <Sheet open={!!page} onClose={close} title={page ? TITLES[page] : ""}>
      {page === "list" && <List go={go} />}
      {page === "pin" && <NewPin onDone={(pin) => change(setPin, { pin }) && (say("PIN saved."), go("list"))} />}
      {page === "restore" && (
        <Restore
          onDone={() => {
            close();
            onLeave();
          }}
        />
      )}
      {page === "account" && (
        <MakeAccount
          onDone={() => {
            say("Your account is ready.");
            go("devices");
          }}
        />
      )}
      {page === "devices" && <Devices />}
      {page === "password" && <ChangePassword onDone={() => go("list")} />}
      {page === "delete" && <DeleteEverything />}
    </Sheet>
  );
}

function List({ go }: { go: (page: SettingsPage) => void }) {
  const family = useFamily();
  const { change, replace, say, account, link, waiting } = useStore();
  const { busy, run } = useTask();
  const [name, setName] = useState(family.parentName);
  const [erasing, setErasing] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const everyone = family.kids.length ? `${family.kids.map((k) => k.name).join(", ")} and all their history` : "your family";
  // A grown-up who joined with a code is called something else, and it isn't their account.
  const main = !link || link.email !== null;

  const backup = writeBackup(family);
  return (
    <>
      {main && (
        <>
          <Field label="What the kids call you" value={name} onChangeText={setName} maxLength={24} />
          {name.trim() !== "" && name.trim() !== family.parentName && <Button small label="Save name" onPress={() => change(renameParent, { name }) && say("Saved.")} />}
          <Divider />
        </>
      )}
      <Setting title="Grown-up PIN" detail={family.pin ? "On" : link ? "Off, so anyone can open this side on a shared device" : "Off, so anyone can open this side"}>
        {family.pin && <Button small kind="quiet" label="Turn off" onPress={() => change(setPin, { pin: null })} />}
        <Button small kind="secondary" label={family.pin ? "Change" : "Set a PIN"} onPress={() => go("pin")} />
      </Setting>
      <Divider />
      {link && (
        <>
          <Setting title="Devices" detail="Connect a phone or tablet, or remove one">
            <Button small kind="secondary" label="Devices" onPress={() => go("devices")} />
          </Setting>
          <Divider />
          <View style={{ gap: 10 }}>
            <Txt bold>{link.email ? `Signed in as ${link.email}` : `Connected as ${link.name}`}</Txt>
            <Row style={{ flexWrap: "wrap" }}>
              {link.email && <Button small kind="secondary" label="Change password" onPress={() => go("password")} />}
              <Button small kind="secondary" label={link.email ? "Sign out" : "Disconnect"} disabled={busy} onPress={() => setLeaving(true)} />
            </Row>
          </View>
          <Divider />
        </>
      )}
      {account && !link && !family.sample && (
        <>
          <Setting title="Family account" detail="Approve from your own phone, with the kids on theirs">
            <Button small kind="secondary" label="Set it up" onPress={() => go("account")} />
          </Setting>
          <Divider />
        </>
      )}
      <View style={{ gap: 10 }}>
        <Txt bold>Backup</Txt>
        <Txt size="small" tone="muted">
          {link
            ? "Your account keeps everything safe if a device is lost. A backup is a copy only you have."
            : "Everything lives on this device only. Nothing is sent anywhere, so a backup is the only copy. It's also how you move to a new phone."}
        </Txt>
        <Row style={{ flexWrap: "wrap" }}>
          <Button small label={Platform.OS === "web" ? "Save a file" : "Save or send"} onPress={() => shareBackup(backup)} />
          {Platform.OS === "web" && <Button small kind="secondary" label="Copy as text" onPress={() => copyText(backup).then((ok) => say(ok ? "Copied. Paste it somewhere safe." : "Copying is blocked here. Save a file instead.", ok ? "good" : "bad"))} />}
          <Button small kind="secondary" label="Restore" onPress={() => go("restore")} />
        </Row>
      </View>
      {main && (
        <>
          <Divider />
          <Button
            kind="danger"
            label={family.sample ? "Leave the sample family" : link ? "Delete our account and everything in it" : "Erase everything"}
            onPress={() => (family.sample ? replace(null) : link ? go("delete") : setErasing(true))}
          />
        </>
      )}
      <Confirm
        open={erasing}
        onClose={() => setErasing(false)}
        title="Erase everything?"
        body={`This deletes ${everyone} from this device. There's no copy anywhere else unless you saved a backup.`}
        yes="Erase everything"
        onYes={() => replace(null)}
      />
      <Confirm
        open={leaving}
        onClose={() => setLeaving(false)}
        title={link?.email ? "Sign out?" : "Disconnect?"}
        body={`This takes your family off this device. Everything stays in your account.${waiting ? " Some things you did here haven't been sent yet, and they'll be lost." : ""}`}
        yes={link?.email ? "Sign out" : "Disconnect"}
        onYes={() => run(account!.signOut)}
      />
    </>
  );
}

function Setting({ title, detail, children }: { title: string; detail: string; children: React.ReactNode }) {
  return (
    <Row>
      <View style={{ flex: 1 }}>
        <Txt bold>{title}</Txt>
        <Txt size="small" tone="muted">
          {detail}
        </Txt>
      </View>
      {children}
    </Row>
  );
}

function ChangePassword({ onDone }: { onDone: () => void }) {
  const { account, say } = useStore();
  const { busy, run } = useTask();
  const [password, setPassword] = useState("");
  const [next, setNext] = useState("");
  return (
    <>
      <Password label="Password now" value={password} onChange={setPassword} known />
      <Password label="New password" value={next} onChange={setNext} />
      <Button
        label="Change it"
        disabled={busy || !password || !next}
        onPress={() =>
          run(async () => {
            await account!.changePassword({ password, next });
            say("Password changed. Devices that are signed in stay signed in.");
            onDone();
          })
        }
      />
    </>
  );
}

function DeleteEverything() {
  const { account, family } = useStore();
  const { busy, run } = useTask();
  const [password, setPassword] = useState("");
  return (
    <>
      <Txt>
        This deletes {family?.kids.map((k) => k.name).join(", ") || "your family"}, all their history, and your account, from our server and every device. It can't be undone. Save a backup first if you might want any of it.
      </Txt>
      <Password label="Password" value={password} onChange={setPassword} known />
      <Button kind="danger" label="Delete everything" disabled={busy || !password} onPress={() => run(() => account!.remove({ password }))} />
    </>
  );
}
