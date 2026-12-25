// Serves an exported web build the way GitHub Pages does, under /SmartSpenders-/.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";

export const BASE = "/SmartSpenders-";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".webmanifest": "application/manifest+json", ".ttf": "font/ttf", ".png": "image/png", ".svg": "image/svg+xml" };

export function serve(dir, port = 0) {
  const server = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (!path.startsWith(BASE)) return void res.writeHead(404).end();
    const file = normalize(path.slice(BASE.length)).replace(/^[/\\]+/, "") || "index.html";
    if (file.startsWith("..")) return void res.writeHead(404).end();
    try {
      const body = await readFile(join(dir, file));
      res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" }).end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  return new Promise((resolve) => server.listen(port, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${server.address().port}${BASE}/`, close: () => (server.close(), server.closeAllConnections()) })));
}
