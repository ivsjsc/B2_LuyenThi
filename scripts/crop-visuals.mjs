import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, 'assets', 'question-images');

export function extractVisual(id, questionText) {
  const file = path.join(rootDir, 'assets', 'source-questions', `q${String(id).padStart(3, '0')}.webp`);
  if (!fs.existsSync(file)) return null;

  const info = execSync(`magick identify "${file}"`).toString().trim().match(/(\d+)x(\d+)/);
  const width = parseInt(info[1], 10);
  const height = parseInt(info[2], 10);
  const buf = execSync(`magick "${file}" -depth 8 rgba:-`, { maxBuffer: 25 * 1024 * 1024 });

  // 1. Detect Option Start (first radio button)
  let optionStart = height - 10;
  for (let y = Math.floor(height * 0.25); y < height - 15; y++) {
    let leftDark = 0;
    for (let x = 55; x <= 95; x++) {
      const idx = (y * width + x) * 4;
      if (buf[idx] < 190 || buf[idx + 1] < 190 || buf[idx + 2] < 190) leftDark++;
    }
    if (leftDark >= 2) {
      let consecutive = 0;
      for (let dy = 1; dy <= 12 && (y + dy) < height; dy++) {
        let cnt = 0;
        for (let x = 55; x <= 95; x++) {
          const idx = ((y + dy) * width + x) * 4;
          if (buf[idx] < 190 || buf[idx + 1] < 190 || buf[idx + 2] < 190) cnt++;
        }
        if (cnt >= 2) consecutive++;
      }
      if (consecutive >= 8) {
        let textDark = 0;
        for (let dy = 0; dy <= 12; dy++) {
          for (let x = 110; x <= 450; x++) {
            const idx = ((y + dy) * width + x) * 4;
            if (buf[idx] < 180 || buf[idx + 1] < 180 || buf[idx + 2] < 180) textDark++;
          }
        }
        if (textDark > 20) {
          optionStart = y;
          break;
        }
      }
    }
  }

  // 2. Detect Question Text End
  const qLen = (questionText || '').length;
  const estimatedLines = Math.max(1, Math.ceil(qLen / 85));
  const estTextBottom = 16 + estimatedLines * 18;

  // Search for the white gap right after the question text
  let illTopGap = estTextBottom;
  // Look in window [estTextBottom - 6, estTextBottom + 20]
  let minRowDark = 999999;
  let bestGapY = estTextBottom;
  for (let y = Math.max(15, estTextBottom - 8); y <= Math.min(optionStart - 30, estTextBottom + 22); y++) {
    let rowDark = 0;
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      if (buf[idx] < 220 || buf[idx + 1] < 220 || buf[idx + 2] < 220) rowDark++;
    }
    if (rowDark < minRowDark) {
      minRowDark = rowDark;
      bestGapY = y;
    }
    if (rowDark === 0) {
      bestGapY = y;
      break;
    }
  }
  illTopGap = bestGapY + 1;

  // 3. Find the bounding box of the illustration in [illTopGap, optionStart - 4]
  let minX = width;
  let maxX = 0;
  let minY = -1;
  let maxY = -1;

  const searchBottom = Math.max(illTopGap + 15, optionStart - 4);
  for (let y = illTopGap; y < searchBottom; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const r = buf[idx];
      const g = buf[idx + 1];
      const b = buf[idx + 2];
      // Check non-white
      if (r < 235 || g < 235 || b < 235) {
        if (minY === -1) minY = y;
        maxY = y;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
      }
    }
  }

  if (minY === -1 || (maxY - minY) < 15) {
    return null;
  }

  // Margin padding
  const padX = 8;
  const padY = 6;
  const cropX = Math.max(0, minX - padX);
  const cropY = Math.max(0, minY - padY);
  const cropW = Math.min(width - cropX, (maxX - minX) + padX * 2);
  const cropH = Math.min(height - cropY, (maxY - minY) + padY * 2);

  const destRelPath = `assets/question-images/q${String(id).padStart(3, '0')}.webp`;
  const destFile = path.join(rootDir, destRelPath);
  const cmd = `magick "${file}" -crop ${cropW}x${cropH}+${cropX}+${cropY} +repage "${destFile}"`;
  execSync(cmd);

  return destRelPath;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const qs = JSON.parse(fs.readFileSync(path.join(rootDir, 'data', 'questions.json'), 'utf8'));
  const q305 = qs.find(x => x.id === 305);
  const out = extractVisual(305, q305.question);
  console.log('Q305 visual created at:', out);
}
