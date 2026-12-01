/**
 * Neuroaventura Docente: Service Worker Offline
 */

const CACHE_VERSION = 'neuroaventura-docente-v1.0.0';

const CORE_SHELL_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/teacher_app.css',
  './js/app.js',
  './js/teacher_repository.js',
  './js/clinical_analytics.js',
  './js/charts_svg.js',
  './js/pdf_report_generator.js',
  './js/sync_bridge.js',
  './assets/icon-docente.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then((cache) => cache.addAll(CORE_SHELL_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).catch(() => caches.match('./index.html'));
    })
  );
});
