const CACHE_NAME = 'mis-tareas-shell-v1';
const APP_SHELL = [
  'index.html',
  'manifest.json',
  'css/tokens.css',
  'css/layout.css',
  'css/sidebar.css',
  'css/calendar.css',
  'css/modals.css',
  'css/responsive.css',
  'js/app.js',
  'js/calendar.js',
  'js/date-utils.js',
  'js/firebase-config.js',
  'js/icons.js',
  'js/partials-loader.js',
  'js/store.js',
  'partials/auth-modal.html',
  'partials/calendar.html',
  'partials/category-modal.html',
  'partials/confirm-modal.html',
  'partials/header.html',
  'partials/sidebar.html',
  'partials/task-modal.html',
  'vendor/fullcalendar/es.global.min.js',
  'vendor/fullcalendar/index.global.min.js',
  'assets/icons/icon-192.png',
  'assets/icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        cache.addAll(APP_SHELL.map((path) => new URL(path, self.registration.scope)))
      )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('mis-tareas-') && key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      let response;

      try {
        response = await fetch(request);
      } catch (error) {
        const cached = await cache.match(request);
        if (cached) return cached;

        if (request.mode === 'navigate') {
          const appShell = await cache.match(new URL('index.html', self.registration.scope));
          if (appShell) return appShell;
        }

        throw error;
      }

      if (response.ok && response.type === 'basic') {
        try {
          await cache.put(request, response.clone());
        } catch (error) {
          console.error('No se pudo guardar un recurso para uso sin conexión:', error);
        }
      }
      return response;
    })()
  );
});
