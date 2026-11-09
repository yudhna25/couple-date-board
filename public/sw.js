/* Push only: private APIs and photos are never cached by this worker. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
function claimEvent(id) {
  return new Promise((resolve) => {
    const open = indexedDB.open('cdb-push', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('events');
    open.onerror = () => resolve(true);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('events', 'readwrite');
      const store = tx.objectStore('events');
      let fresh = true;
      const get = store.get(id);
      get.onsuccess = () => { if (get.result) fresh = false; else store.put(Date.now(), id); };
      const cursor = store.openCursor();
      cursor.onsuccess = () => {
        const c = cursor.result;
        if (c) { if (c.value < Date.now() - 7 * 86400000) c.delete(); c.continue(); }
      };
      tx.oncomplete = () => { db.close(); resolve(fresh); };
      tx.onerror = () => { db.close(); resolve(true); };
    };
  });
}
self.addEventListener('push', (event) => {
  event.waitUntil((async () => {
    let data;
    try { data = event.data?.json(); } catch { return; }
    if (!data || !/^\d{1,19}$/.test(String(data.eventId))) return;
    const eventId = String(data.eventId);
    if (!await claimEvent(eventId)) return;
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const appWindows = windows.filter((c) => new URL(c.url).origin === self.location.origin);
    for (const client of appWindows) client.postMessage({ type: 'cdb:activity', eventId });
    if (appWindows.some((c) => c.visibilityState === 'visible')) return;
    let url = '/';
    try {
      const parsed = new URL(data.url, self.location.origin);
      if (parsed.origin === self.location.origin && parsed.pathname === '/') url = parsed.pathname + parsed.search;
    } catch { /* safe home */ }
    await self.registration.showNotification('Our Date Board', {
      body: 'Người ấy vừa có hoạt động mới trên bảng hẹn.',
      icon: '/icons/icon-192.png', badge: '/icons/badge-96.png',
      tag: 'cdb-activity-' + eventId, renotify: false, data: { url },
    });
  })());
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    let target = new URL('/', self.location.origin);
    try {
      const proposed = new URL(event.notification.data?.url || '/', self.location.origin);
      if (proposed.origin === self.location.origin && proposed.pathname === '/') target = proposed;
    } catch { /* safe home */ }
    const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const existing = clients.find((c) => new URL(c.url).origin === self.location.origin);
    if (existing) { await existing.navigate(target.href); await existing.focus(); }
    else await self.clients.openWindow(target.href);
  })());
});
