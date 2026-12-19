/* Réseau d'abord (les mises à jour arrivent tout de suite), copie locale si hors ligne. */
const CACHE = 'palier-v54', FILES = ['./', 'index.html', 'style.css', 'calc.js', 'js/demenage.js', 'js/i18n.js', 'js/core.js', 'js/dino.js', 'js/tour.js', 'js/quiz.js', 'js/jour.js', 'js/seances.js', 'js/repas.js', 'js/mesures.js', 'js/bilan.js', 'js/profil.js', 'js/amis.js', 'js/compte.js', 'js/natif.js', 'js/abo.js', 'js/start.js', 'foods.js', 'lang/en.js', 'cloud.js', 'rex.svg', 'rex-dodo.svg', 'rex-noel.svg', 'rex-dodo-noel.svg', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'zxing.min.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('palier-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(CACHE).then(k => k.put(e.request, c))); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error())));
});
