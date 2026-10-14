import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const questions = JSON.parse(fs.readFileSync('data/questions.json', 'utf8'));

console.log('Auditing answer markers across all 600 source crops...');

const results = [];

for (let i = 0; i < questions.length; i++) {
  const q = questions[i];
  const file = `assets/source-questions/q${String(q.id).padStart(3, '0')}.webp`;
  
  if (!fs.existsSync(file)) {
    results.push({ id: q.id, status: 'MISSING_FILE', correctIndex: q.correctIndex });
    continue;
  }

  // Get image height and width
  const info = execSync(`magick identify "${file}"`).toString().trim().match(/(\d+)x(\d+)/);
  if (!info) {
    results.push({ id: q.id, status: 'BAD_IMAGE', correctIndex: q.correctIndex });
    continue;
  }
  const width = parseInt(info[1], 10);
  const height = parseInt(info[2], 10);

  if (height < 10) {
    results.push({ id: q.id, status: 'TINY_IMAGE', height, correctIndex: q.correctIndex });
    continue;
  }

  const buf = execSync(`magick "${file}" -depth 8 rgba:-`, { maxBuffer: 25 * 1024 * 1024 });

  // Find radio buttons (outline or filled circle around x in [65, 85])
  // In source images, options have radio buttons at x ~ 70-80
  const radioYs = [];
  for (let y = 15; y < height - 6; y++) {
    // Check dark circle pixel at x in [68, 80]
    let darkCount = 0;
    for (let x = 68; x <= 82; x++) {
      const idx = (y * width + x) * 4;
      const r = buf[idx], g = buf[idx+1], b = buf[idx+2];
      if (r < 170 || g < 170 || b < 170) darkCount++;
    }
    if (darkCount >= 3) {
      // Check if this row is part of a radio circle
      // Radio circle has height ~ 10-14px
      let consecutive = 0;
      for (let dy = 1; dy <= 12 && (y + dy) < height; dy++) {
        let cnt = 0;
        for (let x = 68; x <= 82; x++) {
          const idx = ((y + dy) * width + x) * 4;
          if (buf[idx] < 170 || buf[idx+1] < 170 || buf[idx+2] < 170) cnt++;
        }
        if (cnt >= 3) consecutive++;
      }
      if (consecutive >= 7) {
        // Confirm there is option text to the right at x in [110, 300]
        let rightText = 0;
        for (let dy = 0; dy <= 10; dy++) {
          for (let x = 110; x <= 300; x++) {
            const idx = ((y + dy) * width + x) * 4;
            if (buf[idx] < 180 || buf[idx+1] < 180 || buf[idx+2] < 180) rightText++;
          }
        }
        if (rightText > 20) {
          radioYs.push({ y, endY: y + consecutive });
          y += consecutive + 5; // jump past this radio button
        }
      }
    }
  }

  // Find green text rows (R < 90, G > 90, B < 90, G > R*1.2 and G > B*1.2)
  const greenRows = [];
  for (let y = 0; y < height; y++) {
    let greenCount = 0;
    for (let x = 80; x < width - 20; x++) {
      const idx = (y * width + x) * 4;
      const r = buf[idx], g = buf[idx+1], b = buf[idx+2];
      if (g > 85 && g > r * 1.25 && g > b * 1.25) {
        greenCount++;
      }
    }
    if (greenCount > 5) {
      greenRows.push(y);
    }
  }

  // Determine detected option index
  let detectedIndex = -1;
  if (radioYs.length > 0 && greenRows.length > 0) {
    const avgGreen = greenRows.reduce((a, b) => a + b, 0) / greenRows.length;
    for (let optIdx = 0; optIdx < radioYs.length; optIdx++) {
      const top = radioYs[optIdx].y - 6;
      const bottom = (optIdx + 1 < radioYs.length) ? radioYs[optIdx + 1].y - 6 : height;
      if (avgGreen >= top && avgGreen < bottom) {
        detectedIndex = optIdx;
        break;
      }
    }
  }

  const match = (detectedIndex === q.correctIndex);
  results.push({
    id: q.id,
    optionsInJson: q.options.length,
    radiosFound: radioYs.length,
    greenRowsCount: greenRows.length,
    detectedIndex,
    jsonCorrectIndex: q.correctIndex,
    match,
    height
  });

  if ((i + 1) % 100 === 0) {
    console.log(`Processed ${i + 1} / 600 questions...`);
  }
}

fs.writeFileSync('reports/audit-source-markers.json', JSON.stringify(results, null, 2), 'utf8');
console.log('Finished auditing markers. Saved to reports/audit-source-markers.json');

const matches = results.filter(r => r.match).length;
const mismatches = results.filter(r => !r.match).length;
console.log(`Total: 600, Matches: ${matches}, Non-matches: ${mismatches}`);
