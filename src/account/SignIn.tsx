import React, { useState } from "react";
import { View } from "react-native";
import { useStore } from "../state/AppState";
import { Button } from "../ui/Button";
import { Chips, Field, PickCard } from "../ui/Field";
import { Txt } from "../ui/Txt";
import { useTask } from "./useTask";

/** Joins this device to a family that already has an account. */
export function SignIn({ onDone }: { onDone: () => void }) {
  const { account } = useStore();
  const { busy, run } = useTask();
  const [how, setHow] = useState<"code" | "email">("code");
  const [code, setCode] = useState("");
  const login = useLogin();

  const go = () => run(() => (how === "code" ? account!.join(code) : account!.signIn(login.values)).then(onDone));
  const ready = how === "code" ? code.replace(/[^A-Za-z]/g, "").length === 8 : login.filled;
  return (
    <>
      <Chips
        options={[
          { value: "code", label: "With a code" },
          { value: "email", label: "With email" },
        ]}
        value={how}
        onChange={setHow}
      />
      {how === "code" ? (
        <Field label="Code" hint="A grown-up can get one on their own device: Settings, then Devices." value={code} onChangeText={setCode} placeholder="ABCD-EFGH" autoCapitalize="characters" autoCorrect={false} autoComplete="off" maxLength={12} onSubmitEditing={() => ready && go()} />
      ) : (
        <LoginFields login={login} known onSubmit={() => ready && go()} />
      )}
      <Button label={how === "code" ? "Join" : "Sign in"} disabled={busy || !ready} onPress={go} />
    </>
  );
}

/** Turns the family on this device into one that several devices share. */
export function MakeAccount({ onDone }: { onDone: () => void }) {
  const { account, family } = useStore();
  const { busy, run } = useTask();
  const [existing, setExisting] = useState(false);
  const login = useLogin();
  const go = () => run(() => account!.create(login.values).then(onDone));

  if (existing) {
    const names = family?.kids.map((k) => k.name).join(" and ");
    return (
      <>
        <Txt>This device will switch to that family.{names ? ` What's here now for ${names} will be replaced, so save a backup first if you want to keep it.` : ""}</Txt>
        <SignIn onDone={onDone} />
        <Button kind="quiet" label="Make a new account instead" onPress={() => setExisting(false)} />
      </>
    );
  }
  return (
    <>
      <Txt>Everything here moves into your account. Then your phone and the kids' tablets all show the same chores and money.</Txt>
      <LoginFields login={login} onSubmit={() => login.filled && go()} />
      <Txt size="small" tone="muted">
        Your family's names, goals, chores and photos are kept on the SmartSpenders server so your devices can share them. You can delete it all any time in Settings.
      </Txt>
      <Button label="Create our account" disabled={busy || !login.filled} onPress={go} />
      <Button kind="quiet" label="We already have one" onPress={() => setExisting(true)} />
    </>
  );
}

function useLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mine, setMine] = useState<boolean | null>(null);
  return { values: { email, password, mine: mine === true }, mine, setEmail, setPassword, setMine, filled: !!email.trim() && !!password && mine !== null };
}

function LoginFields({ login, known, onSubmit }: { login: ReturnType<typeof useLogin>; known?: boolean; onSubmit: () => void }) {
  return (
    <>
      <Field label="Email" value={login.values.email} onChangeText={login.setEmail} inputMode="email" autoCapitalize="none" autoCorrect={false} autoComplete="email" maxLength={200} />
      <Password label="Password" value={login.values.password} onChange={login.setPassword} known={known} onSubmit={onSubmit} />
      <View accessibilityRole="radiogroup" accessibilityLabel="This device is" style={{ gap: 8 }}>
        <Txt bold size="small">
          This device is
        </Txt>
        <PickCard emoji="📱" title="Just mine" detail="Opens on your side, with no PIN." on={login.mine === true} onPress={() => login.setMine(true)} />
        <PickCard emoji="🏠" title="Shared with the kids" detail="Your side stays behind the PIN." on={login.mine === false} onPress={() => login.setMine(false)} />
      </View>
    </>
  );
}

export function Password({ label, value, onChange, known, onSubmit }: { label: string; value: string; onChange: (v: string) => void; /** It's one they already have, not a new one. */ known?: boolean; onSubmit?: () => void }) {
  return (
    <Field
      label={label}
      hint={known ? undefined : "At least 8 characters. Keep it somewhere safe: there's no reset email yet."}
      value={value}
      onChangeText={onChange}
      secureTextEntry
      autoCapitalize="none"
      autoCorrect={false}
      autoComplete={known ? "current-password" : "new-password"}
      maxLength={72}
      onSubmitEditing={onSubmit}
    />
  );
}
