import { Platform } from "react-native";

/**
 * Web only: keeps a copy of exactly what this page loaded, so it opens with no connection.
 * Call once the fonts are in, which is when everything has been loaded.
 */
export async function keepForOffline(): Promise<void> {
  if (Platform.OS !== "web" || __DEV__ || !("serviceWorker" in navigator)) return;
  try {
    await navigator.serviceWorker.register("sw.js");
    await navigator.serviceWorker.ready;
    const page = location.origin + location.pathname;
    const loaded = performance.getEntriesByType("resource").map((r) => r.name);
    const wanted = new Set([page, ...loaded.filter((url) => url.startsWith(location.origin))]);
    const cache = await caches.open("smartspenders");
    await cache.addAll([...wanted]);
    // Drop what older versions left behind.
    for (const { url } of await cache.keys()) if (!wanted.has(url)) await cache.delete(url);
  } catch {
    // Private windows and some browsers refuse. The app still works, just not offline.
  }
}
