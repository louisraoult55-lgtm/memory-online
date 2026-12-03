// Notre voyage en Chine — garde toute l'appli dans le téléphone pour qu'elle marche sans internet.
// Change le numéro de version à chaque mise à jour de l'appli.
const CACHE = "chine-v34";
const FILES = ["./", "./index.html", "./manifest.webmanifest", "./icon.png", "./fonts/barlow-600.woff2", "./fonts/barlow-700.woff2", "./fonts/xiaowei.woff2"];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.all(FILES.map((f) => c.add(f).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const cached = await c.match(req, { ignoreSearch: true });
    const network = fetch(req)
      .then((r) => { if (r && r.ok) c.put(req, r.clone()); return r; })
      .catch(() => null);
    if (cached) { e.waitUntil(network); return cached; }
    const r = await network;
    if (r) return r;
    if (req.mode === "navigate") {
      const page = (await c.match("./index.html")) || (await c.match("./"));
      if (page) return page;
    }
    return new Response("Hors ligne", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  })());
});
