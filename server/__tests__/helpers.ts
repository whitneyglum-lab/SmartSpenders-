import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { newFamily } from "../../src/domain/family";
import { ctx, makeKid } from "../../src/domain/__tests__/helpers";
import type { Family } from "../../src/domain/types";
import { createServer, type Accounts, type Db } from "../family";

const SCHEMA = readFileSync("supabase/migrations/20261226000000_family_accounts.sql", "utf8");

/** A real Postgres, in memory, with the same tables as the live one. */
export async function testDb() {
  const pg = new PGlite();
  await pg.exec(`create schema auth; create table auth.users (id uuid primary key default gen_random_uuid(), email text unique, password text); ${SCHEMA}`);
  const db: Db = {
    query: async (text, params) => (await pg.query<Record<string, unknown>>(text, params)).rows,
    begin: (work) => pg.transaction((tx) => work(async (text, params) => (await tx.query<Record<string, unknown>>(text, params)).rows)) as never,
  };
  const accounts: Accounts = {
    create: async (email, password) => ((await pg.query("insert into auth.users (email, password) values ($1, $2) on conflict do nothing returning id", [email, password])).rows[0] as { id: string } | undefined)?.id ?? null,
    check: async (email, password) => ((await pg.query("select id from auth.users where email = $1 and password = $2", [email, password])).rows[0] as { id: string } | undefined)?.id ?? null,
    setPassword: async (id, password) => void (await pg.query("update auth.users set password = $2 where id = $1", [id, password])),
    remove: async (id) => void (await pg.query("delete from auth.users where id = $1", [id])),
  };
  return { pg, db, accounts };
}

let shared: ReturnType<typeof testDb> | null = null;

/** Every test gets an empty database. Emptying one is much faster than starting one, unless several run at once: then each needs its `own`. */
export async function testServer(start = new Date(2026, 0, 7, 12).getTime(), most?: number, own = false) {
  const { pg, db, accounts } = await (own ? testDb() : (shared ??= testDb()));
  await pg.exec("truncate auth.users, family_app.tries cascade");
  const clock = { now: start };
  const handle = createServer({ db, accounts, now: () => clock.now, mostFamilies: most });
  const send = async (body: object, key?: string) => {
    const res = await handle(new Request("https://x.test/", { method: "POST", headers: { "content-type": "application/json", ...(key && { "x-device": key }) }, body: JSON.stringify(body) }));
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return { status: res.status, ...((await res.json()) as any) };
  };
  return { pg, handle, clock, send };
}

export function twoKids(): Family {
  return { ...newFamily({ parentName: "Sam", pin: "4821" }, ctx()), kids: [{ ...makeKid({ onboarded: true }), id: "ada", name: "Ada" }, { ...makeKid({ onboarded: true }), id: "jules", name: "Jules" }] };
}
