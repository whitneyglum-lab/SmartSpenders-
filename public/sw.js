// Lets the app open without a connection. src/entry/offline.ts decides what's kept.
const hashed = /[.-][0-9a-f]{32}\./; // The name changes whenever the contents do, so a kept copy is always right.

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  if (e.request.method === "GET") e.respondWith(answer(e.request));
});

async function answer(request) {
  const kept = await caches.match(request, { ignoreSearch: true });
  if (!kept) return fetch(request);
  if (hashed.test(request.url)) return kept;
  // With one bar of signal at the checkout, don't wait long to find out.
  const tooSlow = new Promise((_, no) => setTimeout(no, 3000));
  return Promise.race([fetch(request), tooSlow]).catch(() => kept);
}
