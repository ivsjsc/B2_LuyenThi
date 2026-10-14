import { execSync } from 'node:child_process';

function detectRadios(qId) {
  const file = `assets/source-questions/q${String(qId).padStart(3, '0')}.webp`;
  const info = execSync(`magick identify "${file}"`).toString().trim().match(/(\d+)x(\d+)/);
  const width = parseInt(info[1], 10);
  const height = parseInt(info[2], 10);
  const buf = execSync(`magick "${file}" -depth 8 rgba:-`, { maxBuffer: 20 * 1024 * 1024 });

  // In each crop, radio buttons are aligned horizontally, usually between x=60 and x=85.
  // A radio button has an outline circle of radius ~5-7px.
  // Let's find centers (cx, cy) where there is a circle or dot.
  // Even simpler: for each row y from 15 to height - 10, check if there is an outer circle edge around x=65..85.
  // Or check the dark pixels in column x in [68..80].
  
  // Let's find candidate y positions where a radio button begins.
  const rowActivity = [];
  for (let y = 15; y < height - 5; y++) {
    let darkCount = 0;
    for (let x = 65; x <= 85; x++) {
      const idx = (y * width + x) * 4;
      const r = buf[idx], g = buf[idx+1], b = buf[idx+2];
      // if dark or colored (blue radio button)
      if (r < 180 || g < 180 || b < 180) {
        darkCount++;
      }
    }
    rowActivity.push({ y, darkCount });
  }

  // Cluster darkCount > 2 into distinct radio button bands
  const bands = [];
  let currentBand = null;
  for (const { y, darkCount } of rowActivity) {
    if (darkCount >= 2) {
      if (!currentBand) currentBand = { start: y, end: y, maxDark: darkCount };
      else {
        currentBand.end = y;
        if (darkCount > currentBand.maxDark) currentBand.maxDark = darkCount;
      }
    } else {
      if (currentBand) {
        if (currentBand.end - currentBand.start >= 6) { // circle height is ~10-14px
          bands.push(currentBand);
        }
        currentBand = null;
      }
    }
  }
  if (currentBand && currentBand.end - currentBand.start >= 6) bands.push(currentBand);

  // Filter bands to only keep those that match radio button shape (height between 7 and 18)
  const radioBands = bands.filter(b => (b.end - b.start >= 7 && b.end - b.start <= 20));

  // Also detect green text
  const greenRows = [];
  for (let y = 0; y < height; y++) {
    let greenCount = 0;
    for (let x = 80; x < width - 20; x++) {
      const idx = (y * width + x) * 4;
      const r = buf[idx], g = buf[idx+1], b = buf[idx+2];
      if (g > 90 && g > r * 1.3 && g > b * 1.3) greenCount++;
    }
    if (greenCount > 5) greenRows.push(y);
  }

  // Match greenRows to radio band
  let detectedIndex = -1;
  if (radioBands.length > 0 && greenRows.length > 0) {
    const avgGreenY = greenRows.reduce((a, b) => a + b, 0) / greenRows.length;
    // Find which radio band is closest preceding or covering avgGreenY
    for (let i = 0; i < radioBands.length; i++) {
      const b = radioBands[i];
      const nextB = radioBands[i + 1];
      const bandTop = b.start - 4;
      const bandBottom = nextB ? nextB.start - 4 : height;
      if (avgGreenY >= bandTop && avgGreenY <= bandBottom) {
        detectedIndex = i;
        break;
      }
    }
  }

  console.log(`Q${qId}: found ${radioBands.length} options, greenIndex=${detectedIndex}, radioYs:`, radioBands.map(b => `${b.start}-${b.end}`));
}

for (let id = 1; id <= 10; id++) {
  detectRadios(id);
}
