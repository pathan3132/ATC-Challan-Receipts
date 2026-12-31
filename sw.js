const cacheName = 'atc-v6'; // Updated version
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

// Pehle network, offline ho to cache: naye update turant dikhenge
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
});
