import React, { useEffect, useState } from "react";
import { Platform, Pressable, View } from "react-native";
import { useTheme } from "../theme/ThemeContext";
import { buzz } from "../ui/haptics";
import { Icon } from "../ui/Icon";
import { Txt } from "../ui/Txt";

const LENGTH = 4;

/** Four digits. `onDone` returns false to say "try again". */
export function PinPad({ title, hint, onDone }: { title: string; hint?: string; onDone: (pin: string) => boolean | void }) {
  const t = useTheme();
  const [pin, setPin] = useState("");
  const [wrong, setWrong] = useState(false);

  const press = (d: string) => {
    buzz("tap");
    setWrong(false);
    setPin((p) => (p.length < LENGTH ? p + d : p));
  };
  const erase = () => setPin((p) => p.slice(0, -1));

  useEffect(() => {
    if (pin.length < LENGTH) return;
    // A beat to see the last dot fill in.
    const timer = setTimeout(() => {
      if (onDone(pin) === false) {
        setWrong(true);
        buzz("no");
      }
      setPin("");
    }, 120);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per completed PIN
  }, [pin]);

  useEffect(() => {
    if (Platform.OS !== "web") return;
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) press(e.key);
      if (e.key === "Backspace") erase();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <View style={{ alignItems: "center", gap: 18 }}>
      <View style={{ gap: 4 }}>
        <Txt size="heading" center>
          {title}
        </Txt>
        <Txt center tone={wrong ? "warning" : "muted"} accessibilityLiveRegion="polite">
          {wrong ? "That's not it. Try again." : hint ?? " "}
        </Txt>
      </View>
      <View accessible accessibilityLabel={`${pin.length} of ${LENGTH} digits entered`} style={{ flexDirection: "row", gap: 14 }}>
        {Array.from({ length: LENGTH }, (_, i) => (
          <View key={i} style={{ width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: wrong ? t.warning : t.accent, backgroundColor: i < pin.length ? t.accent : "transparent" }} />
        ))}
      </View>
      <View style={{ width: 264, flexDirection: "row", flexWrap: "wrap", gap: 12, justifyContent: "center" }}>
        {["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "erase"].map((k, i) =>
          k === "" ? (
            <View key={i} style={{ width: 80, height: 60 }} />
          ) : (
            <Pressable
              key={i}
              accessibilityRole="button"
              accessibilityLabel={k === "erase" ? "Erase" : k}
              onPress={() => (k === "erase" ? erase() : press(k))}
              style={({ pressed }) => ({ width: 80, height: 60, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: k === "erase" ? "transparent" : pressed ? t.surfaceAlt : t.surface, borderWidth: k === "erase" ? 0 : 1, borderColor: t.border })}
            >
              {k === "erase" ? <Icon name="erase" color={t.textMuted} /> : <Txt size="title">{k}</Txt>}
            </Pressable>
          )
        )}
      </View>
    </View>
  );
}

/** Asks for a new PIN twice. */
export function NewPin({ onDone }: { onDone: (pin: string) => void }) {
  const [first, setFirst] = useState<string | null>(null);
  return (
    <PinPad
      key={first === null ? "first" : "second"}
      title={first === null ? "Choose a 4-digit PIN" : "Once more to be sure"}
      hint={first === null ? "Not one you use for a bank or phone." : undefined}
      onDone={(pin) => {
        if (first === null) return setFirst(pin);
        if (pin !== first) return false;
        onDone(pin);
      }}
    />
  );
}
