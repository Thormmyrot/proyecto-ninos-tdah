/**
 * Neuroaventura: Native Dev Server (Node Built-in http)
 * Servidor estático de alta velocidad con tipos MIME correctos,
 * cabeceras de no-cache para HTML/SW y control de caché para assets.
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ROOT_DIR = path.resolve(__dirname, '..');
const STATIC_DIR = path.resolve(ROOT_DIR, 'app_estudiante');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
};

export function createDevServer(baseDir = STATIC_DIR) {
  const resolvedBaseDir = path.resolve(baseDir);

  return http.createServer((req, res) => {
    // Manejar solo GET y HEAD
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { 'Content-Type': 'text/plain' });
      res.end('Method Not Allowed');
      return;
    }

    let reqPath;
    try {
      reqPath = decodeURIComponent(new URL(req.url, `http://${req.headers.host || 'localhost'}`).pathname);
    } catch {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('400 Bad Request');
      return;
    }
    if (reqPath === '/' || reqPath === '') {
      reqPath = '/index.html';
    }

    const safePath = path.normalize(reqPath).replace(/^[\/\\]+/, '');
    const filePath = path.resolve(resolvedBaseDir, safePath);
    if (filePath !== resolvedBaseDir && !filePath.startsWith(`${resolvedBaseDir}${path.sep}`)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('403 Forbidden');
      return;
    }

    fs.stat(filePath, (err, stats) => {
      if (err || !stats.isFile()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end(`404 Not Found: ${safePath}`);
        return;
      }

      const ext = path.extname(filePath).toLowerCase();
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';

      const headers = {
        'Content-Type': contentType,
        'Access-Control-Allow-Origin': '*'
      };

      // Política de caché controlada
      if (ext === '.html' || safePath.endsWith('sw.js')) {
        headers['Cache-Control'] = 'no-cache, no-store, must-revalidate';
      } else {
        headers['Cache-Control'] = 'public, max-age=3600';
      }

      res.writeHead(200, headers);
      if (req.method === 'HEAD') {
        res.end();
        return;
      }

      const stream = fs.createReadStream(filePath);
      stream.on('error', () => {
        if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        if (!res.writableEnded) res.end('500 Internal Server Error');
      });
      stream.pipe(res);
    });
  });
}

// Ejecución directa desde CLI
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const args = process.argv.slice(2);
  const dirFlagIdx = args.indexOf('--dir');
  const portFlagIdx = args.indexOf('--port');
  const dirArg = dirFlagIdx >= 0 ? args[dirFlagIdx + 1] : null;
  const portArg = portFlagIdx >= 0 ? Number(args[portFlagIdx + 1]) : null;
  const targetDir = dirArg ? path.resolve(ROOT_DIR, dirArg) : STATIC_DIR;
  const PORT = portArg || Number(process.env.PORT) || 8000;
  const server = createDevServer(targetDir);
  server.listen(PORT, '127.0.0.1', () => {
    console.log(`🌊 [DEV SERVER] Servidor local activo (${path.relative(ROOT_DIR, targetDir) || '.'}):`);
    console.log(`   ➔ http://localhost:${PORT}/`);
    console.log(`   ➔ Presiona Ctrl+C para detener`);
  });
}
