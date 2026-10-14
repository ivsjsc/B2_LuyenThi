import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const files = fs.readdirSync('assets/source-questions').filter(f => f.endsWith('.webp'));
const srcBroken = [];

console.log(`Scanning ${files.length} source questions...`);

for (const f of files) {
  const filePath = path.join('assets/source-questions', f);
  const match = f.match(/q(\d+)\.webp/);
  const qId = parseInt(match[1], 10);
  
  try {
    const dim = execSync(`magick identify "${filePath}"`).toString().trim().match(/(\d+)x(\d+)/);
    if (!dim) continue;
    const w = parseInt(dim[1], 10);
    const h = parseInt(dim[2], 10);
    
    const buf = execSync(`magick "${filePath}" -depth 8 rgba:-`, { maxBuffer: 25 * 1024 * 1024 });
    
    let whiteRun = 0;
    let maxWhiteRun = 0;
    let runStart = 0;
    let maxRunStart = 0;
    
    // Search in middle 20% to 75%
    for (let y = Math.floor(h * 0.20); y < Math.floor(h * 0.75); y++) {
      let nonWhitePixels = 0;
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        if (buf[idx] < 240 || buf[idx + 1] < 240 || buf[idx + 2] < 240) {
          nonWhitePixels++;
        }
      }
      if (nonWhitePixels < (w * 0.02)) {
        if (whiteRun === 0) runStart = y;
        whiteRun++;
        if (whiteRun > maxWhiteRun) {
          maxWhiteRun = whiteRun;
          maxRunStart = runStart;
        }
      } else {
        whiteRun = 0;
      }
    }
    
    if (maxWhiteRun >= 35) {
      srcBroken.push({ qId, file: f, maxWhiteRun, maxRunStart, h });
    }
  } catch (err) {
    console.error(`Error on ${f}:`, err.message);
  }
}

console.log('Source questions with white horizontal split gap:', srcBroken.length);
console.log(srcBroken.map(x => x.qId).join(', '));
fs.writeFileSync('reports/source-broken-gaps.json', JSON.stringify(srcBroken, null, 2));
