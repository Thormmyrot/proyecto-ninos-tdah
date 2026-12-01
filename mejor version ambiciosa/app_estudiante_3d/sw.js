/**
 * Neuroaventura Service Worker - v1.1.0
 *
 * ARQUITECTURA DE RECURSOS Y SEPARACIÓN DE ENTORNOS:
 * 1. Entorno PWA Web (Navegador móvil o de escritorio):
 *    - Gestiona el cacheo offline del Core Shell y assets bioacústicos/gráficos.
 *    - Invalidación atómica por CACHE_VERSION para garantizar que nunca se mezclen
 *      módulos ES obsoletos con versiones nuevas del código.
 * 2. Entorno Nativo Capacitor (Android APK / WebView local):
 *    - Los assets de dist/ se empaquetan dentro de la APK (android_asset/public).
 */

const CACHE_VERSION = 'neuroaventura-3d-shell-v1.1.0';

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
  './js/difficulty_profiles.js',
  './js/metrics_dashboard.js',
  './js/panel_ajuste_gate.js',
  './js/platform_adapter.js',
  './js/teacher_sync_client.js',
  './js/three_sculptor.js',
  './js/nano_textures.js',
  './js/whale_3d_renderer.js',
  './js/jungle_3d_renderer.js',
  './js/rescue_3d_renderer.js',
  './js/aquarium_3d_renderer.js',
  './js/island_map_3d_renderer.js',
  './js/vendor/three.module.js',
  './js/vendor/three.core.js',
  './js/vendor/BufferGeometryUtils.js',
  './js/vendor/GLTFLoader.js',
  './js/vendor/SkeletonUtils.js',
  './js/app.js',
  './assets/icon-192.svg',
  './assets/icon-512.svg'
];

// ASSETS COMPLEMENTARIOS Y BIOACÚSTICOS REALES: Precargados de manera no bloqueante
const OPTIONAL_ASSETS = [
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/neuroaventura_island_map.svg',
  './assets/whale_lookout_clean_bg.svg',
  './assets/whale_boat_open_sea_bg.svg',
  './assets/whale-humpback-sprite-v2.png',
  './assets/whale-humpback-fluke-v2.png',
  './assets/whale-humpback-pectoral-v2.png',
  './assets/audio/fauna_toucan.mp3',
  './assets/audio/fauna_howler.mp3',
  './assets/audio/fauna_macaw.mp3',
  './assets/audio/fauna_frog.mp3',
  './assets/audio/fauna_jaguar.mp3',
  './assets/audio/fauna_toucan.ogg',
  './assets/audio/fauna_howler.ogg',
  './assets/audio/fauna_macaw.wav',
  './assets/audio/fauna_frog.ogg',
  './assets/audio/fauna_jaguar.flac',
  './assets/fauna/toucan.png',
  './assets/fauna/monkey.png',
  './assets/fauna/macaw.png',
  './assets/fauna/frog.png',
  './assets/fauna/jaguar.png',
  './assets/desk_racer/audio/kart_idle_loop.wav',
  './assets/desk_racer/audio/kart_cruise_mid_loop.wav',
  './assets/desk_racer/audio/kart_tire_drift_loop.wav',
  './assets/models/pelican_hero_v3.glb',
  './assets/models/Parrot.glb',
  './assets/models/Flamingo.glb',
  './assets/models/Stork.glb'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then(async (cache) => {
      await cache.addAll(CORE_SHELL_ASSETS);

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
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (!url.protocol.startsWith('http')) return;

  const isSameOrigin = url.origin === self.location.origin;

  event.respondWith(
    caches.open(CACHE_VERSION).then(async (cache) => {
      const cachedResponse = await cache.match(event.request);
      if (cachedResponse) {
        return cachedResponse;
      }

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
        if (event.request.mode === 'navigate') {
          const fallbackPage = await cache.match('./index.html') || await cache.match('./');
          if (fallbackPage) return fallbackPage;
        }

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

        return new Response('Offline - recurso no disponible', {
          status: 503,
          statusText: 'Service Unavailable (Offline)',
          headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        });
      }
    })
  );
});
