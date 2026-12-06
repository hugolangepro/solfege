// Le réseau d'abord, en revalidant chaque fichier : une mise à jour arrive dès l'ouverture suivante. Le cache sert hors ligne.
const CACHE = 'solfege-v30';
// Phrases de la voix (voix/) : le cache d'abord, gardé d'une version à l'autre ; un nouveau jeu de phrases change de nom.
const VOIX = 'solfege-voix-1';
const CORE = ['./', 'index.html', 'app.js', 'engine.js', 'pitch.js', 'chant.js', 'portee.js', 'piano.js', 'noms.js', 'glyphs.js', 'worklet-2.js', 'model.json', 'noms.json', 'voix-commandes.json', 'voix-accords.json', 'voix-gammes.json', 'voix-rien.json', 'voix/index.json', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/apple-touch-icon.png', 'icons/mains-180.png', 'icons/mains-192.png', 'mains-libres/index.html',
  ...[45, 48, 51, 54, 57, 60, 63, 66, 69, 72, 75, 78, 81, 84].map((n) => `piano/${n}.mp3`)];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== VOIX).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const u = new URL(req.url);
  if (u.pathname.includes('/voix/') && !u.pathname.endsWith('index.json')) {
    e.respondWith(caches.open(VOIX).then((c) => c.match(req).then((hit) => hit || fetch(req).then((res) => { if (res.ok) c.put(req, res.clone()); return res; }))));
    return;
  }
  e.respondWith(
    fetch(req, { cache: 'no-cache' }).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || caches.match('index.html')))
  );
});
