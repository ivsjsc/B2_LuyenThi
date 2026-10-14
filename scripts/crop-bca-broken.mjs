import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const broken = JSON.parse(fs.readFileSync('reports/broken-gap-images.json', 'utf8'));
const rawDir = path.resolve('reports/bca-broken-raw');
const outDir = path.resolve('assets/question-images');
const pubOutDir = path.resolve('public/assets/question-images');

console.log(`Processing ${broken.length} broken images using BCA raw source...`);

for (const b of broken) {
  const qId = b.qId;
  const rawFile = path.join(rawDir, `q${qId}.png`);
  
  // If Q586, we already cropped it or we crop here with verified params
  if (qId === 586) {
    console.log('Q586 already perfectly updated.');
    continue;
  }
  
  if (!fs.existsSync(rawFile)) {
    console.warn(`Raw BCA file not found for Q${qId}`);
    continue;
  }
  
  // Detect illustration bounding box in raw BCA file
  const dim = execSync(`magick identify "${rawFile}"`).toString().trim().match(/(\d+)x(\d+)/);
  const w = parseInt(dim[1], 10);
  const h = parseInt(dim[2], 10);
  
  const buf = execSync(`magick "${rawFile}" -depth 8 rgba:-`, { maxBuffer: 25 * 1024 * 1024 });
  
  // Question text is red/black in top 15% to 20%
  // Options are in bottom 30% to 40%
  // Illustration is in between
  let minY = -1, maxY = -1, minX = w, maxX = 0;
  
  // Let's inspect row by row to find where illustration starts and ends
  // In BCA: Question is at top, followed by blank space, then illustration, then blank space, then options
  for (let y = Math.floor(h * 0.12); y < Math.floor(h * 0.82); y++) {
    for (let x = 10; x < w - 10; x++) {
      const idx = (y * w + x) * 4;
      const r = buf[idx], g = buf[idx + 1], b = buf[idx + 2];
      // non-white
      if (r < 238 || g < 238 || b < 238) {
        if (minY === -1) minY = y;
        maxY = y;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
      }
    }
  }
  
  if (minY === -1 || (maxY - minY) < 30) {
    console.warn(`Could not detect illustration bbox for Q${qId}`);
    continue;
  }
  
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
  console.log(`Cropped and updated Q${qId}: ${cropW}x${cropH}+${cropX}+${cropY}`);
}

console.log('Finished updating broken images from BCA source!');
