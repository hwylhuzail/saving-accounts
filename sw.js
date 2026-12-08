// Savings Accounts - Offline Service Worker
const CACHE = 'savings-v3';
const FILES = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.json'
];

// Install - save files to phone
self.addEventListener('install', e=>{
  e.waitUntil(
    caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())
  );
});

// Activate - delete old cache
self.addEventListener('activate', e=>{
  e.waitUntil(
    caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())
  );
});

// Fetch - if offline, show saved version, don't show -102 error
self.addEventListener('fetch', e=>{
  // Don't cache jsPDF from internet, just pass it
  if(e.request.url.includes('cdnjs.cloudflare.com')){
    e.respondWith(fetch(e.request).catch(()=>new Response('',{status:200})));
    return;
  }
  e.respondWith(
    fetch(e.request).then(res=>{
      // Save new version for next offline use
      let copy = res.clone();
      if(e.request.method==='GET' && res.status===200){
        caches.open(CACHE).then(c=>c.put(e.request, copy));
      }
      return res;
    }).catch(()=>{
      // OFFLINE: return saved file
      return caches.match(e.request).then(hit=>{
        if(hit) return hit;
        // If it's a page, return index.html
        if(e.request.mode==='navigate') return caches.match('./index.html');
        return new Response('Offline', {status:200});
      });
    })
  );
});