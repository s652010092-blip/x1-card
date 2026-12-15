const CACHE_NAME = 'x1-pink-card-enc-v5';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith('x1-pink-card-enc-') && k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const isNav = event.request.mode === 'navigate' || event.request.url.endsWith('.html') || event.request.url.endsWith('/');
  if (isNav) {
    // Network-first with fast 2.5s timeout fallback to offline cache so new identity updates appear immediately when online
    event.respondWith(
      new Promise((resolve) => {
        let settled = false;
        const timer = setTimeout(() => {
          if (!settled) {
            caches.match(event.request).then((cached) => {
              if (!settled && cached) { settled = true; resolve(cached); }
            });
          }
        }, 2500);

        fetch(event.request)
          .then((res) => {
            clearTimeout(timer);
            if (res && res.status === 200) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
            }
            if (!settled) { settled = true; resolve(res); }
          })
          .catch(() => {
            clearTimeout(timer);
            if (!settled) {
              settled = true;
              resolve(caches.match(event.request).then((c) => c || caches.match('./index.html')));
            }
          });
      })
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      const fetchPromise = fetch(event.request)
        .then((networkRes) => {
          if (networkRes && networkRes.status === 200) {
            const copy = networkRes.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return networkRes;
        })
        .catch(() => cached);
      return cached || fetchPromise;
    })
  );
});
