/**
 * Neuroaventura Estudiante: Cliente de Sincronización con App Docente (Hotspot / Wi-Fi LAN)
 *
 * Descubre automáticamente si la tablet está en la misma red que la App Docente
 * (Hotspot del teléfono del docente o Wi-Fi escolar) mediante:
 *   1. Puente nativo Android (window.NeuroLanSync): Gateway DHCP Wi-Fi + Broadcast UDP 4215.
 *   2. Sondeo HTTP directo (/api/ping en puerto 8765) para entorno web/escritorio.
 * Envía el paquete completo de StorageRepository por TCP/HTTP POST /api/sync.
 */

const DEFAULT_PORT = 8765;
const STORAGE_TEACHER_IP_KEY = 'neuroaventura_teacher_sync_ip_v1';
const STORAGE_DEVICE_ID_KEY = 'neuroaventura_tablet_device_id_v1';
const STORAGE_LAST_SYNC_KEY = 'neuroaventura_last_teacher_sync_v1';

export class TeacherSyncClient {
  constructor(options = {}) {
    this.port = Number(options.port) || DEFAULT_PORT;
    this.fetchImpl = options.fetch || (typeof fetch === 'function' ? fetch.bind(globalThis) : null);
    this.status = {
      connected: false,
      checking: false,
      sending: false,
      baseUrl: null,
      ip: null,
      teacherName: null,
      institutionName: null,
      method: null,
      lastCheckedAt: null,
      lastSyncedAt: null,
      lastSyncSummary: null,
      error: null
    };
    this.listeners = new Set();
    this.autoTimer = null;
    this._loadPersistedSyncMeta();
  }

  _lsGet(key) {
    try {
      return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
    } catch {
      return null;
    }
  }

  _lsSet(key, val) {
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(key, val);
    } catch {}
  }

  _loadPersistedSyncMeta() {
    try {
      const raw = this._lsGet(STORAGE_LAST_SYNC_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        this.status.lastSyncedAt = parsed.lastSyncedAt || null;
        this.status.lastSyncSummary = parsed.lastSyncSummary || null;
      }
    } catch {}
  }

  getDeviceId() {
    let id = this._lsGet(STORAGE_DEVICE_ID_KEY);
    if (!id) {
      id = `TAB_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
      this._lsSet(STORAGE_DEVICE_ID_KEY, id);
    }
    return id;
  }

  getSavedTeacherIp() {
    return this._lsGet(STORAGE_TEACHER_IP_KEY) || '';
  }

  setSavedTeacherIp(ip) {
    const clean = String(ip || '').trim();
    if (clean) this._lsSet(STORAGE_TEACHER_IP_KEY, clean);
  }

  subscribe(fn) {
    if (typeof fn === 'function') this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  _notify() {
    const snapshot = this.getStatus();
    this.listeners.forEach((fn) => {
      try { fn(snapshot); } catch {}
    });
  }

  getStatus() {
    return { ...this.status };
  }

  async _httpGetJson(url, timeoutMs = 1500) {
    if (typeof window !== 'undefined' && window.NeuroLanSync?.getJson) {
      try {
        const raw = window.NeuroLanSync.getJson(url, timeoutMs);
        const parsed = JSON.parse(raw);
        return parsed;
      } catch (e) {
        return { ok: false, error: e?.message || 'NATIVE_GET_ERROR' };
      }
    }

    if (!this.fetchImpl) return { ok: false, error: 'NO_FETCH' };
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
    try {
      const res = await this.fetchImpl(url, {
        method: 'GET',
        cache: 'no-store',
        signal: ctrl?.signal
      });
      if (!res.ok) return { ok: false, status: res.status };
      const body = await res.json();
      return { ok: true, status: res.status, body };
    } catch (err) {
      return { ok: false, error: err?.message || 'FETCH_ERROR' };
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async _httpPostJson(url, payloadObj, timeoutMs = 8000) {
    const jsonStr = JSON.stringify(payloadObj);

    if (typeof window !== 'undefined' && window.NeuroLanSync?.postJson) {
      try {
        const raw = window.NeuroLanSync.postJson(url, jsonStr, timeoutMs);
        const parsed = JSON.parse(raw);
        return parsed;
      } catch (e) {
        return { ok: false, error: e?.message || 'NATIVE_POST_ERROR' };
      }
    }

    if (!this.fetchImpl) return { ok: false, error: 'NO_FETCH' };
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
    try {
      const res = await this.fetchImpl(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: jsonStr,
        signal: ctrl?.signal
      });
      const body = await res.json().catch(() => ({}));
      return { ok: res.ok && body.ok !== false, status: res.status, body };
    } catch (err) {
      return { ok: false, error: err?.message || 'POST_ERROR' };
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async discoverTeacher({ manualIp = null, timeoutMs = 1800 } = {}) {
    if (this.status.checking) return this.getStatus();
    this.status.checking = true;
    this.status.error = null;
    this._notify();

    try {
      const cleanManual = manualIp ? String(manualIp).trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '') : '';
      const deviceQuery = `?deviceId=${encodeURIComponent(this.getDeviceId())}`;
      if (cleanManual) {
        const [host, maybePort] = cleanManual.split(':');
        const targetPort = Number(maybePort) || this.port;
        const baseUrl = `http://${host}:${targetPort}`;
        const ping = await this._httpGetJson(`${baseUrl}/api/ping${deviceQuery}`, timeoutMs);
        if (ping.ok && ping.body?.service === 'neuroaventura-docente') {
          this.setSavedTeacherIp(host);
          this._markConnected({
            ip: host,
            port: targetPort,
            baseUrl,
            teacherName: ping.body.teacherName,
            institutionName: ping.body.institutionName,
            method: 'MANUAL_IP'
          });
          return this.getStatus();
        }
      }

      // 1) Descubrimiento nativo Android asíncrono (evita congelar el hilo UI / WebView)
      if (typeof window !== 'undefined' && window.NeuroLanSync?.discoverTeacherAsync) {
        try {
          const saved = this.getSavedTeacherIp();
          const res = await new Promise((resolve) => {
            const cbId = `cb_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
            window.__neuroLanSyncCallbacks = window.__neuroLanSyncCallbacks || {};
            if (!window.__neuroLanSyncCallback) {
              window.__neuroLanSyncCallback = (id, payload) => {
                const fn = window.__neuroLanSyncCallbacks?.[id];
                if (fn) {
                  delete window.__neuroLanSyncCallbacks[id];
                  fn(payload);
                }
              };
            }
            const guardTimer = setTimeout(() => {
              if (window.__neuroLanSyncCallbacks?.[cbId]) {
                delete window.__neuroLanSyncCallbacks[cbId];
              }
              resolve(null);
            }, Math.max(2200, timeoutMs + 700));
            window.__neuroLanSyncCallbacks[cbId] = (rawJson) => {
              clearTimeout(guardTimer);
              try {
                resolve(JSON.parse(rawJson));
              } catch {
                resolve(null);
              }
            };
            window.NeuroLanSync.discoverTeacherAsync(this.port, timeoutMs, saved || '', cbId);
          });
          if (res && res.found && res.baseUrl) {
            if (res.ip) this.setSavedTeacherIp(res.ip);
            this._markConnected({
              ip: res.ip,
              port: res.port || this.port,
              baseUrl: res.baseUrl,
              teacherName: res.teacherName,
              institutionName: res.institutionName,
              method: res.method || 'ANDROID_LAN'
            });
            return this.getStatus();
          }
          // En nativo, si discoverTeacherAsync no halló nada, no bloquear en sondas secuenciales repetidas
          this._markDisconnected('Servidor del docente no detectado en esta red');
          return this.getStatus();
        } catch {}
      } else if (typeof window !== 'undefined' && window.NeuroLanSync?.discoverTeacher) {
        try {
          const saved = this.getSavedTeacherIp();
          const raw = window.NeuroLanSync.discoverTeacher(this.port, timeoutMs, saved);
          const res = JSON.parse(raw);
          if (res && res.found && res.baseUrl) {
            if (res.ip) this.setSavedTeacherIp(res.ip);
            this._markConnected({
              ip: res.ip,
              port: res.port || this.port,
              baseUrl: res.baseUrl,
              teacherName: res.teacherName,
              institutionName: res.institutionName,
              method: res.method || 'ANDROID_LAN'
            });
            return this.getStatus();
          }
        } catch {}
      }

      // 2) Sondeo HTTP directo en paralelo (Web / Hotspot gateways comunes / localhost dev)
      const candidates = [];
      const savedIp = this.getSavedTeacherIp();
      if (savedIp) candidates.push(savedIp);
      if (typeof window !== 'undefined' && window.location?.hostname && !['localhost', '127.0.0.1'].includes(window.location.hostname)) {
        candidates.push(window.location.hostname);
      }
      candidates.push('192.168.43.1', '192.168.137.1', '172.20.10.1', '127.0.0.1', 'localhost');
      const uniqueCandidates = [...new Set(candidates)];

      const probeResults = await Promise.all(
        uniqueCandidates.map(async (host) => {
          const baseUrl = `http://${host}:${this.port}`;
          const ping = await this._httpGetJson(`${baseUrl}/api/ping${deviceQuery}`, 480);
          return (ping.ok && ping.body?.service === 'neuroaventura-docente')
            ? { host, baseUrl, ping }
            : null;
        })
      );
      const matched = probeResults.find(Boolean);
      if (matched) {
        this.setSavedTeacherIp(matched.host);
        this._markConnected({
          ip: matched.host,
          port: this.port,
          baseUrl: matched.baseUrl,
          teacherName: matched.ping.body.teacherName,
          institutionName: matched.ping.body.institutionName,
          method: 'HTTP_PROBE'
        });
        return this.getStatus();
      }

      this.status.connected = false;
      this.status.baseUrl = null;
      this.status.ip = null;
      this.status.method = null;
      this.status.lastCheckedAt = new Date().toISOString();
      return this.getStatus();
    } finally {
      this.status.checking = false;
      this._notify();
    }
  }

  _markConnected({ ip, port, baseUrl, teacherName, institutionName, method }) {
    this.status.connected = true;
    this.status.ip = ip;
    this.status.port = port || this.port;
    this.status.baseUrl = baseUrl;
    this.status.teacherName = teacherName || 'Docente';
    this.status.institutionName = institutionName || '';
    this.status.method = method;
    this.status.lastCheckedAt = new Date().toISOString();
    this.status.error = null;
  }

  async buildEnrichedSyncBundle() {
    const repo = typeof window !== 'undefined' ? (window.StorageRepository || window.storageRepo) : null;
    if (!repo || typeof repo.buildDashboardSyncBundle !== 'function') {
      throw new Error('STORAGE_REPO_UNAVAILABLE');
    }

    const ss = typeof window !== 'undefined' ? window.sessionState : null;
    // Asegurar que la sesión actual del niño quede reflejada en StorageRepository antes de empaquetar
    if (ss && typeof ss.savePersistedState === 'function') {
      try { ss.savePersistedState(); } catch {}
    }

    const bundle = await repo.buildDashboardSyncBundle();
    const deviceId = this.getDeviceId();

    let deviceUsers = [];
    try {
      if (ss && typeof ss.getDeviceUsers === 'function') {
        deviceUsers = ss.getDeviceUsers();
      } else {
        const raw = this._lsGet('neuroaventura_device_users_v1');
        if (raw) deviceUsers = JSON.parse(raw);
      }
    } catch {}

    const normUser = (u) => u ? ({
      id: u.id,
      firstName: u.firstName || String(u.name || '').split(/\s+/)[0] || '',
      lastName: u.lastName || '',
      fullName: u.fullName || u.name || u.id,
      name: u.fullName || u.name || u.id,
      avatar: u.avatar || '🐋',
      color: u.color || '#0284c7'
    }) : null;

    return {
      ...bundle,
      sourceApp: {
        ...(bundle.sourceApp || {}),
        appId: 'neuroaventura.app_estudiante',
        deviceId
      },
      currentStudent: normUser(ss?.currentStudent),
      deviceUsers: Array.isArray(deviceUsers) ? deviceUsers.map(normUser).filter(Boolean) : []
    };
  }

  async sendProgressToTeacher({ manualIp = null } = {}) {
    if (this.status.sending) {
      return { ok: false, error: 'Envío en curso…' };
    }
    this.status.sending = true;
    this.status.error = null;
    this._notify();

    try {
      if (!this.status.connected || manualIp) {
        await this.discoverTeacher({ manualIp });
      }
      if (!this.status.connected || !this.status.baseUrl) {
        return {
          ok: false,
          code: 'TEACHER_NOT_FOUND',
          error: 'No se encontró la App del Docente en la red Wi-Fi / Hotspot actual.'
        };
      }

      const bundle = await this.buildEnrichedSyncBundle();
      const postRes = await this._httpPostJson(`${this.status.baseUrl}/api/sync`, bundle, 10000);
      if (!postRes.ok) {
        this.status.connected = false;
        this.status.error = postRes.error || 'Error enviando datos al docente';
        return {
          ok: false,
          code: 'SEND_FAILED',
          error: this.status.error
        };
      }

      const nowIso = new Date().toISOString();
      const summary = {
        sessionsCount: Array.isArray(bundle.sessions) ? bundle.sessions.length : 0,
        eventsCount: Array.isArray(bundle.events) ? bundle.events.length : 0,
        teacherName: this.status.teacherName || 'Docente',
        ip: this.status.ip
      };
      this.status.lastSyncedAt = nowIso;
      this.status.lastSyncSummary = summary;
      this._lsSet(STORAGE_LAST_SYNC_KEY, JSON.stringify({ lastSyncedAt: nowIso, lastSyncSummary: summary }));

      return {
        ok: true,
        ...summary,
        sentAtIso: nowIso
      };
    } catch (err) {
      this.status.error = err?.message || 'Error inesperado';
      return { ok: false, error: this.status.error };
    } finally {
      this.status.sending = false;
      this._notify();
    }
  }

  startAutoDiscovery(intervalMs = 20000) {
    if (this.autoTimer) return;

    const shouldProbeNow = () => {
      if (typeof document === 'undefined') return true;
      if (document.hidden) return false;
      const activeScreen = document.querySelector('.app-screen.active');
      const activeId = String(activeScreen?.id || '');
      if (activeId.startsWith('screen-game-') || activeId === 'screen-login') {
        return false; // Nunca interrumpir partidas activas ni registro de perfil
      }
      return true;
    };

    // Diferir el primer sondeo para no competir con el arranque de portada ni el botón Empezar
    setTimeout(() => {
      if (shouldProbeNow()) {
        this.discoverTeacher();
      }
    }, 2800);

    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        if (shouldProbeNow()) this.discoverTeacher();
      });
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden && shouldProbeNow()) {
          this.discoverTeacher();
        }
      });
    }

    this.autoTimer = setInterval(() => {
      if (shouldProbeNow()) {
        this.discoverTeacher();
      }
    }, intervalMs);
  }

  stopAutoDiscovery() {
    if (this.autoTimer) {
      clearInterval(this.autoTimer);
      this.autoTimer = null;
    }
  }
}

export const teacherSyncClient = new TeacherSyncClient();
