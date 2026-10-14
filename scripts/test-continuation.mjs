import fs from 'node:fs';

const ocrData = JSON.parse(fs.readFileSync('reports/ocr-raw-600.json', 'utf8'));
const ocrMap = new Map(ocrData.map(d => [d.id, d]));
const questions = JSON.parse(fs.readFileSync('data/questions.json', 'utf8'));

console.log('Testing automatic continuation line finder...');

let foundCount = 0;
let missedCount = 0;
const examples = [];

for (const q of questions) {
  const ocr = ocrMap.get(q.id);
  if (!ocr || !ocr.lines) continue;
  const lines = ocr.lines;

  q.options.forEach((opt, idx) => {
    const trimmed = opt.trim();
    if (!/[.?!'\"”)]$/.test(trimmed) && !/biển\s+\d+$/i.test(trimmed) && !/vạch\s+\d+$/i.test(trimmed)) {
      // Find which line in OCR contains the end of this option
      const lastWords = trimmed.split(/\s+/).slice(-4).join(' ').toLowerCase();
      let matchLineIdx = -1;
      
      for (let i = 0; i < lines.length; i++) {
        if (lines[i].toLowerCase().includes(lastWords)) {
          matchLineIdx = i;
          break;
        }
      }

      if (matchLineIdx !== -1 && matchLineIdx + 1 < lines.length) {
        const nextLine = lines[matchLineIdx + 1];
        // If nextLine does not start with radio button or 'Câu' or 'Giải thích'
        if (!/^['"‘“]?[oO0©®ÔÐĐ]/i.test(nextLine) && !nextLine.startsWith('Câu') && !nextLine.startsWith('Giải thích')) {
          foundCount++;
          if (examples.length < 15) {
            examples.push({
              id: q.id,
              idx,
              current: trimmed,
              continuation: nextLine,
              combined: trimmed + ' ' + nextLine
            });
          }
        } else {
          missedCount++;
        }
      } else {
        missedCount++;
      }
    }
  });
}

console.log(`Found continuations: ${foundCount}, Missed: ${missedCount}`);
console.log('Examples:\n', JSON.stringify(examples, null, 2));
