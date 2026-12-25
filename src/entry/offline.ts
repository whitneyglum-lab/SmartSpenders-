import { Platform } from "react-native";

let last: Promise<void> = Promise.resolve();

/**
 * Web only: keeps a copy of exactly what this page loaded, so it opens with no connection.
 * Call once the fonts are in, and again when the board has loaded. Runs take turns, so one never tidies away what another just kept.
 */
export function keepForOffline(): Promise<void> {
  return (last = last.then(keep));
}

async function keep(): Promise<void> {
  if (Platform.OS !== "web" || __DEV__ || !("serviceWorker" in navigator)) return;
  try {
    await navigator.serviceWorker.register("sw.js");
    await navigator.serviceWorker.ready;
    const page = location.origin + location.pathname;
    const loaded = performance.getEntriesByType("resource").map((r) => r.name);
    const wanted = new Set([page, ...loaded.filter((url) => url.startsWith(location.origin))]);
    const cache = await caches.open("smartspenders");
    const app = document.querySelector<HTMLScriptElement>("script[src]")!.src;
    const updated = !(await cache.match(app));
    await cache.addAll([...wanted]);
    // Drop what an older version left behind. Otherwise keep it all: the board isn't loaded on every visit.
    if (updated) for (const { url } of await cache.keys()) if (!wanted.has(url)) await cache.delete(url);
  } catch {
    // Private windows and some browsers refuse. The app still works, just not offline.
  }
}
