/* Service worker: lets the case system open without a connection.
   The page and the database library are kept on the phone. Data requests go to the network
   and are handled by the app itself (it keeps its own copy of your records). */
const V = "pho-shell-v2";
const CDN = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./logo.png", CDN];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(V).then(c => Promise.allSettled(SHELL.map(u => c.add(u)))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET") return;
  if (/supabase\.co$/.test(url.hostname)) return;           // records and files: never cached here
  const own = url.origin === location.origin;
  if (req.mode === "navigate" || (own && /\/(index\.html)?$/.test(url.pathname))) {
    // the page: newest copy when online, saved copy when offline
    e.respondWith(fetch(req).then(r => { const copy = r.clone(); caches.open(V).then(c => c.put("./index.html", copy)); return r; })
      .catch(() => caches.match("./index.html").then(r => r || caches.match("./"))));
    return;
  }
  if (own || url.href === CDN || url.hostname === "cdn.jsdelivr.net") {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => { if (r && r.ok) { const copy = r.clone(); caches.open(V).then(c => c.put(req, copy)); } return r; })));
  }
});
