
const CACHE_NAME = "ramba-erp-v1";

const APP_FILES = [
  "./",
  "./index.html",
  "./manifest.json"
];

// Installation
self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_FILES))
      .then(() => self.skipWaiting())
  );
});

// Activation
self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key !== CACHE_NAME)
          .map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

// Gestion des fichiers hors ligne
self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);

  // Ne pas intercepter Supabase ni les autres serveurs
  if (
    request.method !== "GET" ||
    url.origin !== self.location.origin
  ) {
    return;
  }

  // Navigation: Internet d'abord, puis copie locale
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME)
            .then(cache => cache.put("./index.html", copy));
        }
        return response;
      }).catch(async () => {
        return await caches.match("./index.html");
      })
    );
    return;
  }

  // CSS, JavaScript, images et autres fichiers statiques
  const isStaticFile =
    /\.(css|js|png|jpg|jpeg|svg|ico|woff2?)$/i.test(url.pathname);

  if (isStaticFile) {
    event.respondWith(
      caches.match(request).then(async cached => {
        if (cached) return cached;

        try {
          const response = await fetch(request);

          if (response.ok) {
            const copy = response.clone();
            const cache = await caches.open(CACHE_NAME);
            await cache.put(request, copy);
          }

          return response;
        } catch (error) {
          return new Response("Fichier indisponible hors ligne", {
            status: 503
          });
        }
      })
    );
  }
});
