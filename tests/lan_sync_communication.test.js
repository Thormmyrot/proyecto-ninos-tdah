import test from 'node:test';
import assert from 'node:assert/strict';
import dgram from 'node:dgram';

import { createDocenteSyncServer } from '../scripts/docente_sync_server.js';
import { TeacherSyncClient } from '../app_estudiante/js/teacher_sync_client.js';
import { TeacherRepository } from '../app_docente/js/teacher_repository.js';
import '../app_estudiante/js/session_state.js';

test('Comunicación LAN/Hotspot: descubrimiento UDP (puerto configurable) y /api/ping', async () => {
  const udpPort = 14215 + Math.floor(Math.random() * 1000);
  const srv = createDocenteSyncServer({
    httpPort: 0,
    udpPort,
    enableUdp: true,
    teacherName: 'Prof. Carmen',
    institutionName: 'Escuela Jacobo Rousseau'
  });

  const { port } = await srv.start();
  try {
    // 1) Probar /api/ping HTTP
    const pingRes = await fetch(`http://127.0.0.1:${port}/api/ping`);
    assert.equal(pingRes.status, 200);
    const pingJson = await pingRes.json();
    assert.equal(pingJson.ok, true);
    assert.equal(pingJson.service, 'neuroaventura-docente');
    assert.equal(pingJson.teacherName, 'Prof. Carmen');

    // 2) Probar sonda UDP NEURO_DOCENTE_DISCOVER
    const udpReply = await new Promise((resolve, reject) => {
      const client = dgram.createSocket('udp4');
      const timer = setTimeout(() => {
        try { client.close(); } catch {}
        reject(new Error('Timeout esperando respuesta UDP'));
      }, 2500);
      client.on('message', (msg) => {
        clearTimeout(timer);
        try { client.close(); } catch {}
        resolve(JSON.parse(msg.toString('utf8')));
      });
      const probe = Buffer.from('NEURO_DOCENTE_DISCOVER', 'utf8');
      client.send(probe, udpPort, '127.0.0.1');
    });

    assert.equal(udpReply.service, 'neuroaventura-docente');
    assert.equal(udpReply.port, port);
    assert.equal(udpReply.teacherName, 'Prof. Carmen');
  } finally {
    await srv.stop();
  }
});

test('Comunicación LAN/Hotspot: envío desde TeacherSyncClient hacia servidor Docente e ingesta con deduplicación', async () => {
  const srv = createDocenteSyncServer({
    httpPort: 0,
    enableUdp: false,
    teacherName: 'Lic. Diana'
  });
  const { port } = await srv.start();

  // Simular contexto mínimo de app_estudiante en Node
  const prevWindow = globalThis.window;
  globalThis.window = {
    StorageRepository: {
      async buildDashboardSyncBundle() {
        return {
          schemaVersion: 'neuroaventura.export.v1',
          syncProtocolVersion: 'neuroaventura.companion.sync.v2',
          exportedAtIso: '2026-11-17T21:00:00.000Z',
          sourceApp: { appId: 'neuroaventura.app_estudiante' },
          sessions: [
            {
              sessionId: 'SES_USR_55_2026-11-17',
              anonChildId: 'USR_55',
              startedAt: '2026-11-17T15:00:00.000Z',
              updatedAt: '2026-11-17T15:12:00.000Z',
              totalStars: 11
            }
          ],
          events: [
            {
              eventId: 'EVT_LAN_01',
              sessionId: 'SES_USR_55_2026-11-17',
              anonChildId: 'USR_55',
              timestampIso: '2026-11-17T15:05:00.000Z',
              game: 'BALLENAS_CPT',
              level: 1,
              isTarget: true,
              outcome: 'HIT',
              rawReactionTimeMs: 410
            }
          ]
        };
      }
    },
    sessionState: {
      currentStudent: { id: 'USR_55', name: 'Mateo Explorer', avatar: '🐬', color: '#0284c7' },
      getDeviceUsers() {
        return [{ id: 'USR_55', name: 'Mateo Explorer', avatar: '🐬', color: '#0284c7' }];
      }
    }
  };

  try {
    const client = new TeacherSyncClient({ port });
    const disc = await client.discoverTeacher({ manualIp: '127.0.0.1' });
    assert.equal(disc.connected, true);
    assert.equal(disc.teacherName, 'Lic. Diana');

    const sendRes = await client.sendProgressToTeacher();
    assert.equal(sendRes.ok, true);
    assert.equal(sendRes.sessionsCount, 1);
    assert.equal(sendRes.eventsCount, 1);

    // Verificar inbox del servidor docente
    const inboxRes = await fetch(`http://127.0.0.1:${port}/api/inbox`);
    const inboxJson = await inboxRes.json();
    assert.equal(inboxJson.items.length, 1);

    // Ingesta en TeacherRepository
    const repo = new TeacherRepository({ disableIndexedDB: true });
    const ingestRes = await repo.ingestStudentBundle(inboxJson.items[0].payload, {
      transport: 'WIFI_HOTSPOT_HTTP',
      sourceDeviceId: inboxJson.items[0].sourceDeviceId
    });
    assert.equal(ingestRes.ok, true);
    assert.equal(ingestRes.sessionsAdded, 1);
    assert.equal(ingestRes.eventsAdded, 1);

    const students = await repo.getAllStudents();
    assert.equal(students.length, 1);
    assert.equal(students[0].name, 'Mateo Explorer');
    assert.equal(students[0].avatar, '🐬');

    // Confirmar ACK de inbox
    const ackRes = await fetch(`http://127.0.0.1:${port}/api/inbox/ack`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ envelopeIds: [inboxJson.items[0].envelopeId] })
    });
    const ackJson = await ackRes.json();
    assert.equal(ackJson.remaining, 0);
  } finally {
    globalThis.window = prevWindow;
    await srv.stop();
  }
});

test('SessionState: registro con Nombre y Apellidos separados (estación muestra solo primer nombre, docente recibe completo)', () => {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k)
  };

  const ss = new globalThis.SessionState();
  const reg = ss.registerDeviceUser({
    firstName: 'Mateo Andrés',
    lastName: 'Pérez López',
    avatar: '🐋'
  });
  assert.equal(reg.ok, true);
  assert.equal(reg.profile.firstName, 'Mateo Andrés');
  assert.equal(reg.profile.lastName, 'Pérez López');
  assert.equal(reg.profile.fullName, 'Mateo Andrés Pérez López');
  assert.equal(ss.getFirstName(), 'Mateo');
});
