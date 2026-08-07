/* Jhandi Burja - Service Worker */
var CACHE_NAME = 'jhandi-burja-v3';
var PRECACHE_URLS = [
    './',
    './index.html',
    './style.css',
    './script.js',
    './three-scene.js',
    './dice-factory.js',
    './dice-cup.js',
    './dice-animation.js',
    './dice-physics.js',
    './shake-controller.js',
    './vendor/three.min.js',
    './vendor/cannon-es.global.js',
    './vendor/cannon-es.min.js',
    './manifest.webmanifest',
    './strings.json',
    './dice-roll.mp3',
    './icon-192.png',
    './icon-512.png',
    './jhandi1.jpg',
    './jhandi2.jpg',
    './jhandi3.jpg',
    './jhandi4.jpg',
    './jhandi5.jpg',
    './jhandi6.jpg'
];

self.addEventListener('install', function(event) {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(function(cache) {
                return cache.addAll(PRECACHE_URLS, { cache: 'reload' });
            })
            .then(function() {
                return self.skipWaiting();
            })
    );
});

self.addEventListener('activate', function(event) {
    event.waitUntil(
        caches.keys()
            .then(function(keys) {
                return Promise.all(
                    keys.filter(function(key) {
                        return key !== CACHE_NAME;
                    }).map(function(key) {
                        return caches.delete(key);
                    })
                );
            })
            .then(function() {
                return self.clients.claim();
            })
    );
});

function cachePut(request, response) {
    if (response && response.ok && request.method === 'GET') {
        var copy = response.clone();
        caches.open(CACHE_NAME).then(function(cache) {
            cache.put(request, copy);
        });
    }
    return response;
}

self.addEventListener('fetch', function(event) {
    var request = event.request;
    var url = new URL(request.url);

    if (request.method !== 'GET') return;

    // Never cache the service worker itself or CDN cross-origin requests
    if (url.origin !== self.location.origin) return;
    if (url.pathname.indexOf('/sw.js') !== -1) return;

    // Navigation requests: network first, fall back to cached shell
    if (request.mode === 'navigate') {
        event.respondWith(
            fetch(request)
                .then(function(response) {
                    return cachePut(request, response);
                })
                .catch(function() {
                    return caches.match('./index.html');
                })
        );
        return;
    }

    // strings.json: always try network first so language updates land quickly
    if (url.pathname.indexOf('/strings.json') !== -1) {
        event.respondWith(
            fetch(request)
                .then(function(response) {
                    return cachePut(request, response);
                })
                .catch(function() {
                    return caches.match(request);
                })
        );
        return;
    }

    // Everything else: stale-while-revalidate
    event.respondWith(
        caches.match(request).then(function(cached) {
            var network = fetch(request).then(function(response) {
                return cachePut(request, response);
            });
            return cached || network;
        })
    );
});
