// SkiTrack Service Worker – App & Karten offline verfügbar machen (Daten bleiben lokal im Browser)
const V='skitrack-v1',T='skitrack-tiles';
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(['./','./index.html'])).catch(()=>{}));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V&&x!==T).map(x=>caches.delete(x)))).then(()=>clients.claim()))});
const put=(n,r,x)=>{if(x&&(x.ok||x.type==='opaque'))caches.open(n).then(c=>c.put(r,x.clone()));return x};
self.addEventListener('fetch',e=>{
 const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);
 if(/(^|\.)tile\.open(streetmap|topomap)\.org$|arcgisonline\.com$/.test(u.hostname)){
  e.respondWith(caches.match(r).then(h=>h||fetch(r).then(x=>put(T,r,x))));return}
 if(u.origin===location.origin||u.hostname==='cdnjs.cloudflare.com'){
  e.respondWith(caches.match(r).then(h=>{const n=fetch(r).then(x=>put(V,r,x)).catch(()=>h);return h||n}))}
});
