// The live family server. All the thinking is in server/family.ts; this only connects it to Supabase.
// server.js is built from it: npm run build:server
import postgres from "npm:postgres@3.4.7";
import { createServer, supabaseAccounts } from "./server.js";

const env = (name: string) => Deno.env.get(name);
// Newer projects have named secret keys. Older ones have a single service key.
const secret = JSON.parse(env("SUPABASE_SECRET_KEYS") ?? "{}").default ?? env("SUPABASE_SERVICE_ROLE_KEY");

const sql = postgres(env("SUPABASE_DB_URL")!, { max: 3, idle_timeout: 20, prepare: false });

Deno.serve(
  createServer({
    db: {
      query: (text, params) => sql.unsafe(text, params),
      begin: (work) => sql.begin((tx) => work((text, params) => tx.unsafe(text, params))),
    },
    accounts: supabaseAccounts(env("SUPABASE_URL")!, secret),
    mostFamilies: Number(env("MOST_FAMILIES") ?? 50),
  })
);
