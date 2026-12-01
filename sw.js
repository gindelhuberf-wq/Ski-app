/* SkiTrack PWA shell. Never attempts GPS in the service worker. */
const VERSION = 'skitrack-pwa-4.0.0';
const SHELL = `${VERSION}-shell`;
const SHELL_FILES = ['./', './index.html', './manifest.webmanifest', './community.html', './features.js'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(SHELL).then(cache => cache.addAll(SHELL_FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('skitrack-pwa-') && k !== SHELL).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', event => { if (event.data?.type === 'SKIP_WAITING') self.skipWaiting(); });
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).then(res => {
      if (res.ok) caches.open(SHELL).then(c => c.put('./index.html', res.clone()));
      return res;
    }).catch(async () => (await caches.match(req)) || (await caches.match('./index.html'))));
    return;
  }
  event.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
    if (res.ok && url.pathname.match(/\.(js|css|png|svg|webmanifest)$/)) caches.open(SHELL).then(c => c.put(req, res.clone()));
    return res;
  })));
});
self.addEventListener('sync', event => {
  if (event.tag === 'skitrack-outbox') event.waitUntil(notifyClientsToSync());
});
async function notifyClientsToSync() {
  const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  for (const client of clients) client.postMessage({ type: 'SKITRACK_SYNC_NEEDED' });
}
