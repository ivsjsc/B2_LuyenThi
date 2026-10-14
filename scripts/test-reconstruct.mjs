import fs from 'node:fs';

const ocrData = JSON.parse(fs.readFileSync('reports/ocr-raw-600.json', 'utf8'));
const ocrMap = new Map(ocrData.map(d => [d.id, d]));
const questions = JSON.parse(fs.readFileSync('data/questions.json', 'utf8'));

console.log('Testing reconstruction for Q2, Q3, Q4, Q8, Q9, Q14, Q15, Q16, Q17...');

const testIds = [2, 3, 4, 8, 9, 14, 15, 16, 17];

for (const id of testIds) {
  const q = questions.find(x => x.id === id);
  const ocr = ocrMap.get(id);
  console.log(`\n=== Q${id} current options in JSON ===`);
  q.options.forEach((opt, idx) => console.log(`  [${idx}]: ${opt}`));
  console.log(`=== Q${id} OCR raw lines ===`);
  ocr?.lines?.forEach((l, idx) => console.log(`  L${idx}: ${l}`));
}
