import fs from 'node:fs';

const ocrData = JSON.parse(fs.readFileSync('reports/ocr-raw-600.json', 'utf8'));
const currentQuestions = JSON.parse(fs.readFileSync('data/questions.json', 'utf8'));
const currentMap = new Map(currentQuestions.map(q => [q.id, q]));

console.log('Testing structured option parser from OCR...');

// A line is an option start if:
// 1. It starts with radio symbol: /^[oO0©®ÔÐĐ\(®]/
// 2. Or /^\s*['"‘“]?\s*[oO0©®]\b/
// 3. Or it has radio marker like '® ' or 'O '
const RADIO_PREFIX = /^['"‘“]?[oO0©®]\s*|^[®©]|^['"‘“]?[oO0]\s+|^Ô\s+(?!tô\b)|^Ð\s+|^Đ\s+(?=Biển|Được|Không|Vạch|Xe|Là|Phần|Cả|Khi|Phải|Chỉ|Đi|Người|Gồm|Về)/i;

const parsedResults = [];

for (const item of ocrData) {
  const qId = item.id;
  const curQ = currentMap.get(qId);
  const lines = item.lines || [];

  // Question header is usually the first 1-2 lines starting with 'Câu X:'
  let qTextLines = [];
  let remainingLines = [];
  let foundQ = false;

  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (l.match(/^Câu\s+\d+:/i)) {
      foundQ = true;
      qTextLines.push(l);
    } else if (foundQ && !RADIO_PREFIX.test(l) && qTextLines.length < 3 && !l.includes('Biển') && !l.startsWith('Nay') && !l.startsWith('La Rề') && !l.startsWith('an')) {
      // Could be continuation of question text if before any option
      // But only if no options have started yet
      if (remainingLines.length === 0) {
        qTextLines.push(l);
      } else {
        remainingLines.push(l);
      }
    } else {
      remainingLines.push(l);
    }
  }

  // Parse options from remaining lines
  const options = [];
  let markedIndex = -1;

  for (const l of remainingLines) {
    // Filter out obvious OCR noise artifacts (like 1-2 chars, math symbols, etc.)
    if (l.length <= 4 && !l.match(/^[oO0©®]\s*[a-z]/i) && !l.match(/^(Đúng|Sai|Có|Không)\.?$/i)) {
      continue;
    }
    if (/^[~<>-—=Øöb\s]+$/.test(l)) {
      continue;
    }

    const isMarked = /^[®©]|['"‘“]?[®©]|\b[®©]\b/.test(l);
    const isStart = RADIO_PREFIX.test(l);

    if (isStart || isMarked) {
      const optIdx = options.length;
      if (isMarked && markedIndex === -1) {
        markedIndex = optIdx;
      }
      options.push({
        rawLines: [l],
        isMarked
      });
    } else if (options.length > 0) {
      // Continuation line of previous option
      options[options.length - 1].rawLines.push(l);
    }
  }

  parsedResults.push({
    id: qId,
    jsonOptionCount: curQ?.options?.length,
    ocrOptionCount: options.length,
    jsonCorrectIndex: curQ?.correctIndex,
    ocrMarkedIndex: markedIndex,
    options: options.map(o => ({
      text: o.rawLines.join(' '),
      isMarked: o.isMarked
    }))
  });
}

const matchCount = parsedResults.filter(p => p.ocrMarkedIndex !== -1 && p.ocrMarkedIndex === p.jsonCorrectIndex).length;
const mismatchCount = parsedResults.filter(p => p.ocrMarkedIndex !== -1 && p.ocrMarkedIndex !== p.jsonCorrectIndex).length;
const notFoundCount = parsedResults.filter(p => p.ocrMarkedIndex === -1).length;

console.log(`Results: ${parsedResults.length} questions parsed.`);
console.log(`Matching answers: ${matchCount}`);
console.log(`Mismatching answers: ${mismatchCount}`);
console.log(`Marker not detected: ${notFoundCount}`);

if (mismatchCount > 0) {
  console.log('\nMismatches:');
  parsedResults.filter(p => p.ocrMarkedIndex !== -1 && p.ocrMarkedIndex !== p.jsonCorrectIndex).forEach(p => {
    console.log(`Q${p.id}: JSON has ${p.jsonCorrectIndex} (${p.jsonOptionCount} opts), OCR detected ${p.ocrMarkedIndex} (${p.ocrOptionCount} opts)`);
  });
}
