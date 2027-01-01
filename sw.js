// Every name here starts with "book-of-secrets-", because other games share this address.
const VERSION = '006d749b';
const PREFIX = 'book-of-secrets-';
const CACHE = PREFIX + VERSION;
const FILES = ['./index.html', './style.css', './game.js', './level.js', './daily.js', './draw.js', './puzzles.js', './manifest.webmanifest',
  './fonts/fell.woff2', './fonts/sans.woff2', './fonts/sans-bold.woff2',
  './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png'];
const fill = async () => (await caches.open(CACHE)).addAll(FILES.map(f => new Request(f, { cache: 'reload' })));

self.addEventListener('install', e => e.waitUntil(fill()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith(PREFIX) && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('message', e => {
  if (e.data === 'use-new-version') self.skipWaiting();
  // If something else on this address cleared our files, fetch them again.
  if (e.data === 'check-files') e.waitUntil((async () => {
    const have = (await (await caches.open(CACHE)).keys()).length;
    if (have < FILES.length) await fill().catch(() => {});
  })());
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(e.request.mode === 'navigate' ? './index.html' : e.request, { ignoreSearch: true });
    return hit || fetch(e.request);
  })());
});
