// Savings Accounts - Offline Service Worker
// v4 - fixes -102 and old cache stuck

const CACHE = 'savings-v4';
const FILES = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.json'
];

// Install - save files, don't fail if one fails
self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then(async (cache) => {
      for (let url of FILES) {
        try {
          let res = await fetch(url);
          if (res.ok) {
            await cache.put(url, res);
          }
        } catch (err) {
          // Ignore one failed file, continue with others
        }
      }
      await self.skipWaiting();
    })
  );
});

// Activate - delete ALL old caches (v1, v2, v3)
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => {
        return Promise.all(
          keys
            .filter((k) => k !== CACHE)
            .map((k) => caches.delete(k))
        );
      })
      .then(() => self.clients.claim())
  );
});

// Fetch - try network first, fall back to cache
self.addEventListener('fetch', (e) => {
  // Only handle GET
  if (e.request.method !== 'GET') return;

  // Don't cache jsPDF CDN, just try network
  if (e.request.url.includes('cdnjs.cloudflare.com')) {
    e.respondWith(
      fetch(e.request).catch(() => {
        return new Response('', { status: 200 });
      })
    );
    return;
  }

  // Don't cache Google / Unsplash / chrome-extension
  if (
    e.request.url.includes('google.com') ||
    e.request.url.includes('unsplash.com') ||
    e.request.url.startsWith('chrome-extension')
  ) {
    e.respondWith(fetch(e.request).catch(() => {
      return new Response('', { status: 200 });
    }));
    return;
  }

  e.respondWith(
    fetch(e.request)
      .then((res) => {
        // Save good copy for offline
        if (res.status === 200) {
          let copy = res.clone();
          caches.open(CACHE).then((c) => {
            c.put(e.request, copy);
          });
        }
        return res;
      })
      .catch(() => {
        // OFFLINE: return saved file
        return caches.match(e.request).then((hit) => {
          if (hit) return hit;
          // If it's a page, return index.html
          if (e.request.mode === 'navigate') {
            return caches.match('./index.html');
          }
          return new Response('Offline', { status: 200 });
        });
      })
  );
});