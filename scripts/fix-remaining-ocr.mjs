import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const DATA_FILE = path.join(rootDir, 'data', 'questions.json');
const questions = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));

console.log(`Loaded ${questions.length} questions for OCR cleanup pass.`);

// ============================
// OCR SUBSTITUTION RULES
// ============================
// These are known OCR misreads from the source PDF
const OCR_FIXES = [
  // Character-level fixes (most common OCR errors)
  { find: /ÿ/g, replace: 'ý', label: 'ÿ→ý' },
  { find: /cẳn/g, replace: 'cần', label: 'cẳn→cần' },
  { find: /Tắt cả/g, replace: 'Tất cả', label: 'Tắt cả→Tất cả' },
  { find: /tắt cả/g, replace: 'tất cả', label: 'tắt cả→tất cả' },
  { find: /hằm/g, replace: 'hầm', label: 'hằm→hầm' },
  { find: /tốc đô(?!\s*n)/g, replace: 'tốc độ', label: 'tốc đô→tốc độ' },
  { find: /mua bản/g, replace: 'mua bán', label: 'mua bản→mua bán' },
  { find: /vượt quả/g, replace: 'vượt quá', label: 'vượt quả→vượt quá' },
  { find: /không quả/g, replace: 'không quá', label: 'không quả→không quá' },
  { find: /nêu trêt/g, replace: 'nêu trên', label: 'nêu trêt→nêu trên' },
  { find: /khuÿu/g, replace: 'khuỷu', label: 'khuÿu→khuỷu' },
  { find: /thắm quyền/g, replace: 'thẩm quyền', label: 'thắm quyền→thẩm quyền' },
  { find: /cắp phép/g, replace: 'cấp phép', label: 'cắp phép→cấp phép' },
  // Double spaces
  { find: /  +/g, replace: ' ', label: 'double-space' },
];

// Track all changes
const changeLog = [];

function applyOCRFixes(text, questionId, field) {
  let result = text;
  for (const rule of OCR_FIXES) {
    const matches = result.match(rule.find);
    if (matches) {
      result = result.replace(rule.find, rule.replace);
      changeLog.push({
        id: questionId,
        field,
        rule: rule.label,
        count: matches.length,
      });
    }
  }
  return result;
}

// ============================
// APPLY FIXES
// ============================
let questionsFixed = 0;

questions.forEach(q => {
  const beforeQ = q.question;
  const beforeOpts = [...q.options];
  const beforeExp = q.explanation || '';

  // Fix question text
  q.question = applyOCRFixes(q.question, q.id, 'question');

  // Fix options
  q.options = q.options.map((opt, i) => {
    let fixed = applyOCRFixes(opt, q.id, `option[${i}]`);
    // Trim whitespace
    fixed = fixed.trim();
    return fixed;
  });

  // Fix explanation
  if (q.explanation) {
    q.explanation = applyOCRFixes(q.explanation, q.id, 'explanation');
  }

  // Check if anything changed
  const changed = q.question !== beforeQ ||
    q.options.some((o, i) => o !== beforeOpts[i]) ||
    (q.explanation || '') !== beforeExp;

  if (changed) questionsFixed++;
});

// ============================
// POST-VALIDATION: Check for remaining OCR artifacts
// ============================
const remainingIssues = [];
const knownPatterns = [/ÿ/, /cẳn/, /Tắt cả/, /tắt cả/, /hằm/, /tốc đô(?!\s*n)/, /mua bản/, /vượt quả/, /không quả/, /nêu trêt/, /khuÿu/, /thắm quyền/, /cắp phép/];

questions.forEach(q => {
  const allText = q.question + ' ' + q.options.join(' ') + ' ' + (q.explanation || '');
  for (const pat of knownPatterns) {
    if (pat.test(allText)) {
      remainingIssues.push({ id: q.id, pattern: pat.source });
    }
  }
});

// ============================
// SAVE
// ============================
fs.writeFileSync(DATA_FILE, JSON.stringify(questions, null, 2) + '\n', 'utf8');

// ============================
// REPORT
// ============================
console.log(`\n=== OCR CLEANUP REPORT ===`);
console.log(`Questions modified: ${questionsFixed}`);
console.log(`Total individual fixes applied: ${changeLog.length}`);

// Group by rule
const byRule = {};
changeLog.forEach(c => {
  byRule[c.rule] = (byRule[c.rule] || 0) + c.count;
});
console.log(`\nFixes by type:`);
Object.entries(byRule).sort((a, b) => b[1] - a[1]).forEach(([rule, count]) => {
  console.log(`  ${rule}: ${count}`);
});

if (remainingIssues.length > 0) {
  console.log(`\n⚠️  ${remainingIssues.length} known OCR patterns still found after fix:`);
  remainingIssues.forEach(r => console.log(`  Q${r.id}: ${r.pattern}`));
} else {
  console.log(`\n✅ All known OCR patterns successfully cleaned.`);
}

// Save changelog
const reportPath = path.join(rootDir, 'reports', 'ocr-fix-changelog.json');
fs.writeFileSync(reportPath, JSON.stringify({
  timestamp: new Date().toISOString(),
  questionsFixed,
  totalFixes: changeLog.length,
  fixesByRule: byRule,
  remainingIssues,
  details: changeLog,
}, null, 2) + '\n', 'utf8');
console.log(`\nChangelog saved to: ${reportPath}`);
