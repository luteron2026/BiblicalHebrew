// Offline support: precache the app shell and data; serve cache-first, refresh in background.
const VERSION = 'bh-v3';
const SHELL = [
  './', 'index.html', 'css/app.css', 'fonts/fonts.css', 'manifest.webmanifest',
  'js/main.js', 'js/store.js', 'js/course.js', 'js/glossary.js', 'js/srs.js', 'js/data.js', 'js/ui.js', 'js/speech.js',
  'js/views/start.js', 'js/views/study.js', 'js/views/word.js', 'js/views/quiz.js', 'js/views/stems.js', 'js/views/suffixes.js', 'js/views/progress.js',
  'data/vocab.json', 'data/grammar.json', 'data/meta.json',
  'fonts/FrankRuhlLibre-normal-hebrew.woff2', 'fonts/NotoSerifHebrew-normal-hebrew.woff2',
  'fonts/EBGaramond-normal-latin.woff2', 'fonts/EBGaramond-normal-latin-ext.woff2', 'fonts/EBGaramond-italic-latin.woff2', 'fonts/EBGaramond-italic-latin-ext.woff2',
  'fonts/Inter-normal-latin.woff2', 'fonts/Inter-normal-latin-ext.woff2',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/apple-touch-icon.png',
];
const LAZY = ['data/examples.json', 'data/verbs.json', 'data/weak.json'];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    await c.addAll(SHELL);
    // larger files: best effort
    await Promise.allSettled(LAZY.map(u => c.add(u)));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(VERSION);
    const hit = await c.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    return (await net) || (e.request.mode === 'navigate' ? c.match('index.html') : Response.error());
  })());
});
