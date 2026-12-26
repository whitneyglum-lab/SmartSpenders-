import React, { useEffect, useState } from "react";
import { Image, View } from "react-native";
import { useStore } from "../state/AppState";
import { useTheme } from "../theme/ThemeContext";
import { Txt } from "./Txt";

export function Picture({ uri, label }: { uri: string; label: string }) {
  const t = useTheme();
  return <Image source={{ uri }} accessibilityLabel={label} resizeMode="cover" style={{ width: "100%", aspectRatio: 4 / 3, borderRadius: Math.min(t.radius, 18), backgroundColor: t.surfaceAlt }} />;
}

/** A photo a kid sent in. Without a family account it stays on the device it was taken on, so it may not be here. */
export function KeptPhoto({ id, label }: { id: string; label: string }) {
  const t = useTheme();
  const { photo, link, offline } = useStore();
  const [uri, setUri] = useState<string | "looking" | "gone" | "unreachable">("looking");
  // Coming back online tries again.
  useEffect(() => {
    let here = true;
    photo(id).then(
      (u) => here && setUri(u ?? "gone"),
      () => here && setUri("unreachable")
    );
    return () => {
      here = false;
    };
  }, [id, photo, offline]);
  if (uri.startsWith("data:")) return <Picture uri={uri} label={label} />;
  if (uri === "looking" && !link) return null;
  return (
    <View style={{ padding: 14, borderRadius: Math.min(t.radius, 18), backgroundColor: t.surfaceAlt }}>
      <Txt tone="muted">
        {uri === "looking"
          ? "Getting the photo…"
          : uri === "unreachable"
            ? "The photo will show once you're back online."
            : `The photo isn't ${link ? "here any more" : "on this device"}. Ask to see the real thing, or send it back for a new one.`}
      </Txt>
    </View>
  );
}
