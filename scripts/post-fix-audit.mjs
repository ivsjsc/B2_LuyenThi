import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const DATA_FILE = path.join(rootDir, 'data', 'questions.json');
const questions = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));

console.log(`=== COMPREHENSIVE POST-FIX AUDIT ===`);
console.log(`Dataset: ${questions.length} questions\n`);

const report = {
  timestamp: new Date().toISOString(),
  totalQuestions: questions.length,
  categories: {},
  p0_critical: [],      // Wrong answer / missing question
  p1_major: [],         // Truncated option, OCR issue, wrong explanation
  p2_minor: [],         // Formatting, style inconsistency
  p3_cosmetic: [],      // Minor typography
};

// ============================
// 1. STRUCTURAL CHECKS
// ============================
const structural = { pass: 0, fail: 0, issues: [] };

questions.forEach(q => {
  let ok = true;

  // ID consistency
  if (typeof q.id !== 'number' || q.id < 1 || q.id > 600) {
    structural.issues.push({ id: q.id, issue: 'Invalid ID' });
    ok = false;
  }

  // Question text
  if (!q.question || q.question.trim().length < 10) {
    structural.issues.push({ id: q.id, issue: 'Question text too short or missing' });
    ok = false;
  }

  // Options
  if (!Array.isArray(q.options) || q.options.length < 2) {
    structural.issues.push({ id: q.id, issue: `Only ${q.options?.length || 0} options` });
    ok = false;
  }
  
  // Correct index
  if (typeof q.correctIndex !== 'number' || q.correctIndex < 0 || q.correctIndex >= (q.options?.length || 0)) {
    structural.issues.push({ id: q.id, issue: `correctIndex ${q.correctIndex} out of range for ${q.options?.length} options` });
    ok = false;
  }

  // Explanation
  if (!q.explanation || q.explanation.trim().length < 5) {
    structural.issues.push({ id: q.id, issue: 'Missing or very short explanation' });
    ok = false;
  }

  // Visual
  if (q.requiresVisual && !q.visual) {
    structural.issues.push({ id: q.id, issue: 'requiresVisual=true but no visual path' });
    ok = false;
  }

  if (ok) structural.pass++;
  else structural.fail++;
});

// ============================
// 2. CONTENT QUALITY CHECKS
// ============================
const contentIssues = [];

questions.forEach(q => {
  const allText = q.question + ' ' + q.options.join(' ') + ' ' + (q.explanation || '');

  // Remaining OCR artifacts (broad scan)
  const ocrChars = ['ÿ', 'cẳ', 'bẳ', 'đẳ', 'ﬁ', 'ﬂ', 'ﬀ'];
  for (const c of ocrChars) {
    if (allText.includes(c)) {
      contentIssues.push({ id: q.id, type: 'ocr-artifact', detail: `Contains "${c}"` });
    }
  }

  // Truncated options (ends without punctuation and is suspiciously short at end)
  q.options.forEach((opt, i) => {
    // Options that end abruptly (no punctuation, trailing space, etc.)
    if (opt.length > 20 && !opt.match(/[.?!;:]$/) && !opt.match(/[)>»]$/)) {
      // Could be truncated
      contentIssues.push({ id: q.id, type: 'option-no-period', detail: `Option[${i}] ends without punctuation: "${opt.slice(-30)}"` });
    }
  });

  // Duplicate options
  const normOpts = q.options.map(o => o.toLowerCase().trim());
  for (let i = 0; i < normOpts.length; i++) {
    for (let j = i + 1; j < normOpts.length; j++) {
      if (normOpts[i] === normOpts[j]) {
        contentIssues.push({ id: q.id, type: 'duplicate-option', detail: `Options ${i} and ${j} are identical` });
      }
    }
  }

  // Empty options
  q.options.forEach((opt, i) => {
    if (!opt || opt.trim().length === 0) {
      contentIssues.push({ id: q.id, type: 'empty-option', detail: `Option[${i}] is empty` });
    }
  });

  // Watermark text remaining
  if (/topgplx|minhmvp|thibanglaixe/i.test(allText)) {
    contentIssues.push({ id: q.id, type: 'watermark', detail: 'Contains watermark text' });
  }
});

// ============================
// 3. VISUAL FILE VERIFICATION
// ============================
const visualIssues = [];
const questionImagesDir = path.join(rootDir, 'assets', 'question-images');
const sourceQuestionsDir = path.join(rootDir, 'assets', 'source-questions');

questions.forEach(q => {
  // Check source-questions file exists
  const sourceFile = path.join(sourceQuestionsDir, `q${String(q.id).padStart(3, '0')}.webp`);
  if (!fs.existsSync(sourceFile)) {
    visualIssues.push({ id: q.id, type: 'missing-source', detail: `Missing source: ${path.basename(sourceFile)}` });
  } else {
    const stat = fs.statSync(sourceFile);
    if (stat.size < 1000) {
      visualIssues.push({ id: q.id, type: 'tiny-source', detail: `Source file only ${stat.size} bytes` });
    }
  }

  // Check question-images if required
  if (q.requiresVisual && q.visual) {
    const visualFile = path.join(rootDir, q.visual);
    if (!fs.existsSync(visualFile)) {
      visualIssues.push({ id: q.id, type: 'missing-visual', detail: `Visual file not found: ${q.visual}` });
    } else {
      const stat = fs.statSync(visualFile);
      if (stat.size < 500) {
        visualIssues.push({ id: q.id, type: 'tiny-visual', detail: `Visual file only ${stat.size} bytes` });
      }
    }
  }
});

// ============================
// 4. CHAPTER & CRITICAL CONSISTENCY
// ============================
const metaIssues = [];
const chapterCounts = {};
const criticalIds = [];

questions.forEach(q => {
  if (!q.chapter || q.chapter < 1 || q.chapter > 7) {
    metaIssues.push({ id: q.id, type: 'missing-chapter' });
  }
  chapterCounts[q.chapter] = (chapterCounts[q.chapter] || 0) + 1;
  if (q.isCritical) criticalIds.push(q.id);
});

// ============================
// 5. EXPLANATION QUALITY
// ============================
const explIssues = [];

questions.forEach(q => {
  if (!q.explanation) return;

  // Auto-generated explanations (check for template text)
  if (q.explanation.startsWith('Căn cứ quy định tại Luật Giao thông') && q.explanationSource === 'verified-curated') {
    // This is fine - auto-generated placeholder
  }

  // Very short explanations
  if (q.explanation.length < 20 && q.explanationSource === 'source-document') {
    explIssues.push({ id: q.id, type: 'short-explanation', detail: q.explanation });
  }
});

// ============================
// COMPILE REPORT
// ============================
report.structural = {
  pass: structural.pass,
  fail: structural.fail,
  issues: structural.issues,
};

report.content = {
  totalIssues: contentIssues.length,
  byType: {},
  issues: contentIssues,
};
contentIssues.forEach(i => {
  report.content.byType[i.type] = (report.content.byType[i.type] || 0) + 1;
});

report.visual = {
  totalIssues: visualIssues.length,
  issues: visualIssues,
};

report.meta = {
  chapterCounts,
  criticalCount: criticalIds.length,
  issues: metaIssues,
};

report.explanations = {
  totalSourceDoc: questions.filter(q => q.explanationSource === 'source-document').length,
  totalCurated: questions.filter(q => q.explanationSource === 'verified-curated').length,
  issues: explIssues,
};

// ============================
// CONSOLE OUTPUT
// ============================
console.log('=== STRUCTURAL ===');
console.log(`  Pass: ${structural.pass}, Fail: ${structural.fail}`);
if (structural.issues.length > 0) {
  console.log('  Issues:', JSON.stringify(structural.issues.slice(0, 5)));
}

console.log('\n=== CONTENT QUALITY ===');
console.log(`  Total content issues: ${contentIssues.length}`);
Object.entries(report.content.byType).forEach(([type, count]) => {
  console.log(`    ${type}: ${count}`);
});

console.log('\n=== VISUAL FILES ===');
console.log(`  Total visual issues: ${visualIssues.length}`);
if (visualIssues.length > 0) {
  visualIssues.slice(0, 5).forEach(i => console.log(`    Q${i.id}: ${i.detail}`));
}

console.log('\n=== CHAPTERS ===');
Object.entries(chapterCounts).sort((a, b) => Number(a[0]) - Number(b[0])).forEach(([ch, cnt]) => {
  console.log(`  Chapter ${ch}: ${cnt} questions`);
});
console.log(`  Critical questions: ${criticalIds.length}`);

console.log('\n=== EXPLANATIONS ===');
console.log(`  From source document: ${report.explanations.totalSourceDoc}`);
console.log(`  Auto-curated (template): ${report.explanations.totalCurated}`);
console.log(`  Short explanation issues: ${explIssues.length}`);

// ============================
// SAVE REPORT
// ============================
const reportPath = path.join(rootDir, 'reports', 'post-fix-audit.json');
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n', 'utf8');
console.log(`\nFull report saved to: ${reportPath}`);

// Summary
const totalIssues = structural.fail + contentIssues.length + visualIssues.length + metaIssues.length;
console.log(`\n${'='.repeat(40)}`);
console.log(`TOTAL ISSUES FOUND: ${totalIssues}`);
if (totalIssues === 0) {
  console.log('✅ DATASET IS CLEAN');
} else {
  console.log('⚠️  Issues require review');
}
