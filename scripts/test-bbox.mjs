import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

function getIllustrationCrop(rawFile) {
  const dim = execSync(`magick identify "${rawFile}"`).toString().trim().match(/(\d+)x(\d+)/);
  const w = parseInt(dim[1], 10);
  const h = parseInt(dim[2], 10);
  const buf = execSync(`magick "${rawFile}" -depth 8 rgba:-`, { maxBuffer: 25 * 1024 * 1024 });

  let optY = h;
  for (let y = Math.floor(h * 0.40); y < h - 10; y++) {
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

  let illTop = Math.floor(h * 0.12);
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

  return { w, h, optY, minY, maxY, minX, maxX };
}

console.log('q317:', getIllustrationCrop('reports/bca-broken-raw/q317.png'));
console.log('q491:', getIllustrationCrop('reports/bca-broken-raw/q491.png'));
console.log('q586:', getIllustrationCrop('reports/bca-broken-raw/q586.png'));
