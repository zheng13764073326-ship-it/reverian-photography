// Lightweight cache-first / stale-while-revalidate Service Worker for weak networks.
// Never intercepts /api/* or /audio/* (preserves Range audio and live API semantics).
const VERSION = 'reverian-v14';
const PAGE_CACHE = `${VERSION}-pages`;
const ASSET_CACHE = `${VERSION}-assets`;
const PHOTO_CACHE = `${VERSION}-photos`;
const MAX_PAGES = 60;
const MAX_PHOTOS = 240;

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith('reverian-') && !key.startsWith(`${VERSION}-`))
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

async function trimCache(cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length <= maxEntries) return;
  await Promise.all(keys.slice(0, keys.length - maxEntries).map((key) => cache.delete(key)));
}

async function cachePut(cacheName, request, response, maxEntries) {
  if (!response || !response.ok || response.status !== 200 || response.type !== 'basic') return;
  const cache = await caches.open(cacheName);
  await cache.put(request, response);
  if (maxEntries) void trimCache(cacheName, maxEntries);
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const { pathname } = url;
  // Bypass API, Range audio, and Sanity/studio routes.
  if (pathname.startsWith('/api/') || pathname.startsWith('/audio/') || pathname === '/sw.js') return;
  // Skip Range requests in general so partial media transfers stay untouched.
  if (request.headers.has('range')) return;

  // 1. Immutable fingerprinted assets (/_astro/*) and localized photos (/_photos/*): Cache-First.
  if (pathname.startsWith('/_astro/') || pathname.startsWith('/_photos/')) {
    const isPhoto = pathname.startsWith('/_photos/');
    const cacheName = isPhoto ? PHOTO_CACHE : ASSET_CACHE;
    event.respondWith(
      caches.open(cacheName).then(async (cache) => {
        const hit = await cache.match(request);
        if (hit) return hit;
        const response = await fetch(request);
        if (response.ok && response.status === 200) {
          event.waitUntil(cachePut(cacheName, request, response.clone(), isPhoto ? MAX_PHOTOS : undefined));
        }
        return response;
      })
    );
    return;
  }

  // 2. Static media & maps (/images/*, /maps/*, /memory-tree/*, /watermark/*): Stale-While-Revalidate.
  if (
    pathname.startsWith('/images/') ||
    pathname.startsWith('/maps/') ||
    pathname.startsWith('/memory-tree/') ||
    pathname.startsWith('/watermark/')
  ) {
    event.respondWith(
      caches.open(PHOTO_CACHE).then(async (cache) => {
        const hit = await cache.match(request);
        const update = fetch(request)
          .then((response) => {
            if (response.ok && response.status === 200) {
              void cachePut(PHOTO_CACHE, request, response.clone(), MAX_PHOTOS);
            }
            return response;
          })
          .catch(() => undefined);
        if (hit) {
          event.waitUntil(update);
          return hit;
        }
        const fresh = await update;
        return fresh || Response.error();
      })
    );
    return;
  }

  // 3. HTML navigations & HTML prefetch requests (no query string):
  // Network-First with a fast 1.5s timeout fallback to cache so deploys show immediately
  // on normal connections while weak/offline networks still fall back to cache quickly.
  const isHtml =
    request.mode === 'navigate' ||
    (request.headers.get('accept') || '').includes('text/html');
  if (isHtml && !url.search && pathname.endsWith('/')) {
    const cacheKey = new Request(url.origin + pathname, { method: 'GET' });
    event.respondWith(
      caches.open(PAGE_CACHE).then(async (cache) => {
        const hit = await cache.match(cacheKey);
        const networkPromise = fetch(request)
          .then((response) => {
            if (
              response.ok &&
              response.status === 200 &&
              (response.headers.get('content-type') || '').includes('text/html')
            ) {
              void cachePut(PAGE_CACHE, cacheKey, response.clone(), MAX_PAGES);
            }
            return response;
          })
          .catch(() => undefined);

        if (!hit) {
          const fresh = await networkPromise;
          return fresh || Response.error();
        }

        const timeout = new Promise((resolve) => setTimeout(() => resolve(undefined), 1500));
        const fast = await Promise.race([networkPromise, timeout]);
        if (fast) return fast;
        event.waitUntil(networkPromise);
        return hit;
      })
    );
  }
});
