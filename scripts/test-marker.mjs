import { execSync } from 'node:child_process';
import path from 'node:path';

function inspectRadios(qId) {
  const file = `assets/source-questions/q${String(qId).padStart(3, '0')}.webp`;
  const info = execSync(`magick identify "${file}"`).toString().trim().match(/(\d+)x(\d+)/);
  const width = parseInt(info[1], 10);
  const height = parseInt(info[2], 10);
  const buf = execSync(`magick "${file}" -depth 8 rgba:-`, { maxBuffer: 20 * 1024 * 1024 });

  console.log(`Q${qId} size: ${width}x${height}`);

  // Look for radio button circles around x in [50, 100]
  // Let's scan y from top to bottom
  const detectedRadios = [];
  for (let y = 15; y < height - 10; y++) {
    // Check if this y has a radio button center
    // Radio buttons have outer circle and potentially inner dot
    for (let x = 60; x <= 90; x++) {
      const idx = (y * width + x) * 4;
      const r = buf[idx];
      const g = buf[idx + 1];
      const b = buf[idx + 2];
      
      // Let's look for colored pixels or dark centers
      // Notice checked radio has blue or green dot: e.g. blue has high B or green has high G
      // Also text of checked option in source is green (#008000 or similar)!
    }
  }

  // Let's check green text across y
  // In source questions, checked option text is colored GREEN!
  // Let's test if green text exists: R < 80, G > 100, B < 80
  const greenRows = [];
  for (let y = 0; y < height; y++) {
    let greenCount = 0;
    for (let x = 80; x < width - 20; x++) {
      const idx = (y * width + x) * 4;
      const r = buf[idx];
      const g = buf[idx + 1];
      const b = buf[idx + 2];
      // Check green hue: g significantly higher than r and b
      if (g > 90 && g > r * 1.3 && g > b * 1.3) {
        greenCount++;
      }
    }
    if (greenCount > 5) {
      greenRows.push({ y, greenCount });
    }
  }

  console.log(`Q${qId} green rows count:`, greenRows.length);
  if (greenRows.length > 0) {
    console.log(`  Sample green y range: ${greenRows[0].y} to ${greenRows[greenRows.length - 1].y}`);
  }
}

inspectRadios(1);
inspectRadios(2);
inspectRadios(3);
inspectRadios(26);
inspectRadios(82);
