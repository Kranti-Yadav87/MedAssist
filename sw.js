// REC MedAssist Service Worker
// Version: 2.2.5

const CACHE_NAME = "rec-medassist-v2.2.5";
const STATIC_ASSETS = [
    "./",
    "./index.html",
    "./dashboard.html",
    "./admin.html",
    "./medical-officer.html",
    "./register.html",
    "./style.css",
    "./manifest.json",
    "./auth.js",
    "./dashboard.js",
    "./admin.js",
    "./medical-officer.js",
    "./register.js",
    "./gemini-service.js",
    "./colleges.js",
    "./responsive-nav.js",
    "./assets/rec-medassist-icon.svg",
    "./assets/rec-medassist-icon-192.png",
    "./assets/rec-medassist-icon.png",
    "./assets/icons.js",
    "./assets/favicon.ico"
];

// Install Event - Pre-cache core shell
self.addEventListener("install", (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => {
            return cache.addAll(STATIC_ASSETS).catch((err) => {
                console.warn("[SW] Cache addAll skipped some resources:", err);
            });
        }).then(() => self.skipWaiting())
    );
});

// Activate Event - Clean old caches
self.addEventListener("activate", (event) => {
    event.waitUntil(
        caches.keys().then((keys) => {
            return Promise.all(
                keys.map((key) => {
                    if (key !== CACHE_NAME) {
                        return caches.delete(key);
                    }
                })
            );
        }).then(() => self.clients.claim())
    );
});

// Fetch Event - Network First with Cache Fallback for Pages, Cache First for Static Assets
self.addEventListener("fetch", (event) => {
    const request = event.request;
    const url = new URL(request.url);

    // Only handle GET requests
    if (request.method !== "GET") return;

    // Firebase project initialization must always come from the current origin response.
    if (url.pathname.endsWith("/firebase-init.js")) return;

    // Do not cache Firestore / Firebase Auth / External API / Worker calls
    if (
        (url.hostname === "www.gstatic.com" && url.pathname.startsWith("/firebasejs/")) ||
        url.hostname.includes("firestore.googleapis.com") ||
        url.hostname.includes("identitytoolkit.googleapis.com") ||
        url.hostname.includes("securetoken.googleapis.com") ||
        url.hostname.includes("workers.dev")
    ) {
        return;
    }

    // Static Assets: Stale-While-Revalidate
    if (
        request.destination === "style" ||
        request.destination === "script" ||
        request.destination === "image" ||
        request.destination === "font"
    ) {
        event.respondWith(
            caches.match(request).then((cachedResponse) => {
                const fetchPromise = fetch(request).then((networkResponse) => {
                    if (networkResponse && networkResponse.status === 200) {
                        const responseClone = networkResponse.clone();
                        caches.open(CACHE_NAME).then((cache) => {
                            cache.put(request, responseClone);
                        });
                    }
                    return networkResponse;
                }).catch(() => cachedResponse);

                return cachedResponse || fetchPromise;
            })
        );
        return;
    }

    // HTML Pages & Navigation: Network first, fallback to cached page
    if (request.mode === "navigate" || request.destination === "document") {
        event.respondWith(
            fetch(request).then((networkResponse) => {
                if (networkResponse && networkResponse.status === 200) {
                    const responseClone = networkResponse.clone();
                    caches.open(CACHE_NAME).then((cache) => {
                        cache.put(request, responseClone);
                    });
                }
                return networkResponse;
            }).catch(async () => {
                const cached = await caches.match(request);
                if (cached) return cached;
                // Fallback to index if available
                return caches.match("./index.html");
            })
        );
        return;
    }

    // Default network-first
    event.respondWith(
        fetch(request).catch(() => caches.match(request))
    );
});
