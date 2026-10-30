/**
 * Neuroaventura: Local Storage Repository & Companion Dashboard Sync Engine
 * Almacenamiento local provisional mediante IndexedDB con fallback automático a localStorage.
 * Incluye organización relacional por niño (NINO_01..NINO_06), sesión longitudinal y estación,
 * además del protocolo de empaquetado y transferencia para la futura App Dashboard (segundo teléfono/tablet).
 */

(function(root, factory) {
  const mod = factory();
  if (typeof exports === 'object' && typeof module !== 'undefined') {
    module.exports = mod;
  }
  if (root) {
    root.StorageRepository = mod;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this), function() {

  const DB_NAME = 'neuroaventura_db';
  const DB_VERSION = 2;
  const STORE_SESSIONS = 'sessions';
  const STORE_EVENTS = 'telemetry_events';
  const DATA_SCHEMA_VERSION = 'neuroaventura.export.v1';
  const COMPANION_SYNC_PROTOCOL = 'neuroaventura.companion.sync.v2';
  const RETENTION_POLICY = Object.freeze({
    automaticDeletion: false,
    supervisorDeletion: true,
    scope: 'perfil-anonimo-o-toda-la-instalacion',
    note: 'Los datos permanecen localmente hasta borrado explicito del supervisor.'
  });

  class StorageRepository {
    constructor() {
      this.isIndexedDBAvailable = typeof indexedDB !== 'undefined';
      this.db = null;
      this.initPromise = null;
      this.memoryCache = new Set();
    }

    init() {
      if (!this.initPromise) {
        this.initPromise = new Promise((resolve) => {
          if (!this.isIndexedDBAvailable) {
            console.warn('[StorageRepository] IndexedDB no disponible, usando fallback localStorage');
            resolve(false);
            return;
          }

          try {
            const request = indexedDB.open(DB_NAME, DB_VERSION);

            request.onupgradeneeded = (e) => {
              const db = e.target.result;
              let sessionStore;
              if (!db.objectStoreNames.contains(STORE_SESSIONS)) {
                sessionStore = db.createObjectStore(STORE_SESSIONS, { keyPath: 'sessionId' });
              } else {
                sessionStore = e.target.transaction.objectStore(STORE_SESSIONS);
              }
              if (sessionStore && !sessionStore.indexNames.contains('by_child')) {
                sessionStore.createIndex('by_child', 'anonChildId', { unique: false });
              }

              let eventStore;
              if (!db.objectStoreNames.contains(STORE_EVENTS)) {
                eventStore = db.createObjectStore(STORE_EVENTS, { keyPath: 'eventId' });
              } else {
                eventStore = e.target.transaction.objectStore(STORE_EVENTS);
              }
              if (eventStore) {
                if (!eventStore.indexNames.contains('by_session')) {
                  eventStore.createIndex('by_session', 'sessionId', { unique: false });
                }
                if (!eventStore.indexNames.contains('by_outcome')) {
                  eventStore.createIndex('by_outcome', 'outcome', { unique: false });
                }
                if (!eventStore.indexNames.contains('by_child')) {
                  eventStore.createIndex('by_child', 'anonChildId', { unique: false });
                }
                if (!eventStore.indexNames.contains('by_game')) {
                  eventStore.createIndex('by_game', 'game', { unique: false });
                }
              }
            };

            request.onsuccess = (e) => {
              this.db = e.target.result;
              resolve(true);
            };

            request.onerror = (e) => {
              console.warn('[StorageRepository] Error abriendo IndexedDB, usando fallback:', e);
              this.db = null;
              resolve(false);
            };
          } catch (err) {
            console.warn('[StorageRepository] Excepción iniciando IndexedDB:', err);
            this.db = null;
            resolve(false);
          }
        });
      }
      return this.initPromise;
    }

    async saveSession(sessionData) {
      await this.init();
      if (!sessionData || !sessionData.sessionId) return false;

      const normalizedSession = {
        ...sessionData,
        anonChildId: sessionData.anonChildId || 'NINO_01',
        sessionWeek: Number(sessionData.sessionWeek) || 1,
        updatedAt: new Date().toISOString()
      };

      if (this.db) {
        return new Promise((resolve) => {
          try {
            const tx = this.db.transaction(STORE_SESSIONS, 'readwrite');
            const store = tx.objectStore(STORE_SESSIONS);
            store.put(normalizedSession);
            tx.oncomplete = () => resolve(true);
            tx.onerror = () => {
              const fallbackOk = this._saveSessionLocalStorage(normalizedSession);
              resolve(fallbackOk);
            };
          } catch (e) {
            const fallbackOk = this._saveSessionLocalStorage(normalizedSession);
            resolve(fallbackOk);
          }
        });
      } else {
        return this._saveSessionLocalStorage(normalizedSession);
      }
    }

    async saveEvent(eventData) {
      await this.init();
      if (!eventData || !eventData.eventId) return false;

      if (this.memoryCache.has(eventData.eventId)) {
        return true;
      }

      const resolvedChildId = eventData.anonChildId ||
        (typeof window !== 'undefined' && window.sessionState && window.sessionState.currentProfile
          ? window.sessionState.currentProfile.id
          : 'NINO_01');

      const normalizedEvent = {
        ...eventData,
        anonChildId: resolvedChildId,
        recordedAt: eventData.recordedAt || eventData.timestampIso || new Date().toISOString()
      };

      if (this.db) {
        return new Promise((resolve) => {
          try {
            const tx = this.db.transaction(STORE_EVENTS, 'readwrite');
            const store = tx.objectStore(STORE_EVENTS);
            store.put(normalizedEvent);
            tx.oncomplete = () => {
              this.memoryCache.add(normalizedEvent.eventId);
              resolve(true);
            };
            tx.onerror = () => {
              const fallbackOk = this._saveEventLocalStorage(normalizedEvent);
              if (fallbackOk) this.memoryCache.add(normalizedEvent.eventId);
              resolve(fallbackOk);
            };
          } catch (e) {
            const fallbackOk = this._saveEventLocalStorage(normalizedEvent);
            if (fallbackOk) this.memoryCache.add(normalizedEvent.eventId);
            resolve(fallbackOk);
          }
        });
      } else {
        const fallbackOk = this._saveEventLocalStorage(normalizedEvent);
        if (fallbackOk) this.memoryCache.add(normalizedEvent.eventId);
        return fallbackOk;
      }
    }

    async getAllEvents(sessionId) {
      await this.init();
      if (this.db) {
        return new Promise((resolve) => {
          try {
            const tx = this.db.transaction(STORE_EVENTS, 'readonly');
            const store = tx.objectStore(STORE_EVENTS);
            const request = sessionId ? store.index('by_session').getAll(sessionId) : store.getAll();
            request.onsuccess = () => {
              const indexedEvents = request.result || [];
              const fallbackEvents = this._getEventsLocalStorage(sessionId);
              const merged = new Map();
              [...indexedEvents, ...fallbackEvents].forEach((event) => merged.set(event.eventId, event));
              resolve(Array.from(merged.values()));
            };
            request.onerror = () => resolve(this._getEventsLocalStorage(sessionId));
          } catch (e) {
            resolve(this._getEventsLocalStorage(sessionId));
          }
        });
      } else {
        return this._getEventsLocalStorage(sessionId);
      }
    }

    async getAllSessions() {
      await this.init();
      if (this.db) {
        return new Promise((resolve) => {
          try {
            const tx = this.db.transaction(STORE_SESSIONS, 'readonly');
            const request = tx.objectStore(STORE_SESSIONS).getAll();
            request.onsuccess = () => {
              const indexedSessions = request.result || [];
              const fallbackSessions = this._getSessionsLocalStorage();
              const merged = new Map();
              [...indexedSessions, ...fallbackSessions].forEach((s) => {
                if (s && s.sessionId) merged.set(s.sessionId, s);
              });
              resolve(Array.from(merged.values()));
            };
            request.onerror = () => resolve(this._getSessionsLocalStorage());
          } catch (e) {
            resolve(this._getSessionsLocalStorage());
          }
        });
      }
      return this._getSessionsLocalStorage();
    }

    async getEventsByChild(anonChildId) {
      const allEvents = await this.getAllEvents();
      if (!anonChildId) return allEvents;
      return allEvents.filter(e => (e.anonChildId || 'NINO_01') === anonChildId);
    }

    async getSessionsByChild(anonChildId) {
      const allSessions = await this.getAllSessions();
      if (!anonChildId) return allSessions;
      return allSessions.filter(s => (s.anonChildId || 'NINO_01') === anonChildId);
    }

    /**
     * Construye el paquete integral organizado para sincronizar/enviar a un segundo
     * teléfono (futura App Dashboard de Progreso Individual y Grupal).
     * Conserva compatibilidad 100% con schemaVersion: 'neuroaventura.export.v1'.
     */
    async buildDashboardSyncBundle(options = {}) {
      const { sessionId = null, anonChildId = null } = options;
      const [allEvents, allSessions] = await Promise.all([
        this.getAllEvents(sessionId),
        this.getAllSessions()
      ]);

      const filteredSessions = allSessions.filter(s => {
        if (sessionId && s.sessionId !== sessionId) return false;
        if (anonChildId && (s.anonChildId || 'NINO_01') !== anonChildId) return false;
        return true;
      });

      const filteredEvents = allEvents.filter(e => {
        if (sessionId && e.sessionId !== sessionId) return false;
        if (anonChildId && (e.anonChildId || 'NINO_01') !== anonChildId) return false;
        return true;
      });

      const telemetry = (typeof globalThis !== 'undefined' && globalThis.TelemetryEngine) || null;
      const dashboardAnalytics = telemetry && typeof telemetry.buildDashboardAnalytics === 'function'
        ? telemetry.buildDashboardAnalytics(filteredSessions, filteredEvents)
        : null;

      // Índice organizado por niño -> sesiones -> eventos por estación
      const profilesByChild = {};
      const profilesList = (telemetry && telemetry.ANONYMOUS_PROFILES) || [
        { id: 'NINO_01', alias: 'Guardián Ballena' },
        { id: 'NINO_02', alias: 'Guardiana Tucán' },
        { id: 'NINO_03', alias: 'Vigía Tortuga' },
        { id: 'NINO_04', alias: 'Capitana Delfín' },
        { id: 'NINO_05', alias: 'Rastreador Jaguar' },
        { id: 'NINO_06', alias: 'Amigo Perezoso' }
      ];

      for (const prof of profilesList) {
        if (anonChildId && prof.id !== anonChildId) continue;
        const cSessions = filteredSessions.filter(s => (s.anonChildId || 'NINO_01') === prof.id);
        const cEvents = filteredEvents.filter(e => (e.anonChildId || 'NINO_01') === prof.id);
        profilesByChild[prof.id] = {
          profile: prof,
          sessions: cSessions,
          eventsByStation: {
            station1_whale_cpt: cEvents.filter(e => e.game === 'BALLENAS_CPT'),
            station2_jungle_wm: cEvents.filter(e => e.game === 'ANIMALS_WM'),
            station3_rescue_sst: cEvents.filter(e => e.game === 'RESCUE_SST'),
            station4_aquarium_updating: cEvents.filter(e => e.game === 'AQUARIUM_UPDATING')
          }
        };
      }

      return {
        schemaVersion: DATA_SCHEMA_VERSION,
        syncProtocolVersion: COMPANION_SYNC_PROTOCOL,
        exportedAtIso: new Date().toISOString(),
        sourceApp: {
          appId: 'neuroaventura.app_estudiante',
          role: 'GAME_COLLECTION_NODE',
          targetCompanionApp: 'neuroaventura.app_dashboard'
        },
        sessionFilter: sessionId || null,
        childFilter: anonChildId || null,
        retentionPolicy: RETENTION_POLICY,
        sessions: filteredSessions,
        events: filteredEvents,
        organizedByChild: profilesByChild,
        dashboardAnalytics
      };
    }

    async shareOrDownloadDashboardSyncPackage() {
      const bundle = await this.buildDashboardSyncBundle();
      const jsonString = JSON.stringify(bundle, null, 2);
      const fileName = `neuroaventura_sync_dashboard_${new Date().toISOString().slice(0, 10)}.json`;

      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof File === 'function') {
        try {
          const file = new File([jsonString], fileName, { type: 'application/json' });
          if (!navigator.canShare || navigator.canShare({ files: [file] })) {
            await navigator.share({
              title: 'Neuroaventura — Paquete de Datos para Dashboard',
              text: 'Datos longitudinales individuales y grupales para la App Dashboard.',
              files: [file]
            });
            return {
              ok: true,
              shared: true,
              totalSessions: bundle.sessions.length,
              totalEvents: bundle.events.length,
              totalProfiles: Object.keys(bundle.organizedByChild || {}).length
            };
          }
        } catch (err) {
          // Si el usuario cancela el sheet nativo o falla Web Share, continuamos a descarga local
        }
      }

      if (typeof document !== 'undefined' && typeof Blob !== 'undefined' && typeof URL !== 'undefined') {
        try {
          const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = fileName;
          document.body.appendChild(a);
          a.click();
          setTimeout(() => {
            try { document.body.removeChild(a); } catch (_) {}
            try { URL.revokeObjectURL(url); } catch (_) {}
          }, 250);
        } catch (e) {}
      }

      return {
        ok: true,
        shared: false,
        totalSessions: bundle.sessions.length,
        totalEvents: bundle.events.length,
        totalProfiles: Object.keys(bundle.organizedByChild || {}).length
      };
    }

    async exportData(format = 'json', sessionId = null) {
      const normalized = String(format).toLowerCase();
      if (!['json', 'csv'].includes(normalized)) {
        return { ok: false, error: 'Formato de exportacion no soportado' };
      }
      try {
        const payload = await this.buildDashboardSyncBundle({ sessionId });
        if (normalized === 'json') {
          return { ok: true, format: normalized, mime: 'application/json', content: JSON.stringify(payload, null, 2) };
        }
        const columns = ['eventId', 'sessionId', 'anonChildId', 'game', 'level', 'stimulus', 'outcome', 'rawReactionTimeMs', 'onsetObservedAt', 'recordedAt'];
        const csvCell = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
        const rows = [columns.join(',')];
        payload.events.forEach((event) => rows.push(columns.map((column) => csvCell(event[column])).join(',')));
        return { ok: true, format: normalized, mime: 'text/csv;charset=utf-8', content: `${rows.join('\n')}\n` };
      } catch (error) {
        console.error('[StorageRepository] Exportacion fallida:', error);
        return { ok: false, error: 'No fue posible leer los datos locales para exportar' };
      }
    }

    validateExport(payload) {
      if (!payload || payload.schemaVersion !== DATA_SCHEMA_VERSION) {
        return { ok: false, error: 'Schema de exportacion incompatible' };
      }
      if (!Array.isArray(payload.sessions) || !Array.isArray(payload.events)) {
        return { ok: false, error: 'El export no contiene colecciones validas' };
      }
      const eventIds = new Set();
      for (const event of payload.events) {
        if (!event || typeof event.eventId !== 'string' || !event.eventId || eventIds.has(event.eventId)) {
          return { ok: false, error: 'El export contiene eventos invalidos o duplicados' };
        }
        eventIds.add(event.eventId);
      }
      return {
        ok: true,
        schemaVersion: DATA_SCHEMA_VERSION,
        syncProtocolVersion: payload.syncProtocolVersion || COMPANION_SYNC_PROTOCOL,
        eventCount: payload.events.length,
        sessionCount: payload.sessions.length
      };
    }

    importData(serialized) {
      try {
        const payload = typeof serialized === 'string' ? JSON.parse(serialized) : serialized;
        const validation = this.validateExport(payload);
        return validation.ok ? { ok: true, payload, ...validation } : validation;
      } catch (error) {
        return { ok: false, error: 'El archivo JSON no se puede leer' };
      }
    }

    async clearLocalData() {
      try {
        await this.init();
        if (this.db) {
          await new Promise((resolve, reject) => {
            const tx = this.db.transaction([STORE_SESSIONS, STORE_EVENTS], 'readwrite');
            tx.objectStore(STORE_SESSIONS).clear();
            tx.objectStore(STORE_EVENTS).clear();
            tx.oncomplete = resolve;
            tx.onerror = () => reject(tx.error || new Error('No se pudo borrar IndexedDB'));
          });
        }
        if (typeof localStorage !== 'undefined') {
          localStorage.removeItem('neuro_events_queue');
          Object.keys(localStorage).filter((key) => key.startsWith('neuro_ses_') || key === 'neuro_events_queue')
            .forEach((key) => localStorage.removeItem(key));
        }
        this.memoryCache.clear();
        return { ok: true };
      } catch (error) {
        console.error('[StorageRepository] Borrado local fallido:', error);
        return { ok: false, error: 'No fue posible borrar todos los datos locales' };
      }
    }

    getRetentionPolicy() {
      return { ...RETENTION_POLICY };
    }

    // --- FALLBACKS CONTROLADOS EN LOCALSTORAGE ---
    _saveSessionLocalStorage(session) {
      try {
        if (typeof localStorage === 'undefined') return false;
        const key = `neuro_ses_${session.sessionId}`;
        localStorage.setItem(key, JSON.stringify(session));
        return true;
      } catch (e) {
        console.warn('[StorageRepository] Error en fallback localStorage para sesión:', e);
        return false;
      }
    }

    _saveEventLocalStorage(event) {
      try {
        if (typeof localStorage === 'undefined') return false;
        const key = 'neuro_events_queue';
        const raw = localStorage.getItem(key);
        const list = raw ? JSON.parse(raw) : [];
        if (!list.some(e => e.eventId === event.eventId)) {
          list.push(event);
          if (list.length >= 2000) {
            console.error('[StorageRepository] Cola local llena; evento no persistido:', event.eventId);
            return false;
          }
          localStorage.setItem(key, JSON.stringify(list));
        }
        return true;
      } catch (e) {
        console.warn('[StorageRepository] Error en fallback localStorage para eventos:', e);
        return false;
      }
    }

    _getEventsLocalStorage(sessionId) {
      try {
        if (typeof localStorage === 'undefined') return [];
        const raw = localStorage.getItem('neuro_events_queue');
        const list = raw ? JSON.parse(raw) : [];
        return sessionId ? list.filter(e => e.sessionId === sessionId) : list;
      } catch (e) {
        return [];
      }
    }

    _getSessionsLocalStorage() {
      if (typeof localStorage === 'undefined') return [];
      const sessions = [];
      for (let index = 0; index < localStorage.length; index += 1) {
        const key = localStorage.key(index);
        if (!key || !key.startsWith('neuro_ses_')) continue;
        try { sessions.push(JSON.parse(localStorage.getItem(key))); } catch (e) { /* registro corrupto */ }
      }
      return sessions.filter(Boolean);
    }
  }

  return new StorageRepository();
});
