// Detect the correct answer of each question directly from source-PDF crops
// (assets/source-questions/qNNN.webp): the correct option has a FILLED BLUE radio + green text.
// Output: reports/image-answers.json { n: { radios, selected } }
import { execSync } from 'node:child_process';
import fs from 'node:fs';

function analyse(n) {
  const file = `assets/source-questions/q${String(n).padStart(3, '0')}.webp`;
  if (!fs.existsSync(file)) return { error: 'NO_IMAGE' };
  const [w, h] = execSync(`magick identify -format "%w %h" "${file}"`).toString().trim().split(' ').map(Number);
  const buf = execSync(`magick "${file}" -depth 8 rgb:-`, { maxBuffer: 64 * 1024 * 1024 });
  const px = (x, y) => { const i = (y * w + x) * 3; return [buf[i], buf[i + 1], buf[i + 2]]; };
  const isBlue = ([r, g, b]) => b > 170 && r < 110 && b - r > 90 && b - g > 30;
  const isInk = ([r, g, b]) => r < 200 || g < 200 || b < 200;

  // 1. blue blobs in left 20% of image → the selected radio
  const maxX = Math.min(w, 140);
  let bx = 0, by = 0, bc = 0; const blueRows = new Set();
  for (let y = 0; y < h; y++) for (let x = 0; x < maxX; x++) if (isBlue(px(x, y))) { bx += x; by += y; bc++; blueRows.add(y); }
  if (bc < 15) return { error: 'NO_BLUE_RADIO' };
  const cx = Math.round(bx / bc);
  // cluster blue rows: if more than one blob → ambiguous
  const rows = [...blueRows].sort((a, b) => a - b);
  const blobs = []; for (const y of rows) { const l = blobs.at(-1); if (l && y - l.end <= 3) l.end = y; else blobs.push({ start: y, end: y }); }
  const realBlobs = blobs.filter((b) => b.end - b.start >= 4);
  if (realBlobs.length !== 1) return { error: `BLUE_BLOBS_${realBlobs.length}`, cx };
  const sel = realBlobs[0]; const selY = (sel.start + sel.end) / 2;

  // 2. radio bands in column [cx-7, cx+7], isolated (white at cx±14)
  const bands = []; let cur = null;
  for (let y = 0; y < h; y++) {
    let ink = 0; for (let x = Math.max(0, cx - 7); x <= Math.min(w - 1, cx + 7); x++) if (isInk(px(x, y))) ink++;
    if (ink >= 2) { if (cur) cur.end = y; else cur = { start: y, end: y }; }
    else if (cur) { bands.push(cur); cur = null; }
  }
  if (cur) bands.push(cur);
  const radios = bands.filter((b) => {
    const hgt = b.end - b.start;
    if (hgt < 7 || hgt > 18) return false;
    const mid = Math.round((b.start + b.end) / 2);
    // isolation: left of radio must be white (radios have whitespace on the left)
    for (let y = b.start; y <= b.end; y++)
      for (let x = Math.max(0, cx - 18); x <= cx - 9; x++) if (isInk(px(x, y))) return false;
    // gap between radio and option text
    for (let x = cx + 9; x <= cx + 10; x++) if (isInk(px(x, mid))) return false;
    return true;
  });
  const selected = radios.findIndex((b) => selY >= b.start - 3 && selY <= b.end + 3);
  return { radios: radios.length, selected, cx };
}

const out = {};
const only = process.argv.slice(2).map(Number).filter(Boolean);
const ids = only.length ? only : Array.from({ length: 600 }, (_, i) => i + 1);
for (const n of ids) {
  try { out[n] = analyse(n); } catch (e) { out[n] = { error: String(e.message).slice(0, 80) }; }
}
if (!only.length) fs.writeFileSync('reports/image-answers.json', JSON.stringify(out, null, 1));
else console.log(out);
