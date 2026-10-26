/**
 * Neuroaventura Service Worker - v1.0.5
 *
 * ARQUITECTURA DE RECURSOS Y SEPARACIÓN DE ENTORNOS:
 * 1. Entorno PWA Web (Navegador móvil o de escritorio):
 *    - Gestiona el cacheo offline del Core Shell y assets opcionales.
 *    - Invalidación atómica por CACHE_VERSION para garantizar que nunca se mezclen
 *      módulos ES obsoletos con versiones nuevas del código.
 * 2. Entorno Nativo Capacitor (Android APK / WebView local):
 *    - Los assets de dist/ se empaquetan dentro de la APK (android_asset/public).
 *    - La disponibilidad offline está garantizada de forma nativa por el empaquetado APK.
 *    - El Service Worker no es un requisito en Capacitor y no debe interferir con
 *      la carga local del WebViewAssetLoader nativo.
 */

const CACHE_VERSION = 'neuroaventura-shell-v1.0.8';

// CORE SHELL OBLIGATORIO: Si alguno falla, la instalación falla para no declarar falso éxito
const CORE_SHELL_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/student_app.css',
  './css/aquarium_station4.css',
  './js/storage_repository.js',
  './js/telemetry_engine.js',
  './js/audio_engine.js',
  './js/session_state.js',
  './js/whale_canvas_engine.js',
  './js/navigation.js',
  './js/game_module.js',
  './js/whale_game_coordinator.js',
  './js/animals_fauna_catalog.js',
  './js/animals_game_model.js',
  './js/animals_fauna_catalog.js',
  './js/animals_calibration_controller.js',
  './js/animals_game_coordinator.js',
  './js/jungle_canvas_engine.js',
  './js/rescue_game_model.js',
  './js/rescue_game_coordinator.js',
  './js/rescue_canvas_engine.js',
  './js/aquarium_station4_config.js',
  './js/aquarium_mission_catalog.js',
  './js/aquarium_game_model.js',
  './js/aquarium_game_coordinator.js',
  './js/aquarium_canvas_engine.js',
  './js/field_journal.js',
  './js/calibration_controller.js',
  './js/platform_adapter.js',
  './js/app.js',
  './assets/icon-192.svg',
  './assets/icon-512.svg'
];

// ASSETS OPCIONALES: Fondos e ilustraciones precargados de manera no bloqueante
const OPTIONAL_ASSETS = [
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/neuroaventura_island_map.svg',
  './assets/whale_lookout_clean_bg.svg',
  './assets/whale_boat_open_sea_bg.svg',
  './assets/whale-humpback-sprite-v2.png',
  './assets/whale-humpback-fluke-v2.png',
  './assets/whale-humpback-pectoral-v2.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then(async (cache) => {
      // 1. Precarga atómica del shell obligatorio
      await cache.addAll(CORE_SHELL_ASSETS);

      // 2. Precarga oportunista de assets complementarios (sin bloquear instalacion si alguno falta)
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
          .filter((key) => key.startsWith('neuroaventura-') && key !== CACHE_VERSION)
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
    caches.open(CACHE_VERSION).then(async (cache) => {
      // 1. Búsqueda estricta dentro de la versión de caché activa
      const cachedResponse = await cache.match(event.request);
      if (cachedResponse) {
        return cachedResponse;
      }

      // 2. Si no está en caché, intentar red
      try {
        const networkResponse = await fetch(event.request);
        if (
          networkResponse &&
          networkResponse.status === 200 &&
          networkResponse.type === 'basic' &&
          isSameOrigin
        ) {
          cache.put(event.request, networkResponse.clone());
        }
        return networkResponse;
      } catch (_err) {
        // 3. Manejo de fallos en modo offline controlado
        if (event.request.mode === 'navigate') {
          const fallbackPage = await cache.match('./index.html') || await cache.match('./');
          if (fallbackPage) return fallbackPage;
        }

        // Fallback gráfico para imágenes opcionales no cacheadas
        if (
          event.request.destination === 'image' ||
          /\.(png|jpg|jpeg|svg|webp|ico)$/i.test(url.pathname)
        ) {
          return new Response(
            '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100"><rect width="100" height="100" fill="#f1f5f9"/><text x="50" y="55" font-size="11" text-anchor="middle" fill="#94a3b8">Offline</text></svg>',
            {
              status: 200,
              statusText: 'OK (Offline Placeholder)',
              headers: {
                'Content-Type': 'image/svg+xml; charset=utf-8',
                'X-Neuroaventura-Offline': 'placeholder'
              }
            }
          );
        }

        // Fallback genérico con código 503 controlado
        return new Response('Offline - recurso no disponible', {
          status: 503,
          statusText: 'Service Unavailable (Offline)',
          headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        });
      }
    })
  );
});
