const CACHE_NAME = 'saidi-calendar-2027-v2';
const ASSETS = [
    './',
    './index.html',
    './style.css?v=2027.4',
    './script.js?v=2027.4',
    './manifest.json',
    './logo.jpg'
];

self.addEventListener('install', (e) => {
    self.skipWaiting();
    e.waitUntil(
        caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
    );
});

self.addEventListener('activate', (e) => {
    e.waitUntil(
        caches.keys().then((keys) =>
            Promise.all(keys.map((k) => (k !== CACHE_NAME ? caches.delete(k) : null)))
        ).then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (e) => {
    const url = new URL(e.request.url);

    // لا نكيش طلبات الـ API الخارجية في كاش الملفات الثابتة
    if (url.hostname.includes('api.aladhan.com')) {
        return;
    }

    e.respondWith(
        caches.match(e.request).then((cached) => cached || fetch(e.request))
    );
});