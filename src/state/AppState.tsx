import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AppState as Lifecycle, Platform } from "react-native";
import type { DeviceInfo, Synced } from "../../server/family";
import { applyAction, nameOf } from "../domain/actions";
import { tick } from "../domain/family";
import { RuleError } from "../domain/rules";
import { photoIds } from "../domain/selectors";
import type { Ctx, Family, Kid } from "../domain/types";
import { buzz } from "../ui/haptics";
import { createAsk } from "./ask";
import { deviceKind } from "./device";
import { photos } from "./pictures";
import { createStorage, FAMILY_KEY } from "./storage";
import { createSync, LINK_KEY, type Link } from "./sync";

const storage = createStorage(AsyncStorage);

/** Where the family server is. Not a secret. Set to nothing, there are no accounts and every family stays on its own device. */
const FAMILY_URL = process.env.EXPO_PUBLIC_FAMILY_URL ?? "https://kurijqemcpchdlysnoly.supabase.co/functions/v1/family";

let counter = 0;
const newId = () => `${Date.now().toString(36)}-${(counter++).toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
export const makeCtx = (): Ctx => ({ now: Date.now(), id: newId });

/** For a family with an account: signing in, and who else is connected. Each one throws when it can't be done, with a reason to show. */
export type Account = {
  create: (a: { email: string; password: string; mine: boolean }) => Promise<void>;
  signIn: (a: { email: string; password: string; mine: boolean }) => Promise<void>;
  join: (code: string) => Promise<void>;
  invite: (a: { role: Link["role"]; kidId: string | null; name: string }) => Promise<{ code: string }>;
  devices: () => Promise<DeviceInfo[]>;
  removeDevice: (id: string) => Promise<void>;
  changePassword: (a: { password: string; next: string }) => Promise<void>;
  /** Takes the family off this device only. */
  signOut: () => Promise<void>;
  /** Deletes it everywhere. */
  remove: (a: { password: string }) => Promise<void>;
};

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
  /** Null when this app has no server to keep accounts on. */
  account: Account | null;
  /** How this device is connected to a family with an account. Null when the family is only on this device. */
  link: Link | null;
  offline: boolean;
  /** How many things done here haven't been sent yet. */
  waiting: number;
  say: (text: string, tone?: Toast["tone"]) => void;
  /** Puts a family on this device, or takes it off. Only for families that live here. */
  replace: (family: Family | null) => void;
  /** Runs a rule and saves the result. Returns false, and explains why, if the rule said no. `kidId` is who it's for, when it's for one kid. */
  change: <T, A>(rule: (on: T, args: A, ctx: Ctx) => T, args: A, kidId?: string) => boolean;
  /** Which kid is using this device. */
  remember: (kidId: string) => void;
  /** A photo of finished work, from this device or the server. Throws when it's on the server and we can't get through. */
  photo: (id: string) => Promise<string | null>;
};

const StoreContext = createContext<Store | null>(null);

const LOOK_AGAIN = 10_000;
/** After this long with nothing happening, once a minute is enough. */
const QUIET = 5 * 60_000;

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [local, setLocal] = useState<Family | null>(null);
  const [now, setNow] = useState(Date.now);
  const [damaged, setDamaged] = useState(false);
  const [cannotSave, setCannotSave] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const [, redraw] = useState(0);
  // Rules read the latest family from here, so two quick taps can't both act on the same old balance.
  const current = useRef<Family | null>(null);
  const busyAt = useRef(0);

  const say = useCallback((text: string, tone: Toast["tone"] = "good") => setToast({ id: Date.now(), text, tone }), []);

  const [ask] = useState(() => (FAMILY_URL ? createAsk(FAMILY_URL) : null));
  const [sync] = useState(
    () =>
      ask &&
      createSync({
        ask,
        kv: AsyncStorage,
        now: Date.now,
        id: newId,
        photo: photos.get,
        onChange: () => {
          setNow(Date.now());
          redraw((n) => n + 1);
        },
        onSaved: (saved) => setCannotSave(!saved),
        onRefused: (message) => say(message, "bad"),
        onSignedOut: () => say("This device isn't connected to the family any more. A grown-up can connect it again.", "bad"),
      })
  );
  const link = sync?.link() ?? null;
  const family = link ? sync!.family() : local;

  const replace = useCallback((next: Family | null) => {
    if (next === current.current) return;
    current.current = next;
    setLocal(next);
    setNow(Date.now());
    storage.save(next).then((saved) => setCannotSave(!saved));
  }, []);

  const change = useCallback<Store["change"]>(
    (rule, args, kidId) => {
      const ctx = makeCtx();
      try {
        busyAt.current = ctx.now;
        if (sync?.link()) {
          sync.act(rule, args, kidId ?? null);
          sync.flush();
        } else {
          if (!current.current) return false;
          const action = { id: ctx.id(), at: ctx.now, kidId: kidId ?? null, rule: nameOf(rule), args };
          replace(applyAction(tick(current.current, ctx), action, { role: "grownup", kidId: null }, { now: ctx.now }));
        }
        return true;
      } catch (e) {
        if (!(e instanceof RuleError)) throw e;
        say(e.message, "bad");
        buzz("no");
        return false;
      }
    },
    [replace, say, sync]
  );

  const remember = useCallback(
    (kidId: string) => {
      if (sync?.link()) sync.remember(kidId);
      else if (current.current) replace({ ...current.current, lastKidId: kidId });
    },
    [replace, sync]
  );

  const photo = useCallback(async (id: string) => (await photos.get(id)) ?? (sync ? sync.photo(id) : null), [sync]);

  const account = useMemo<Account | null>(() => {
    if (!ask || !sync) return null;
    const key = () => sync.link()?.key;
    const begin = async (answer: Synced & { key: string }, more: Pick<Link, "email" | "mine">) => {
      busyAt.current = Date.now();
      await sync.start(answer, more);
      // It lives on the server now, and in what sync keeps here.
      replace(null);
    };
    return {
      async create({ email, password, mine }) {
        const family = current.current!;
        const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        await begin(await ask({ do: "create", email, password, family, zone, name: family.parentName, kind: deviceKind() }), { email: email.trim(), mine });
        // Work that's already waiting for an answer needs its photo to come along.
        for (const id of family.kids.flatMap(photoIds)) {
          const picture = await photos.get(id);
          if (picture) await ask({ do: "addPhoto", id, picture }, key()).catch(() => {});
        }
      },
      signIn: async ({ email, password, mine }) => begin(await ask({ do: "signin", email, password, kind: deviceKind() }), { email: email.trim(), mine }),
      async join(code) {
        const answer = await ask({ do: "join", code, kind: deviceKind() });
        await begin(answer, { email: null, mine: answer.me.role === "grownup" });
      },
      invite: (a) => ask({ do: "invite", ...a }, key()),
      devices: async () => (await ask<{ devices: DeviceInfo[] }>({ do: "devices" }, key())).devices,
      removeDevice: (id) => ask({ do: "removeDevice", id }, key()),
      changePassword: ({ password, next }) => ask({ do: "password", email: sync.link()?.email, password, next }, key()),
      async signOut() {
        // Best to tell the server, but being offline shouldn't trap anyone.
        await ask({ do: "signout" }, key()).catch(() => {});
        await sync.stop();
      },
      async remove({ password }) {
        await ask({ do: "deleteFamily", email: sync.link()?.email, password }, key());
        await sync.stop();
      },
    };
  }, [ask, sync, replace]);

  const refresh = useCallback(() => {
    setNow(Date.now());
    if (sync?.link()) {
      if (Lifecycle.currentState === "active" || sync.waiting()) sync.flush();
    } else if (current.current) replace(tick(current.current, makeCtx()));
  }, [replace, sync]);

  const load = useCallback(async () => {
    try {
      const [saved] = await Promise.all([storage.load(), sync?.load()]);
      current.current = saved.family;
      setLocal(saved.family);
      setDamaged(saved.damaged);
      busyAt.current = Date.now();
      refresh();
    } catch {
      setCannotSave(true);
    }
    setReady(true);
  }, [refresh, sync]);

  useEffect(() => {
    load();
    const timer = setInterval(refresh, 60_000);
    const life = Lifecycle.addEventListener("change", (s) => {
      if (s !== "active") return;
      busyAt.current = Date.now();
      refresh();
    });
    return () => {
      clearInterval(timer);
      life.remove();
    };
  }, [load, refresh]);

  // Hears what the rest of the family did, while someone is looking.
  const linked = !!link;
  useEffect(() => {
    if (!sync || !linked) return;
    const timer = setInterval(() => {
      const watched = Lifecycle.currentState === "active" && Date.now() - busyAt.current < QUIET;
      if (watched || sync.waiting()) sync.flush();
    }, LOOK_AGAIN);
    if (Platform.OS !== "web") return () => clearInterval(timer);
    const back = () => void sync.flush();
    window.addEventListener("online", back);
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", back);
    };
  }, [sync, linked]);

  // The same family open in two browser tabs: follow the other tab instead of overwriting it.
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const onStorage = (e: StorageEvent) => (e.key === FAMILY_KEY || e.key === LINK_KEY) && load();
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
    // While a family is still on its way there's no telling what's wanted.
    if (ready && !damaged && !(linked && !family)) photos.tidy(wanted.split(",")).catch(() => {});
  }, [ready, damaged, wanted, linked, family]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const offline = sync?.offline() ?? false;
  const waiting = sync?.waiting() ?? 0;
  const value = useMemo(
    () => ({ ready, family, now, damaged, cannotSave, toast, account, link, offline, waiting, say, replace, change, remember, photo }),
    [ready, family, now, damaged, cannotSave, toast, account, link, offline, waiting, say, replace, change, remember, photo]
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

/** What the kids call the grown-up holding this device. One who joined with a code has their own name. */
export function useMyName(): string {
  const { link } = useStore();
  const { parentName } = useFamily();
  return link && link.email === null ? link.name : parentName;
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
  const act = useCallback<KidStore["act"]>((rule, args) => change(rule, args, id), [change, id]);
  const value = useMemo(() => ({ kid, now, act }), [kid, now, act]);
  return <KidContext.Provider value={value}>{children}</KidContext.Provider>;
}

export function useKid(): KidStore {
  const store = useContext(KidContext);
  if (!store) throw new Error("useKid must be used inside KidProvider");
  return store;
}
