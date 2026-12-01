/**
 * Neuroaventura Docente: Puente de Sincronización Multi-Tablet
 * Soporta simultáneamente:
 *  1. Recepción Wi-Fi / Hotspot en vivo desde Android nativo (window.NeuroTeacherServer)
 *     o desde el servidor local Node (GET /api/inbox).
 *  2. Importación manual de archivos JSON (neuroaventura.export.v1 / companion.sync.v2).
 *  3. Respaldo y restauración completa del docente.
 */

export class SyncBridge {
  constructor(repository) {
    this.repo = repository;
    this.transports = new Map();
    this.pollTimer = null;
    this.listeners = new Set();
    this._httpApiSupported = null; // null = no verificado, true/false tras /api/ping
    this.status = {
      wifiMode: 'STANDBY',
      listening: false,
      port: 8765,
      ips: [],
      nearbyDevices: [],
      endpointHint: null,
      lastCheckedAt: null,
      receivedCount: 0
    };
  }

  subscribe(fn) {
    if (typeof fn === 'function') this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  _emit(event) {
    this.listeners.forEach((fn) => {
      try { fn(event); } catch {}
    });
  }

  registerTransport(name, adapter) {
    if (!name || !adapter || typeof adapter.start !== 'function') {
      throw new Error('Adaptador de transporte inválido');
    }
    this.transports.set(name, adapter);
  }

  async syncMetadataToServer(settings = {}) {
    if (typeof window !== 'undefined' && window.NeuroTeacherServer?.updateMetadata) {
      try {
        window.NeuroTeacherServer.updateMetadata(
          String(settings.teacherName || 'Docente Supervisor'),
          String(settings.institutionName || 'Escuela Particular Jacobo Rousseau')
        );
      } catch {}
    }
    if (this._httpApiSupported === null && typeof fetch === 'function' && typeof window !== 'undefined' && window.location?.protocol?.startsWith('http')) {
      try {
        const probe = await fetch('/api/ping', { cache: 'no-store' });
        const ct = probe.headers.get('content-type') || '';
        this._httpApiSupported = probe.ok && ct.includes('application/json');
      } catch {
        this._httpApiSupported = false;
      }
    }
    if (this._httpApiSupported === true && typeof fetch === 'function' && typeof window !== 'undefined' && window.location?.protocol?.startsWith('http')) {
      try {
        await fetch('/api/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            teacherName: settings.teacherName,
            institutionName: settings.institutionName
          })
        });
      } catch {}
    }
  }

  /**
   * Revisa si hay paquetes recibidos por Hotspot/Wi-Fi en Android nativo o servidor Node.
   */
  async pollLiveInbox() {
    let totalAddedSessions = 0;
    let totalAddedEvents = 0;
    let ingestedBatches = 0;

    // 1) Puente Nativo Android (Servidor embebido en el teléfono/tablet del docente)
    if (typeof window !== 'undefined' && window.NeuroTeacherServer) {
      try {
        const rawStatus = window.NeuroTeacherServer.getServerStatus?.();
        if (rawStatus) {
          const parsedStatus = JSON.parse(rawStatus);
          this.status.listening = Boolean(parsedStatus.listening);
          this.status.port = parsedStatus.port || 8765;
          this.status.ips = Array.isArray(parsedStatus.ips) ? parsedStatus.ips : [];
          this.status.nearbyDevices = Array.isArray(parsedStatus.nearbyDevices) ? parsedStatus.nearbyDevices : [];
          this.status.wifiMode = parsedStatus.listening ? 'ANDROID_HOTSPOT_LAN_SERVER' : 'ANDROID_STOPPED';
          this.status.endpointHint = this.status.ips[0] ? `http://${this.status.ips[0]}:${this.status.port}` : null;
        }
        const rawInbox = window.NeuroTeacherServer.drainInbox?.();
        if (rawInbox) {
          const items = JSON.parse(rawInbox);
          if (Array.isArray(items) && items.length > 0) {
            for (const item of items) {
              const payload = item?.payload || item;
              const res = await this.repo.ingestStudentBundle(payload, {
                transport: 'WIFI_HOTSPOT_ANDROID',
                sourceDeviceId: item?.remoteIp || payload?.sourceApp?.deviceId || 'Tablet Wi-Fi'
              });
              if (res.ok) {
                ingestedBatches++;
                totalAddedSessions += res.sessionsAdded || 0;
                totalAddedEvents += res.eventsAdded || 0;
              }
            }
          }
        }
      } catch {}
    }

    // 2) Puente HTTP Local Node (cuando se ejecuta en PC / navegador contra docente_sync_server.js)
    if (this._httpApiSupported === null && typeof fetch === 'function' && typeof window !== 'undefined' && window.location?.protocol?.startsWith('http')) {
      try {
        const probe = await fetch('/api/ping', { cache: 'no-store' });
        const ct = probe.headers.get('content-type') || '';
        this._httpApiSupported = probe.ok && ct.includes('application/json');
      } catch {
        this._httpApiSupported = false;
      }
    }
    if (this._httpApiSupported === true && typeof fetch === 'function' && typeof window !== 'undefined' && window.location?.protocol?.startsWith('http')) {
      try {
        const resp = await fetch('/api/inbox', { cache: 'no-store' });
        if (resp.ok && (resp.headers.get('content-type') || '').includes('application/json')) {
          const data = await resp.json();
          if (data && data.ok) {
            this.status.listening = true;
            this.status.port = data.port || 8765;
            this.status.ips = Array.isArray(data.ips) ? data.ips : [];
            this.status.nearbyDevices = Array.isArray(data.nearbyDevices) ? data.nearbyDevices : [];
            this.status.wifiMode = 'NODE_LAN_SERVER';
            this.status.endpointHint = this.status.ips[0] ? `http://${this.status.ips[0]}:${this.status.port}` : window.location.origin;

            const items = Array.isArray(data.items) ? data.items : [];
            const ackIds = [];
            for (const item of items) {
              const res = await this.repo.ingestStudentBundle(item.payload, {
                transport: 'WIFI_HOTSPOT_HTTP',
                sourceDeviceId: item.sourceDeviceId || item.remoteIp || 'Tablet Wi-Fi'
              });
              if (res.ok) {
                ackIds.push(item.envelopeId);
                ingestedBatches++;
                totalAddedSessions += res.sessionsAdded || 0;
                totalAddedEvents += res.eventsAdded || 0;
              }
            }
            if (ackIds.length > 0) {
              await fetch('/api/inbox/ack', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ envelopeIds: ackIds })
              }).catch(() => {});
            }
          }
        }
      } catch {
        // Servidor estático sin API backend (ej. preview sin sync)
      }
    }

    this.status.lastCheckedAt = new Date().toISOString();
    if (ingestedBatches > 0) {
      this.status.receivedCount += ingestedBatches;
      this._emit({
        type: 'INBOX_INGESTED',
        ingestedBatches,
        totalAddedSessions,
        totalAddedEvents
      });
    }
    return { ingestedBatches, totalAddedSessions, totalAddedEvents };
  }

  startLivePolling(intervalMs = 3000) {
    if (this.pollTimer) return;
    if (typeof window !== 'undefined') {
      window.addEventListener('neuroaventura:sync-received', () => {
        this.pollLiveInbox();
      });
    }
    this.pollLiveInbox();
    this.pollTimer = setInterval(() => {
      this.pollLiveInbox();
    }, intervalMs);
  }

  stopLivePolling() {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  async importFiles(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) {
      return { ok: false, results: [], error: 'No se seleccionaron archivos.' };
    }

    const results = [];
    let totalAddedEvents = 0;
    let totalAddedSessions = 0;

    for (const file of files) {
      try {
        const text = await file.text();
        const res = await this.repo.ingestStudentBundle(text, {
          transport: 'FILE_JSON',
          fileName: file.name,
          sourceDeviceId: file.name.replace(/\.json$/i, '')
        });
        results.push({ fileName: file.name, ...res });
        if (res.ok) {
          totalAddedEvents += res.eventsAdded || 0;
          totalAddedSessions += res.sessionsAdded || 0;
        }
      } catch (err) {
        results.push({ fileName: file.name, ok: false, error: err?.message || 'Error leyendo archivo.' });
      }
    }

    const anyOk = results.some((r) => r.ok);
    return {
      ok: anyOk,
      filesProcessed: files.length,
      totalAddedSessions,
      totalAddedEvents,
      results
    };
  }

  async importJsonText(jsonText, sourceLabel = 'Pasted_JSON') {
    return this.repo.ingestStudentBundle(jsonText, {
      transport: 'PASTE_JSON',
      sourceDeviceId: sourceLabel
    });
  }

  async downloadTeacherBackup() {
    const backup = await this.repo.exportTeacherBackup();
    const json = JSON.stringify(backup, null, 2);
    const fileName = `neuroaventura_docente_respaldo_${new Date().toISOString().slice(0, 10)}.json`;

    if (typeof window !== 'undefined' && window.NeuroTeacherServer?.saveAndShareFile && typeof TextEncoder !== 'undefined' && typeof btoa === 'function') {
      const bytes = new TextEncoder().encode(json);
      let bin = '';
      for (let i = 0; i < bytes.length; i += 0x8000) {
        bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
      }
      if (window.NeuroTeacherServer.saveAndShareFile(fileName, btoa(bin), 'application/json')) {
        return { ok: true, fileName, backup, nativeShared: true };
      }
    }

    if (typeof document !== 'undefined' && typeof Blob !== 'undefined' && typeof URL !== 'undefined') {
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        try { document.body.removeChild(a); } catch {}
        try { URL.revokeObjectURL(url); } catch {}
      }, 250);
    }

    return { ok: true, fileName, backup };
  }

  getCommunicationStatus() {
    return {
      ...this.status,
      registeredTransports: Array.from(this.transports.keys())
    };
  }
}
