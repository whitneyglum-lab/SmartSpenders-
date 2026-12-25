import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AppState as Lifecycle, Platform } from "react-native";
import { tick } from "../domain/family";
import { RuleError } from "../domain/rules";
import { photoIds } from "../domain/selectors";
import type { Ctx, Family, Kid } from "../domain/types";
import { buzz } from "../ui/haptics";
import { photos } from "./pictures";
import { createStorage, FAMILY_KEY } from "./storage";

const storage = createStorage(AsyncStorage);

let counter = 0;
const newId = () => `${Date.now().toString(36)}-${(counter++).toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
export const makeCtx = (): Ctx => ({ now: Date.now(), id: newId });

export type Toast = { id: number; text: string; tone: "good" | "bad" };

type Store = {
  /** False until saved data has been read. */
  ready: boolean;
  family: Family | null;
  /** Refreshed every minute and whenever the app comes back, so dates and paydays stay true. */
  now: number;
  damaged: boolean;
  cannotSave: boolean;
  toast: Toast | null;
  say: (text: string, tone?: Toast["tone"]) => void;
  replace: (family: Family | null) => void;
  /** Runs a rule and saves the result. Returns false, and explains why, if the rule said no. */
  change: (rule: (family: Family, ctx: Ctx) => Family) => boolean;
};

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [family, setFamily] = useState<Family | null>(null);
  const [now, setNow] = useState(Date.now);
  const [damaged, setDamaged] = useState(false);
  const [cannotSave, setCannotSave] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  // Rules read the latest family from here, so two quick taps can't both act on the same old balance.
  const current = useRef<Family | null>(null);

  const say = useCallback((text: string, tone: Toast["tone"] = "good") => setToast({ id: Date.now(), text, tone }), []);

  const replace = useCallback((next: Family | null) => {
    if (next === current.current) return;
    current.current = next;
    setFamily(next);
    setNow(Date.now());
    storage.save(next).then((saved) => setCannotSave(!saved));
  }, []);

  const change = useCallback<Store["change"]>(
    (rule) => {
      if (!current.current) return false;
      try {
        const ctx = makeCtx();
        replace(rule(tick(current.current, ctx), ctx));
        return true;
      } catch (e) {
        if (!(e instanceof RuleError)) throw e;
        say(e.message, "bad");
        buzz("no");
        return false;
      }
    },
    [replace, say]
  );

  const refresh = useCallback(() => {
    setNow(Date.now());
    if (current.current) replace(tick(current.current, makeCtx()));
  }, [replace]);

  const load = useCallback(async () => {
    try {
      const saved = await storage.load();
      current.current = saved.family;
      setFamily(saved.family);
      setDamaged(saved.damaged);
      refresh();
    } catch {
      setCannotSave(true);
    }
    setReady(true);
  }, [refresh]);

  useEffect(() => {
    load();
    const timer = setInterval(refresh, 60_000);
    const life = Lifecycle.addEventListener("change", (s) => s === "active" && refresh());
    return () => {
      clearInterval(timer);
      life.remove();
    };
  }, [load, refresh]);

  // The same family open in two browser tabs: follow the other tab instead of overwriting it.
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const onStorage = (e: StorageEvent) => e.key === FAMILY_KEY && load();
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [load]);

  // Asks the browser not to clear a real family's data when it runs low on space.
  const worthKeeping = !!family && !family.sample;
  useEffect(() => {
    if (Platform.OS === "web" && worthKeeping) navigator.storage?.persist?.().catch(() => {});
  }, [worthKeeping]);

  // A photo is only kept until a grown-up has answered.
  const wanted = family?.kids.flatMap(photoIds).join() ?? "";
  useEffect(() => {
    if (ready && !damaged) photos.tidy(wanted.split(",")).catch(() => {});
  }, [ready, damaged, wanted]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const value = useMemo(
    () => ({ ready, family, now, damaged, cannotSave, toast, say, replace, change }),
    [ready, family, now, damaged, cannotSave, toast, say, replace, change]
  );
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useStore must be used inside StoreProvider");
  return store;
}

export function useFamily(): Family {
  const { family } = useStore();
  if (!family) throw new Error("useFamily needs a family");
  return family;
}

type KidStore = {
  kid: Kid;
  now: number;
  /** `act(boostGoal, { goalId, amount })` applies a kid rule and saves. */
  act: <A>(rule: (kid: Kid, args: A, ctx: Ctx) => Kid, args: A) => boolean;
};

const KidContext = createContext<KidStore | null>(null);

export function KidProvider({ kid, children }: { kid: Kid; children: React.ReactNode }) {
  const { change, now } = useStore();
  const id = kid.id;
  const act = useCallback<KidStore["act"]>(
    (rule, args) => change((f, ctx) => ({ ...f, kids: f.kids.map((k) => (k.id === id ? rule(k, args, ctx) : k)) })),
    [change, id]
  );
  const value = useMemo(() => ({ kid, now, act }), [kid, now, act]);
  return <KidContext.Provider value={value}>{children}</KidContext.Provider>;
}

export function useKid(): KidStore {
  const store = useContext(KidContext);
  if (!store) throw new Error("useKid must be used inside KidProvider");
  return store;
}
