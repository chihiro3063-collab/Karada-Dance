// からだダンス PWA service worker
// 更新時は CACHE のバージョンを上げること（例: karada-dance-v2）
const CACHE = "karada-dance-v1";
const CORE = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  // MediaPipe CDN / モデル: キャッシュ優先（初回オンラインで取得後はオフラインでも使える範囲で）
  const isCdn = url.hostname === "cdn.jsdelivr.net" || url.hostname === "storage.googleapis.com";
  if (isCdn) {
    e.respondWith(
      caches.open(CACHE).then(async (cache) => {
        const hit = await cache.match(e.request);
        if (hit) return hit;
        const res = await fetch(e.request);
        if (res && (res.ok || res.type === "opaque")) cache.put(e.request, res.clone());
        return res;
      })
    );
    return;
  }
  if (url.origin !== self.location.origin) return;
  // 自サイト: キャッシュ優先、なければネットワーク。画面遷移は index にフォールバック
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      return fetch(e.request).catch(() => {
        if (e.request.mode === "navigate") return caches.match("./index.html");
        throw new Error("offline");
      });
    })
  );
});
