import React, { useEffect, useState } from "react";
import { Image, View } from "react-native";
import { photos } from "../state/pictures";
import { useTheme } from "../theme/ThemeContext";
import { Txt } from "./Txt";

export function Picture({ uri, label }: { uri: string; label: string }) {
  const t = useTheme();
  return <Image source={{ uri }} accessibilityLabel={label} resizeMode="cover" style={{ width: "100%", aspectRatio: 4 / 3, borderRadius: Math.min(t.radius, 18), backgroundColor: t.surfaceAlt }} />;
}

/** A photo a kid sent in. Photos stay on the device they were taken on, so it may not be here. */
export function KeptPhoto({ id, label }: { id: string; label: string }) {
  const t = useTheme();
  const [uri, setUri] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    let here = true;
    photos.get(id).then(
      (u) => here && setUri(u),
      () => here && setUri(null)
    );
    return () => {
      here = false;
    };
  }, [id]);
  if (uri) return <Picture uri={uri} label={label} />;
  if (uri === undefined) return null;
  return (
    <View style={{ padding: 14, borderRadius: Math.min(t.radius, 18), backgroundColor: t.surfaceAlt }}>
      <Txt tone="muted">The photo isn't on this device. Ask to see the real thing, or send it back for a new one.</Txt>
    </View>
  );
}
