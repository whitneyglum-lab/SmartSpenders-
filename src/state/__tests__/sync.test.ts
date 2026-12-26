import { beforeEach, describe, expect, test, vi } from "vitest";
import { testServer, twoKids } from "../../../server/__tests__/helpers";
import { addMoney, feedVault } from "../../domain/bank";
import { seeBoard } from "../../domain/board";
import { addGoal, boostGoal } from "../../domain/goals";
import { balances } from "../../domain/ledger";
import { approveOpportunity, postOpportunity, submitOpportunity, takeOpportunity } from "../../domain/opportunities";
import { RuleError } from "../../domain/rules";
import { createAsk } from "../ask";
import { createSync } from "../sync";

const DAY = 24 * 60 * 60 * 1000;
const PHOTO = "data:image/jpeg;base64,/9j/4AAQ";
const CHORE = { title: "Sweep", emoji: "🧹", payout: 1000, effort: "easy" as const };
const BIKE = { title: "Bike", emoji: "🚲", target: 9000, category: "thing" as const, visual: "tree" as const };

function memory() {
  const data = new Map<string, string>();
  return { data, getItem: async (k: string) => data.get(k) ?? null, setItem: async (k: string, v: string) => void data.set(k, v), removeItem: async (k: string) => void data.delete(k) };
}

let s: Awaited<ReturnType<typeof testServer>>;
let n = 0;

function device(kv = memory()) {
  const net = { up: true, loseAnswers: false, sent: [] as string[], slow: null as Promise<void> | null };
  const photos: Record<string, string> = {};
  const seen = { refused: [] as string[], signedOut: 0 };
  const ask = createAsk("https://x.test/", async (url, init) => {
    if (!net.up) throw new TypeError("Failed to fetch");
    net.sent.push(JSON.parse(init!.body as string).do);
    const slow = net.slow;
    const res = await s.handle(new Request(url as string, init));
    await slow;
    if (net.loseAnswers) throw new TypeError("Failed to fetch");
    return res;
  });
  const sync = createSync({ ask, kv, now: () => s.clock.now, id: () => `d${++n}`, photo: async (id) => photos[id] ?? null, onChange: () => {}, onSaved: () => {}, onRefused: (m) => seen.refused.push(m), onSignedOut: () => seen.signedOut++ });
  return { sync, kv, net, photos, seen, ask, kid: (id = "ada") => sync.family()!.kids.find((k) => k.id === id)! };
}
type Device = ReturnType<typeof device>;

const LOGIN = { email: "sam@example.com", password: "correct horse" };
let phone: Device;
let tablet: Device;
beforeEach(async () => {
  s = await testServer();
  phone = device();
  tablet = device();
  await phone.sync.start(await phone.ask({ do: "create", ...LOGIN, family: twoKids(), zone: "America/New_York", name: "Sam" }), { email: LOGIN.email, mine: true });
  const { code } = await phone.ask({ do: "invite", role: "kid", kidId: "ada", name: "Ada" }, phone.sync.link()!.key);
  await tablet.sync.start(await tablet.ask({ do: "join", code }), { email: null, mine: false });
});

describe("two devices", () => {
  test("a chore is posted, done with a photo, and approved", async () => {
    phone.sync.act(postOpportunity, { ...CHORE, needsPhoto: true }, "ada");
    await phone.sync.flush();
    await tablet.sync.flush();
    const { id } = tablet.kid().opportunities[0];
    tablet.photos.p1 = PHOTO;
    tablet.sync.act(takeOpportunity, { id }, "ada");
    tablet.sync.act(submitOpportunity, { id, photoId: "p1" }, "ada");
    await tablet.sync.flush();
    expect(tablet.net.sent.slice(-2)).toEqual(["addPhoto", "sync"]);

    await phone.sync.flush();
    expect(phone.kid().opportunities[0].status).toBe("submitted");
    expect(await phone.sync.photo("p1")).toBe(PHOTO);
    phone.sync.act(approveOpportunity, { id }, "ada");
    await phone.sync.flush();
    await tablet.sync.flush();
    expect(balances(tablet.kid()).total).toBe(1000);
    expect(tablet.kid()).toEqual(phone.kid());
  });

  test("what you do shows straight away, before anyone else hears about it", () => {
    phone.sync.act(addMoney, { amount: 500, label: "Hi", to: "spend" }, "ada");
    expect(balances(phone.kid()).spend).toBe(500);
    expect(phone.sync.waiting()).toBe(1);
  });

  test("a rule that says no says it here and sends nothing", () => {
    expect(() => tablet.sync.act(feedVault, { amount: 100 }, "ada")).toThrow(RuleError);
    expect(() => tablet.sync.act(addMoney, { amount: 100, label: "Me", to: "spend" }, "ada")).toThrow(/grown-up/i);
    expect(tablet.sync.waiting()).toBe(0);
  });

  test("something that changes nothing isn't sent", () => {
    tablet.sync.act(seeBoard, {}, "ada");
    expect(tablet.sync.waiting()).toBe(0);
  });

  test("when both act at once and one can't happen any more, that person is told and both end up the same", async () => {
    phone.sync.act(postOpportunity, CHORE, "ada");
    await phone.sync.flush();
    await tablet.sync.flush();
    const { id } = tablet.kid().opportunities[0];
    const shared = device();
    await shared.sync.start(await shared.ask({ do: "signin", ...LOGIN }), { email: LOGIN.email, mine: false });
    tablet.sync.act(takeOpportunity, { id }, "ada");
    shared.sync.act(takeOpportunity, { id }, "ada");
    await tablet.sync.flush();
    await shared.sync.flush();
    expect(shared.seen.refused).toEqual(["That one has already moved on."]);
    expect(shared.kid()).toEqual(tablet.kid());
  });

  test("each remembers its own last kid", async () => {
    tablet.sync.remember("ada");
    await tablet.sync.flush();
    await phone.sync.flush();
    expect(tablet.sync.family()!.lastKidId).toBe("ada");
    expect(phone.sync.family()!.lastKidId).toBeNull();
  });
});

describe("no signal", () => {
  test("everything still works, and catches up later in the right order", async () => {
    phone.sync.act(addMoney, { amount: 3000, label: "Hi", to: "spend" }, "ada");
    await phone.sync.flush();
    await tablet.sync.flush();
    tablet.net.up = false;
    tablet.sync.act(addGoal, BIKE, "ada");
    tablet.sync.act(boostGoal, { goalId: tablet.kid().goals[0].id, amount: 1000 }, "ada");
    await tablet.sync.flush();
    expect(tablet.sync.offline()).toBe(true);
    expect(tablet.sync.waiting()).toBe(2);
    expect(balances(tablet.kid()).goals).toBe(1000);

    tablet.net.up = true;
    await tablet.sync.flush();
    expect(tablet.sync.offline()).toBe(false);
    expect(tablet.sync.waiting()).toBe(0);
    await phone.sync.flush();
    expect(phone.kid().goals[0].title).toBe("Bike");
    expect(balances(phone.kid())).toMatchObject({ goals: 1000, spend: 2000 });
    expect(phone.kid()).toEqual(tablet.kid());
  });

  test("closing the app doesn't lose what's waiting", async () => {
    tablet.net.up = false;
    tablet.sync.act(addGoal, BIKE, "ada");
    await tablet.sync.flush();
    const reopened = device(tablet.kv);
    expect(await reopened.sync.load()).toBe(true);
    expect(reopened.kid().goals[0].title).toBe("Bike");
    await reopened.sync.flush();
    await phone.sync.flush();
    expect(phone.kid().goals).toHaveLength(1);
  });

  test("an answer that got lost on the way back doesn't count anything twice", async () => {
    phone.net.loseAnswers = true;
    phone.sync.act(addMoney, { amount: 500, label: "Hi", to: "spend" }, "ada");
    await phone.sync.flush();
    expect(phone.sync.offline()).toBe(true);
    phone.net.loseAnswers = false;
    await phone.sync.flush();
    expect(balances(phone.kid()).spend).toBe(500);
  });

  test("payday still shows, and is the same one everyone gets", async () => {
    tablet.net.up = false;
    s.clock.now += 5 * DAY;
    await tablet.sync.flush();
    expect(balances(tablet.kid()).total).toBe(1000);
    tablet.net.up = true;
    await tablet.sync.flush();
    expect(balances(tablet.kid()).total).toBe(1000);
  });

  test("something done while an earlier one is on its way isn't lost", async () => {
    phone.sync.act(addMoney, { amount: 100, label: "1", to: "spend" }, "ada");
    const going = phone.sync.flush();
    phone.sync.act(addMoney, { amount: 200, label: "2", to: "spend" }, "ada");
    await going;
    await phone.sync.flush();
    expect(phone.sync.waiting()).toBe(0);
    await tablet.sync.flush();
    expect(balances(tablet.kid()).spend).toBe(300);
  });
});

describe("leaving", () => {
  test("a removed device forgets the family", async () => {
    const key = phone.sync.link()!.key;
    const { devices } = await phone.ask({ do: "devices" }, key);
    await phone.ask({ do: "removeDevice", id: devices[1].id }, key);
    await tablet.sync.flush();
    expect(tablet.seen.signedOut).toBe(1);
    expect(tablet.sync.family()).toBeNull();
    expect(tablet.kv.data.size).toBe(0);
  });
  test("signing out while something is on its way doesn't bring the family back", async () => {
    const going = phone.sync.flush();
    await phone.sync.stop();
    await going;
    expect(phone.sync.family()).toBeNull();
    expect(phone.kv.data.size).toBe(0);
  });
  test("an old answer doesn't land in the next family to use this device", async () => {
    let arrive = () => {};
    phone.net.slow = new Promise((yes) => (arrive = yes));
    phone.sync.act(addMoney, { amount: 500, label: "Hi", to: "spend" }, "ada");
    const old = phone.sync.flush();
    await vi.waitFor(() => expect(phone.net.sent.at(-1)).toBe("sync"));
    phone.net.slow = null;
    await phone.sync.stop();
    const other = twoKids();
    other.parentName = "Alex";
    await phone.sync.start(await phone.ask({ do: "create", email: "alex@example.com", password: "battery staple", family: other, zone: "America/New_York", name: "Alex" }), { email: "alex@example.com", mine: true });
    arrive();
    await old;
    expect(phone.sync.link()!.name).toBe("Alex");
    expect(phone.sync.family()!.parentName).toBe("Alex");
    expect(balances(phone.kid()).spend).toBe(0);
  });
  test("a damaged copy is fetched again instead of losing the connection", async () => {
    const [key] = tablet.kv.data.keys();
    const saved = JSON.parse(tablet.kv.data.get(key)!);
    tablet.kv.data.set(key, JSON.stringify({ ...saved, family: { broken: true } }));
    const reopened = device(tablet.kv);
    expect(await reopened.sync.load()).toBe(true);
    expect(reopened.sync.family()).toBeNull();
    await reopened.sync.flush();
    expect(reopened.kid().name).toBe("Ada");
  });
});

describe("asking the server", () => {
  test("a server in trouble is the same as no signal, so nothing is thrown away", async () => {
    const ask = createAsk("https://x.test/", async () => new Response("<html>Bad gateway</html>", { status: 502 }));
    await expect(ask({ do: "devices" })).rejects.toThrow(/connection/i);
  });
  test("gives up on a connection that hangs", async () => {
    vi.useFakeTimers();
    const ask = createAsk("https://x.test/", (_u, init) => new Promise((_y, no) => init!.signal!.addEventListener("abort", () => no(new Error("aborted")))));
    const waiting = expect(ask({ do: "devices" })).rejects.toThrow(/connection/i);
    await vi.advanceTimersByTimeAsync(30_000);
    await waiting;
    vi.useRealTimers();
  });
});
