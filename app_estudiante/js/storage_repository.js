/**
 * Neuroaventura: Local Storage Repository
 * Almacenamiento local provisional mediante IndexedDB con fallback automático a localStorage.
 * NOTA DE ARQUITECTURA: Es almacenamiento local navegador/PWA (Store & Forward), NO es SQLite nativo.
 * Una capa SQLite nativa se evaluará al diseñar el envoltorio móvil; no forma
 * parte de esta vertical slice.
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
  const DB_VERSION = 1;
  const STORE_SESSIONS = 'sessions';
  const STORE_EVENTS = 'telemetry_events';
  const DATA_SCHEMA_VERSION = 'neuroaventura.export.v1';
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
      this.memoryCache = new Set(); // Para deduplicación en caliente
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
              if (!db.objectStoreNames.contains(STORE_SESSIONS)) {
                db.createObjectStore(STORE_SESSIONS, { keyPath: 'sessionId' });
              }
              if (!db.objectStoreNames.contains(STORE_EVENTS)) {
                const eventStore = db.createObjectStore(STORE_EVENTS, { keyPath: 'eventId' });
                eventStore.createIndex('by_session', 'sessionId', { unique: false });
                eventStore.createIndex('by_outcome', 'outcome', { unique: false });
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

      if (this.db) {
        return new Promise((resolve) => {
          try {
            const tx = this.db.transaction(STORE_SESSIONS, 'readwrite');
            const store = tx.objectStore(STORE_SESSIONS);
            store.put(sessionData);
            tx.oncomplete = () => resolve(true);
            tx.onerror = () => {
              const fallbackOk = this._saveSessionLocalStorage(sessionData);
              resolve(fallbackOk);
            };
          } catch (e) {
            const fallbackOk = this._saveSessionLocalStorage(sessionData);
            resolve(fallbackOk);
          }
        });
      } else {
        return this._saveSessionLocalStorage(sessionData);
      }
    }

    async saveEvent(eventData) {
      await this.init();
      if (!eventData || !eventData.eventId) return false;

      // Deduplicación en memoria: si ya fue guardado exitosamente, retornar true
      if (this.memoryCache.has(eventData.eventId)) {
        return true;
      }

      if (this.db) {
        return new Promise((resolve) => {
          try {
            const tx = this.db.transaction(STORE_EVENTS, 'readwrite');
            const store = tx.objectStore(STORE_EVENTS);
            store.put(eventData);
            tx.oncomplete = () => {
              this.memoryCache.add(eventData.eventId);
              resolve(true);
            };
            tx.onerror = () => {
              const fallbackOk = this._saveEventLocalStorage(eventData);
              if (fallbackOk) this.memoryCache.add(eventData.eventId);
              resolve(fallbackOk);
            };
          } catch (e) {
            const fallbackOk = this._saveEventLocalStorage(eventData);
            if (fallbackOk) this.memoryCache.add(eventData.eventId);
            resolve(fallbackOk);
          }
        });
      } else {
        const fallbackOk = this._saveEventLocalStorage(eventData);
        if (fallbackOk) this.memoryCache.add(eventData.eventId);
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
            request.onsuccess = () => resolve(request.result || []);
            request.onerror = () => resolve(this._getSessionsLocalStorage());
          } catch (e) {
            resolve(this._getSessionsLocalStorage());
          }
        });
      }
      return this._getSessionsLocalStorage();
    }

    async exportData(format = 'json', sessionId = null) {
      const normalized = String(format).toLowerCase();
      if (!['json', 'csv'].includes(normalized)) {
        return { ok: false, error: 'Formato de exportacion no soportado' };
      }
      try {
        const [events, sessions] = await Promise.all([this.getAllEvents(sessionId), this.getAllSessions()]);
        const payload = {
          schemaVersion: DATA_SCHEMA_VERSION,
          sessionFilter: sessionId || null,
          retentionPolicy: RETENTION_POLICY,
          sessions: sessionId ? sessions.filter((session) => session.sessionId === sessionId) : sessions,
          events
        };
        if (normalized === 'json') {
          return { ok: true, format: normalized, mime: 'application/json', content: JSON.stringify(payload, null, 2) };
        }
        const columns = ['eventId', 'sessionId', 'anonChildId', 'level', 'stimulus', 'outcome', 'rawReactionTimeMs', 'onsetObservedAt', 'recordedAt'];
        const csvCell = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
        const rows = [columns.join(',')];
        events.forEach((event) => rows.push(columns.map((column) => csvCell(event[column])).join(',')));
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
      return { ok: true, schemaVersion: DATA_SCHEMA_VERSION, eventCount: payload.events.length, sessionCount: payload.sessions.length };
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
          // No descartar telemetría silenciosamente. Si el fallback alcanza el
          // límite conservador, el caller recibe false y puede reintentar o
          // informar al supervisor en lugar de perder ensayos antiguos.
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
