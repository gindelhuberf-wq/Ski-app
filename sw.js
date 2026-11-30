/* SkiTrack Service Worker: App offline, Kartenkacheln dauerhaft auf dem Gerät speichern (LRU-begrenzt) */
const V='sk-v4',SH=V+'-shell',TL='sk-tiles',MAX=4000;
const TILE=/^https:\/\/([abc]\.)?(tile\.opentopomap\.org|tile\.openstreetmap\.org)\/|arcgisonline\.com\/ArcGIS\/rest\/services\/World_Imagery/;
const nk=u=>new Request(u.replace(/^https:\/\/[abc]\.(tile\.)/,'https://$1'));
let puts=0;
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(SH).then(c=>c.addAll(['./','https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js','https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.css'])).catch(()=>{}))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('sk-')&&k!==SH&&k!==TL).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
async function trim(c){const ks=await c.keys();for(let i=0;i<ks.length-MAX;i++)await c.delete(ks[i])}
async function tile(r){const c=await caches.open(TL),k=nk(r.url),h=await c.match(k);if(h)return h;
 try{const n=await fetch(r);if(n&&(n.ok||n.type==='opaque')){c.put(k,n.clone());if(++puts%100===0)trim(c)}return n}catch(e){return Response.error()}}
async function swr(r){const c=await caches.open(SH),h=await c.match(r,{ignoreSearch:true}),n=fetch(r).then(x=>{if(x&&(x.ok||x.type==='opaque'))c.put(r,x.clone());return x}).catch(async()=>h||await c.match('./')||Response.error());return h||n}
async function net(r){const c=await caches.open(SH);try{const n=await fetch(r);if(n.ok)c.put(r,n.clone());return n}catch(e){return (await c.match(r))||(await c.match('./'))||Response.error()}}
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);
 if(TILE.test(r.url))return e.respondWith(tile(r));
 if(u.hostname==='cdnjs.cloudflare.com')return e.respondWith(swr(r));
 if(u.origin===location.origin)e.respondWith(swr(r))});
