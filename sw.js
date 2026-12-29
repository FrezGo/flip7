/* Hält die App offline bereit. Eine neue Version wird im Hintergrund geholt und beim nächsten Öffnen gezeigt. */
const CACHE = 'flip7-block-2';
const FILES = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  // Nur eigene alte Caches löschen: andere Seiten unter derselben Adresse haben ihre eigenen.
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('flip7-block-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || !r.url.startsWith(self.registration.scope)) return;
  const key = r.mode === 'navigate' ? './' : r;
  const fresh = fetch(r.mode === 'navigate' ? new Request(self.registration.scope, { cache: 'no-cache' }) : r).then(async res => {
    if (res.ok) await (await caches.open(CACHE)).put(key, res.clone());
    return res;
  });
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith(caches.open(CACHE).then(c => c.match(key)).then(hit => hit || fresh));
});

/* Die Seite fragt nach der neuesten Fassung: holen, ablegen, Nummer zurückmelden. Ohne Netz kommt nichts. */
self.addEventListener('message', e => {
  if (e.data !== 'version' || !e.ports[0]) return;
  e.waitUntil((async () => {
    let v = null;
    try {
      const res = await fetch(self.registration.scope, { cache: 'no-cache' });
      if (res.ok) {
        const text = await res.clone().text();
        v = (text.match(/const VER='([^']+)'/) || [])[1] || null;
        if (v) await (await caches.open(CACHE)).put('./', res);
      }
    } catch {}
    e.ports[0].postMessage(v);
  })());
});
