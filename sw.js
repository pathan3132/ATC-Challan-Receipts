const cacheName = 'atc-v2'; // Updated version
const staticAssets = [
  './',
  './index.html',
  './style.css',
  './script.js'
];

self.addEventListener('install', async e => {
  const cache = await caches.open(cacheName);
  await cache.addAll(staticAssets);
  self.skipWaiting(); // Force activation
});

self.addEventListener('fetch', e => {
  e.respondWith(
    (async () => {
      const cache = await caches.open(cacheName);
      const res = await cache.match(e.request);
      return res || fetch(e.request);
    })()
  );
});