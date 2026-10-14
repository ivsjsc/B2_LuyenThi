import fs from 'node:fs';

const localQuestions = JSON.parse(fs.readFileSync('data/questions.json', 'utf8'));
const extQuestions = JSON.parse(fs.readFileSync('reports/external-minhmvp-600.json', 'utf8'));
const extMap = new Map(extQuestions.map(q => [q.id, q]));

console.log('Running deep audit comparing local questions with external reference...');

const answerMismatches = [];
const optionCountMismatches = [];
const truncatedOptions = [];
const typoOptions = [];
const typoQuestions = [];
const typoExplanations = [];
const missingExplanations = [];

const CRITICAL_IDS = new Set([
  19, 20, 21, 22, 23, 24, 25, 26, 27, 28,
  30, 32, 34, 35, 47, 48, 52, 53, 55, 58,
  63, 64, 65, 66, 67, 68, 70, 71, 72, 73, 74,
  85, 86, 87, 88, 89, 90, 91, 92, 93,
  97, 98, 102, 117, 163, 165, 167,
  197, 198, 206, 215, 226, 234,
  245, 246, 252, 253, 254, 255, 260
]);

for (const q of localQuestions) {
  const ext = extMap.get(q.id);

  // 1. Check explanation
  if (!q.explanation || !q.explanation.trim()) {
    missingExplanations.push(q.id);
  } else {
    if (/\b(cắm|bể rộng|hằm|chiễu|phẳn|đi đực|tắn)\b/i.test(q.explanation)) {
      typoExplanations.push({ id: q.id, text: q.explanation });
    }
  }

  // 2. Check question typos
  if (/\b(cắm|bể rộng|hằm|chiễu|phản|tắn|Biền|Biên|tắt cả)\b/i.test(q.question)) {
    typoQuestions.push({ id: q.id, text: q.question });
  }

  // 3. Check option truncation and typos
  q.options.forEach((opt, idx) => {
    const trimmed = opt.trim();
    if (!/[.?!'"]$/.test(trimmed) && !/biển\s+\d+$/i.test(trimmed) && !/vạch\s+\d+$/i.test(trimmed)) {
      truncatedOptions.push({ id: q.id, optIndex: idx, text: trimmed });
    }
    if (/\b(cắm|bể rộng|hằm|chiễu|phản|phẳn|tắn|cản thiết|tắt cả|bến phả|vẻ chiễu)\b/i.test(opt)) {
      typoOptions.push({ id: q.id, optIndex: idx, text: trimmed });
    }
  });

  if (ext) {
    // 4. Compare option counts
    if (q.options.length !== ext.opts.length) {
      optionCountMismatches.push({
        id: q.id,
        localCount: q.options.length,
        extCount: ext.opts.length,
        localOpts: q.options,
        extOpts: ext.opts.map(o => o.t)
      });
    }

    // 5. Compare correct answer
    // Ext ans is 1-based (1, 2, 3...) while local is 0-based
    const extCorrectIndex = ext.ans - 1;
    if (q.correctIndex !== extCorrectIndex) {
      answerMismatches.push({
        id: q.id,
        localCorrectIndex: q.correctIndex,
        extCorrectIndex: extCorrectIndex,
        localOption: q.options[q.correctIndex],
        extOption: ext.opts[extCorrectIndex]?.t
      });
    }
  }
}

console.log('--- AUDIT FINDINGS ---');
console.log(`Answer mismatches vs external: ${answerMismatches.length}`);
if (answerMismatches.length > 0) {
  console.log('Answer mismatches:', JSON.stringify(answerMismatches, null, 2));
}

console.log(`Option count mismatches: ${optionCountMismatches.length}`);
if (optionCountMismatches.length > 0) {
  console.log('Sample option count mismatches:', JSON.stringify(optionCountMismatches.slice(0, 5), null, 2));
}

console.log(`Truncated options: ${truncatedOptions.length}`);
console.log(`Typo options: ${typoOptions.length}`);
console.log(`Typo questions: ${typoQuestions.length}`);
console.log(`Typo explanations: ${typoExplanations.length}`);
console.log(`Missing explanations: ${missingExplanations.length}`);

fs.writeFileSync('reports/audit-deep-findings.json', JSON.stringify({
  answerMismatches,
  optionCountMismatches,
  truncatedOptions,
  typoOptions,
  typoQuestions,
  typoExplanations,
  missingExplanations,
  criticalCount: CRITICAL_IDS.size
}, null, 2), 'utf8');

console.log('Deep audit findings saved to reports/audit-deep-findings.json');
