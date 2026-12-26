import React, { useState } from "react";
import { Platform } from "react-native";
import { pickTextFile } from "../entry/files";
import { readBackup, restoreFamily } from "../domain/family";
import { RuleError } from "../domain/rules";
import type { Family } from "../domain/types";
import { useStore } from "../state/AppState";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { Field } from "../ui/Field";
import { Txt } from "../ui/Txt";

/** Reads a backup, shows what's in it, and only then replaces anything. */
export function Restore({ onDone }: { onDone: () => void }) {
  const { family, link, replace, change, say } = useStore();
  const [text, setText] = useState("");
  const [found, setFound] = useState<Family | null>(null);

  const read = (raw: string) => {
    try {
      setFound(readBackup(raw));
    } catch (e) {
      if (!(e instanceof RuleError)) throw e;
      say(e.message, "bad");
    }
  };

  if (found) {
    const names = found.kids.map((k) => k.name).join(", ");
    return (
      <>
        <Card>
          <Txt bold>{found.parentName}'s family</Txt>
          <Txt tone="muted">{names || "No kids added yet"}</Txt>
        </Card>
        <Txt>{link ? "This replaces what your family has now, on every device." : `${family ? "This replaces everything on this device now. " : ""}Backups leave out the PIN, so set a new one afterward.`}</Txt>
        <Button
          label="Use this backup"
          onPress={() => {
            if (!link) replace({ ...found, lastKidId: null });
            else if (!change(restoreFamily, { family: found })) return;
            onDone();
          }}
        />
        <Button kind="secondary" label="Pick a different one" onPress={() => setFound(null)} />
      </>
    );
  }
  return (
    <>
      {Platform.OS === "web" && <Button label="Choose a backup file" onPress={() => pickTextFile().then((t) => t !== null && read(t))} />}
      <Field label="Or paste the backup text" value={text} onChangeText={setText} multiline maxLength={undefined} autoCapitalize="none" autoCorrect={false} />
      <Button kind="secondary" label="Read it" disabled={!text.trim()} onPress={() => read(text)} />
    </>
  );
}
