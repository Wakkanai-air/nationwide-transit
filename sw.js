// 全国交通検索 service worker
// 方針: 画面・コードは network-first（更新をすぐ反映）、
// データJSONは stale-while-revalidate（表示は速く、裏で最新化）、
// 画像は cache-first。地図タイル等クロスオリジンは触らない。
const CACHE = "nationwide-transit-fix36";
const CORE = ["./", "index.html", "app.js?v=fix36", "app.webmanifest", "logo.png", "apple-touch-icon.png", "icon-maskable-512.png"];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(CORE)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // Leaflet CDN・地図タイルは素通し

  const isData = url.pathname.endsWith(".json");
  const isCell = /(^|\/)(\d+_\d+|merged\d+)\.json$/.test(url.pathname);
  const isImage = /\.(png|jpg|jpeg|gif|webp|svg|ico)$/.test(url.pathname);

  if (isData && !isCell) {
    // 事業者・読み・停留所ページ等のデータは network-first（更新を確実に反映。
    // stale-while-revalidateだと初回表示が旧データのままになる事故があった）
    event.respondWith(
      fetch(req).then(res => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(cache => cache.put(req, copy));
        }
        return res;
      }).catch(() => caches.match(req))
    );
    return;
  }
  if (isData) {
    // セル（ピン）は stale-while-revalidate。URLにバージョンが付くので旧セルは掴まない
    event.respondWith(
      caches.open(CACHE).then(async cache => {
        const cached = await cache.match(req);
        const network = fetch(req).then(res => {
          if (res.ok) cache.put(req, res.clone());
          return res;
        }).catch(() => cached);
        return cached || network;
      })
    );
    return;
  }

  if (isImage) {
    event.respondWith(
      caches.match(req).then(cached => cached || fetch(req).then(res => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(cache => cache.put(req, copy));
        }
        return res;
      }))
    );
    return;
  }

  // HTML / JS / manifest 等は network-first（オフライン時はキャッシュ）
  event.respondWith(
    fetch(req).then(res => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then(cache => cache.put(req, copy));
      }
      return res;
    }).catch(() => caches.match(req).then(cached => cached || caches.match("index.html")))
  );
});
