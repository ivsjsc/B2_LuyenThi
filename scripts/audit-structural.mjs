import fs from 'node:fs';

const ocrData = JSON.parse(fs.readFileSync('reports/ocr-raw-600.json', 'utf8'));
const ocrMap = new Map(ocrData.map(d => [d.id, d]));
const questions = JSON.parse(fs.readFileSync('data/questions.json', 'utf8'));

console.log('Analyzing options discrepancies across all 600 questions...');

const report = [];

for (const q of questions) {
  const ocr = ocrMap.get(q.id);
  const ocrLines = ocr?.lines || [];

  // Filter ocrLines to lines starting with radio symbol or marked
  // We can see how many options the OCR actually found
  const issues = [];

  // 1. Check explanation leak into options
  q.options.forEach((opt, idx) => {
    if (q.explanation && opt.length > 20 && q.explanation.includes(opt.slice(0, 30))) {
      issues.push(`Opt ${idx} leaked from explanation: "${opt.slice(0, 40)}..."`);
    }
  });

  // 2. Check truncated option (doesn't end with terminal punctuation)
  q.options.forEach((opt, idx) => {
    const trimmed = opt.trim();
    if (!/[.?!'\"”)]$/.test(trimmed) && !/biển\s+\d+$/i.test(trimmed) && !/vạch\s+\d+$/i.test(trimmed)) {
      issues.push(`Opt ${idx} truncated (ends with "${trimmed.slice(-15)}")`);
    }
  });

  // 3. Check lowercase starting option (likely split line)
  const STRICT_LOWER = /^[a-zàáạảãèéẹẻẽìíịỉĩòóọỏõùúụủũỳýỵỷỹđ]/;
  q.options.forEach((opt, idx) => {
    if (STRICT_LOWER.test(opt.trim())) {
      issues.push(`Opt ${idx} starts with lowercase: "${opt.slice(0, 30)}..."`);
    }
  });

  if (issues.length > 0) {
    report.push({
      id: q.id,
      question: q.question.slice(0, 60),
      optionCount: q.options.length,
      correctIndex: q.correctIndex,
      issues
    });
  }
}

console.log(`Total questions with identified structural/text issues: ${report.length}`);
fs.writeFileSync('reports/audit-structural-issues.json', JSON.stringify(report, null, 2), 'utf8');
console.log('Saved to reports/audit-structural-issues.json');
