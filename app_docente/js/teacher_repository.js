/**
 * Neuroaventura Docente: Repositorio Local Multi-Estudiante y Anotaciones
 * Persistencia en IndexedDB ('neuroaventura_docente_db') con fallback automático
 * a localStorage y memoria (para pruebas unitarias en Node.js).
 */

import { getIsoWeekKey, extractDateKey, extractEventTimestamp } from './clinical_analytics.js';

const DB_NAME = 'neuroaventura_docente_db';
const DB_VERSION = 1;

const STORES = {
  STUDENTS: 'students',
  SESSIONS: 'sessions',
  EVENTS: 'events',
  ANNOTATIONS: 'annotations',
  SYNC_LOGS: 'sync_logs',
  SETTINGS: 'settings'
};

export const TEACHER_SCHEMA_VERSION = 'neuroaventura.docente.v1';

export const ANNOTATION_CATEGORIES = Object.freeze([
  { id: 'OBSERVACION_CLINICA', label: 'Observación Clínica', icon: '🩺', color: '#0284c7' },
  { id: 'ATENCION', label: 'Atención y Foco', icon: '🎯', color: '#059669' },
  { id: 'CONDUCTA', label: 'Conducta e Impulsividad', icon: '⚡', color: '#d97706' },
  { id: 'LOGRO', label: 'Logro Destacado', icon: '⭐', color: '#10b981' },
  { id: 'AJUSTE_PEDAGOGICO', label: 'Ajuste Pedagógico', icon: '🎚️', color: '#7c3aed' },
  { id: 'FAMILIA', label: 'Comunicación con Familia', icon: '👪', color: '#db2777' }
]);

const DEFAULT_ANONYMOUS_PROFILES = {
  NINO_01: { id: 'NINO_01', name: 'Guardián Ballena', avatar: '🐋', color: '#0284c7' },
  NINO_02: { id: 'NINO_02', name: 'Guardiana Tucán', avatar: '🦜', color: '#10b981' },
  NINO_03: { id: 'NINO_03', name: 'Vigía Tortuga', avatar: '🐢', color: '#f59e0b' },
  NINO_04: { id: 'NINO_04', name: 'Capitana Delfín', avatar: '🐬', color: '#8b5cf6' },
  NINO_05: { id: 'NINO_05', name: 'Rastreador Jaguar', avatar: '🐆', color: '#ec4899' },
  NINO_06: { id: 'NINO_06', name: 'Amigo Perezoso', avatar: '🦥', color: '#14b8a6' }
};

function generateId(prefix) {
  const ts = Date.now().toString(36);
  const rnd = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${ts}_${rnd}`;
}

export class TeacherRepository {
  constructor(options = {}) {
    this.memoryStores = {
      students: new Map(),
      sessions: new Map(),
      events: new Map(),
      annotations: new Map(),
      sync_logs: new Map(),
      settings: new Map()
    };
    this.useIndexedDB = options.disableIndexedDB ? false : typeof indexedDB !== 'undefined';
    this.storagePrefix = options.storagePrefix || 'neuro_docente_v1_';
    this.db = null;
    this.initPromise = null;
  }

  async init() {
    if (this.initPromise) return this.initPromise;
    this.initPromise = new Promise((resolve) => {
      if (!this.useIndexedDB) {
        this._hydrateFromLocalStorage();
        resolve(false);
        return;
      }

      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(STORES.STUDENTS)) {
            db.createObjectStore(STORES.STUDENTS, { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains(STORES.SESSIONS)) {
            const sStore = db.createObjectStore(STORES.SESSIONS, { keyPath: 'sessionId' });
            sStore.createIndex('by_child', 'anonChildId', { unique: false });
          }
          if (!db.objectStoreNames.contains(STORES.EVENTS)) {
            const eStore = db.createObjectStore(STORES.EVENTS, { keyPath: 'eventId' });
            eStore.createIndex('by_session', 'sessionId', { unique: false });
            eStore.createIndex('by_child', 'anonChildId', { unique: false });
          }
          if (!db.objectStoreNames.contains(STORES.ANNOTATIONS)) {
            const aStore = db.createObjectStore(STORES.ANNOTATIONS, { keyPath: 'annotationId' });
            aStore.createIndex('by_child', 'childId', { unique: false });
            aStore.createIndex('by_session', 'sessionId', { unique: false });
          }
          if (!db.objectStoreNames.contains(STORES.SYNC_LOGS)) {
            db.createObjectStore(STORES.SYNC_LOGS, { keyPath: 'syncId' });
          }
          if (!db.objectStoreNames.contains(STORES.SETTINGS)) {
            db.createObjectStore(STORES.SETTINGS, { keyPath: 'key' });
          }
        };

        req.onsuccess = (e) => {
          this.db = e.target.result;
          this._hydrateFromLocalStorage();
          resolve(true);
        };

        req.onerror = () => {
          this.db = null;
          this._hydrateFromLocalStorage();
          resolve(false);
        };
      } catch {
        this.db = null;
        this._hydrateFromLocalStorage();
        resolve(false);
      }
    });
    return this.initPromise;
  }

  _lsGet(storeName) {
    try {
      if (typeof localStorage === 'undefined') return null;
      const raw = localStorage.getItem(`${this.storagePrefix}${storeName}`);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  _lsSet(storeName, map) {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(`${this.storagePrefix}${storeName}`, JSON.stringify(Array.from(map.values())));
    } catch {
      // Silenciar cuota excedida en fallback
    }
  }

  _hydrateFromLocalStorage() {
    const mapKeys = {
      [STORES.STUDENTS]: 'id',
      [STORES.SESSIONS]: 'sessionId',
      [STORES.EVENTS]: 'eventId',
      [STORES.ANNOTATIONS]: 'annotationId',
      [STORES.SYNC_LOGS]: 'syncId',
      [STORES.SETTINGS]: 'key'
    };

    for (const [storeName, keyField] of Object.entries(mapKeys)) {
      const arr = this._lsGet(storeName);
      if (Array.isArray(arr)) {
        for (const item of arr) {
          if (item && item[keyField]) {
            this.memoryStores[storeName].set(item[keyField], item);
          }
        }
      }
    }
  }

  async _putItem(storeName, keyField, item) {
    await this.init();
    const key = item[keyField];
    if (!key) return false;
    this.memoryStores[storeName].set(key, item);
    this._lsSet(storeName, this.memoryStores[storeName]);

    if (!this.db) return true;
    return new Promise((resolve) => {
      try {
        const tx = this.db.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).put(item);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(true);
      } catch {
        resolve(true);
      }
    });
  }

  async _putBulk(storeName, keyField, items) {
    await this.init();
    const list = Array.isArray(items) ? items.filter((it) => it && it[keyField]) : [];
    if (!list.length) return true;
    for (const it of list) {
      this.memoryStores[storeName].set(it[keyField], it);
    }
    this._lsSet(storeName, this.memoryStores[storeName]);

    if (!this.db) return true;
    return new Promise((resolve) => {
      try {
        const tx = this.db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        for (const it of list) store.put(it);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(true);
      } catch {
        resolve(true);
      }
    });
  }

  async _deleteItem(storeName, key) {
    await this.init();
    this.memoryStores[storeName].delete(key);
    this._lsSet(storeName, this.memoryStores[storeName]);

    if (!this.db) return true;
    return new Promise((resolve) => {
      try {
        const tx = this.db.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).delete(key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(true);
      } catch {
        resolve(true);
      }
    });
  }

  async _getAll(storeName, keyField) {
    await this.init();
    if (!this.db) {
      return Array.from(this.memoryStores[storeName].values());
    }
    return new Promise((resolve) => {
      try {
        const tx = this.db.transaction(storeName, 'readonly');
        const req = tx.objectStore(storeName).getAll();
        req.onsuccess = () => {
          const idbItems = Array.isArray(req.result) ? req.result : [];
          for (const item of idbItems) {
            if (item && item[keyField]) {
              this.memoryStores[storeName].set(item[keyField], item);
            }
          }
          resolve(Array.from(this.memoryStores[storeName].values()));
        };
        req.onerror = () => resolve(Array.from(this.memoryStores[storeName].values()));
      } catch {
        resolve(Array.from(this.memoryStores[storeName].values()));
      }
    });
  }

  // --- Estudiantes ---
  async saveStudent(studentInput) {
    await this.init();
    const id = String(studentInput?.id || '').trim() || generateId('EST');
    const existing = this.memoryStores.students.get(id) || {};
    const def = DEFAULT_ANONYMOUS_PROFILES[id] || {};
    const nowIso = new Date().toISOString();

    const firstName = String(
      studentInput?.firstName ?? existing.firstName ?? ''
    ).trim().slice(0, 25);
    const lastName = String(
      studentInput?.lastName ?? existing.lastName ?? ''
    ).trim().slice(0, 35);
    const computedFull = [firstName, lastName].filter(Boolean).join(' ');
    const fullName = String(
      studentInput?.fullName || computedFull || studentInput?.name || existing.fullName || existing.name || def.name || id
    ).trim().slice(0, 60);

    const record = {
      id,
      firstName: firstName || fullName.split(/\s+/)[0] || fullName,
      lastName,
      fullName,
      name: fullName,
      avatar: studentInput?.avatar || existing.avatar || def.avatar || '🐋',
      color: studentInput?.color || existing.color || def.color || '#0284c7',
      tabletLabel: studentInput?.tabletLabel ?? existing.tabletLabel ?? '',
      groupName: studentInput?.groupName ?? existing.groupName ?? 'Grupo Principal',
      notesSummary: studentInput?.notesSummary ?? existing.notesSummary ?? '',
      isDemo: studentInput?.isDemo !== undefined ? Boolean(studentInput.isDemo) : Boolean(existing.isDemo),
      createdAt: existing.createdAt || studentInput?.createdAt || nowIso,
      lastSyncedAt: studentInput?.lastSyncedAt || existing.lastSyncedAt || null
    };
    await this._putItem(STORES.STUDENTS, 'id', record);
    return record;
  }

  async getAllStudents() {
    const list = await this._getAll(STORES.STUDENTS, 'id');
    return list.sort((a, b) => String(a.name || a.id).localeCompare(String(b.name || b.id)));
  }

  // --- Sesiones y Eventos ---
  async getAllSessions() {
    return this._getAll(STORES.SESSIONS, 'sessionId');
  }

  async getAllEvents() {
    return this._getAll(STORES.EVENTS, 'eventId');
  }

  // --- Anotaciones Docentes por Sesión ---
  async saveAnnotation({
    annotationId = null,
    childId,
    sessionId = '',
    sessionDate = '',
    category = 'OBSERVACION_CLINICA',
    author = 'Docente',
    text,
    tags = [],
    isDemo = undefined
  }) {
    await this.init();
    const cleanText = String(text || '').trim();
    if (!cleanText) return { ok: false, error: 'El comentario no puede estar vacío.' };
    if (!childId) return { ok: false, error: 'Debe seleccionar un estudiante.' };

    const nowIso = new Date().toISOString();
    const existing = annotationId ? this.memoryStores.annotations.get(annotationId) : null;
    const resolvedDate = extractDateKey(sessionDate) || extractDateKey(existing?.sessionDate) || nowIso.slice(0, 10);
    const weekKey = getIsoWeekKey(resolvedDate);

    const record = {
      annotationId: existing?.annotationId || annotationId || generateId('NOTE'),
      childId,
      sessionId: sessionId || existing?.sessionId || '',
      sessionDate: resolvedDate,
      weekKey,
      category: category || 'OBSERVACION_CLINICA',
      author: String(author || 'Docente').trim().slice(0, 40),
      text: cleanText,
      tags: Array.isArray(tags)
        ? tags.map((t) => String(t).trim()).filter(Boolean)
        : String(tags || '').split(',').map((t) => t.trim()).filter(Boolean),
      isDemo: isDemo !== undefined ? Boolean(isDemo) : Boolean(existing?.isDemo),
      createdAt: existing?.createdAt || nowIso,
      updatedAt: nowIso
    };

    await this._putItem(STORES.ANNOTATIONS, 'annotationId', record);
    return { ok: true, annotation: record };
  }

  async deleteAnnotation(annotationId) {
    if (!annotationId) return false;
    return this._deleteItem(STORES.ANNOTATIONS, annotationId);
  }

  async getAllAnnotations() {
    const list = await this._getAll(STORES.ANNOTATIONS, 'annotationId');
    return list.sort((a, b) => String(b.updatedAt || b.createdAt).localeCompare(String(a.updatedAt || a.createdAt)));
  }

  // --- Configuración del Docente / Institución ---
  async getSettings() {
    const items = await this._getAll(STORES.SETTINGS, 'key');
    const out = {
      teacherName: 'Docente Supervisor',
      institutionName: 'Escuela Particular Jacobo Rousseau',
      defaultGroup: 'Grupo Intervención TDAH',
      syncPort: 8765
    };
    for (const it of items) {
      if (it && it.key) out[it.key] = it.value;
    }
    return out;
  }

  async saveSettings(partial = {}) {
    for (const [key, value] of Object.entries(partial)) {
      await this._putItem(STORES.SETTINGS, 'key', { key, value });
    }
    return this.getSettings();
  }

  async getSyncLogs() {
    const list = await this._getAll(STORES.SYNC_LOGS, 'syncId');
    return list.sort((a, b) => String(b.receivedAt || '').localeCompare(String(a.receivedAt || '')));
  }

  /**
   * Ingiere un paquete de datos exportado por app_estudiante (buildDashboardSyncBundle)
   * o recibido por el futuro canal de comunicación Wi-Fi/LAN.
   * Deduplica sesiones y eventos sin sobrescribir anotaciones del docente.
   */
  async ingestStudentBundle(rawInput, meta = {}) {
    await this.init();
    let bundle;
    try {
      bundle = typeof rawInput === 'string' ? JSON.parse(rawInput) : rawInput;
    } catch {
      return { ok: false, error: 'El archivo JSON no es válido o está corrupto.' };
    }

    if (!bundle || typeof bundle !== 'object') {
      return { ok: false, error: 'Estructura de paquete inválida.' };
    }

    // Extraer colecciones ya sea del formato raíz { sessions, events } o de organizedByChild
    const incomingSessions = Array.isArray(bundle.sessions) ? [...bundle.sessions] : [];
    const incomingEvents = Array.isArray(bundle.events) ? [...bundle.events] : [];
    const profileHints = new Map();

    const mergeHint = (cid, raw) => {
      if (!cid || !raw) return;
      const prev = profileHints.get(cid) || {};
      const nextFirst = String(raw.firstName || '').trim();
      const nextLast = String(raw.lastName || '').trim();
      const nextFull = String(raw.fullName || raw.name || raw.alias || '').trim();
      profileHints.set(cid, {
        id: cid,
        firstName: nextFirst || prev.firstName || '',
        lastName: nextLast || prev.lastName || '',
        fullName: nextFull || prev.fullName || cid,
        name: nextFull || prev.name || cid,
        avatar: raw.avatar || prev.avatar,
        color: raw.color || prev.color
      });
    };

    if (Array.isArray(bundle.deviceUsers)) {
      for (const u of bundle.deviceUsers) {
        if (u && u.id) mergeHint(u.id, u);
      }
    }
    if (bundle.currentStudent && bundle.currentStudent.id) {
      mergeHint(bundle.currentStudent.id, bundle.currentStudent);
    }

    if (bundle.organizedByChild && typeof bundle.organizedByChild === 'object') {
      for (const [cid, entry] of Object.entries(bundle.organizedByChild)) {
        if (!entry) continue;
        if (entry.profile) {
          mergeHint(cid, entry.profile);
        }
        if (Array.isArray(entry.sessions)) {
          entry.sessions.forEach((s) => incomingSessions.push(s));
        }
        if (entry.eventsByStation && typeof entry.eventsByStation === 'object') {
          Object.values(entry.eventsByStation).forEach((arr) => {
            if (Array.isArray(arr)) arr.forEach((e) => incomingEvents.push(e));
          });
        }
      }
    }

    if (incomingSessions.length === 0 && incomingEvents.length === 0 && profileHints.size === 0) {
      return { ok: false, error: 'El paquete no contiene sesiones ni eventos de telemetría.' };
    }
    if (incomingSessions.length === 0 && incomingEvents.length === 0 && profileHints.size > 0) {
      const nowIso = new Date().toISOString();
      const sourceDeviceId = meta.sourceDeviceId || bundle.sourceApp?.deviceId || meta.fileName || 'Tablet Estudiante';
      for (const [cid, hint] of profileHints.entries()) {
        await this.saveStudent({
          id: cid,
          firstName: hint.firstName,
          lastName: hint.lastName,
          fullName: hint.fullName,
          name: hint.name || cid,
          avatar: hint.avatar,
          color: hint.color,
          tabletLabel: meta.tabletLabel || sourceDeviceId,
          isDemo: false,
          lastSyncedAt: nowIso
        });
      }
      const syncLog = {
        syncId: generateId('SYNC'),
        receivedAt: nowIso,
        transport: meta.transport || 'FILE_JSON',
        sourceDeviceId,
        schemaVersion: bundle.schemaVersion || 'unknown',
        syncProtocolVersion: bundle.syncProtocolVersion || 'unknown',
        childrenCount: profileHints.size,
        sessionsAdded: 0,
        sessionsUpdated: 0,
        eventsAdded: 0,
        eventsSkipped: 0
      };
      await this._putItem(STORES.SYNC_LOGS, 'syncId', syncLog);
      return { ok: true, syncLog, childrenUpdated: profileHints.size, sessionsAdded: 0, sessionsUpdated: 0, eventsAdded: 0, eventsSkipped: 0 };
    }

    const nowIso = new Date().toISOString();
    const sourceDeviceId = meta.sourceDeviceId || bundle.sourceApp?.deviceId || meta.fileName || 'Tablet Estudiante';

    // Cargar estado actual para deduplicación precisa
    await Promise.all([
      this.getAllStudents(),
      this.getAllSessions(),
      this.getAllEvents()
    ]);

    const touchedChildren = new Set();
    let sessionsAdded = 0;
    let sessionsUpdated = 0;
    const sessionsToPut = [];
    const seenSessionInBundle = new Map();

    for (const s of incomingSessions) {
      if (!s || !s.sessionId) continue;
      seenSessionInBundle.set(s.sessionId, s);
    }

    for (const s of seenSessionInBundle.values()) {
      const childId = s.anonChildId || 'NINO_01';
      touchedChildren.add(childId);
      if (s.studentProfile && typeof s.studentProfile === 'object') {
        mergeHint(childId, s.studentProfile);
      }
      const existing = this.memoryStores.sessions.get(s.sessionId);
      if (!existing) {
        sessionsAdded++;
        sessionsToPut.push({
          ...s,
          anonChildId: childId,
          isDemo: false,
          sourceDeviceId: s.sourceDeviceId || sourceDeviceId,
          syncedAt: nowIso
        });
      } else {
        const incomingTime = String(s.updatedAt || '');
        const existingTime = String(existing.updatedAt || '');
        if (incomingTime >= existingTime || (Number(s.totalStars) || 0) > (Number(existing.totalStars) || 0)) {
          sessionsUpdated++;
          sessionsToPut.push({
            ...existing,
            ...s,
            anonChildId: childId,
            isDemo: false,
            totalStars: Math.max(Number(existing.totalStars) || 0, Number(s.totalStars) || 0),
            sourceDeviceId: s.sourceDeviceId || existing.sourceDeviceId || sourceDeviceId,
            syncedAt: nowIso
          });
        }
      }
    }

    let eventsAdded = 0;
    let eventsSkipped = 0;
    const eventsToPut = [];
    const seenEventsInBundle = new Set();

    for (const ev of incomingEvents) {
      if (!ev || !ev.eventId || seenEventsInBundle.has(ev.eventId)) continue;
      seenEventsInBundle.add(ev.eventId);
      const childId = ev.anonChildId || 'NINO_01';
      touchedChildren.add(childId);

      if (this.memoryStores.events.has(ev.eventId)) {
        eventsSkipped++;
      } else {
        eventsAdded++;
        eventsToPut.push({
          ...ev,
          anonChildId: childId,
          isDemo: false,
          recordedAt: extractEventTimestamp(ev) || nowIso
        });
      }
    }

    // Registrar o actualizar perfiles de niños detectados (ligados a nombre y apellidos del paquete)
    let childrenUpdated = 0;
    for (const cid of touchedChildren) {
      const hint = profileHints.get(cid) || {};
      const existing = this.memoryStores.students.get(cid);
      await this.saveStudent({
        id: cid,
        firstName: hint.firstName || existing?.firstName || '',
        lastName: hint.lastName || existing?.lastName || '',
        fullName: hint.fullName || existing?.fullName || '',
        name: hint.name || existing?.name || DEFAULT_ANONYMOUS_PROFILES[cid]?.name || cid,
        avatar: hint.avatar || existing?.avatar || DEFAULT_ANONYMOUS_PROFILES[cid]?.avatar,
        color: hint.color || existing?.color || DEFAULT_ANONYMOUS_PROFILES[cid]?.color,
        tabletLabel: existing?.tabletLabel || (meta.tabletLabel || sourceDeviceId || ''),
        isDemo: false,
        lastSyncedAt: nowIso
      });
      childrenUpdated++;
    }

    await this._putBulk(STORES.SESSIONS, 'sessionId', sessionsToPut);
    await this._putBulk(STORES.EVENTS, 'eventId', eventsToPut);

    const syncLog = {
      syncId: generateId('SYNC'),
      receivedAt: nowIso,
      transport: meta.transport || 'FILE_JSON',
      sourceDeviceId,
      schemaVersion: bundle.schemaVersion || 'unknown',
      syncProtocolVersion: bundle.syncProtocolVersion || 'unknown',
      childrenCount: childrenUpdated,
      sessionsAdded,
      sessionsUpdated,
      eventsAdded,
      eventsSkipped
    };
    await this._putItem(STORES.SYNC_LOGS, 'syncId', syncLog);

    return {
      ok: true,
      syncLog,
      childrenUpdated,
      sessionsAdded,
      sessionsUpdated,
      eventsAdded,
      eventsSkipped
    };
  }

  async exportTeacherBackup() {
    await this.init();
    const [students, sessions, events, annotations, syncLogs, settings] = await Promise.all([
      this.getAllStudents(),
      this.getAllSessions(),
      this.getAllEvents(),
      this.getAllAnnotations(),
      this.getSyncLogs(),
      this.getSettings()
    ]);
    return {
      schemaVersion: TEACHER_SCHEMA_VERSION,
      exportedAtIso: new Date().toISOString(),
      students,
      sessions,
      events,
      annotations,
      syncLogs,
      settings
    };
  }

  async importTeacherBackup(rawInput) {
    await this.init();
    let data;
    try {
      data = typeof rawInput === 'string' ? JSON.parse(rawInput) : rawInput;
    } catch {
      return { ok: false, error: 'El respaldo JSON no se pudo leer.' };
    }
    if (!data || data.schemaVersion !== TEACHER_SCHEMA_VERSION) {
      return { ok: false, error: 'Versión de respaldo docente incompatible.' };
    }
    if (Array.isArray(data.students)) await this._putBulk(STORES.STUDENTS, 'id', data.students);
    if (Array.isArray(data.sessions)) await this._putBulk(STORES.SESSIONS, 'sessionId', data.sessions);
    if (Array.isArray(data.events)) await this._putBulk(STORES.EVENTS, 'eventId', data.events);
    if (Array.isArray(data.annotations)) await this._putBulk(STORES.ANNOTATIONS, 'annotationId', data.annotations);
    if (Array.isArray(data.syncLogs)) await this._putBulk(STORES.SYNC_LOGS, 'syncId', data.syncLogs);
    if (data.settings && typeof data.settings === 'object') await this.saveSettings(data.settings);
    return {
      ok: true,
      students: (data.students || []).length,
      sessions: (data.sessions || []).length,
      events: (data.events || []).length,
      annotations: (data.annotations || []).length
    };
  }

  async clearAllData() {
    await this.init();
    for (const storeName of Object.values(STORES)) {
      this.memoryStores[storeName].clear();
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.removeItem(`${this.storagePrefix}${storeName}`);
        }
      } catch {}
    }
    if (this.db) {
      await new Promise((resolve) => {
        try {
          const tx = this.db.transaction(Object.values(STORES), 'readwrite');
          for (const storeName of Object.values(STORES)) tx.objectStore(storeName).clear();
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
        } catch {
          resolve(false);
        }
      });
    }
    return { ok: true };
  }

  async hasDemoData() {
    await this.init();
    const [students, sessions, events, annotations] = await Promise.all([
      this.getAllStudents(),
      this.getAllSessions(),
      this.getAllEvents(),
      this.getAllAnnotations()
    ]);
    return [...students, ...sessions, ...events, ...annotations].some((item) => Boolean(item?.isDemo));
  }

  /**
   * Elimina ÚNICAMENTE los registros ficticios (isDemo: true), conservando
   * intactos todos los registros reales recibidos de las tablets y sus anotaciones.
   */
  async clearDemoData() {
    await this.init();
    await Promise.all([
      this.getAllStudents(),
      this.getAllSessions(),
      this.getAllEvents(),
      this.getAllAnnotations(),
      this.getSyncLogs()
    ]);

    const targets = [
      [STORES.STUDENTS, 'id'],
      [STORES.SESSIONS, 'sessionId'],
      [STORES.EVENTS, 'eventId'],
      [STORES.ANNOTATIONS, 'annotationId'],
      [STORES.SYNC_LOGS, 'syncId']
    ];

    let removedCount = 0;
    const keysToDeleteByStore = {};

    for (const [storeName] of targets) {
      const map = this.memoryStores[storeName];
      const delKeys = [];
      for (const [key, item] of map.entries()) {
        if (item && item.isDemo) {
          delKeys.push(key);
        }
      }
      delKeys.forEach((k) => map.delete(k));
      removedCount += delKeys.length;
      keysToDeleteByStore[storeName] = delKeys;
      this._lsSet(storeName, map);
    }

    if (this.db) {
      await new Promise((resolve) => {
        try {
          const tx = this.db.transaction(Object.values(STORES), 'readwrite');
          for (const [storeName] of targets) {
            const store = tx.objectStore(storeName);
            for (const key of keysToDeleteByStore[storeName] || []) {
              store.delete(key);
            }
          }
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
        } catch {
          resolve(false);
        }
      });
    }

    return { ok: true, active: false, removedCount };
  }

  async toggleDemoCohort(referenceDateIso = new Date().toISOString().slice(0, 10)) {
    const isActive = await this.hasDemoData();
    if (isActive) {
      return this.clearDemoData();
    }
    const res = await this.loadDemoCohort(referenceDateIso);
    return { ...res, active: true };
  }

  /**
   * Genera una cohorte de ejemplo realista marcada con isDemo: true
   * (completamente aislada de los datos reales) para demostración y validación.
   */
  async loadDemoCohort(referenceDateIso = new Date().toISOString().slice(0, 10)) {
    await this.init();
    const [y, m, d] = referenceDateIso.split('-').map(Number);
    const baseDate = new Date(Date.UTC(y, m - 1, d));
    const shiftIso = (daysDelta, hour = 10) => {
      const dt = new Date(baseDate);
      dt.setUTCDate(dt.getUTCDate() + daysDelta);
      dt.setUTCHours(hour, 15, 0, 0);
      return dt.toISOString();
    };

    const demoStudents = [
      { id: 'DEMO_NINO_01', firstName: 'Mateo', lastName: 'Vera Mendoza (Demo)', fullName: 'Mateo Vera Mendoza (Demo)', name: 'Mateo Vera Mendoza (Demo)', avatar: '🐋', color: '#0284c7', tabletLabel: 'Tablet Demo 01', isDemo: true },
      { id: 'DEMO_NINO_02', firstName: 'Sofía', lastName: 'Cárdenas Ruiz (Demo)', fullName: 'Sofía Cárdenas Ruiz (Demo)', name: 'Sofía Cárdenas Ruiz (Demo)', avatar: '🦜', color: '#10b981', tabletLabel: 'Tablet Demo 02', isDemo: true },
      { id: 'DEMO_NINO_03', firstName: 'Lucas', lastName: 'Paredes Silva (Demo)', fullName: 'Lucas Paredes Silva (Demo)', name: 'Lucas Paredes Silva (Demo)', avatar: '🐢', color: '#f59e0b', tabletLabel: 'Tablet Demo 03', isDemo: true },
      { id: 'DEMO_NINO_04', firstName: 'Valentina', lastName: 'Ríos Castro (Demo)', fullName: 'Valentina Ríos Castro (Demo)', name: 'Valentina Ríos Castro (Demo)', avatar: '🐬', color: '#8b5cf6', tabletLabel: 'Tablet Demo 04', isDemo: true }
    ];

    const sessions = [];
    const events = [];
    let evtSeq = 1;

    const addTrial = (childId, sessionId, iso, game, outcome, extra = {}) => {
      events.push({
        eventId: `DEMO_EVT_${evtSeq++}`,
        sessionId,
        anonChildId: childId,
        isDemo: true,
        timestampIso: iso,
        recordedAt: iso,
        game,
        level: extra.level || 1,
        isTarget: extra.isTarget !== undefined ? extra.isTarget : true,
        outcome,
        rawReactionTimeMs: extra.rtMs ?? null,
        span: extra.span ?? null,
        signalType: extra.signalType ?? null,
        alarmFired: Boolean(extra.alarmFired),
        isSuccess: extra.isSuccess,
        context: {
          difficultyMode: extra.mode || 'normal',
          ssdMs: extra.ssdMs ?? null,
          welfare: extra.welfare ?? null
        }
      });
    };

    const specs = [
      {
        child: demoStudents[0],
        w1Days: -9,
        w2Days: -2,
        w1Hits: 6, w1Miss: 2, w1Rt: 560,
        w2Hits: 8, w2Miss: 1, w2Rt: 475,
        modeW2: 'avanzada',
        noteW1: 'Mantuvo atención en Estación 1 durante 8 minutos; leve fatiga al final de la sesión.',
        noteW2: 'Mejoró velocidad de reacción y toleró el paso a dificultad Avanzada sin frustración.'
      },
      {
        child: demoStudents[1],
        w1Days: -8,
        w2Days: -1,
        w1Hits: 7, w1Miss: 1, w1Rt: 490,
        w2Hits: 9, w2Miss: 0, w2Rt: 430,
        modeW2: 'superior',
        noteW1: 'Excelente memoria auditiva en Selva (span 4). Disfruta la retroalimentación sonora.',
        noteW2: 'Completó nivel 3 en modo Superior; se recomienda reforzar pausas respiratorias.'
      },
      {
        child: demoStudents[2],
        w1Days: -8,
        w2Days: -1,
        w1Hits: 5, w1Miss: 3, w1Rt: 630,
        w2Hits: 4, w2Miss: 4, w2Rt: 685,
        modeW2: 'normal',
        noteW1: 'Se observaron toques impulsivos antes de terminar la consigna en Ruta de Rescate.',
        noteW2: 'Tuvo distracción ambiental en el aula; se sugiere sesión individual corta de 10 min.'
      },
      {
        child: demoStudents[3],
        w1Days: -7,
        w2Days: 0,
        w1Hits: 6, w1Miss: 2, w1Rt: 520,
        w2Hits: 7, w2Miss: 1, w2Rt: 480,
        modeW2: 'avanzada',
        noteW1: 'Buena reorganización tras alarmas del Acuario; requiere recordatorio visual inicial.',
        noteW2: 'Avance constante en control inhibitorio; compartir progreso semanal con familia.'
      }
    ];

    const demoNotes = [];

    for (const sp of specs) {
      const cid = sp.child.id;
      // Sesión Semana Pasada
      const isoW1 = shiftIso(sp.w1Days, 9);
      const sesW1 = `DEMO_SES_${cid}_W1`;
      sessions.push({
        sessionId: sesW1,
        anonChildId: cid,
        isDemo: true,
        startedAt: isoW1,
        updatedAt: isoW1,
        totalStars: 8,
        difficultyModes: { station1: 'normal', station2: 'normal', station3: 'normal', station4: 'normal' },
        sourceDeviceId: sp.child.tabletLabel
      });
      for (let i = 0; i < sp.w1Hits; i++) {
        addTrial(cid, sesW1, isoW1, 'BALLENAS_CPT', 'HIT', { rtMs: sp.w1Rt + (i % 3) * 25, mode: 'normal' });
      }
      for (let i = 0; i < sp.w1Miss; i++) {
        addTrial(cid, sesW1, isoW1, 'BALLENAS_CPT', i % 2 === 0 ? 'COMMISSION' : 'OMISSION', { isTarget: i % 2 !== 0, mode: 'normal' });
      }
      addTrial(cid, sesW1, isoW1, 'ANIMALS_WM', 'SPAN_SUCCESS', { span: 3, rtMs: 920, mode: 'normal' });
      addTrial(cid, sesW1, isoW1, 'ANIMALS_WM', sp.w1Miss > 2 ? 'INTRUSION' : 'SPAN_SUCCESS', { span: 3, rtMs: 990, mode: 'normal' });
      addTrial(cid, sesW1, isoW1, 'RESCUE_SST', 'SUCCESSFUL_STOP', { signalType: 'STOP', ssdMs: 320, mode: 'normal' });
      addTrial(cid, sesW1, isoW1, 'RESCUE_SST', 'GO_SUCCESS', { signalType: 'GO', isTarget: false, rtMs: 580, mode: 'normal' });
      addTrial(cid, sesW1, isoW1, 'AQUARIUM_UPDATING', 'CARE_SUCCESS', { isSuccess: true, alarmFired: true, rtMs: 1350, welfare: 88, mode: 'normal' });

      demoNotes.push({
        annotationId: `DEMO_NOTE_${cid}_W1`,
        childId: cid,
        sessionId: sesW1,
        sessionDate: isoW1.slice(0, 10),
        category: 'OBSERVACION_CLINICA',
        author: 'Docente Supervisor',
        text: sp.noteW1,
        tags: ['linea-base', 'aula'],
        isDemo: true
      });

      // Sesión Semana Actual
      const isoW2 = shiftIso(sp.w2Days, 10);
      const sesW2 = `DEMO_SES_${cid}_W2`;
      sessions.push({
        sessionId: sesW2,
        anonChildId: cid,
        isDemo: true,
        startedAt: isoW2,
        updatedAt: isoW2,
        totalStars: 12,
        difficultyModes: { station1: sp.modeW2, station2: sp.modeW2, station3: 'normal', station4: 'normal' },
        sourceDeviceId: sp.child.tabletLabel
      });
      for (let i = 0; i < sp.w2Hits; i++) {
        addTrial(cid, sesW2, isoW2, 'BALLENAS_CPT', 'HIT', { rtMs: sp.w2Rt + (i % 3) * 20, mode: sp.modeW2 });
      }
      for (let i = 0; i < sp.w2Miss; i++) {
        addTrial(cid, sesW2, isoW2, 'BALLENAS_CPT', i % 2 === 0 ? 'COMMISSION' : 'OMISSION', { isTarget: i % 2 !== 0, mode: sp.modeW2 });
      }
      addTrial(cid, sesW2, isoW2, 'ANIMALS_WM', 'SPAN_SUCCESS', { span: 4, rtMs: 840, mode: sp.modeW2 });
      addTrial(cid, sesW2, isoW2, 'RESCUE_SST', sp.w2Miss >= 3 ? 'COMMISSION' : 'SUCCESSFUL_STOP', { signalType: 'STOP', ssdMs: 360, mode: 'normal' });
      addTrial(cid, sesW2, isoW2, 'RESCUE_SST', 'GO_SUCCESS', { signalType: 'GO', isTarget: false, rtMs: 530, mode: 'normal' });
      addTrial(cid, sesW2, isoW2, 'AQUARIUM_UPDATING', 'CARE_SUCCESS', { isSuccess: true, alarmFired: true, rtMs: 1180, welfare: 94, mode: 'normal' });

      if (sp.modeW2 !== 'normal') {
        events.push({
          eventId: `DEMO_EVT_${evtSeq++}`,
          sessionId: sesW2,
          anonChildId: cid,
          isDemo: true,
          timestampIso: isoW2,
          recordedAt: isoW2,
          game: 'DIFFICULTY_AUDIT',
          station: 1,
          previousMode: 'normal',
          newMode: sp.modeW2,
          direction: 'UP',
          outcome: 'DIFFICULTY_CHANGE'
        });
      }

      demoNotes.push({
        annotationId: `DEMO_NOTE_${cid}_W2`,
        childId: cid,
        sessionId: sesW2,
        sessionDate: isoW2.slice(0, 10),
        category: sp.w2Miss >= 3 ? 'AJUSTE_PEDAGOGICO' : 'LOGRO',
        author: 'Docente Supervisor',
        text: sp.noteW2,
        tags: sp.w2Miss >= 3 ? ['atencion', 'seguimiento'] : ['progreso', 'semanal'],
        isDemo: true
      });
    }

    for (const st of demoStudents) {
      await this.saveStudent({ ...st, isDemo: true, lastSyncedAt: shiftIso(0, 10) });
    }
    await this._putBulk(STORES.SESSIONS, 'sessionId', sessions);
    await this._putBulk(STORES.EVENTS, 'eventId', events);
    for (const n of demoNotes) {
      await this.saveAnnotation(n);
    }

    return {
      ok: true,
      students: demoStudents.length,
      sessions: sessions.length,
      events: events.length,
      annotations: demoNotes.length
    };
  }
}

export const teacherRepository = new TeacherRepository();
