import type { Me, Synced } from "../../server/family";
import { applyAction, nameOf, type Action } from "../domain/actions";
import { checkFamily, tick } from "../domain/family";
import { RuleError } from "../domain/rules";
import type { Ctx, Family } from "../domain/types";
import { Offline, SignedOut, type Ask } from "./ask";
import type { KeyValue } from "./storage";

/** How this device is connected to its family. */
export type Link = Me & {
  key: string;
  /** Only on devices that signed in with it. */
  email: string | null;
  /** One grown-up's own phone, so it opens on their side without a PIN. */
  mine: boolean;
};

/** `family` is the last copy from the server. `pending` is what happened here since, oldest first. */
type Saved = { link: Link; version: number; family: Family | null; pending: Action[]; lastKidId: string | null };

type Options = {
  ask: Ask;
  kv: KeyValue;
  now: () => number;
  id: () => string;
  /** A photo kept on this device. */
  photo: (id: string) => Promise<string | null>;
  onChange: () => void;
  /** False when this device wouldn't keep it, so closing the app would lose what's waiting. */
  onSaved: (saved: boolean) => void;
  onRefused: (message: string) => void;
  onSignedOut: () => void;
};

export const LINK_KEY = "smartspenders/link";
const BATCH = 50;

/**
 * Keeps this device in step with the rest of the family.
 *
 * What someone does here is shown at once and put in a queue. The server plays the queue on its own copy, by the same
 * rules, and its answer replaces ours. So the server always has the last word, and nothing waits for a connection.
 */
export function createSync({ ask, kv, now, id, photo, onChange, onSaved, onRefused, onSignedOut }: Options) {
  let saved: Saved | null = null;
  let offline = false;
  let shown: Family | null = null;
  let running: Promise<void> | null = null;
  let last: Promise<unknown> = Promise.resolve();

  const who = (l: Link) => ({ role: l.role, kidId: l.kidId });

  function show(): Family | null {
    if (!saved?.family) return null;
    let family = { ...saved.family, lastKidId: saved.lastKidId };
    // The server posts paydays. Without one to ask, work them out here; they come out the same.
    if (offline) family = tick(family, { now: now(), id });
    for (const a of saved.pending) {
      try {
        family = applyAction(family, a, who(saved.link), { now: a.at });
      } catch (e) {
        // Something from another device got in the way. The server will say so when it gets there.
        if (!(e instanceof RuleError)) throw e;
      }
    }
    return family;
  }

  function set(next: Saved | null) {
    saved = next;
    shown = show();
    const text = saved && JSON.stringify(saved);
    last = last.then(() => (text ? kv.setItem(LINK_KEY, text) : kv.removeItem(LINK_KEY))).then(
      () => onSaved(true),
      () => onSaved(false)
    );
    onChange();
  }

  async function run() {
    const key = saved?.link.key;
    if (!key) return;
    const still = () => (saved?.link.key === key ? saved : null);
    try {
      do {
        const batch = saved!.pending.slice(0, BATCH);
        let answer: Synced;
        try {
          await sendPhotos(batch, key);
          answer = await ask<Synced>({ do: "sync", version: saved!.family ? saved!.version : 0, actions: batch }, key);
        } catch (e) {
          if (!(e instanceof RuleError)) throw e;
          // The server couldn't make sense of these, and asking again won't help.
          const now = still();
          if (now) set({ ...now, pending: without(now.pending, batch) });
          return onRefused(e.message);
        }
        const now = still();
        if (!now) return;
        const nothingNew = !offline && !batch.length && !answer.family;
        offline = false;
        if (!nothingNew) set({ ...now, link: { ...now.link, ...answer.me }, ...(answer.family && { version: answer.version, family: answer.family }), pending: without(now.pending, batch) });
        for (const r of answer.refused) onRefused(r.message);
      } while (still()?.pending.length);
    } catch (e) {
      if (!still()) return;
      if (e instanceof SignedOut) {
        set(null);
        return onSignedOut();
      }
      if (!(e instanceof Offline)) throw e;
      offline = true;
      shown = show();
      onChange();
    }
  }

  /** Photos go first, so a grown-up never sees "done" without one. */
  async function sendPhotos(batch: Action[], key: string) {
    for (const a of batch) {
      const photoId = a.rule === "submitOpportunity" && (a.args as { photoId?: string }).photoId;
      const picture = photoId && (await photo(photoId).catch(() => null));
      if (picture) await ask({ do: "addPhoto", id: photoId, picture }, key).catch((e) => (e instanceof RuleError ? onRefused(e.message) : Promise.reject(e)));
    }
  }

  return {
    family: () => shown,
    link: () => saved?.link ?? null,
    offline: () => offline,
    waiting: () => saved?.pending.length ?? 0,

    /** Reads what was saved last time. False when this device isn't connected to a family. */
    async load(): Promise<boolean> {
      const raw = await kv.getItem(LINK_KEY);
      const found = raw ? (JSON.parse(raw) as Saved) : null;
      if (found) {
        try {
          if (found.family) checkFamily(found.family);
        } catch {
          // The server has a good copy, so this one can just be fetched again.
          found.family = null;
        }
        // Another tab may have saved without knowing about what's waiting here. Sending something twice is harmless.
        const ours = saved?.link.key === found.link.key ? saved.pending : [];
        found.pending = [...without(found.pending, ours), ...ours];
      }
      saved = found;
      shown = show();
      onChange();
      return !!found;
    },

    /** Begins with what the server said to signing up, signing in, or a code. */
    async start(a: Synced & { key: string }, more: Pick<Link, "email" | "mine">) {
      offline = false;
      set({ link: { ...a.me, ...more, key: a.key }, version: a.version, family: a.family!, pending: [], lastKidId: a.me.kidId });
      await last;
    },

    /** Does something here and now. Throws a RuleError when the rules say no. */
    act<T, A>(rule: (on: T, args: A, ctx: Ctx) => T, args: A, kidId: string | null) {
      if (!saved || !shown) return;
      const action: Action = { id: id(), at: now(), kidId, rule: nameOf(rule), args };
      if (same(applyAction(shown, action, who(saved.link), { now: action.at }), shown)) return;
      set({ ...saved, pending: [...saved.pending, action] });
    },

    /** Sends what's waiting and hears what's new. */
    flush: (): Promise<void> => (running ??= run().finally(() => (running = null))),

    /** Which kid used this device last. Nobody else needs to know. */
    remember(kidId: string | null) {
      if (saved && saved.lastKidId !== kidId) set({ ...saved, lastKidId: kidId });
    },

    photo: async (photoId: string): Promise<string | null> => (saved ? (await ask<{ picture: string | null }>({ do: "photo", id: photoId }, saved.link.key)).picture : null),

    async stop() {
      offline = false;
      set(null);
      await last;
    },
  };
}

export type Sync = ReturnType<typeof createSync>;

function without(list: Action[], gone: Action[]): Action[] {
  const ids = new Set(gone.map((a) => a.id));
  return list.filter((a) => !ids.has(a.id));
}

const same = (a: Family, b: Family): boolean =>
  a.kids.length === b.kids.length && a.kids.every((k, i) => k === b.kids[i]) && (Object.keys(a) as (keyof Family)[]).every((k) => k === "kids" || a[k] === b[k]);
