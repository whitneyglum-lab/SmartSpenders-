import { beforeEach, describe, expect, test, vi } from "vitest";
import { balances } from "../../src/domain/ledger";
import type { Family } from "../../src/domain/types";
import { createServer, type Accounts } from "../family";
import { testServer, twoKids } from "./helpers";

type Server = Awaited<ReturnType<typeof testServer>>;
let s: Server;
const LOGIN = { email: "sam@example.com", password: "correct horse" };
const DAY = 24 * 60 * 60 * 1000;
const PHOTO = "data:image/jpeg;base64,/9j/4AAQ";
beforeEach(async () => {
  s = await testServer();
});

const start = (family: Family = twoKids(), login = LOGIN) => s.send({ do: "create", ...login, family, zone: "America/New_York", name: "Sam" });
let n = 0;
const act = (key: string, rule: string, args: unknown = {}, kidId: string | null = "ada", more = {}) =>
  s.send({ do: "sync", version: 0, actions: [{ id: `a${++n}`, at: s.clock.now, kidId, rule, args, ...more }] }, key);
const look = (key: string, version = 0) => s.send({ do: "sync", version, actions: [] }, key);
const connect = async (key: string, who: object) => (await s.send({ do: "join", code: (await s.send({ do: "invite", ...who }, key)).code })).key as string;
const kidOf = (r: { family: Family }, id = "ada") => r.family.kids.find((k) => k.id === id)!;

describe("a grown-up's account", () => {
  test("starts from the family already on their device", async () => {
    const family = twoKids();
    const r = await start({ ...family, lastKidId: "ada" });
    expect(r).toMatchObject({ status: 200, version: 1, me: { role: "grownup", kidId: null, name: "Sam" } });
    expect(r.key).toMatch(/^[\w-]{40,}$/);
    expect(r.family).toEqual({ ...family, lastKidId: null });
  });

  test("opens the same family on another phone", async () => {
    await start();
    const r = await s.send({ do: "signin", ...LOGIN, email: " Sam@Example.com " });
    expect(r).toMatchObject({ status: 200, me: { role: "grownup" }, family: { parentName: "Sam" } });
  });
  test("a wrong password says so without saying which part was wrong", async () => {
    await start();
    const wrong = await s.send({ do: "signin", ...LOGIN, password: "wrong horse" });
    const nobody = await s.send({ do: "signin", ...LOGIN, email: "nobody@example.com" });
    expect(wrong).toMatchObject({ status: 400 });
    expect(wrong.error).toBe(nobody.error);
  });
  test("guessing gets stopped, and starts again later", async () => {
    await start();
    for (let i = 0; i < 10; i++) await s.send({ do: "signin", ...LOGIN, password: `guess ${i}!!` });
    expect(await s.send({ do: "signin", ...LOGIN })).toMatchObject({ status: 400, error: expect.stringMatching(/15 minutes/) });
    s.clock.now += 16 * 60 * 1000;
    expect(await s.send({ do: "signin", ...LOGIN })).toMatchObject({ status: 200 });
  });
  test.each([
    ["no @", { email: "sam", password: "correct horse" }, /email/i],
    ["a short password", { email: "a@b.co", password: "1234567" }, /8/],
  ])("needs a real email and password: %s", async (_n, login, says) => expect(await start(twoKids(), login)).toMatchObject({ status: 400, error: expect.stringMatching(says) }));
  test("one email, one family", async () => {
    await start();
    expect(await start()).toMatchObject({ status: 400, error: expect.stringMatching(/sign in/i) });
  });
  test("a damaged family isn't saved, and doesn't use up the email", async () => {
    const bad = twoKids();
    bad.kids[0].weekly = 1.5;
    expect(await start(bad)).toMatchObject({ status: 400 });
    expect(await start()).toMatchObject({ status: 200 });
  });
  test("the sample family stays a sample", async () => expect(await start({ ...twoKids(), sample: true })).toMatchObject({ status: 400 }));
  test("stops taking new families at the limit", async () => {
    s = await testServer(undefined, 1);
    await start();
    expect(await start(twoKids(), { ...LOGIN, email: "b@example.com" })).toMatchObject({ status: 400, error: expect.stringMatching(/full/i) });
    expect(await s.send({ do: "signin", ...LOGIN })).toMatchObject({ status: 200 });
  });
  test("a new password works and the old one stops", async () => {
    const { key } = await start();
    const change = (more: object) => s.send({ do: "password", ...LOGIN, next: "battery staple", ...more }, key);
    expect(await change({ next: "short" })).toMatchObject({ status: 400, error: expect.stringMatching(/8/) });
    expect(await change({ password: "a guess" })).toMatchObject({ status: 400, error: expect.stringMatching(/go together/) });
    expect(await change({})).toMatchObject({ status: 200 });
    expect(await s.send({ do: "signin", ...LOGIN })).toMatchObject({ status: 400 });
    expect(await s.send({ do: "signin", ...LOGIN, password: "battery staple" })).toMatchObject({ status: 200 });
  });
  test("only someone who knows this family's password can change it or delete everything", async () => {
    const { key } = await start();
    const other = { email: "alex@example.com", password: "battery staple" };
    await start(twoKids(), other);
    expect(await s.send({ do: "deleteFamily", ...LOGIN, password: "a guess" }, key)).toMatchObject({ status: 400 });
    expect(await s.send({ do: "deleteFamily", ...other }, key)).toMatchObject({ status: 400 });
    expect(await s.send({ do: "password", ...other, next: "mine now ok" }, key)).toMatchObject({ status: 400 });
    expect(await s.send({ do: "signin", ...LOGIN })).toMatchObject({ status: 200 });
    expect(await s.send({ do: "signin", ...other })).toMatchObject({ status: 200 });
  });
  test("deleting it deletes everything", async () => {
    const { key } = await start();
    const kid = await connect(key, { role: "kid", kidId: "ada", name: "Ada" });
    await s.send({ do: "addPhoto", id: "p1", picture: PHOTO }, kid);
    expect(await s.send({ do: "deleteFamily", ...LOGIN }, kid)).toMatchObject({ status: 400 });
    expect(await s.send({ do: "deleteFamily", ...LOGIN }, key)).toMatchObject({ status: 200 });
    expect(await look(kid)).toMatchObject({ status: 401 });
    const left = await s.pg.query("select (select count(*) from family_app.families) + (select count(*) from family_app.devices) + (select count(*) from family_app.photos) + (select count(*) from auth.users) as n");
    expect(left.rows[0]).toEqual({ n: 0 });
  });
});

describe("a kid's device", () => {
  test("joins with a code, and sees only that kid", async () => {
    const { key } = await start();
    const { code } = await s.send({ do: "invite", role: "kid", kidId: "ada", name: "Ada" }, key);
    expect(code).toMatch(/^[A-Z]{4}-[A-Z]{4}$/);
    const r = await s.send({ do: "join", code: code.toLowerCase().replace("-", " ") });
    expect(r).toMatchObject({ status: 200, me: { role: "kid", kidId: "ada", name: "Ada" } });
    expect(r.family.kids.map((k: { id: string }) => k.id)).toEqual(["ada"]);
    expect(JSON.stringify(r)).not.toContain("4821");
    expect(JSON.stringify(r)).not.toContain("Jules");
  });
  test("a code works once, and not after 15 minutes", async () => {
    const { key } = await start();
    const { code } = await s.send({ do: "invite", role: "kid", kidId: "ada", name: "Ada" }, key);
    await s.send({ do: "join", code });
    expect(await s.send({ do: "join", code })).toMatchObject({ status: 400 });
    const late = await s.send({ do: "invite", role: "kid", kidId: "ada", name: "Ada" }, key);
    s.clock.now += 16 * 60 * 1000;
    expect(await s.send({ do: "join", code: late.code })).toMatchObject({ status: 400 });
    expect(await s.send({ do: "join", code: "" })).toMatchObject({ status: 400 });
  });
  test("a tablet the kids share sees all of them, but not the PIN", async () => {
    const { key } = await start();
    const r = await look(await connect(key, { role: "kid", kidId: null, name: "Kids" }));
    expect(r.family.kids).toHaveLength(2);
    expect(r.family.pin).toBeNull();
  });
  test("can't approve, invite, list devices or sign up more grown-ups", async () => {
    const { key } = await start();
    await act(key, "postOpportunity", { title: "Sweep", emoji: "🧹", payout: 500, effort: "easy" });
    const kid = await connect(key, { role: "kid", kidId: "ada", name: "Ada" });
    const id = kidOf(await look(kid)).opportunities[0].id;
    await act(kid, "takeOpportunity", { id });
    await act(kid, "submitOpportunity", { id });
    const r = await act(kid, "approveOpportunity", { id });
    expect(r.refused[0].message).toMatch(/grown-up/i);
    expect(balances(kidOf(r)).total).toBe(0);
    for (const what of [{ do: "invite", role: "grownup", name: "Me" }, { do: "devices" }, { do: "removeDevice", id: "x" }, { do: "password", ...LOGIN, next: "mine now ok" }]) {
      expect(await s.send(what, kid)).toMatchObject({ status: 400 });
    }
  });
  test("is signed out when a grown-up removes it, or removes the kid", async () => {
    const { key } = await start();
    const one = await connect(key, { role: "kid", kidId: "ada", name: "Ada" });
    const two = await connect(key, { role: "kid", kidId: "jules", name: "Jules" });
    const { devices } = await s.send({ do: "devices" }, key);
    expect(devices.map((d: { name: string; here: boolean }) => [d.name, d.here])).toEqual([["Sam", true], ["Ada", false], ["Jules", false]]);
    await s.send({ do: "removeDevice", id: devices[1].id }, key);
    expect(await look(one)).toMatchObject({ status: 401 });
    expect(await look(two)).toMatchObject({ status: 200 });
    await act(key, "removeKid", { id: "jules" }, null);
    expect(await look(two)).toMatchObject({ status: 401 });
  });
  test("the list says what kind of device each one is", async () => {
    const { key } = await start();
    await s.send({ do: "signin", ...LOGIN, kind: "iPhone" });
    const { code } = await s.send({ do: "invite", role: "kid", kidId: "ada", name: "Ada" }, key);
    await s.send({ do: "join", code, kind: "iPad" });
    const { devices } = await s.send({ do: "devices" }, key);
    expect(devices.map((d: { kind: string }) => d.kind)).toEqual(["", "iPhone", "iPad"]);
  });
  test("a second grown-up can join with a code and approve things", async () => {
    const { key } = await start();
    const dad = await connect(key, { role: "grownup", name: "Dad" });
    const r = await act(dad, "addMoney", { amount: 500, label: "Hi", to: "spend" });
    expect(r).toMatchObject({ me: { role: "grownup", name: "Dad" }, refused: [] });
    expect(balances(kidOf(r)).spend).toBe(500);
  });
  test("a made-up key gets nothing", async () => {
    await start();
    expect(await look("nope")).toMatchObject({ status: 401 });
    expect(await s.send({ do: "sync", version: 0, actions: [] })).toMatchObject({ status: 401 });
  });
  test("can't invite someone else's kid", async () => {
    const { key } = await start();
    expect(await s.send({ do: "invite", role: "kid", kidId: "stranger", name: "X" }, key)).toMatchObject({ status: 400 });
  });
});

describe("keeping devices in step", () => {
  test("a chore goes from the kid's tablet to the grown-up's phone and back", async () => {
    const { key } = await start();
    const kid = await connect(key, { role: "kid", kidId: "ada", name: "Ada" });
    await act(key, "postOpportunity", { title: "Sweep", emoji: "🧹", payout: 1000, effort: "easy", needsPhoto: true });
    const { id } = kidOf(await look(kid)).opportunities[0];
    await act(kid, "takeOpportunity", { id });
    await s.send({ do: "addPhoto", id: "p1", picture: PHOTO }, kid);
    await act(kid, "submitOpportunity", { id, photoId: "p1" });

    expect(kidOf(await look(key)).opportunities[0]).toMatchObject({ status: "submitted", photoId: "p1" });
    expect(await s.send({ do: "photo", id: "p1" }, key)).toMatchObject({ picture: PHOTO });
    await act(key, "approveOpportunity", { id });
    expect(balances(kidOf(await look(kid))).total).toBe(1000);
    // Answered, so the photo is gone for good.
    expect(await s.send({ do: "photo", id: "p1" }, key)).toMatchObject({ picture: null });
    expect((await s.pg.query("select 1 from family_app.photos")).rows).toEqual([]);
  });
  test("the same action sent twice counts once", async () => {
    const { key } = await start();
    const again = { id: "same", at: s.clock.now, kidId: "ada", rule: "addMoney", args: { amount: 500, label: "Hi", to: "spend" } };
    await s.send({ do: "sync", version: 0, actions: [again] }, key);
    const r = await s.send({ do: "sync", version: 0, actions: [again] }, key);
    expect(balances(kidOf(r)).spend).toBe(500);
    expect(r.refused).toEqual([]);
  });
  test("two at the same moment both count", async () => {
    const { key } = await start();
    await Promise.all([1, 2, 3, 4].map(() => act(key, "addMoney", { amount: 100, label: "Hi", to: "spend" })));
    expect(balances(kidOf(await look(key))).spend).toBe(400);
  });
  test("one refused action doesn't stop the ones after it", async () => {
    const { key } = await start();
    const at = s.clock.now;
    const r = await s.send({ do: "sync", version: 0, actions: [
      { id: "x1", at, kidId: "ada", rule: "feedVault", args: { amount: 100 } },
      { id: "x2", at, kidId: "ada", rule: "addMoney", args: { amount: 500, label: "Hi", to: "spend" } },
      { id: "x3", at, kidId: "ada", rule: "openGift", args: null },
    ] }, key);
    expect(r.refused.map((x: { id: string }) => x.id)).toEqual(["x1", "x3"]);
    expect(balances(kidOf(r)).spend).toBe(500);
  });
  test("an action that would leave the family unreadable is refused", async () => {
    const { key } = await start();
    const kid = await connect(key, { role: "kid", kidId: "ada", name: "Ada" });
    const r = await act(kid, "setLook", { avatar: { not: "text" } });
    expect(r.refused).toHaveLength(1);
    expect(typeof kidOf(r).avatar).toBe("string");
  });
  test("one family can't fill up the whole server", async () => {
    const { key } = await start();
    const big = () => act(key, "sendCheer", { emoji: "👏", text: "x".repeat(2_500_000), from: "Sam" });
    expect((await big()).refused).toEqual([]);
    expect((await big()).refused).toEqual([{ id: expect.any(String), message: expect.stringMatching(/too much/) }]);
  });
  test("nothing new sends nothing back", async () => {
    const { key, version } = await start();
    const r = await look(key, version);
    expect(r).toMatchObject({ status: 200, version });
    expect(r.family).toBeUndefined();
  });
  test("paydays happen on the server, at midnight where the family lives", async () => {
    const { key } = await start();
    await act(key, "updateKid", { payday: 5 });
    await act(key, "updateKid", { payday: 6 });
    const total = async (at: string) => {
      s.clock.now = new Date(at).getTime();
      return balances(kidOf(await look(key))).total;
    };
    // Friday 11:59pm, then Saturday 12:01am, in New York.
    expect(await total("2026-01-10T04:59:00Z")).toBe(0);
    expect(await total("2026-01-10T05:01:00Z")).toBe(1000);
    expect(await total("2026-01-10T05:02:00Z")).toBe(1000);
    expect(await total("2026-01-17T04:59:00Z")).toBe(1000);
    expect(await total("2026-01-17T05:01:00Z")).toBe(2000);
  });
  test("a clock set forward on a tablet can't bring payday early", async () => {
    const { key } = await start();
    const kid = await connect(key, { role: "kid", kidId: "ada", name: "Ada" });
    const r = await act(kid, "sleepOnIt", { item: { title: "Gum", emoji: "🍬", price: 100, kind: "treat" } }, "ada", { at: s.clock.now + 300 * DAY });
    expect(balances(kidOf(r)).total).toBe(0);
    expect(kidOf(r).waits[0].at).toBe(s.clock.now);
  });
  test("something done offline keeps the day it was done", async () => {
    const { key } = await start();
    const at = s.clock.now - 2 * DAY;
    const r = await act(key, "sleepOnIt", { item: { title: "Gum", emoji: "🍬", price: 100, kind: "treat" } }, "ada", { at });
    expect(kidOf(r).waits[0].at).toBe(at);
  });
  test("a restored backup replaces the family for everyone and keeps the PIN", async () => {
    const { key } = await start();
    const kid = await connect(key, { role: "kid", kidId: "ada", name: "Ada" });
    const backup = twoKids();
    backup.kids[0].name = "Ada again";
    await act(key, "restoreFamily", { family: { ...backup, pin: null } }, null);
    expect((await look(key)).family.pin).toBe("4821");
    expect(kidOf(await look(kid)).name).toBe("Ada again");
  });
});

describe("photos", () => {
  test("only small JPEGs, and only so many", async () => {
    const { key } = await start();
    const add = (id: string, picture: string) => s.send({ do: "addPhoto", id, picture }, key);
    expect(await add("a", "data:text/html;base64,AAAA")).toMatchObject({ status: 400 });
    expect(await add("a", `data:image/jpeg;base64,"><script>`)).toMatchObject({ status: 400 });
    expect(await add("a", `data:image/jpeg;base64,${"A".repeat(900_000)}`)).toMatchObject({ status: 400 });
    for (let i = 0; i < 40; i++) expect(await add(`p${i}`, PHOTO)).toMatchObject({ status: 200 });
    expect(await add("one more", PHOTO)).toMatchObject({ status: 400 });
  });
  test("a kid can't see a brother's or sister's, and nobody sees another family's", async () => {
    const { key } = await start();
    await act(key, "startIdea", { title: "Dogs", emoji: "🐕", payout: 500, effort: "easy" }, "jules");
    const { id } = kidOf(await look(key), "jules").opportunities[0];
    await s.send({ do: "addPhoto", id: "pj", picture: PHOTO }, key);
    await act(key, "submitOpportunity", { id, photoId: "pj" }, "jules");
    const ada = await connect(key, { role: "kid", kidId: "ada", name: "Ada" });
    const others = await start(twoKids(), { ...LOGIN, email: "b@example.com" });
    expect(await s.send({ do: "photo", id: "pj" }, key)).toMatchObject({ picture: PHOTO });
    expect(await s.send({ do: "photo", id: "pj" }, ada)).toMatchObject({ picture: null });
    expect(await s.send({ do: "photo", id: "pj" }, others.key)).toMatchObject({ picture: null });
  });
});

describe("the front door", () => {
  test("lets browsers in from the app's website", async () => {
    const res = await s.handle(new Request("https://x.test/", { method: "OPTIONS" }));
    expect(res.status).toBe(204);
    expect(res.headers.get("access-control-allow-headers")).toContain("x-device");
  });
  test.each([["not json", "hello"], ["nothing", "null"], ["something unknown", '{"do":"constructor"}']])("answers %s politely", async (_n, body) => {
    const res = await s.handle(new Request("https://x.test/", { method: "POST", body }));
    expect(res.status).toBe(400);
    expect(await res.json()).toHaveProperty("error");
  });
  test("a problem on our side doesn't leak what went wrong", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    const broken = async () => {
      throw new Error('relation "family_app.devices" does not exist');
    };
    const handle = createServer({ db: { query: broken, begin: broken }, accounts: {} as Accounts });
    const res = await handle(new Request("https://x.test/", { method: "POST", headers: { "x-device": "any" }, body: '{"do":"devices"}' }));
    expect(res.status).toBe(500);
    expect(await res.text()).not.toMatch(/family_app|relation/);
    expect(quiet).toHaveBeenCalled();
    quiet.mockRestore();
  });
});
