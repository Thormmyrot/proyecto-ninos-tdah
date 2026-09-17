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
  }

  return new StorageRepository();
});
