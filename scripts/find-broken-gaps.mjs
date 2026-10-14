import fs from 'node:fs';
import { execSync } from 'node:child_process';
import path from 'node:path';

const files = fs.readdirSync('assets/question-images').filter(f => f.endsWith('.webp'));
const broken = [];

console.log(`Checking ${files.length} images...`);

for (const f of files) {
  const filePath = path.join('assets/question-images', f);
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
    
    for (let y = Math.floor(h * 0.15); y < Math.floor(h * 0.85); y++) {
      let nonWhitePixels = 0;
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        const r = buf[idx];
        const g = buf[idx + 1];
        const b = buf[idx + 2];
        if (r < 240 || g < 240 || b < 240) {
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
    
    if (maxWhiteRun >= 20) {
      broken.push({ qId, file: f, w, h, maxWhiteRun, maxRunStart });
    }
  } catch (err) {
    console.error(`Error on ${f}:`, err.message);
  }
}

console.log(`Found ${broken.length} broken images with gap >= 20px:`);
console.log(JSON.stringify(broken, null, 2));
fs.writeFileSync('reports/broken-gap-images.json', JSON.stringify(broken, null, 2));
