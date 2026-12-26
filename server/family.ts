/**
 * The family server. Keeps one copy of each family and lets its devices act on it.
 *
 * It runs the app's own money rules (src/domain), so what a device may do is decided here, not on the device.
 * Everything is one POST with a `do`. A device proves who it is with a key it was given when it signed in or joined.
 */
import { applyAction, type Action, type Who } from "../src/domain/actions";
import { checkFamily, tick } from "../src/domain/family";
import { need, RuleError } from "../src/domain/rules";
import { photoIds } from "../src/domain/selectors";
import type { Family } from "../src/domain/types";

type Row = Record<string, unknown>;
type Query = (text: string, params?: unknown[]) => Promise<Row[]>;
export type Db = { query: Query; begin<T>(work: (query: Query) => Promise<T>): Promise<T> };

/** Emails and passwords. Kept by Supabase, so this app never stores a password. */
export type Accounts = {
  /** The new account's id, or null when that email already has one. */
  create(email: string, password: string): Promise<string | null>;
  /** The account's id, or null when the email and password don't go together. */
  check(email: string, password: string): Promise<string | null>;
  setPassword(id: string, password: string): Promise<void>;
  remove(id: string): Promise<void>;
};

export type Options = { db: Db; accounts: Accounts; now?: () => number; /** New families stop at this many. */ mostFamilies?: number };

export type Me = Who & { name: string };
export type DeviceInfo = { id: string; name: string; /** "iPhone", "iPad", "Computer", or "" when it didn't say. */ kind: string; role: Who["role"]; kidId: string | null; seenAt: number; here: boolean };
/** What a device gets back after signing in, joining, or syncing. `family` is left out when the device already has the latest. */
export type Synced = { version: number; me: Me; family?: Family; refused: { id: string; message: string }[] };

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const CODE_LASTS = 15 * MINUTE;
const MOST_TRIES = 10;
const MOST_ACTIONS = 100;
const MOST_PHOTOS = 40;
/** A device can be offline this long and still have what it did keep its own date. */
const OFFLINE = 30 * DAY;
const REMEMBER = 500;
const BIGGEST = 4_000_000;
const BIGGEST_PHOTO = 800_000;

class SignedOut extends Error {}

type Device = Me & { id: string; family: string };
type Saved = { data: Family; version: number; zone: string; applied: string[] };

export function createServer({ db, accounts, now = Date.now, mostFamilies = 50 }: Options): (req: Request) => Promise<Response> {
  // Signing in

  async function newDevice(q: Query, family: string, me: Me, kind: unknown): Promise<string> {
    const key = randomKey();
    await q("insert into family_app.devices (family, key_hash, role, kid_id, name, kind, seen_at) values ($1, $2, $3, $4, $5, $6, $7)", [family, await sha256(key), me.role, me.kidId, me.name, typeof kind === "string" ? kind.slice(0, 20) : "", date(now())]);
    return key;
  }

  async function create(b: Body) {
    const { email, password } = login(b);
    need(password.length >= 8, "Use a password with at least 8 characters.");
    const family = readFamily(b.family);
    need(!family.sample, "Set up your own family first.");
    const zone = text(b.zone, 60);
    need(realZone(zone), "This device's time zone couldn't be read.");
    const name = text(b.name, 40);
    const [{ n }] = await db.query("select count(*)::int as n from family_app.families");
    need((n as number) < mostFamilies, "SmartSpenders is full for now. Your family still works on this device.");

    const owner = await accounts.create(email, password);
    need(owner, "That email already has an account. Sign in instead.");
    try {
      return await db.begin(async (q) => {
        const saved: Saved = { data: { ...family, lastKidId: null }, version: 1, zone, applied: [] };
        const [row] = await q("insert into family_app.families (owner, data, zone) values ($1, $2::text::jsonb, $3) returning id", [owner, JSON.stringify(saved.data), zone]);
        const me: Me = { role: "grownup", kidId: null, name };
        return { key: await newDevice(q, row.id as string, me, b.kind), ...answer(me, saved) };
      });
    } catch (e) {
      await accounts.remove(owner);
      throw e;
    }
  }

  /** Whose email and password these are. Says no when they're wrong, and to anyone who keeps guessing. */
  async function ownerBy(b: Body): Promise<string> {
    const { email, password } = login(b);
    const who = await sha256(`signin:${email}`);
    const [{ n }] = await db.query("select count(*)::int as n from family_app.tries where who = $1 and at > $2", [who, date(now() - CODE_LASTS)]);
    need((n as number) < MOST_TRIES, "That's a lot of tries. Wait 15 minutes, then try again.");
    const owner = await accounts.check(email, password);
    if (!owner) {
      await db.query("delete from family_app.tries where at < $1", [date(now() - DAY)]);
      await db.query("insert into family_app.tries (who, at) values ($1, $2)", [who, date(now())]);
      throw new RuleError("That email and password don't go together.");
    }
    return owner;
  }

  async function signin(b: Body) {
    const owner = await ownerBy(b);
    return db.begin(async (q) => {
      const [row] = await q("select id, data, version, zone, applied from family_app.families where owner = $1", [owner]);
      need(row, "There's no family on that account.");
      const saved = fromRow(row);
      const me: Me = { role: "grownup", kidId: null, name: saved.data.parentName };
      return { key: await newDevice(q, row.id as string, me, b.kind), ...answer(me, saved) };
    });
  }

  async function join(b: Body) {
    const code = String(b.code ?? "").toUpperCase().replace(/[^A-Z]/g, "");
    return db.begin(async (q) => {
      const [invite] = await q("delete from family_app.invites where code_hash = $1 returning family, role, kid_id, name, expires_at", [await sha256(`code:${code}`)]);
      need(invite && time(invite.expires_at) > now(), "That code didn't work. Codes last 15 minutes and work once, so ask for a new one.");
      const [row] = await q("select data, version, zone, applied from family_app.families where id = $1", [invite.family]);
      const me: Me = { role: invite.role as Me["role"], kidId: invite.kid_id as string | null, name: invite.name as string };
      return { key: await newDevice(q, invite.family as string, me, b.kind), ...answer(me, fromRow(row)) };
    });
  }

  // Everything below needs a key

  async function whoIs(key: string | null): Promise<Device> {
    const [d] = key ? await db.query("select id, family, role, kid_id, name, seen_at from family_app.devices where key_hash = $1", [await sha256(key)]) : [];
    if (!d) throw new SignedOut();
    if (now() - time(d.seen_at) > 5 * MINUTE) await db.query("update family_app.devices set seen_at = $2 where id = $1", [d.id, date(now())]);
    return { id: d.id as string, family: d.family as string, role: d.role as Me["role"], kidId: d.kid_id as string | null, name: d.name as string };
  }

  const read = async (q: Query, d: Device, lock = ""): Promise<Saved> => {
    const [row] = await q(`select data, version, zone, applied from family_app.families where id = $1 ${lock}`, [d.family]);
    if (!row) throw new SignedOut();
    return fromRow(row);
  };

  const caughtUp = (s: Saved): Family => tick(s.data, { now: now(), zone: s.zone, id: () => crypto.randomUUID() });

  async function sync(d: Device, b: Body): Promise<Synced> {
    const actions = readActions(b.actions);
    const known = Number(b.version) || 0;
    const seen = await read(db.query, d);
    // Most visits only ask "anything new?", so don't make them wait in line.
    if (!actions.length && caughtUp(seen) === seen.data) return answer(d, seen, known);

    return db.begin(async (q) => {
      const s = await read(q, d, "for update");
      const before = s.data;
      const refused: Synced["refused"] = [];
      const applied = [...s.applied];
      let data = caughtUp(s);
      for (const a of actions) {
        if (applied.includes(a.id)) continue;
        applied.push(a.id);
        try {
          const at = Math.min(now(), Math.max(a.at, now() - OFFLINE));
          data = readFamily(applyAction(data, a, d, { now: at, zone: s.zone }));
        } catch (e) {
          if (!(e instanceof RuleError)) console.error("refused", a.rule, e);
          refused.push({ id: a.id, message: e instanceof RuleError ? e.message : "That didn't work. Please try again." });
        }
      }
      const next: Saved = { ...s, data, applied: applied.slice(-REMEMBER), version: data === before ? s.version : s.version + 1 };
      await q("update family_app.families set data = $2::text::jsonb, version = $3, applied = $4::text::jsonb, updated_at = $5 where id = $1", [d.family, JSON.stringify(next.data), next.version, JSON.stringify(next.applied), date(now())]);
      await tidyPhotos(q, d.family, before, data);
      return answer(d, next, known, refused);
    });
  }

  /** A photo goes once a grown-up has answered. One that was sent but never handed in goes after a couple of days. */
  async function tidyPhotos(q: Query, family: string, before: Family, after: Family) {
    const wanted = after.kids.flatMap(photoIds);
    const answered = before.kids.flatMap(photoIds).filter((id) => !wanted.includes(id));
    await q("delete from family_app.photos where family = $1 and not (id = any($2::text[])) and (id = any($3::text[]) or created_at < $4)", [family, wanted, answered, date(now() - 2 * DAY)]);
  }

  async function addPhoto(d: Device, b: Body) {
    const id = text(b.id, 80);
    const picture = typeof b.picture === "string" ? b.picture : "";
    need(picture.length <= BIGGEST_PHOTO, "That photo is too big.");
    need(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(picture), "That photo can't be used. Try another one.");
    const [{ n }] = await db.query("select count(*)::int as n from family_app.photos where family = $1 and id <> $2", [d.family, id]);
    need((n as number) < MOST_PHOTOS, "There are a lot of photos waiting. Ask your grown-up to look at some first.");
    await db.query("insert into family_app.photos (family, id, picture, created_at) values ($1, $2, $3, $4) on conflict do nothing", [d.family, id, picture, date(now())]);
    return {};
  }

  async function photo(d: Device, b: Body) {
    const id = text(b.id, 80);
    const mine = view((await read(db.query, d)).data, d).kids.flatMap(photoIds).includes(id);
    const [row] = mine ? await db.query("select picture from family_app.photos where family = $1 and id = $2", [d.family, id]) : [];
    return { picture: (row?.picture as string) ?? null };
  }

  async function invite(d: Device, b: Body) {
    grownup(d);
    const role = b.role === "grownup" ? "grownup" : "kid";
    const kidId = role === "kid" && typeof b.kidId === "string" ? b.kidId : null;
    const name = text(b.name, 40);
    const { data } = await read(db.query, d);
    need(kidId === null || data.kids.some((k) => k.id === kidId), "That isn't here any more.");
    const code = randomCode();
    const expiresAt = now() + CODE_LASTS;
    await db.query("delete from family_app.invites where expires_at < $1", [date(now())]);
    await db.query("insert into family_app.invites (code_hash, family, role, kid_id, name, expires_at) values ($1, $2, $3, $4, $5, $6)", [await sha256(`code:${code.replace("-", "")}`), d.family, role, kidId, name, date(expiresAt)]);
    return { code, expiresAt };
  }

  async function devices(d: Device): Promise<{ devices: DeviceInfo[] }> {
    grownup(d);
    const { data } = await read(db.query, d);
    const rows = await db.query("select id, name, kind, role, kid_id, seen_at from family_app.devices where family = $1 order by created_at, id", [d.family]);
    return {
      devices: rows
        .filter((r) => r.kid_id === null || data.kids.some((k) => k.id === r.kid_id))
        .map((r) => ({ id: r.id as string, name: r.name as string, kind: r.kind as string, role: r.role as Me["role"], kidId: r.kid_id as string | null, seenAt: time(r.seen_at), here: r.id === d.id })),
    };
  }

  async function removeDevice(d: Device, b: Body) {
    grownup(d);
    await db.query("delete from family_app.devices where family = $1 and id::text = $2", [d.family, text(b.id, 80)]);
    return {};
  }

  async function signout(d: Device) {
    await db.query("delete from family_app.devices where id = $1", [d.id]);
    return {};
  }

  /** Being on the grown-up side isn't enough for these: kids learn PINs. */
  async function owner(d: Device, b: Body): Promise<string> {
    grownup(d);
    const id = await ownerBy(b);
    const [mine] = await db.query("select 1 from family_app.families where id = $1 and owner = $2", [d.family, id]);
    need(mine, "That's a different family's account.");
    return id;
  }

  async function password(d: Device, b: Body) {
    const next = typeof b.next === "string" ? b.next : "";
    need(next.length >= 8 && next.length <= 72, "Use a password with at least 8 characters.");
    await accounts.setPassword(await owner(d, b), next);
    return {};
  }

  async function deleteFamily(d: Device, b: Body) {
    // The family, its devices and its photos all go with the account.
    await accounts.remove(await owner(d, b));
    return {};
  }

  const open: Record<string, (b: Body) => Promise<object>> = { create, signin, join };
  const inside: Record<string, (d: Device, b: Body) => Promise<object>> = { sync, addPhoto, photo, invite, devices, removeDevice, signout, password, deleteFamily };

  return async (req) => {
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    try {
      const b = await readBody(req);
      const what = String(b.do);
      if (Object.hasOwn(open, what)) return json(200, await open[what](b));
      need(Object.hasOwn(inside, what), "This needs a newer version of SmartSpenders.");
      return json(200, await inside[what](await whoIs(req.headers.get("x-device")), b));
    } catch (e) {
      if (e instanceof SignedOut) return json(401, { error: "This device isn't connected to the family any more." });
      if (e instanceof RuleError) return json(400, { error: e.message });
      console.error(e);
      return json(500, { error: "Something went wrong on our side. Please try again." });
    }
  };
}

// What each device gets to see

/** A kid's own device never hears about the others' money, and no kid's device hears the PIN. */
function view(family: Family, who: Who): Family {
  if (who.role === "grownup") return family;
  const kids = who.kidId === null ? family.kids : family.kids.filter((k) => k.id === who.kidId);
  return { ...family, kids, pin: null, pinResetAt: null };
}

function answer(me: Me, s: Saved, known = 0, refused: Synced["refused"] = []): Synced {
  if (me.kidId !== null && !s.data.kids.some((k) => k.id === me.kidId)) throw new SignedOut();
  const { role, kidId, name } = me;
  return { version: s.version, me: { role, kidId, name }, refused, ...(known !== s.version && { family: view(s.data, me) }) };
}

const grownup = (d: Device) => need(d.role === "grownup", "Only a grown-up can do that.");

// Reading what was sent

type Body = Record<string, unknown>;

async function readBody(req: Request): Promise<Body> {
  need(Number(req.headers.get("content-length") ?? 0) <= BIGGEST, "That's too big to send.");
  const raw = await req.text();
  need(raw.length <= BIGGEST, "That's too big to send.");
  let body: unknown = null;
  try {
    body = JSON.parse(raw);
  } catch {
    // Falls through to the same answer.
  }
  need(req.method === "POST" && body && typeof body === "object", "That request didn't make sense.");
  return body as Body;
}

function text(v: unknown, longest: number): string {
  const s = typeof v === "string" ? v.trim() : "";
  need(s && s.length <= longest, "Something was missing. Please try again.");
  return s;
}

function login(b: Body): { email: string; password: string } {
  const email = (typeof b.email === "string" ? b.email : "").trim().toLowerCase();
  const password = typeof b.password === "string" ? b.password : "";
  need(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 200, "Enter your email address.");
  need(password && password.length <= 72, password ? "That password is too long." : "Enter your password.");
  return { email, password };
}

function readFamily(value: unknown): Family {
  let family: Family;
  try {
    family = checkFamily(value);
  } catch (e) {
    throw e instanceof RuleError ? e : new RuleError("That didn't look right, so it wasn't saved.");
  }
  need(JSON.stringify(family).length <= BIGGEST, "There's too much saved for this family already.");
  return family;
}

function readActions(value: unknown): Action[] {
  need(Array.isArray(value) && value.length <= MOST_ACTIONS, "That request didn't make sense.");
  return value.map((a: Partial<Action> | null) => {
    need(a && typeof a.id === "string" && a.id && a.id.length <= 80 && typeof a.at === "number" && Number.isFinite(a.at) && typeof a.rule === "string", "That request didn't make sense.");
    return { id: a.id, at: a.at, rule: a.rule, kidId: typeof a.kidId === "string" ? a.kidId : null, args: a.args ?? {} };
  });
}

function realZone(zone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

// Small things

const date = (ms: number) => new Date(ms).toISOString();
const time = (v: unknown) => new Date(v as string | Date).getTime();
const parsed = <T>(v: unknown): T => (typeof v === "string" ? JSON.parse(v) : v) as T;
const fromRow = (r: Row): Saved => ({ data: parsed<Family>(r.data), version: Number(r.version), zone: r.zone as string, applied: parsed<string[]>(r.applied) });

const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type, x-device", "access-control-allow-methods": "POST, OPTIONS", "access-control-max-age": "86400" };
const json = (status: number, body: object) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "content-type": "application/json", "cache-control": "no-store" } });

async function sha256(s: string): Promise<string> {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function randomKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
}

/** No I, L or O, which look like numbers, and no vowels or Y, so a code can't spell anything. 18 letters, 8 long: about 11 billion codes. */
const LETTERS = "BCDFGHJKMNPQRSTVWX";
function randomCode(): string {
  // 252 is the biggest multiple of 18 that fits in a byte. Using only those keeps every letter equally likely.
  const picked: string[] = [];
  while (picked.length < 8) for (const b of crypto.getRandomValues(new Uint8Array(16))) if (b < 252 && picked.length < 8) picked.push(LETTERS[b % 18]);
  return `${picked.slice(0, 4).join("")}-${picked.slice(4).join("")}`;
}
