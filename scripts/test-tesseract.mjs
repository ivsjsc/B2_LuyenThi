import { createWorker } from 'tesseract.js';

async function testOCR() {
  console.log('Initializing Tesseract worker for Vietnamese...');
  const worker = await createWorker('vie');
  
  const files = [
    'assets/source-questions/q001.webp',
    'assets/source-questions/q002.webp',
    'assets/source-questions/q003.webp',
    'assets/source-questions/q013.webp'
  ];

  for (const f of files) {
    console.log(`\n=== OCR for ${f} ===`);
    const ret = await worker.recognize(f);
    console.log(ret.data.text.trim());
  }

  await worker.terminate();
}

testOCR().catch(console.error);
