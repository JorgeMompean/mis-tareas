const CACHE_NAME = 'mis-tareas-shell-v2';
const DAILY_SYNC_TAG = 'daily-task-summary';
const DISMISSED_NOTIFICATIONS_URL = new URL(
  'background/dismissed-notifications.json',
  self.registration.scope
);
const TASK_SNAPSHOT_URL = new URL('background/task-snapshot.json', self.registration.scope);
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
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll(
        APP_SHELL.map(
          (path) =>
            // 'reload' salta la caché HTTP: al instalar una versión nueva del
            // SW se precachea el contenido actual del servidor, no una copia
            // antigua que el navegador tuviera guardada.
            new Request(new URL(path, self.registration.scope), { cache: 'reload' })
        )
      )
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

self.addEventListener('message', (event) => {
  if (event.data?.type !== 'TASKS_SNAPSHOT' || !Array.isArray(event.data.tasks)) return;

  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache.put(
        TASK_SNAPSHOT_URL,
        new Response(JSON.stringify(event.data.tasks), {
          headers: { 'Content-Type': 'application/json' },
        })
      )
    )
  );
});

self.addEventListener('push', (event) => {
  event.waitUntil(
    (async () => {
      let payload = {};
      if (event.data) {
        try {
          const decoded = event.data.json();
          payload = decoded && typeof decoded === 'object' ? decoded : { body: String(decoded) };
        } catch {
          payload = { body: event.data.text() };
        }
      }

      const taskId = payload.data?.taskId || payload.taskId || null;
      const tag =
        payload.data?.notificationId ||
        payload.tag ||
        (taskId ? `task-${taskId}` : `mis-tareas-${Date.now()}`);
      if (await wasDismissedRecently(tag)) return;

      await self.registration.showNotification(
        payload.notification?.title || payload.title || 'Mis Tareas',
        {
          body: payload.notification?.body || payload.body || 'Tienes una nueva notificación.',
          icon: new URL('assets/icons/icon-192.png', self.registration.scope).href,
          badge: new URL('assets/icons/icon-192.png', self.registration.scope).href,
          tag,
          data: { tag, taskId },
          vibrate: [200, 100, 200],
          actions: taskId
            ? [
                { action: 'complete', title: 'Hecha' },
                { action: 'open', title: 'Abrir' },
              ]
            : [{ action: 'open', title: 'Abrir' }],
        }
      );
    })()
  );
});

self.addEventListener('notificationclick', (event) => {
  const data = event.notification.data || {};
  event.notification.close();
  event.waitUntil(
    (async () => {
      if (data.tag) await rememberDismissal(data.tag);
      const completeTask = event.action === 'complete' && data.taskId;
      const target = new URL('./', self.registration.scope);
      if (data.taskId) {
        target.searchParams.set(completeTask ? 'completeTaskId' : 'taskId', data.taskId);
      }

      const appBase = new URL('./', self.registration.scope);
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const appWindow = windows.find((client) => {
        const clientUrl = new URL(client.url);
        return (
          clientUrl.origin === appBase.origin &&
          clientUrl.pathname.startsWith(appBase.pathname)
        );
      });

      if (appWindow) {
        const navigatedWindow = await appWindow.navigate(target.href);
        return (navigatedWindow || appWindow).focus();
      }
      return self.clients.openWindow(target.href);
    })()
  );
});

self.addEventListener('notificationclose', (event) => {
  const tag = event.notification.data?.tag;
  if (tag) event.waitUntil(rememberDismissal(tag));
});

self.addEventListener('periodicsync', (event) => {
  if (event.tag === DAILY_SYNC_TAG) {
    event.waitUntil(showDailyTaskSummary());
  }
});

const STATIC_ASSET_PATTERN = /\.(?:html|css|js|json|png|jpe?g|svg|webp|ico|woff2?)$/;

async function putInCache(cache, request, response) {
  if (!response.ok || response.type !== 'basic') return;
  try {
    await cache.put(request, response.clone());
  } catch (error) {
    console.error('No se pudo guardar un recurso para uso sin conexión:', error);
  }
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  // Los JSON sintéticos de background/ (snapshot de tareas, notificaciones
  // descartadas) los gestiona el propio SW: nunca servirlos desde la
  // estrategia de estáticos.
  if (url.pathname.includes('/background/')) return;

  // Navegaciones: red primero para entrar siempre con el index.html actual,
  // con la shell precacheada como respaldo sin conexión.
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        try {
          const response = await fetch(request);
          await putInCache(cache, request, response);
          return response;
        } catch (error) {
          const cached =
            (await cache.match(request, { ignoreSearch: true })) ||
            (await cache.match(new URL('index.html', self.registration.scope)));
          if (cached) return cached;
          throw error;
        }
      })()
    );
    return;
  }

  // Resto de estáticos de la shell (CSS, JS, parciales, vendor, iconos):
  // stale-while-revalidate. Se sirve al instante desde caché y se revalida
  // en segundo plano, así la app arranca sin esperar a la red y cualquier
  // despliegue nuevo queda recogido para la siguiente carga aunque nadie
  // suba CACHE_NAME a mano.
  if (STATIC_ASSET_PATTERN.test(url.pathname)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(request);
        const network = fetch(request)
          .then(async (response) => {
            await putInCache(cache, request, response);
            return response;
          })
          .catch((error) => {
            if (cached) return cached;
            throw error;
          });

        if (cached) {
          event.waitUntil(network.catch(() => {}));
          return cached;
        }
        return network;
      })()
    );
  }
});

async function wasDismissedRecently(tag) {
  const cache = await caches.open(CACHE_NAME);
  const response = await cache.match(DISMISSED_NOTIFICATIONS_URL);
  if (!response) return false;
  const dismissed = await response.json();
  return Date.now() - Number(dismissed[tag] || 0) < 24 * 60 * 60 * 1000;
}

async function rememberDismissal(tag) {
  const cache = await caches.open(CACHE_NAME);
  const response = await cache.match(DISMISSED_NOTIFICATIONS_URL);
  const dismissed = response ? await response.json() : {};
  const cutoff = Date.now() - 24 * 60 * 60 * 1000;
  const recent = Object.fromEntries(
    Object.entries(dismissed).filter(([, timestamp]) => Number(timestamp) >= cutoff)
  );
  recent[tag] = Date.now();
  const latest = Object.fromEntries(
    Object.entries(recent)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 50)
  );
  await cache.put(
    DISMISSED_NOTIFICATIONS_URL,
    new Response(JSON.stringify(latest), {
      headers: { 'Content-Type': 'application/json' },
    })
  );
}

async function showDailyTaskSummary() {
  if (self.Notification.permission !== 'granted') return;

  const cache = await caches.open(CACHE_NAME);
  const response = await cache.match(TASK_SNAPSHOT_URL);
  if (!response) return;
  const tasks = await response.json();
  const now = new Date();
  const today = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-');
  const pending = tasks.filter((task) => task.status !== 'completed');
  const dueToday = pending.filter(
    (task) =>
      String(task.startDate).slice(0, 10) <= today &&
      String(task.endDate || task.startDate).slice(0, 10) >= today
  ).length;
  const overdue = pending.filter(
    (task) => String(task.endDate || task.startDate).slice(0, 10) < today
  ).length;
  const tag = `daily-summary-${today}`;
  if (await wasDismissedRecently(tag)) return;

  const details = [`${dueToday} ${dueToday === 1 ? 'tarea' : 'tareas'} para hoy`];
  if (overdue > 0) details.push(`${overdue} atrasadas`);
  await self.registration.showNotification('Resumen de Mis Tareas', {
    body: details.join(' · '),
    icon: new URL('assets/icons/icon-192.png', self.registration.scope).href,
    badge: new URL('assets/icons/icon-192.png', self.registration.scope).href,
    tag,
    data: { tag },
    vibrate: [200, 100, 200],
  });
}
