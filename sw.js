/* VetPawzzle offline helper.
   Pages and icons: try the network first so updates show up right away;
   if there's no signal, use the copy saved last time. */
const CACHE = 'vetpawzzle-v7';
const CORE = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // fonts, Supabase etc. go straight to the network
  e.respondWith(
    fetch(req, {cache: 'no-cache'}) // always check GitHub for a newer copy
      .then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then(hit => hit || caches.match('./index.html')))
  );
});

/* Phone notifications: new tasks from a manager, and the daily puzzle reminder. */
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { title: 'VetPawzzle', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'VetPawzzle', {
    body: d.body || '', tag: d.tag || 'vp', icon: './icon-192.png', badge: './icon-192.png', data: { tag: d.tag || '' }
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = './' + (e.notification.data && e.notification.data.tag === 'daily' ? '#daily' : '');
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) { if ('focus' in c) { c.navigate && c.navigate(url).catch(() => {}); return c.focus(); } }
    return self.clients.openWindow(url);
  }));
});
