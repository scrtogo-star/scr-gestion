const CACHE_NAME = "scr-terrain-shell-v28-20261013-receipts";
const SHELL_ASSETS = [
  "/terrain/",
  "/terrain/index.html",
  "/terrain/styles.css",
  "/terrain/app.js",
  "/equipment-types.js?v=20260918-terrain-types",
  "/terrain/vendor/jsQR.js",
  "/terrain/manifest.webmanifest",
  "/terrain/apple-touch-icon.png",
  "/assets/1.scr-logo-officiel.webp",
  "/terrain/icons/icon-180.png",
  "/terrain/icons/icon-192.png",
  "/terrain/icons/icon-256.png",
  "/terrain/icons/icon-384.png",
  "/terrain/icons/icon-512.png",
  "/terrain/icons/icon-maskable-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS)));
  self.skipWaiting();
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith('scr-terrain-shell-') && key !== CACHE_NAME).map((key) => caches.delete(key))))
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (url.pathname.startsWith("/api/") || event.request.method !== "GET") return;

  if (event.request.mode === "navigate") {
    event.respondWith(networkFirst(event.request, "/terrain/index.html"));
    return;
  }

  if (url.pathname.startsWith("/terrain/") && /\.(?:html|js|css|webmanifest)$/i.test(url.pathname)) {
    event.respondWith(networkFirst(event.request));
    return;
  }

  event.respondWith(cacheFirst(event.request));
});

async function networkFirst(request, fallbackPath = "") {
  const cache = await caches.open(CACHE_NAME);
  const normalizedRequest = normalizeRequest(request);
  try {
    const response = await fetch(request, { cache: "no-store" });
    if (response.ok) await cache.put(normalizedRequest, response.clone());
    return response;
  } catch (_) {
    const cached = await cache.match(normalizedRequest, { ignoreSearch: true });
    if (cached) return cached;
    if (fallbackPath) {
      const fallback = await cache.match(fallbackPath, { ignoreSearch: true });
      if (fallback) return fallback;
    }
    throw _;
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const normalizedRequest = normalizeRequest(request);
  const cached = await cache.match(normalizedRequest, { ignoreSearch: true });
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) await cache.put(normalizedRequest, response.clone());
  return response;
}

function normalizeRequest(request) {
  const url = new URL(request.url);
  return new Request(`${url.origin}${url.pathname}`, { credentials: "same-origin" });
}

/*
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (url.pathname.startsWith("/api/")) return;
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});
*/
