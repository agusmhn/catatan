
/* Catatan Si Aa - Service Worker: network-first untuk HTML */
const CACHE_NAME = 'catatan-si-aa-shell-v2';
const APP_SHELL = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png'];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await Promise.all(APP_SHELL.map(async path => {
      try {
        const response = await fetch(path, { cache: 'reload' });
        if (response.ok) await cache.put(path, response);
      } catch (_) {}
    }));
  })());
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter(key =>
          key.startsWith('catatan-si-aa-shell-') &&
          key !== CACHE_NAME
        )
        .map(key => caches.delete(key))
    );
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method !== 'GET' ||
      url.origin !== self.location.origin) return;

  if (url.pathname.includes('/workers.dev')) return;

  const isHtml =
    request.mode === 'navigate' ||
    url.pathname.endsWith('/') ||
    /\.html$/i.test(url.pathname);

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);

    if (isHtml) {
      try {
        const fresh = await fetch(request, {
          cache: 'no-store'
        });
        if (fresh.ok) {
          await cache.put(request, fresh.clone());
        }
        return fresh;
      } catch (error) {
        const fallback =
          await cache.match(request) ||
          await cache.match('./index.html') ||
          await cache.match('./');

        if (fallback) return fallback;
        throw error;
      }
    }

    const cached = await cache.match(request);
    if (cached) return cached;

    const response = await fetch(request);

    if (response.ok &&
        /\.(json|png|svg|ico|css|js|woff2?)$/i.test(url.pathname)) {
      await cache.put(request, response.clone());
    }

    return response;
  })());
});
