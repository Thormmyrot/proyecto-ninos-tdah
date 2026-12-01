/**
 * Neuroaventura Docente: Servidor Local HTTP + Descubrimiento UDP (Hotspot / Wi-Fi LAN)
 *
 * Sirve la interfaz app_docente/ y recibe en tiempo real los paquetes JSON enviados
 * desde las tablets de estudiantes (app_estudiante/) mediante:
 *   - GET  /api/ping       -> Confirmación de presencia e info del docente
 *   - POST /api/sync       -> Recepción fiable TCP/HTTP de sesiones y eventos
 *   - GET  /api/inbox      -> Cola de paquetes pendientes para ingesta en el Dashboard
 *   - POST /api/inbox/ack  -> Confirmación de ingesta en IndexedDB del docente
 *   - UDP  puerto 4215     -> Respuesta automática a sondas "NEURO_DOCENTE_DISCOVER"
 */

import http from 'node:http';
import dgram from 'node:dgram';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DOCENTE_DIR = path.resolve(ROOT_DIR, 'app_docente');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon'
};

export function getLocalIpv4Addresses() {
  const ifaces = os.networkInterfaces();
  const ips = [];
  for (const entries of Object.values(ifaces)) {
    for (const info of entries || []) {
      if (info.family === 'IPv4' && !info.internal) {
        ips.push(info.address);
      }
    }
  }
  return ips;
}

function readJsonBody(req, maxBytes = 15 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Accept',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

export function createDocenteSyncServer({
  staticDir = DOCENTE_DIR,
  httpPort = 8765,
  udpPort = 4215,
  enableUdp = true,
  teacherName = 'Docente Supervisor',
  institutionName = 'Escuela Particular Jacobo Rousseau'
} = {}) {
  const resolvedDir = path.resolve(staticDir);
  const inbox = [];
  const discoveredDevices = new Map();
  let seq = 1;
  const meta = { teacherName, institutionName };

  const recordNearbyDevice = (ip, via, deviceId = null) => {
    if (!ip || ip === '127.0.0.1' || ip === '::1') return;
    const prev = discoveredDevices.get(ip) || {};
    discoveredDevices.set(ip, {
      ip,
      deviceId: deviceId || prev.deviceId || null,
      via,
      lastSeenIso: new Date().toISOString()
    });
  };

  const getActiveNearbyDevices = () => {
    const cutoff = Date.now() - 90000;
    const active = [];
    for (const [ip, info] of discoveredDevices.entries()) {
      if (Date.parse(info.lastSeenIso) >= cutoff) active.push(info);
      else discoveredDevices.delete(ip);
    }
    return active;
  };

  const httpServer = http.createServer(async (req, res) => {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Accept'
      });
      res.end();
      return;
    }

    let urlObj;
    try {
      urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    } catch {
      sendJson(res, 400, { ok: false, error: 'URL inválida' });
      return;
    }

    const pathname = urlObj.pathname;

    // --- API DE SINCRONIZACIÓN ---
    if (pathname === '/api/ping' && req.method === 'GET') {
      const boundPort = httpServer.address()?.port || httpPort;
      const remoteIp = req.socket?.remoteAddress?.replace(/^::ffff:/, '') || '';
      const deviceId = urlObj.searchParams.get('deviceId') || null;
      recordNearbyDevice(remoteIp, 'HTTP_PING', deviceId);
      sendJson(res, 200, {
        ok: true,
        service: 'neuroaventura-docente',
        protocol: 'neuroaventura.lan.sync.v1',
        port: boundPort,
        ips: getLocalIpv4Addresses(),
        teacherName: meta.teacherName,
        institutionName: meta.institutionName,
        serverTimeIso: new Date().toISOString()
      });
      return;
    }

    if (pathname === '/api/sync' && req.method === 'POST') {
      try {
        const payload = await readJsonBody(req);
        if (!payload || typeof payload !== 'object' || (!Array.isArray(payload.sessions) && !Array.isArray(payload.events) && !payload.organizedByChild)) {
          sendJson(res, 400, { ok: false, error: 'Paquete de sincronización inválido' });
          return;
        }
        const envelopeId = `ENV_${Date.now().toString(36)}_${seq++}`;
        const remoteIp = req.socket?.remoteAddress?.replace(/^::ffff:/, '') || 'unknown';
        const item = {
          envelopeId,
          receivedAtIso: new Date().toISOString(),
          remoteIp,
          sourceDeviceId: payload.sourceApp?.deviceId || remoteIp,
          payload
        };
        inbox.push(item);
        sendJson(res, 200, {
          ok: true,
          envelopeId,
          receivedAtIso: item.receivedAtIso,
          sessionsReceived: Array.isArray(payload.sessions) ? payload.sessions.length : 0,
          eventsReceived: Array.isArray(payload.events) ? payload.events.length : 0
        });
      } catch (err) {
        const code = err.message === 'PAYLOAD_TOO_LARGE' ? 413 : 400;
        sendJson(res, code, { ok: false, error: err.message });
      }
      return;
    }

    if (pathname === '/api/inbox' && req.method === 'GET') {
      const boundPort = httpServer.address()?.port || httpPort;
      sendJson(res, 200, {
        ok: true,
        pendingCount: inbox.length,
        ips: getLocalIpv4Addresses(),
        port: boundPort,
        nearbyDevices: getActiveNearbyDevices(),
        items: inbox
      });
      return;
    }

    if (pathname === '/api/inbox/ack' && req.method === 'POST') {
      try {
        const body = await readJsonBody(req);
        const ackIds = new Set(Array.isArray(body.envelopeIds) ? body.envelopeIds : []);
        for (let i = inbox.length - 1; i >= 0; i--) {
          if (ackIds.has(inbox[i].envelopeId)) {
            inbox.splice(i, 1);
          }
        }
        sendJson(res, 200, { ok: true, remaining: inbox.length });
      } catch {
        sendJson(res, 400, { ok: false, error: 'ACK inválido' });
      }
      return;
    }

    if (pathname === '/api/config' && req.method === 'POST') {
      try {
        const body = await readJsonBody(req);
        if (body.teacherName) meta.teacherName = String(body.teacherName).slice(0, 60);
        if (body.institutionName) meta.institutionName = String(body.institutionName).slice(0, 80);
        sendJson(res, 200, { ok: true, ...meta });
      } catch {
        sendJson(res, 400, { ok: false });
      }
      return;
    }

    // --- ARCHIVOS ESTÁTICOS DE app_docente/ ---
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405);
      res.end('Method Not Allowed');
      return;
    }

    let reqPath = decodeURIComponent(pathname);
    if (reqPath === '/' || reqPath === '') reqPath = '/index.html';
    const safePath = path.normalize(reqPath).replace(/^[\/\\]+/, '');
    const filePath = path.resolve(resolvedDir, safePath);
    if (filePath !== resolvedDir && !filePath.startsWith(`${resolvedDir}${path.sep}`)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    fs.stat(filePath, (err, stats) => {
      if (err || !stats.isFile()) {
        res.writeHead(404);
        res.end('Not Found');
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': ext === '.html' || safePath.endsWith('sw.js')
          ? 'no-cache, no-store, must-revalidate'
          : 'public, max-age=1800'
      });
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      fs.createReadStream(filePath).pipe(res);
    });
  });

  let udpSocket = null;
  if (enableUdp) {
    udpSocket = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    udpSocket.on('message', (msg, rinfo) => {
      const text = msg.toString('utf8').trim();
      if (text.startsWith('NEURO_DOCENTE_DISCOVER')) {
        const parts = text.split('|');
        const deviceId = parts[1] ? parts[1].trim() : null;
        recordNearbyDevice(rinfo.address, 'UDP_DISCOVER', deviceId);
        const boundPort = httpServer.address()?.port || httpPort;
        const reply = JSON.stringify({
          service: 'neuroaventura-docente',
          protocol: 'neuroaventura.lan.sync.v1',
          port: boundPort,
          ips: getLocalIpv4Addresses(),
          teacherName: meta.teacherName,
          institutionName: meta.institutionName
        });
        udpSocket.send(Buffer.from(reply, 'utf8'), rinfo.port, rinfo.address, () => {});
      }
    });
    udpSocket.on('error', () => {
      // No fatal si el puerto UDP ya está ocupado en otro proceso de prueba
    });
  }

  return {
    httpServer,
    udpSocket,
    inbox,
    start: () => new Promise((resolve) => {
      httpServer.listen(httpPort, '0.0.0.0', () => {
        const boundPort = httpServer.address()?.port || httpPort;
        if (udpSocket) {
          try {
            udpSocket.bind(udpPort);
          } catch {}
        }
        resolve({ port: boundPort, ips: getLocalIpv4Addresses() });
      });
    }),
    stop: () => new Promise((resolve) => {
      if (udpSocket) {
        try { udpSocket.close(); } catch {}
      }
      httpServer.close(() => resolve());
    })
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const PORT = Number(process.env.PORT) || 8765;
  const srv = createDocenteSyncServer({ httpPort: PORT });
  srv.start().then(({ port, ips }) => {
    console.log('📡 [APP DOCENTE + SYNC SERVER] Activo en red local / Hotspot:');
    console.log(`   ➔ Local:   http://localhost:${port}/`);
    ips.forEach((ip) => console.log(`   ➔ Red LAN: http://${ip}:${port}/`));
    console.log('   ➔ Descubrimiento UDP: puerto 4215');
  });
}
