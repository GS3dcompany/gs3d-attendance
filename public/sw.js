/* GS3D Attendance — Service Worker
 * Vanilla (no workbox). Handles:
 *  - install: precache core URLs + skipWaiting
 *  - activate: claim clients + clean old caches
 *  - fetch: network-first for navigations (fallback cached "/"),
 *           cache-first for /icon-* and /_next/static/,
 *           pass-through for /api/ and non-GET methods.
 */

const PRECACHE = "gs3d-attendance-v1";
const PRECACHE_URLS = [
  "/",
  "/manifest.webmanifest",
  "/icon-192.png",
  "/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(PRECACHE);
      await Promise.all(
        PRECACHE_URLS.map(async (url) => {
          try {
            // use no-cache to avoid storing an opaque/error response
            const res = await fetch(url, { cache: "no-store" });
            if (res && res.ok) {
              await cache.put(url, res.clone());
            }
          } catch (_e) {
            /* ignore individual failures */
          }
        })
      );
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key !== PRECACHE)
          .map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener("message", (event) => {
  const data = event.data;
  if (data && data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

function isCacheableStatic(url) {
  const pathname = url.pathname;
  return (
    pathname.startsWith("/icon-") ||
    pathname.startsWith("/_next/static/")
  );
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") {
    // Pass POST/PUT/etc. straight through to the network.
    return;
  }

  const url = new URL(req.url);

  // Do not intercept cross-origin requests.
  if (url.origin !== self.location.origin) {
    return;
  }

  // Never cache /api/ requests — they need the network.
  if (url.pathname.startsWith("/api/")) {
    return;
  }

  // Navigation (HTML page) requests: network-first, fall back to cached "/".
  if (req.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(req);
          const cache = await caches.open(PRECACHE);
          cache.put("/", fresh.clone()).catch(() => {});
          return fresh;
        } catch (_err) {
          const cache = await caches.open(PRECACHE);
          const cached =
            (await cache.match(req)) || (await cache.match("/"));
          return (
            cached ||
            new Response("Offline", {
              status: 503,
              headers: { "Content-Type": "text/plain" },
            })
          );
        }
      })()
    );
    return;
  }

  // Static assets under /icon-* and /_next/static/: cache-first.
  if (isCacheableStatic(url)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(PRECACHE);
        const cached = await cache.match(req);
        if (cached) {
          return cached;
        }
        try {
          const fresh = await fetch(req);
          if (fresh && fresh.ok) {
            cache.put(req, fresh.clone()).catch(() => {});
          }
          return fresh;
        } catch (_err) {
          return cached || Response.error();
        }
      })()
    );
    return;
  }

  // Default: try network, fall back to cache if available.
  event.respondWith(
    (async () => {
      try {
        return await fetch(req);
      } catch (_err) {
        const cache = await caches.open(PRECACHE);
        const cached = await cache.match(req);
        if (cached) return cached;
        return Response.error();
      }
    })()
  );
});
