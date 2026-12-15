/* Service worker — السلطان السوري */
const VERSION = "soltan-v2";
const CORE = [
  "./",
  "./index.html",
  "./admin.html",
  "./styles.css",
  "./app.js",
  "./admin.js",
  "./menu-data.js",
  "./manifest.webmanifest",
  "./assets/img/logo.png",
  "./assets/img/icon-192.png",
  "./assets/img/icon-512.png",
  "./assets/img/icon-maskable-512.png",
  "./assets/img/apple-touch-icon.png",
  "./assets/img/favicon-64.png",
  "./assets/img/hero-platter.jpg",
  "./assets/img/cat-fried.jpg",
  "./assets/img/dishes/dish-akil.webp",
  "./assets/img/dishes/dish-grill.webp",
  "./assets/img/dishes/dish-joker.webp",
  "./assets/img/dishes/dish-kcrispy.webp",
  "./assets/img/dishes/dish-shawarma-box.webp",
  "./assets/fonts/cairo-arabic.woff2",
  "./assets/fonts/cairo-latin.woff2"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(VERSION).then((cache) => cache.addAll(CORE)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // صفحات: شبكة أولًا، وكاش لو مفيش نت
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match("./index.html")))
    );
    return;
  }

  // ملفات ثابتة: كاش أولًا
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() => cached);
    })
  );
});
