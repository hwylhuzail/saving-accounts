const CACHE='savings-v3';
const FILES=['./','./index.html','./style.css','./app.js','./manifest.json'];
self.addEventListener('install',e=>{ e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())); });
self.addEventListener('activate',e=>{ e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())); });
self.addEventListener('fetch',e=>{
  if(e.request.url.includes('cdnjs.cloudflare.com')){ e.respondWith(fetch(e.request).catch(()=>new Response('',{status:200}))); return; }
  e.respondWith(fetch(e.request).then(res=>{ let copy=res.clone(); if(e.request.method==='GET' && res.status===200){ caches.open(CACHE).then(c=>c.put(e.request,copy)); } return res; }).catch(()=>{ return caches.match(e.request).then(hit=>{ if(hit) return hit; if(e.request.mode==='navigate') return caches.match('./index.html'); return new Response('Offline',{status:200}); }); }));
});