/* SkiTrack PWA helpers: offline outbox, battery saver and honest capability notices. */
(() => {
  'use strict';
  const DB = 'skitrack-pwa-local', STORE = 'outbox';
  let dbPromise;
  function db() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE, { keyPath: 'id' }); };
      req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }
  async function put(item) {
    const d = await db();
    return new Promise((resolve, reject) => {
      const tx = d.transaction(STORE, 'readwrite'); tx.objectStore(STORE).put(item);
      tx.oncomplete = resolve; tx.onerror = () => reject(tx.error);
    });
  }
  async function all() {
    const d = await db();
    return new Promise((resolve, reject) => {
      const r = d.transaction(STORE).objectStore(STORE).getAll();
      r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error);
    });
  }
  async function remove(id) {
    const d = await db();
    return new Promise((resolve, reject) => {
      const tx = d.transaction(STORE, 'readwrite'); tx.objectStore(STORE).delete(id);
      tx.oncomplete = resolve; tx.onerror = () => reject(tx.error);
    });
  }
  async function enqueue(type, payload) {
    await put({ id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`, type, payload, createdAt: Date.now() });
    try { const reg = await navigator.serviceWorker?.ready; await reg?.sync?.register('skitrack-outbox'); } catch (_) {}
    updateStatus();
  }
  async function syncOutbox() {
    if (!navigator.onLine) return;
    // Cloud sync endpoint is intentionally not guessed. Keep data safely queued until a backend is configured.
    const queue = await all();
    const badge = document.getElementById('st-sync-state');
    if (badge) badge.textContent = queue.length ? `${queue.length} lokal gespeicherte Elemente – Cloud-Backend noch nicht verbunden` : 'Alles lokal gespeichert';
  }
  function updateStatus() {
    let el = document.getElementById('st-offline-status');
    if (!el) { el = document.createElement('div'); el.id = 'st-offline-status'; el.style.cssText = 'position:fixed;z-index:100;left:10px;right:10px;top:calc(env(safe-area-inset-top,0px) + 6px);padding:7px 10px;border-radius:10px;background:#25313a;color:#fff;text-align:center;font:12px system-ui;display:none'; document.body.appendChild(el); }
    el.textContent = navigator.onLine ? 'Online · lokale Speicherung aktiv' : 'Offline · Daten werden lokal gespeichert';
    el.style.display = navigator.onLine ? 'none' : 'block';
    syncOutbox().catch(() => {});
  }
  async function batterySetup() {
    if (!navigator.getBattery) return;
    try {
      const battery = await navigator.getBattery();
      const check = () => {
        if (battery.level < .2 && !battery.charging && !sessionStorage.getItem('st-battery-dismissed')) {
          const box = document.createElement('div'); box.id = 'st-battery-warning';
          box.style.cssText = 'position:fixed;z-index:110;left:12px;right:12px;bottom:90px;background:#332a17;color:#fff;padding:14px;border-radius:16px;font:14px system-ui;box-shadow:0 4px 20px #0008';
          box.innerHTML = '<b>Akku unter 20 %</b><p style="margin:6px 0">Akkuschonend fortfahren: Standort seltener abfragen. Die Aufzeichnung kann dadurch ungenauer werden.</p><button id="st-battery-save">Akkusparen</button> <button id="st-battery-dismiss">Nicht jetzt</button>';
          document.body.appendChild(box);
          box.querySelector('#st-battery-save').onclick = () => { localStorage.setItem('st_battery_saver', '1'); box.remove(); window.dispatchEvent(new CustomEvent('skitrack:battery-saver', { detail: { enabled: true } })); };
          box.querySelector('#st-battery-dismiss').onclick = () => { sessionStorage.setItem('st-battery-dismissed', '1'); box.remove(); };
        }
      };
      battery.addEventListener('levelchange', check); battery.addEventListener('chargingchange', check); check();
    } catch (_) {}
  }
  async function register() {
    if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
    try {
      await navigator.serviceWorker.register('./sw.js?v=4.0.0');
      navigator.serviceWorker.addEventListener('message', e => { if (e.data?.type === 'SKITRACK_SYNC_NEEDED') syncOutbox(); });
    } catch (e) { console.warn('PWA Service Worker:', e); }
  }
  // Queue each newly saved ski day locally. This is deliberately not uploaded until a trusted backend endpoint is configured.
  try {
    const originalSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, value) {
      originalSetItem.call(this, key, value);
      if (key === 'st_hist') {
        try {
          const history = JSON.parse(value);
          if (Array.isArray(history) && history.length) {
            const newest = history[0];
            if (newest && newest.id) enqueue('completed-ski-day', newest).catch(() => {});
          }
        } catch (_) {}
      }
    };
  } catch (_) {}
  window.SkiTrackOffline = { enqueue, pending: all, sync: syncOutbox };
  window.addEventListener('online', updateStatus); window.addEventListener('offline', updateStatus);
  window.addEventListener('load', () => { register(); updateStatus(); batterySetup(); });
})();
