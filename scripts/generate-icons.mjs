import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const iconsDir = path.join(rootDir, 'assets', 'icons');

if (!fs.existsSync(iconsDir)) {
  fs.mkdirSync(iconsDir, { recursive: true });
}

// 1. Create SVG Icon
const svgIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0d9488" />
      <stop offset="100%" stop-color="#0f766e" />
    </linearGradient>
    <linearGradient id="shieldGrad" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#ffffff" />
      <stop offset="100%" stop-color="#f0fdfa" />
    </linearGradient>
  </defs>
  <!-- Background rounded rect -->
  <rect width="512" height="512" rx="112" fill="url(#g)" />
  <!-- Steering wheel outer ring -->
  <circle cx="256" cy="236" r="140" fill="none" stroke="#ffffff" stroke-width="26" opacity="0.95" />
  <!-- Center hub -->
  <circle cx="256" cy="236" r="44" fill="#ffffff" />
  <!-- Steering wheel spokes -->
  <line x1="118" y1="236" x2="212" y2="236" stroke="#ffffff" stroke-width="22" stroke-linecap="round" />
  <line x1="300" y1="236" x2="394" y2="236" stroke="#ffffff" stroke-width="22" stroke-linecap="round" />
  <line x1="256" y1="280" x2="256" y2="374" stroke="#ffffff" stroke-width="22" stroke-linecap="round" />
  <!-- Text B2 Badge -->
  <rect x="186" y="396" width="140" height="56" rx="16" fill="#facc15" />
  <text x="256" y="437" text-anchor="middle" font-family="-apple-system, system-ui, sans-serif" font-weight="900" font-size="36" fill="#134e4a">B2</text>
</svg>`;

fs.writeFileSync(path.join(iconsDir, 'icon.svg'), svgIcon, 'utf8');

// 2. Pure JS PNG generator (RGBA)
function createPng(width, height, drawFn) {
  // Signature
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  // IHDR chunk
  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(width, 0);
  ihdrData.writeUInt32BE(height, 4);
  ihdrData.writeUInt8(8, 8); // bit depth 8
  ihdrData.writeUInt8(6, 9); // RGBA
  ihdrData.writeUInt8(0, 10); // compression
  ihdrData.writeUInt8(0, 11); // filter
  ihdrData.writeUInt8(0, 12); // interlace 0
  const ihdrChunk = makeChunk('IHDR', ihdrData);

  // Raw scanlines: width * 4 bytes + 1 filter byte per line
  const rawBytes = Buffer.alloc(height * (width * 4 + 1));
  let offset = 0;

  for (let y = 0; y < height; y++) {
    rawBytes[offset++] = 0; // Filter: None
    for (let x = 0; x < width; x++) {
      const [r, g, b, a] = drawFn(x, y, width, height);
      rawBytes[offset++] = r;
      rawBytes[offset++] = g;
      rawBytes[offset++] = b;
      rawBytes[offset++] = a;
    }
  }

  // IDAT chunk (compressed)
  const compressed = zlib.deflateSync(rawBytes, { level: 9 });
  const idatChunk = makeChunk('IDAT', compressed);

  // IEND chunk
  const iendChunk = makeChunk('IEND', Buffer.alloc(0));

  return Buffer.concat([signature, ihdrChunk, idatChunk, iendChunk]);
}

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let j = 0; j < 8; j++) {
      c = (c >>> 1) ^ (-(c & 1) & 0xedb88320);
    }
  }
  return (~c) >>> 0;
}

function makeChunk(type, data) {
  const len = data.length;
  const chunk = Buffer.alloc(8 + len + 4);
  chunk.writeUInt32BE(len, 0);
  chunk.write(type, 4, 4, 'ascii');
  data.copy(chunk, 8);
  const crc = crc32(chunk.subarray(4, 8 + len));
  chunk.writeUInt32BE(crc, 8 + len);
  return chunk;
}

// Drawing function for car/wheel emblem
function drawIcon(x, y, w, h) {
  const cx = w / 2;
  const cy = h / 2;
  const rx = w * 0.22;
  const dx = Math.abs(x - cx);
  const dy = Math.abs(y - cy);
  const cornerDist = Math.hypot(Math.max(0, dx - (w / 2 - rx)), Math.max(0, dy - (h / 2 - rx)));

  // Rounded rectangle background (#0f766e)
  if (cornerDist > rx) {
    return [0, 0, 0, 0]; // transparent
  }

  // Teal gradient: #0d9488 to #0f766e
  const t = (x + y) / (w + h);
  let r = Math.round(13 + (15 - 13) * t);
  let g = Math.round(148 + (118 - 148) * t);
  let b = Math.round(136 + (110 - 136) * t);

  // Steering wheel ring: center at (cx, cy - h*0.04), radius w*0.28, stroke w*0.05
  const scy = cy - h * 0.05;
  const distCenter = Math.hypot(x - cx, y - scy);
  const ringR = w * 0.28;
  const ringThick = w * 0.045;

  // Steering wheel outer ring
  if (Math.abs(distCenter - ringR) < ringThick) {
    return [255, 255, 255, 255];
  }
  // Steering wheel center hub
  if (distCenter < w * 0.09) {
    return [255, 255, 255, 255];
  }
  // Spokes: horizontal and bottom vertical
  if (distCenter < ringR) {
    // Horizontal spoke
    if (Math.abs(y - scy) < ringThick * 0.8 && distCenter > w * 0.07) {
      return [255, 255, 255, 255];
    }
    // Bottom spoke
    if (y > scy && Math.abs(x - cx) < ringThick * 0.8 && distCenter > w * 0.07) {
      return [255, 255, 255, 255];
    }
  }

  // Bottom Badge: yellow rectangle #facc15 with "B2"
  const badgeW = w * 0.36;
  const badgeH = h * 0.14;
  const badgeY = cy + h * 0.28;
  if (dx < badgeW / 2 && Math.abs(y - badgeY) < badgeH / 2) {
    return [250, 204, 21, 255];
  }

  return [r, g, b, 255];
}

const icon192 = createPng(192, 192, drawIcon);
fs.writeFileSync(path.join(iconsDir, 'icon-192.png'), icon192);

const icon512 = createPng(512, 512, drawIcon);
fs.writeFileSync(path.join(iconsDir, 'icon-512.png'), icon512);

console.log('Icons generated successfully: icon.svg, icon-192.png, icon-512.png');
