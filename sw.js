const CACHE_NAME = 'modnyi-v3'; // Менять версию при глобальных правках стилей

// 1. Файлы, которые нужны для работы оболочки (Shell)
const STATIC_ASSETS = [
  './',
  './manifest.json',
  './sw.js',
  './assets/logo.svg',
  './assets/icon-192x192.png',
  './assets/icon-512x512.png'
];

// Установка: кэшируем статику
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS))
  );
  self.skipWaiting();
});

// Активация: чистим старые кэши
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.map((key) => {
        if (key !== CACHE_NAME) return caches.delete(key);
      })
    ))
  );
});

// 2. Стратегия перехвата запросов
self.addEventListener('fetch', (event) => {

  // СТРАТЕГИЯ ДЛЯ HTML (Network First)
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          // Если сеть есть и ответ успешный, сохраняем свежий HTML в кэш
          if (response.status === 200) {
            const copy = response.clone();
            event.waitUntil(
              caches.open(CACHE_NAME)
                .then((cache) => cache.put(event.request, copy))
                .catch((err) => console.warn('SW cache.put failed:', event.request.url, err))
            );
          }
          return response;
        })
        .catch(async () => {
          // Если сети нет, отдаем из кэша: сначала точный URL, затем index.html / корень
          const cache = await caches.open(CACHE_NAME);
          return (await cache.match(event.request))
            || (await cache.match('./index.html'))
            || (await cache.match('./'))
            || Response.error();
        })
    );
    return;
  }

  // СТРАТЕГИЯ ДЛЯ КАРТИНОК И РЕСУРСОВ
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse && cachedResponse.status === 200) {
        return cachedResponse; // Мгновенно отдаем из кэша
      }
      return fetch(event.request).then((networkResponse) => {
          // Сохраняем ТОЛЬКО если статус 200 (OK)
          if (networkResponse.status === 200) {
              const responseClone = networkResponse.clone();
              event.waitUntil(
                caches.open(CACHE_NAME)
                  .then((cache) => cache.put(event.request, responseClone))
                  .catch((err) => console.warn('SW cache.put failed:', event.request.url, err))
              );
          }
          return networkResponse;
      })
      .catch((err) => {
          console.warn('SW fetch failed:', event.request.url, err);
          return Response.error();
      });
    })
  );
});
