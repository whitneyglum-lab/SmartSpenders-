import { useState } from "react";
import { RuleError } from "../domain/rules";
import { useStore } from "../state/AppState";
import { Offline, SignedOut } from "../state/ask";

/** For things only the server can do. Keeps a button from being pressed twice, and shows why when it can't be done. */
export function useTask(): { busy: boolean; run: (work: () => Promise<void>) => Promise<void> } {
  const { say } = useStore();
  const [busy, setBusy] = useState(false);
  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    try {
      await work();
    } catch (e) {
      if (!(e instanceof RuleError || e instanceof Offline || e instanceof SignedOut)) throw e;
      say(e.message, "bad");
    } finally {
      setBusy(false);
    }
  };
  return { busy, run };
}
