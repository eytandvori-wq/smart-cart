// Offline support for the Quidditch game. Scope: this folder only.
// Bump VERSION when files change so phones pick up the update.
const VERSION = "quidditch-v1";
const FILES = [
  "./", "index.html", "manifest.webmanifest", "css/style.css",
  "js/main.js", "js/data.js", "js/storage.js", "js/sim.js", "js/render.js", "js/audio.js", "vendor/three.module.min.js",
  "fonts/suez-one-hebrew-400-normal.woff2", "fonts/suez-one-latin-400-normal.woff2", "fonts/assistant-hebrew-wght-normal.woff2", "fonts/assistant-latin-wght-normal.woff2",
  "icons/icon.svg", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("quidditch-") && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Cache first (works offline, opens instantly), then refresh the cached copy in the background.
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith(
    caches.open(VERSION).then(async (cache) => {
      const cached = await cache.match(e.request, { ignoreSearch: true });
      const network = fetch(e.request)
        .then((res) => { if (res.ok) cache.put(e.request, res.clone()); return res; })
        .catch(() => null);
      if (cached) { e.waitUntil(network); return cached; }
      const res = await network;
      return res || (e.request.mode === "navigate" ? cache.match("index.html") : Response.error());
    })
  );
});
