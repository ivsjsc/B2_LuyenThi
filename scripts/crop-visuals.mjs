import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, 'assets', 'question-images');

if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

// 1. Precise detector for illustration region
export function findIllustrationCrop(id) {
  const file = path.join(rootDir, 'assets', 'source-questions', `q${String(id).padStart(3, '0')}.webp`);
  if (!fs.existsSync(file)) return null;

  const info = execSync(`magick identify "${file}"`).toString().trim();
  const m = info.match(/(\d+)x(\d+)/);
  const width = parseInt(m[1], 10);
  const height = parseInt(m[2], 10);

  const buf = execSync(`magick "${file}" -depth 8 rgba:-`, { maxBuffer: 30 * 1024 * 1024 });

  // 1. Analyze row by row
  const rows = [];
  for (let y = 0; y < height; y++) {
    let nonWhite = 0;
    let radioRegion = 0; // x in [55, 95]
    let centerDark = 0;   // x in [180, 700]
    let colored = 0;

    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const r = buf[idx];
      const g = buf[idx + 1];
      const b = buf[idx + 2];

      const isWhite = (r > 240 && g > 240 && b > 240);
      if (!isWhite) {
        nonWhite++;
        if (x >= 55 && x <= 95) radioRegion++;
        if (x >= 180 && x <= 700) centerDark++;
        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        if (maxC - minC > 30) colored++;
      }
    }
    rows.push({ y, nonWhite, radioRegion, centerDark, colored });
  }

  // Find where the first radio button of options begins (searching from y=50 downwards)
  let optionStartY = height;
  for (let y = 50; y < height - 15; y++) {
    // A radio button is a circle with diameter ~14-18px
    // It has radioRegion pixels in [55, 95] for ~12-16 consecutive rows
    if (rows[y].radioRegion >= 2) {
      let circleRows = 0;
      for (let dy = 0; dy < 16 && (y + dy) < height; dy++) {
        if (rows[y + dy].radioRegion >= 2) circleRows++;
      }
      if (circleRows >= 9) {
        // Look up to find the white gap right above this radio button
        let gapY = y;
        while (gapY > 40 && rows[gapY].nonWhite > 0 && rows[gapY].radioRegion > 0) {
          gapY--;
        }
        optionStartY = gapY;
        break;
      }
    }
  }

  // Find where question text ends:
  // Question text is located in top section (y=10 to y=optionStartY - 40).
  // Signs or illustrations usually have high centerDark or colored pixels,
  // whereas question text starts around x=10..30 and extends across.
  // Look for a transition or white gap between question text and illustration.
  let illStartY = 0;

  // Search downwards from y=10 to find where question text ends and illustration begins
  // Most question text ends before y=70
  let lastTextRow = 25;
  for (let y = 12; y < Math.min(85, optionStartY - 30); y++) {
    // If centerDark > 40 or colored > 10, this is already the illustration!
    if (rows[y].centerDark > 50 || rows[y].colored > 15) {
      illStartY = y;
      break;
    }
    if (rows[y].nonWhite > 10) {
      lastTextRow = y;
    }
  }

  if (illStartY === 0) {
    // Look for white gap after lastTextRow
    let gapFound = false;
    for (let y = lastTextRow + 1; y < optionStartY - 20; y++) {
      if (rows[y].nonWhite <= 2) {
        gapFound = true;
      }
      if (gapFound && (rows[y].nonWhite > 5 || rows[y].centerDark > 10 || rows[y].colored > 5)) {
        illStartY = y;
        break;
      }
    }
  }

  if (illStartY === 0) {
    illStartY = lastTextRow + 6;
  }

  // Find the exact illustration boundaries in [illStartY, optionStartY]
  // We want to avoid any option radio button or option text at the bottom,
  // and any question text at the top.
  let top = -1;
  let bottom = -1;
  let left = width;
  let right = 0;

  for (let y = illStartY; y < optionStartY; y++) {
    // Check if this row is part of options (e.g. if radio button bled in)
    if (rows[y].radioRegion > 8 && y > optionStartY - 10) continue;

    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const r = buf[idx];
      const g = buf[idx + 1];
      const b = buf[idx + 2];
      if (r < 242 || g < 242 || b < 242) {
        if (top === -1) top = y;
        bottom = y;
        if (x < left) left = x;
        if (x > right) right = x;
      }
    }
  }

  if (top === -1 || bottom <= top || (bottom - top) < 20) {
    return null;
  }

  // Bounding box with clean margin
  const padX = 8;
  const padY = 6;
  const cropX = Math.max(0, left - padX);
  const cropY = Math.max(0, top - padY);
  const cropW = Math.min(width - cropX, (right - left) + padX * 2);
  const cropH = Math.min(height - cropY, (bottom - top) + padY * 2);

  return {
    id,
    srcFile: file,
    crop: { x: cropX, y: cropY, w: cropW, h: cropH }
  };
}

// 2. Crop and save visual image
export function generateVisualImage(id) {
  const res = findIllustrationCrop(id);
  if (!res) return null;

  const destFile = path.join(outDir, `q${String(id).padStart(3, '0')}.webp`);
  const { x, y, w, h } = res.crop;
  const cmd = `magick "${res.srcFile}" -crop ${w}x${h}+${x}+${y} +repage "${destFile}"`;
  execSync(cmd);
  return `assets/question-images/q${String(id).padStart(3, '0')}.webp`;
}

// Test run if called directly
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  console.log('Testing crop generator on sample missing visual questions:');
  const testIds = [305, 306, 307, 308, 309, 310, 311, 312, 313, 314, 480, 505, 520, 189, 239, 304];
  for (const id of testIds) {
    const p = generateVisualImage(id);
    console.log(`Q${id} -> ${p}`);
  }
}
