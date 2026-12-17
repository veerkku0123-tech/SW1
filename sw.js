const CACHE_NAME = "veer-cf-lazy-26981740";
const CORE = ["./", "./index.html", "./app.css?v=26981740", "./app.js?v=26981740", "./veer_warm_frame.html", "./chunks_manifest.json?v=26981740", "./hls.min.js?v=26981740", "./thumbs.json?v=26981740"];

self.addEventListener("install", (ev) => {
  self.skipWaiting();
  ev.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(CORE)).catch(() => {}));
});

self.addEventListener("activate", (ev) => {
  ev.waitUntil(
    caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (ev) => {
  const req = ev.request;
  if (req.method !== "GET") return;
  const u = new URL(req.url);
  if (u.origin !== self.location.origin) return;
  if (u.pathname.startsWith("/proxy") || u.pathname.startsWith("/api/") || u.pathname.startsWith("/veer_warm_frame") || u.pathname.startsWith("/frame_player")) return;

  if (u.pathname.endsWith(".json") || u.pathname.endsWith(".js") || u.pathname.endsWith(".css") || u.pathname.endsWith(".svg")) {
    ev.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res && res.ok) {
          const cp = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, cp));
        }
        return res;
      }))
    );
    return;
  }

  ev.respondWith(
    fetch(req).then((res) => {
      if (res && res.ok) {
        const cp = res.clone();
        caches.open(CACHE_NAME).then((c) => c.put(req, cp));
      }
      return res;
    }).catch(() => caches.match(req).then((h) => h || caches.match("./index.html")))
  );
});
