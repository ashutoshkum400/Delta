/* ============================================
   DeltaConnect - Service Worker
   Offline caching, network-first strategy,
   background sync for chat messages
   ============================================ */

const CACHE_NAME = 'deltaconnect-v2';
const STATIC_ASSETS = [
    '/',
    '/index.html',
    '/login.html',
    '/signup.html',
    '/dashboard.html',
    '/admin.html',
    '/profile.html',
    '/css/style.css',
    '/css/animations.css',
    '/css/responsive.css',
    '/js/cookies.js',
    '/js/auth.js',
    '/js/search.js',
    '/js/app.js',
    '/js/chat.js',
    '/js/admin.js',
    '/js/profile.js',
    '/manifest.json'
];

const GOOGLE_FONTS_CACHE = 'delta-fonts-v1';
const IMAGE_CACHE = 'delta-images-v1';

/* Install - cache static assets */
self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(STATIC_ASSETS))
            .then(() => self.skipWaiting())
    );
});

/* Activate - clean old caches */
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then(keys => {
            return Promise.all(
                keys.filter(key => key !== CACHE_NAME && key !== GOOGLE_FONTS_CACHE && key !== IMAGE_CACHE)
                    .map(key => caches.delete(key))
            );
        }).then(() => self.clients.claim())
    );
});

/* Fetch - Network first, cache fallback */
self.addEventListener('fetch', (event) => {
    const { request } = event;
    const url = new URL(request.url);

    /* Skip non-GET requests */
    if (request.method !== 'GET') return;

    /* Google Fonts - cache first */
    if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
        event.respondWith(
            caches.open(GOOGLE_FONTS_CACHE).then(cache => {
                return cache.match(request).then(cached => {
                    if (cached) return cached;
                    return fetch(request).then(response => {
                        if (response.ok) cache.put(request, response.clone());
                        return response;
                    });
                });
            })
        );
        return;
    }

    /* Font Awesome CDN - cache first */
    if (url.hostname === 'cdnjs.cloudflare.com') {
        event.respondWith(
            caches.open(CACHE_NAME).then(cache => {
                return cache.match(request).then(cached => {
                    if (cached) return cached;
                    return fetch(request).then(response => {
                        if (response.ok) cache.put(request, response.clone());
                        return response;
                    });
                });
            })
        );
        return;
    }

    /* Local assets - network first, cache fallback */
    if (url.origin === self.location.origin) {
        event.respondWith(
            fetch(request)
                .then(response => {
                    if (response.ok) {
                        const responseClone = response.clone();
                        caches.open(CACHE_NAME).then(cache => cache.put(request, responseClone));
                    }
                    return response;
                })
                .catch(() => caches.match(request))
        );
        return;
    }

    /* External - network only with cache fallback */
    event.respondWith(
        fetch(request).catch(() => caches.match(request))
    );
});

/* Background Sync for queued messages */
self.addEventListener('sync', (event) => {
    if (event.tag === 'sync-messages') {
        event.waitUntil(syncPendingMessages());
    }
});

async function syncPendingMessages() {
    /* Messages are stored in localStorage and will be synced
       when the API server is available. This is a placeholder
       for when a real backend is connected. */
    const clients = await self.clients.matchAll();
    clients.forEach(client => {
        client.postMessage({ type: 'SYNC_COMPLETE' });
    });
}

/* Push notification handler (future) */
self.addEventListener('push', (event) => {
    if (!event.data) return;
    
    const data = event.data.json();
    const options = {
        body: data.body || 'New notification',
        icon: '/manifest.json',
        badge: '/manifest.json',
        vibrate: [200, 100, 200],
        tag: data.tag || 'default',
        data: { url: data.url || '/' }
    };

    event.waitUntil(
        self.registration.showNotification(data.title || 'DeltaConnect', options)
    );
});

/* Notification click handler */
self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const url = event.notification.data?.url || '/';
    event.waitUntil(
        self.clients.matchAll({ type: 'window' }).then(clients => {
            for (const client of clients) {
                if (client.url.includes(self.location.origin) && 'focus' in client) {
                    return client.focus();
                }
            }
            return self.clients.openWindow(url);
        })
    );
});
