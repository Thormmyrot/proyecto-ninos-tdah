/**
 * Neuroaventura: Pure Node PNG Icon Generator
 * Genera iconos PNG 192x192 y 512x512 válidos para PWA usando únicamente
 * módulos nativos de Node.js (zlib, Buffer, fs), sin dependencias externas.
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ASSETS_DIR = path.resolve(__dirname, '../app_estudiante/assets');

// Tabla CRC32 para chunks PNG
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  CRC_TABLE[n] = c;
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);

  const toCrc = Buffer.concat([typeBuf, data]);
  const crcVal = crc32(toCrc);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crcVal, 0);

  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function generateIconBuffer(size) {
  // Generar RGBA scanlines
  // Cada scanline comienza con un byte de filtro 0 (None) seguido de width * 4 bytes
  const scanlineLength = 1 + size * 4;
  const rawData = Buffer.alloc(size * scanlineLength);

  const cx = size / 2;
  const cy = size / 2;
  const radius = size * 0.46;

  for (let y = 0; y < size; y++) {
    const rowOffset = y * scanlineLength;
    rawData[rowOffset] = 0; // Filter 0: None

    for (let x = 0; x < size; x++) {
      const pxOffset = rowOffset + 1 + x * 4;
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.hypot(dx, dy);

      // Color base: degradado marino #38bdf8 a #0369a1
      const gradT = y / size;
      let r = Math.round(56 * (1 - gradT) + 3 * gradT);
      let g = Math.round(189 * (1 - gradT) + 105 * gradT);
      let b = Math.round(248 * (1 - gradT) + 161 * gradT);
      let a = 255;

      // Squircle o borde redondeado
      const cornerR = size * 0.22;
      const qx = Math.abs(x - cx) - (cx - cornerR);
      const qy = Math.abs(y - cy) - (cy - cornerR);
      const isOutside = (qx > 0 && qy > 0 && Math.hypot(qx, qy) > cornerR);

      if (isOutside) {
        a = 0; // Transparente fuera del marco
      } else {
        // Detalle interno: Ondas marinas oscuras inferiores
        if (y > size * 0.65) {
          const wave = Math.sin((x / size) * Math.PI * 4) * (size * 0.03);
          if (y > size * 0.68 + wave) {
            r = 3; g = 105; b = 161; // #0369a1
          }
        }

        // Sol dorado
        const sunDist = Math.hypot(x - size * 0.75, y - size * 0.25);
        if (sunDist < size * 0.12) {
          r = 251; g = 191; b = 36; // #fbbf24
        }

        // Silueta ballena jorobada (centro)
        const whaleDist = Math.hypot(x - size * 0.48, y - size * 0.52);
        if (whaleDist < size * 0.24 && y > size * 0.38 && y < size * 0.68) {
          r = 30; g = 41; b = 59; // #1e293b
        }
      }

      rawData[pxOffset] = r;
      rawData[pxOffset + 1] = g;
      rawData[pxOffset + 2] = b;
      rawData[pxOffset + 3] = a;
    }
  }

  // Comprimir IDAT con zlib nativo
  const compressedData = zlib.deflateSync(rawData);

  // Armar IHDR
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // Bit depth
  ihdr[9] = 6; // Color type: RGBA
  ihdr[10] = 0; // Compression
  ihdr[11] = 0; // Filter
  ihdr[12] = 0; // Interlace

  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdrChunk = makeChunk('IHDR', ihdr);
  const idatChunk = makeChunk('IDAT', compressedData);
  const iendChunk = makeChunk('IEND', Buffer.alloc(0));

  return Buffer.concat([signature, ihdrChunk, idatChunk, iendChunk]);
}

console.log('🎨 [ICONS] Generando iconos PNG nativos para PWA...');

const p192 = path.join(ASSETS_DIR, 'icon-192.png');
const p512 = path.join(ASSETS_DIR, 'icon-512.png');

fs.writeFileSync(p192, generateIconBuffer(192));
fs.writeFileSync(p512, generateIconBuffer(512));

console.log(`✅ Creado: ${p192} (${fs.statSync(p192).size} bytes)`);
console.log(`✅ Creado: ${p512} (${fs.statSync(p512).size} bytes)`);
