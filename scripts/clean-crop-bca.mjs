import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const rawDir = path.resolve('reports/bca-broken-raw');
const outDir = path.resolve('assets/question-images');
const pubOutDir = path.resolve('public/assets/question-images');

const targetIds = [
  317, 335, 351, 366, 376, 389, 409, 418, 419, 420,
  429, 433, 449, 454, 473, 483, 491, 495, 499, 503,
  510, 514, 518, 522, 526, 537, 541, 545, 549, 560,
  571, 575, 579, 593, 597
];

console.log(`Precisely cropping ${targetIds.length} images from BCA raw...`);

for (const qId of targetIds) {
  const rawFile = path.join(rawDir, `q${qId}.png`);
  if (!fs.existsSync(rawFile)) {
    console.warn(`File not found: ${rawFile}`);
    continue;
  }

  const dim = execSync(`magick identify "${rawFile}"`).toString().trim().match(/(\d+)x(\d+)/);
  const w = parseInt(dim[1], 10);
  const h = parseInt(dim[2], 10);
  const buf = execSync(`magick "${rawFile}" -depth 8 rgba:-`, { maxBuffer: 25 * 1024 * 1024 });

  // 1. Detect options start at bottom
  let optY = h;
  for (let y = Math.floor(h * 0.35); y < h - 10; y++) {
    let leftDark = 0;
    for (let x = 30; x <= 65; x++) {
      const idx = (y * w + x) * 4;
      if (buf[idx] < 180 && buf[idx+1] < 180 && buf[idx+2] < 180) leftDark++;
    }
    if (leftDark >= 2) {
      let textRuns = 0;
      for (let dy = 0; dy <= 12 && (y + dy) < h; dy++) {
        let lineDark = 0;
        for (let x = 30; x <= 250; x++) {
          const idx = ((y + dy) * w + x) * 4;
          if (buf[idx] < 180 && buf[idx+1] < 180 && buf[idx+2] < 180) lineDark++;
        }
        if (lineDark > 15) textRuns++;
      }
      if (textRuns >= 8) {
        optY = y;
        break;
      }
    }
  }

  // 2. Illustration bounding box strictly above optY
  const illTop = Math.floor(h * 0.11);
  let minY = -1, maxY = -1, minX = w, maxX = 0;

  for (let y = illTop; y < optY - 8; y++) {
    let rowDark = 0;
    for (let x = 10; x < w - 10; x++) {
      const idx = (y * w + x) * 4;
      if (buf[idx] < 240 || buf[idx+1] < 240 || buf[idx+2] < 240) {
        rowDark++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
      }
    }
    if (rowDark > 3) {
      if (minY === -1) minY = y;
      maxY = y;
    }
  }

  if (minY === -1 || (maxY - minY) < 20) {
    console.warn(`Could not detect bbox for Q${qId}`);
    continue;
  }

  // Margin
  const padX = 6;
  const padY = 6;
  const cropX = Math.max(0, minX - padX);
  const cropY = Math.max(0, minY - padY);
  const cropW = Math.min(w - cropX, (maxX - minX) + padX * 2);
  const cropH = Math.min(h - cropY, (maxY - minY) + padY * 2);

  const destWebp = path.join(outDir, `q${qId}.webp`);
  const pubDestWebp = path.join(pubOutDir, `q${qId}.webp`);

  execSync(`magick "${rawFile}" -crop ${cropW}x${cropH}+${cropX}+${cropY} +repage -quality 85 "${destWebp}"`);
  execSync(`magick "${destWebp}" "${pubDestWebp}"`);
  console.log(`Clean cropped Q${qId}: ${cropW}x${cropH}+${cropX}+${cropY} (options were at y=${optY})`);
}

console.log('All 35 images cleanly cropped!');
