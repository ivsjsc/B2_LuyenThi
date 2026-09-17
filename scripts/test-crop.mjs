import { execSync } from 'node:child_process';
import fs from 'node:fs';

function detectCrop(id) {
  const file = `assets/source-questions/q${String(id).padStart(3, '0')}.webp`;
  if (!fs.existsSync(file)) return null;

  const info = execSync(`magick identify ${file}`).toString().trim();
  const m = info.match(/(\d+)x(\d+)/);
  const width = parseInt(m[1], 10);
  const height = parseInt(m[2], 10);

  // Get raw RGBA
  const buf = execSync(`magick ${file} -depth 8 rgba:-`, { maxBuffer: 20 * 1024 * 1024 });

  // 1. Analyze rows
  const rowInfo = [];
  for (let y = 0; y < height; y++) {
    let nonWhite = 0;
    let radioRegionDark = 0; // x in [60, 95]
    let centerDark = 0; // x in [150, 750]

    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const r = buf[idx];
      const g = buf[idx + 1];
      const b = buf[idx + 2];
      const isWhite = (r > 240 && g > 240 && b > 240);
      if (!isWhite) {
        nonWhite++;
        if (x >= 60 && x <= 95) radioRegionDark++;
        if (x >= 150 && x <= 750) centerDark++;
      }
    }
    rowInfo.push({ y, nonWhite, radioRegionDark, centerDark });
  }

  // Question text is at the top (usually y=10..60)
  // Find where question text ends: look for a white gap (nonWhite == 0) between y=25 and y=90
  let questionTextEnd = 40;
  for (let y = 25; y < Math.min(height * 0.35, 100); y++) {
    if (rowInfo[y].nonWhite === 0 && rowInfo[y - 1].nonWhite > 0) {
      questionTextEnd = y;
      break;
    }
    // If not completely 0, find local minimum
    if (rowInfo[y].nonWhite < 5 && y > 35) {
      questionTextEnd = y;
      break;
    }
  }

  // Options start with radio buttons at the bottom.
  // Radio buttons have dark pixels in x in [60, 95] and start after the illustration.
  // Let's search from bottom up to find the start of the first option,
  // or search from questionTextEnd downwards.
  let optionStartY = height;

  // Search downwards after questionTextEnd + 40 (illustration is at least 40px tall)
  for (let y = questionTextEnd + 30; y < height; y++) {
    // Check if a radio button starts here:
    // A radio button row has radioRegionDark > 0 (ring top), followed by circle
    // And in the center or right, options text is present
    if (rowInfo[y].radioRegionDark >= 2) {
      // Check if subsequent 10 rows also have radio button signature
      let isRadio = false;
      let radioRows = 0;
      for (let dy = 0; dy < 15 && (y + dy) < height; dy++) {
        if (rowInfo[y + dy].radioRegionDark >= 2) radioRows++;
      }
      if (radioRows >= 8) {
        // This is the top of the first radio button!
        optionStartY = y;
        break;
      }
    }
  }

  // Illustration is in range [questionTextEnd, optionStartY - 1]
  // Find the exact non-white bounding box in this range
  let illTop = -1;
  let illBottom = -1;
  let illLeft = width;
  let illRight = 0;

  for (let y = questionTextEnd; y < optionStartY; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const r = buf[idx];
      const g = buf[idx + 1];
      const b = buf[idx + 2];
      if (r < 242 || g < 242 || b < 242) {
        if (illTop === -1) illTop = y;
        illBottom = y;
        if (x < illLeft) illLeft = x;
        if (x > illRight) illRight = x;
      }
    }
  }

  if (illTop === -1 || illBottom <= illTop) {
    return null;
  }

  // Add 4px padding
  const pad = 4;
  const cropX = Math.max(0, illLeft - pad);
  const cropY = Math.max(0, illTop - pad);
  const cropW = Math.min(width - cropX, (illRight - illLeft) + pad * 2);
  const cropH = Math.min(height - cropY, (illBottom - illTop) + pad * 2);

  return {
    id,
    width,
    height,
    questionTextEnd,
    optionStartY,
    crop: { x: cropX, y: cropY, w: cropW, h: cropH }
  };
}

[305, 306, 307, 308, 309, 310, 480, 505, 520].forEach(id => {
  const res = detectCrop(id);
  console.log(`Q${id}:`, res ? `crop=${res.crop.w}x${res.crop.h}+${res.crop.x}+${res.crop.y} (optStartY=${res.optionStartY})` : 'NO VISUAL DETECTED');
});
