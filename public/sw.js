const SHELL = "maestro-shell-v2";
const TILES = "maestro-tiles-v2";

function scopePath() {
  return new URL(self.registration.scope).pathname;
}

function inApp(url) {
  return url.origin === self.location.origin && url.pathname.startsWith(scopePath());
}

function isTile(hostname) {
  return hostname.endsWith("kartverket.no") || hostname.endsWith("kartverket.no.");
}

async function networkFirst(cacheName, request) {
  const cache = await caches.open(cacheName);
  try {
    const fresh = await fetch(request);
    if (fresh.ok) cache.put(request, fresh.clone());
    return fresh;
  } catch (error) {
    const cached = await cache.match(request);
    if (cached) return cached;
    if (request.mode === "navigate") {
      const home = await cache.match(new URL("./", self.registration.scope));
      if (home) return home;
      const index = await cache.match(new URL("index.html", self.registration.scope));
      if (index) return index;
    }
    throw error;
  }
}

async function cacheFirst(cacheName, request) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;
  const fresh = await fetch(request);
  if (fresh.ok) cache.put(request, fresh.clone());
  return fresh;
}

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => key !== SHELL && key !== TILES).map((key) => caches.delete(key)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (isTile(url.hostname)) {
    event.respondWith(cacheFirst(TILES, request));
    return;
  }
  if (inApp(url)) event.respondWith(networkFirst(SHELL, request));
});
