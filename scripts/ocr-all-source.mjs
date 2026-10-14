import fs from 'node:fs';
import path from 'node:path';
import { createWorker } from 'tesseract.js';

async function ocrAll() {
  console.log('Starting full 600-question OCR extraction...');
  const worker = await createWorker('vie');

  const ocrResults = [];
  const startTime = Date.now();

  for (let id = 1; id <= 600; id++) {
    const file = `assets/source-questions/q${String(id).padStart(3, '0')}.webp`;
    if (!fs.existsSync(file)) {
      ocrResults.push({ id, error: 'File not found' });
      continue;
    }

    try {
      const ret = await worker.recognize(file);
      const text = ret.data.text.trim();
      const lines = text.split('\n').map(l => l.trim()).filter(Boolean);

      ocrResults.push({
        id,
        rawText: text,
        lines
      });
    } catch (err) {
      ocrResults.push({ id, error: err.message });
    }

    if (id % 50 === 0) {
      const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
      console.log(`Processed ${id}/600 questions (${elapsed}s elapsed)...`);
    }
  }

  await worker.terminate();

  fs.writeFileSync('reports/ocr-raw-600.json', JSON.stringify(ocrResults, null, 2), 'utf8');
  const totalTime = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(`Completed full OCR on 600 questions in ${totalTime}s! Saved to reports/ocr-raw-600.json`);
}

ocrAll().catch(console.error);
