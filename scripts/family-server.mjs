// The real family server with a real (in-memory) database, for browser tests to talk to.
import { build } from "esbuild";

const outfile = "node_modules/.cache/family-server.mjs";
await build({ entryPoints: ["server/__tests__/helpers.ts"], bundle: true, platform: "node", format: "esm", packages: "external", outfile, logLevel: "error" });
const { testServer } = await import(new URL(`../${outfile}`, import.meta.url).href);

export async function familyServer(at) {
  const { handle, pg } = await testServer(at.getTime(), undefined, true);
  return { handle, close: () => pg.close() };
}

/** Answers every page in this browser context that asks the family server something. Set `up` to false and it goes quiet. */
export async function connect(context, server) {
  const net = { up: true };
  await context.route("**/functions/v1/family", async (route) => {
    if (!net.up) return route.abort("internetdisconnected");
    const r = route.request();
    const res = await server.handle(new Request("https://family.test/", { method: r.method(), headers: await r.allHeaders(), body: r.postData() ?? undefined }));
    await route.fulfill({ status: res.status, headers: Object.fromEntries(res.headers), body: await res.text() });
  });
  return net;
}
