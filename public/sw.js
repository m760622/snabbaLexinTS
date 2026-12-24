/**
 * SnabbaLexin Service Worker v6
 * Root-cause fix (16 Dec 2026): the old cache-first worker (unchanged
 * cache name 'snabba-lexin-v4' across releases, precached index.html)
 * kept serving a stale UI inside the native app after updates.
 *
 * Native app (Capacitor): assets are bundled, a service worker must
 * never exist there. This worker unregisters itself, deletes every
 * cache and reloads open clients once so the bundled UI shows.
 * Web: navigation/HTML is network-first (cache only as offline
 * fallback), hashed assets cache-first, old caches deleted.
 */
const CACHE_NAME = 'snabba-lexin-v6';
const IS_NATIVE = self.location.protocol === 'capacitor:' ||
    self.location.hostname === 'localhost' && self.location.protocol !== 'http:' && self.location.protocol !== 'https:';

self.addEventListener('install', (event) => {
    event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
    event.waitUntil((async () => {
        const keys = await caches.keys();
        const hadOldCache = keys.some((k) => k !== CACHE_NAME);
        await Promise.all(keys.filter((k) => IS_NATIVE || k !== CACHE_NAME).map((k) => caches.delete(k)));
        await self.clients.claim();
        if (IS_NATIVE) {
            await self.registration.unregister();
        }
        // One reload at update/open time so a poisoned cache can never
        // keep an old UI on screen after an app update.
        if (IS_NATIVE || hadOldCache) {
            const clients = await self.clients.matchAll({ type: 'window' });
            await Promise.all(clients.map((c) => c.navigate(c.url).catch(() => {})));
        }
    })());
});

self.addEventListener('fetch', (event) => {
    if (IS_NATIVE || event.request.method !== 'GET') return;
    const url = new URL(event.request.url);
    if (url.origin !== self.location.origin) return;

    const isVersionCheck = url.pathname.endsWith('/version.json');
    if (isVersionCheck) { event.respondWith(fetch(event.request, { cache: 'no-store' })); return; }
    const isNavigation = event.request.mode === 'navigate' ||
        (event.request.headers.get('accept') || '').includes('text/html');

    if (isNavigation) {
        // Network-first: a new release is seen immediately, cache is
        // only the offline fallback.
        event.respondWith(
            fetch(event.request)
                .then((res) => {
                    const clone = res.clone();
                    caches.open(CACHE_NAME).then((c) => c.put('./index.html', clone));
                    return res;
                })
                .catch(() => caches.match('./index.html'))
        );
        return;
    }

    // Hashed assets + data: cache-first, refreshed in background.
    event.respondWith(
        caches.match(event.request).then((cached) => {
            const network = fetch(event.request).then((res) => {
                if (res && res.status === 200) {
                    const clone = res.clone();
                    caches.open(CACHE_NAME).then((c) => c.put(event.request, clone));
                }
                return res;
            }).catch(() => cached);
            return cached || network;
        })
    );
});
