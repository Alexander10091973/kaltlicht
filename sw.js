// Service Worker der Web-App: Netz zuerst, damit Updates sofort ankommen; ohne Netz aus dem Speicher.
// Version und Dateiliste prüft test/install.test.js.
const CACHE = 'kaltlicht-2.8.0';
const OLD_PATH = '/kaltlicht/', NEW_PATH = '/bot-control/';
const FILES = [
  'index.html',
  'style.css',
  'icon.svg',
  'manifest.webmanifest',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/maskable-512.png',
  'src/art.js',
  'src/audio.js',
  'src/duel.js',
  'src/duelview.js',
  'src/game.js',
  'src/help.js',
  'src/i18n.js',
  'src/input.js',
  'src/install.js',
  'src/main.js',
  'src/online.js',
  'src/rng.js',
  'src/robots.js',
  'src/scores.js',
  'src/strength.js',
  'src/tiles.js',
  'src/version.js',
  'src/world.js',
  'src/lang/de.js',
  'src/lang/en.js',
  'src/lang/fr.js',
  'src/lang/index.js',
  'src/lang/it.js',
  'src/lang/zh.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE)
    .then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  // Andere Spiele unter derselben Adresse haben eigene Speicher, die bleiben unberührt.
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((key) => key.startsWith('kaltlicht-') && key !== CACHE).map((key) => caches.delete(key))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const { request } = event, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.endsWith('.apk')) return;
  const file = request.mode === 'navigate' ? 'index.html' : request;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const response = await fetch(file, { cache: 'no-cache' });
      // Nach der Umbenennung des Repos: alte Lesezeichen und Apps zur neuen Adresse weiterleiten.
      if (request.mode === 'navigate' && response.status === 404 && url.pathname.startsWith(OLD_PATH)) return Response.redirect(NEW_PATH);
      if (response.ok) cache.put(file, response.clone());
      return response;
    } catch (offline) {
      return (await cache.match(file, { ignoreSearch: true })) || Response.error();
    }
  })());
});
