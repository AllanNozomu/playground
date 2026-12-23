// Offline support when the page is served over http(s), e.g. GitHub Pages.
// It caches only this page's own files. Online, it fetches them fresh (so updates show
// up) and refreshes the cache; offline, it serves the cached copy.
// Nothing typed into the page passes through here: the page sends no requests.
"use strict";

const CACHE = "dev-utils-v1";
const FILES = ["./", "index.html", "style.css", "codecs.js", "gen.js", "strings.js", "numbers.js", "app.js"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("dev-utils-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || !req.url.startsWith(self.registration.scope)) return;
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || Response.error())),
  );
});
