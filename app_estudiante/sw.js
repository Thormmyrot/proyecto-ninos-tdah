/**
 * Neuroaventura Service Worker - v1.0.3
 * Estrategia Cache-First con separación estricta entre Core Shell obligatorio
 * y Assets Opcionales. Garantiza operación 100% offline para PWA y base Capacitor.
 */

const CACHE_VERSION = 'neuroaventura-shell-v1.0.3';

// CORE SHELL OBLIGATORIO: Si alguno falla, la instalación falla para no declarar falso éxito
const CORE_SHELL_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/student_app.css',
  './js/storage_repository.js',
  './js/telemetry_engine.js',
  './js/audio_engine.js',
  './js/session_state.js',
  './js/whale_canvas_engine.js',
  './js/app.js',
  './assets/icon-192.svg',
  './assets/icon-512.svg'
];

// ASSETS OPCIONALES: Fondos e ilustraciones precargados de manera no bloqueante
const OPTIONAL_ASSETS = [
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/neuroaventura_island_map.jpg',
  './assets/whale_boat_open_sea_bg.jpg',
  './assets/whale_lookout_clean_bg.jpg',
  './assets/whale-humpback-sprite-v2.png',
  './assets/whale-humpback-fluke-v2.png',
  './assets/whale-humpback-pectoral-v2.png',
  './assets/whale_watching_gameplay.jpg',
  './assets/ambulance_gameplay.jpg',
  './assets/animals_gameplay.jpg',
  './assets/aquarium_gameplay.jpg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then(async (cache) => {
      // 1. Precarga atómica del shell obligatorio
      await cache.addAll(CORE_SHELL_ASSETS);

      // 2. Precarga oportunista de assets complementarios
      await Promise.allSettled(
        OPTIONAL_ASSETS.map((asset) =>
          cache.add(asset).catch((err) => {
            console.warn(`[SW] Asset opcional no disponible en precache: ${asset}`, err.message);
          })
        )
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys
          .filter((key) => key !== CACHE_VERSION)
          .map((key) => {
            console.log(`[SW] Purgando cache obsoleto: ${key}`);
            return caches.delete(key);
          })
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  // Ignorar métodos no idempotentes
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);

  // Limitar exclusivamente a protocolo http/https
  if (!url.protocol.startsWith('http')) return;

  // Limitar cache runtime a mismo origen (evitar contaminar con extensiones o CDNs externas)
  const isSameOrigin = url.origin === self.location.origin;

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        // Cache Hit: Retornar de inmediato para latencia mínima
        return cachedResponse;
      }

      // Si no está en cache, fetch en red
      return fetch(event.request)
        .then((networkResponse) => {
          // Solo cachear respuestas exitosas de mismo origen
          if (
            networkResponse &&
            networkResponse.status === 200 &&
            networkResponse.type === 'basic' &&
            isSameOrigin
          ) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_VERSION).then((cache) => {
              cache.put(event.request, responseClone);
            });
          }
          return networkResponse;
        })
        .catch(() => {
          // Fallback para navegación de página
          if (event.request.mode === 'navigate') {
            return caches.match('./index.html');
          }
          return new Response('Offline - recurso no disponible', {
            status: 503,
            statusText: 'Service Unavailable (Offline)'
          });
        });
    })
  );
});
