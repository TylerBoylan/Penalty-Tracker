/* Clocked service worker.
   gigs/ had no worker of its own. budget/sw.js (stacked-v*) only controls /budget/.
   Bump CACHE when the shell should replace what an installed phone is holding. */
const CACHE = "clocked-sync-v15";
const SHELL = ["./index.html", "./audit.js", "./calls-speech.js", "./stacked-bridge.js", "./sync.js", "./schedule.json"];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith("clocked-") && key !== CACHE).map(key => caches.delete(key))
  )).then(() => self.clients.claim()));
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;
  // Network-first for the shell and for gigs/audits/*.json, so a morning diff is never served from cache while online.
  event.respondWith(fetch(request).then(response => {
    if (response && response.ok) {
      const copy = response.clone();
      caches.open(CACHE).then(cache => cache.put(request, copy)).catch(() => {});
    }
    return response;
  }).catch(() => caches.match(request, { ignoreSearch: true }).then(match => match || caches.match("./index.html"))));
});
