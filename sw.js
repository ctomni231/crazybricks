// Crazy Bricks — offline cache (Stage 6). Registered by index.html on https (or localhost) only.
// Network first: online, every launch gets the latest files (and refreshes the cache); offline,
// the cached copies are used. So a new version replaces the old one on the next launch, with
// no version number to bump. Add any new file the game loads to FILES.
const CACHE = 'crazybricks-v1';
const FILES = [
  './', './index.html', './audio.js', './levels.json', './raftparts.json', './manifest.webmanifest',
  './title-art/title.json', './raft-drafts/game.json',
  './vendor/three/build/three.module.js',
  './vendor/three/examples/jsm/geometries/RoundedBoxGeometry.js',
  './vendor/three/examples/jsm/utils/BufferGeometryUtils.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const key = req.url.split('?')[0]; // ?fps, ?level=… share the page's copy
  e.respondWith(fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(key, copy)); }
    return res;
  }).catch(() => caches.match(key).then(hit => hit || caches.match(new URL('./index.html', location).href))));
});
