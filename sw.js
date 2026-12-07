// Generato da tools/build_sw.py: non modificare a mano.
const CACHE = 'dressup-aea8866cbc';
const FILES = ['./', './index.html', './manifest.webmanifest', './assets/clothes/abito/estivo.svg', './assets/clothes/abito/gala-rosso.svg', './assets/clothes/abito/gala.svg', './assets/clothes/abito/principessa.svg', './assets/clothes/borsa/borsa-cuore.svg', './assets/clothes/borsa/borsetta.svg', './assets/clothes/borsa/zainetto.svg', './assets/clothes/foglio/calzettoni.webp', './assets/clothes/foglio/divisa.webp', './assets/clothes/foglio/felpa-leggings.webp', './assets/clothes/foglio/fiori-blu.webp', './assets/clothes/foglio/parka.webp', './assets/clothes/foglio/pigiama.webp', './assets/clothes/foglio/principessa-rosa.webp', './assets/clothes/foglio/righe-jeans.webp', './assets/clothes/foglio/salopette.webp', './assets/clothes/foglio/sera-viola.webp', './assets/clothes/foglio/sneakers-bianche.webp', './assets/clothes/foglio/tailleur.webp', './assets/clothes/scarpe/ballerine.svg', './assets/clothes/scarpe/sneakers.svg', './assets/clothes/scarpe/stivali.svg', './assets/clothes/scarpe/tacchi.svg', './assets/clothes/sotto/gonna-blu.svg', './assets/clothes/sotto/gonna-plisse.svg', './assets/clothes/sotto/jeans.svg', './assets/clothes/sotto/pantaloni-bianchi.svg', './assets/clothes/sotto/shorts.svg', './assets/clothes/sotto/tutu.svg', './assets/clothes/testa/basco.svg', './assets/clothes/testa/cappello.svg', './assets/clothes/testa/cerchietto.svg', './assets/clothes/testa/coroncina.svg', './assets/clothes/top/camicetta.svg', './assets/clothes/top/crop-top.svg', './assets/clothes/top/felpa.svg', './assets/clothes/top/tshirt-menta.svg', './assets/clothes/top/tshirt-rosa.svg', './assets/models/modella-1.webp', './assets/models/modella-2.webp', './assets/models/modella-3.webp', './assets/models/modella-4.webp', './assets/models/modella-5.webp', './assets/models/modella-6.webp', './assets/models/modella-7.webp', './assets/models/modella-8.webp', './css/style.css', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './js/app.js', './js/catalog.js', './js/db.js', './js/imageproc.js'];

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
