// Savings Accounts - Offline
const CACHE = 'savings-v5';
const FILES = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './offline.js',
  './manifest.json'
];
self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then(async (cache) => {
      for (let url of FILES) {
        try {
          let res = await fetch(url);
          if (res.ok) await cache.put(url, res);
        } catch (err) {}
      }
      await self.skipWaiting();
    })
  );
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => {
        return Promise.all(
          keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))
        );
      })
      .then(() => self.clients.claim())
  );
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  if (e.request.url.includes('cdnjs.cloudflare.com')) {
    e.respondWith(
      fetch(e.request).catch(() => new Response('', { status: 200 }))
    );
    return;
  }
  if (
    e.request.url.includes('google.com') ||
    e.request.url.includes('unsplash.com') ||
    e.request.url.startsWith('chrome-extension')
  ) {
    e.respondWith(
      fetch(e.request).catch(() => new Response('', { status: 200 }))
    );
    return;
  }
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.status === 200) {
          let copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() => {
        return caches.match(e.request).then((hit) => {
          if (hit) return hit;
          if (e.request.mode === 'navigate') {
            return caches.match('./index.html');
          }
          return new Response('Offline', { status: 200 });
        });
      })
  );
});