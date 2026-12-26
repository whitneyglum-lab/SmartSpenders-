/**
 * The same journey against a real server, to check that everything is connected. Leaves nothing behind.
 *   FAMILY_URL=https://<project>.supabase.co/functions/v1/family npx vitest run live
 */
import { describe, expect, test } from "vitest";
import { balances } from "../../src/domain/ledger";
import type { Family } from "../../src/domain/types";
import { twoKids } from "./helpers";

const url = process.env.FAMILY_URL;

describe.skipIf(!url)("a real server", () => {
  const send = async (body: object, key?: string) => {
    const res = await fetch(url!, { method: "POST", headers: { "content-type": "application/json", ...(key && { "x-device": key }) }, body: JSON.stringify(body) });
    return { status: res.status, ...((await res.json()) as any) };
  };
  const act = (key: string, rule: string, args: unknown) => send({ do: "sync", version: 0, actions: [{ id: crypto.randomUUID(), at: Date.now(), kidId: "ada", rule, args }] }, key);
  const ada = (r: { family: Family }) => r.family.kids.find((k) => k.id === "ada")!;

  test("carries a chore from a kid's tablet to a grown-up's phone and back", { timeout: 60_000 }, async () => {
    const login = { email: `check-${crypto.randomUUID()}@example.com`, password: `Check-${crypto.randomUUID()}` };
    const family = twoKids();
    // Not due for a while, so no payday lands in the middle of this.
    family.kids.forEach((k) => (k.nextPaydayAt = Date.now() + 5 * 24 * 60 * 60 * 1000));

    let password = login.password;
    const phone = await send({ do: "create", ...login, family, zone: "America/New_York", name: "Sam" });
    expect(phone).toMatchObject({ status: 200, version: 1 });
    try {
      expect(await send({ do: "create", ...login, family, zone: "America/New_York", name: "Sam" })).toMatchObject({ status: 400, error: expect.stringMatching(/sign in/i) });
      expect(await send({ do: "signin", ...login, password: "not the password" })).toMatchObject({ status: 400, error: expect.stringMatching(/go together/) });

      const { code } = await send({ do: "invite", role: "kid", kidId: "ada", name: "Ada" }, phone.key);
      const tablet = await send({ do: "join", code });
      expect(tablet).toMatchObject({ status: 200, me: { role: "kid", kidId: "ada" } });
      expect(tablet.family.kids).toHaveLength(1);

      const { id } = ada(await act(phone.key, "postOpportunity", { title: "Sweep", emoji: "🧹", payout: 1000, effort: "easy", needsPhoto: true })).opportunities[0];
      await act(tablet.key, "takeOpportunity", { id });
      const picture = `data:image/jpeg;base64,${"A".repeat(120_000)}`;
      expect(await send({ do: "addPhoto", id: "p1", picture }, tablet.key)).toMatchObject({ status: 200 });
      await act(tablet.key, "submitOpportunity", { id, photoId: "p1" });
      expect((await act(tablet.key, "approveOpportunity", { id })).refused).toHaveLength(1);

      expect(await send({ do: "photo", id: "p1" }, phone.key)).toMatchObject({ picture });
      expect(balances(ada(await act(phone.key, "approveOpportunity", { id }))).total).toBe(1000);
      expect(await send({ do: "photo", id: "p1" }, phone.key)).toMatchObject({ picture: null });

      await Promise.all([1, 2, 3, 4, 5].map(() => act(phone.key, "addMoney", { amount: 100, label: "Hi", to: "spend" })));
      const seen = await send({ do: "sync", version: 0, actions: [] }, tablet.key);
      expect(balances(ada(seen)).total).toBe(1500);
      expect((await send({ do: "sync", version: seen.version, actions: [] }, tablet.key)).family).toBeUndefined();

      const next = `New-${crypto.randomUUID()}`;
      expect(await send({ do: "password", ...login, next }, phone.key)).toMatchObject({ status: 200 });
      password = next;
      expect(await send({ do: "signin", ...login, password })).toMatchObject({ status: 200 });
      expect((await send({ do: "devices" }, phone.key)).devices).toHaveLength(3);
      expect(await send({ do: "sync", version: 0, actions: [] }, "made-up")).toMatchObject({ status: 401 });
    } finally {
      expect(await send({ do: "deleteFamily", ...login, password }, phone.key)).toMatchObject({ status: 200 });
    }
    expect(await send({ do: "sync", version: 0, actions: [] }, phone.key)).toMatchObject({ status: 401 });
  });
});
