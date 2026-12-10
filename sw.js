// Generato da tools/build_sw.py: non modificare a mano.
const CACHE = 'dressup-a825e03848';
const FILES = ['./', './index.html', './manifest.webmanifest', './assets/intro.webp', './assets/clothes/fogli/f1-01.webp', './assets/clothes/fogli/f1-02.webp', './assets/clothes/fogli/f1-03.webp', './assets/clothes/fogli/f1-04.webp', './assets/clothes/fogli/f1-05.webp', './assets/clothes/fogli/f1-06-scarpe.webp', './assets/clothes/fogli/f1-06.webp', './assets/clothes/fogli/f1-07.webp', './assets/clothes/fogli/f1-08-scarpe.webp', './assets/clothes/fogli/f1-08.webp', './assets/clothes/fogli/f1-09.webp', './assets/clothes/fogli/f1-10.webp', './assets/clothes/fogli/f2-01.webp', './assets/clothes/fogli/f2-02-scarpe.webp', './assets/clothes/fogli/f2-02.webp', './assets/clothes/fogli/f2-03.webp', './assets/clothes/fogli/f2-04.webp', './assets/clothes/fogli/f2-05-scarpe.webp', './assets/clothes/fogli/f2-05.webp', './assets/clothes/fogli/f2-06-scarpe.webp', './assets/clothes/fogli/f2-06.webp', './assets/clothes/fogli/f2-07.webp', './assets/clothes/fogli/f2-08-scarpe.webp', './assets/clothes/fogli/f2-08.webp', './assets/clothes/fogli/f2-09.webp', './assets/clothes/fogli/f2-10.webp', './assets/clothes/fogli/f3-01.webp', './assets/clothes/fogli/f3-02-scarpe.webp', './assets/clothes/fogli/f3-02.webp', './assets/clothes/fogli/f3-03.webp', './assets/clothes/fogli/f3-04.webp', './assets/clothes/fogli/f3-05.webp', './assets/clothes/fogli/f3-06-scarpe.webp', './assets/clothes/fogli/f3-06.webp', './assets/clothes/fogli/f3-07.webp', './assets/clothes/fogli/f3-08-scarpe.webp', './assets/clothes/fogli/f3-08.webp', './assets/clothes/fogli/f3-09.webp', './assets/clothes/fogli/f3-10.webp', './assets/clothes/fogli/f4-01.webp', './assets/clothes/fogli/f4-02-scarpe.webp', './assets/clothes/fogli/f4-02.webp', './assets/clothes/fogli/f4-03.webp', './assets/clothes/fogli/f4-04.webp', './assets/clothes/fogli/f4-05-scarpe.webp', './assets/clothes/fogli/f4-05.webp', './assets/clothes/fogli/f4-06.webp', './assets/clothes/fogli/f4-07.webp', './assets/clothes/fogli/f4-08-scarpe.webp', './assets/clothes/fogli/f4-08.webp', './assets/clothes/fogli/f4-09.webp', './assets/clothes/fogli/f4-10-scarpe.webp', './assets/clothes/fogli/f4-10.webp', './assets/clothes/fogli/fogli.json', './assets/models/modella-1.webp', './assets/models/modella-2.webp', './assets/models/modella-3.webp', './assets/models/modella-4.webp', './assets/models/modella-5.webp', './assets/models/modella-6.webp', './assets/models/modella-7.webp', './assets/models/modella-8.webp', './css/style.css', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './js/app.js', './js/catalog.js', './js/db.js', './js/imageproc.js'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('dressup-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Prima la copia salvata (funziona anche senza internet), poi la rete.
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(res => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy));
      }
      return res;
    }).catch(() => caches.match('./index.html')))
  );
});
