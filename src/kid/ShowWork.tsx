import React, { useState } from "react";
import { Platform, View } from "react-native";
import { fmt } from "../domain/money";
import { submitOpportunity } from "../domain/opportunities";
import type { Cents, Opportunity } from "../domain/types";
import { takePicture, photos } from "../state/pictures";
import { makeCtx, useKid, useStore } from "../state/AppState";
import { Button } from "../ui/Button";
import { MoneyField } from "../ui/Field";
import { buzz } from "../ui/haptics";
import { Picture } from "../ui/Photo";
import { Sheet } from "../ui/Sheet";
import { Txt } from "../ui/Txt";

/** "It's done": show it with a photo, and for work outside the family, say what it paid. */
export function ShowWork({ opp, onClose }: { opp: Opportunity | null; onClose: () => void }) {
  return (
    <Sheet open={!!opp} onClose={onClose} title={opp?.source === "world" ? "How did it go?" : "Show your work"}>
      {opp && <Form key={opp.id} opp={opp} onClose={onClose} />}
    </Sheet>
  );
}

function Form({ opp, onClose }: { opp: Opportunity; onClose: () => void }) {
  const { act } = useKid();
  const { say, link } = useStore();
  const [picture, setPicture] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [earned, setEarned] = useState<Cents | null>(null);
  const outside = opp.source === "world";

  const take = async (from: "camera" | "library") => {
    setBusy(true);
    try {
      const next = await takePicture(from);
      if (next) setPicture(next);
    } catch (e) {
      say(e instanceof Error && e.message.includes("SmartSpenders") ? e.message : "That photo wouldn't open. Try another one.", "bad");
    }
    setBusy(false);
  };

  const send = async () => {
    setBusy(true);
    const photoId = picture ? makeCtx().id() : undefined;
    const kept = !photoId || (await photos.keep(photoId, picture!));
    setBusy(false);
    if (!kept) return say("This device is out of room for photos. Ask your grown-up to take a look in person.", "bad");
    if (!act(submitOpportunity, { id: opp.id, photoId, ...(outside && { earned: earned! }) })) return;
    buzz("yes");
    say("Nice work. Your grown-up will take a look.");
    onClose();
  };

  const canSend = !busy && (!opp.needsPhoto || !!picture) && (!outside || !!earned);
  return (
    <>
      <Txt>
        {outside
          ? `How much did you make from ${opp.title}? Count what's left after anything you had to buy.`
          : opp.needsPhoto
            ? `Take a photo of ${opp.title} so your grown-up can see it. Then your ${fmt(opp.payout)} lands.`
            : `Want to show it off? Add a photo of ${opp.title}, or just send it.`}
      </Txt>
      {outside && <MoneyField label="I made" value={earned} onChange={setEarned} hint={`You were aiming for ${fmt(opp.payout)}.`} />}
      {picture && <Picture uri={picture} label="Your photo" />}
      <View style={{ gap: 10 }}>
        {picture && <Button label="Send to my grown-up" disabled={!canSend} onPress={send} />}
        {Platform.OS === "web" ? (
          <Button kind={picture ? "secondary" : "primary"} label={picture ? "Use a different photo" : "Add a photo"} disabled={busy} onPress={() => take("library")} />
        ) : (
          <>
            <Button kind={picture ? "secondary" : "primary"} label={picture ? "Take it again" : "Take a photo"} disabled={busy} onPress={() => take("camera")} />
            <Button kind="secondary" label="Choose a photo" disabled={busy} onPress={() => take("library")} />
          </>
        )}
        {!picture && !opp.needsPhoto && <Button kind="secondary" label="Send without a photo" disabled={!canSend} onPress={send} />}
      </View>
      <Txt size="small" tone="muted">
        {link ? "Only you and your grown-ups can see your photos" : "Photos stay on this device"}, and they're deleted once your grown-up answers.
      </Txt>
    </>
  );
}
