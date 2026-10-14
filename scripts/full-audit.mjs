// Full cross-check of every question: options + correct answer.
// Sources: (1) raw OCR of source PDF incl. ® answer marker, (2) external 600 reference, (3) explanation text.
import fs from 'node:fs';

const norm = (s) => String(s || '').toLowerCase().normalize('NFC')
  .replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
const toks = (s) => norm(s).split(' ').filter((t) => t.length > 1);
const jac = (a, b) => {
  const A = new Set(toks(a)), B = new Set(toks(b));
  if (!A.size || !B.size) return 0;
  let i = 0; for (const t of A) if (B.has(t)) i++;
  return i / (A.size + B.size - i);
};
const contain = (opt, text) => { // fraction of option tokens found in text
  const t = toks(opt), T = new Set(toks(text));
  return t.length ? t.filter((x) => T.has(x)).length / t.length : 0;
};

const cur = JSON.parse(fs.readFileSync('data/questions.json', 'utf8'));
const ocr = new Map(Object.values(JSON.parse(fs.readFileSync('reports/ocr-raw-600.json', 'utf8'))).map((o) => [o.id, o]));
const ext = JSON.parse(fs.readFileSync('reports/external-minhmvp-600.json', 'utf8'))
  .map((e) => ({ id: e.id, q: e.q, options: e.opts.map((o) => o.t), ci: e.ans - 1 }));

const OPT_START = /^\s*['!‘’"“|]*\s*([O0Oo®©@ÖƠ]|C(?=\s)|GŒ)/;
const MARK = /^\s*['!‘’"“|]*\s*[®©@]/;

// Split OCR lines into option blocks (after the stem) and find the marked one.
function ocrOptions(raw) {
  const lines = raw.lines || [];
  const blocks = []; let marked = -1;
  for (const l of lines.slice(1)) {
    if (OPT_START.test(l)) { if (MARK.test(l)) marked = blocks.length; blocks.push(l.replace(OPT_START, '').trim()); }
    else if (blocks.length) blocks[blocks.length - 1] += ' ' + l;
  }
  return { blocks, marked };
}

const issues = [];
const stats = { total: cur.length, ocrAnswerAgree: 0, ocrAnswerDisagree: 0, ocrNoMarker: 0, extAgree: 0, extDisagree: 0, extNone: 0 };

for (const q of cur) {
  const row = { n: q.number, problems: [] };
  const opts = q.options || [];
  if (opts.length < 2) row.problems.push('LESS_THAN_2_OPTIONS');
  if (!(q.correctIndex >= 0 && q.correctIndex < opts.length)) row.problems.push('CORRECT_INDEX_OUT_OF_RANGE');
  if (new Set(opts.map(norm)).size !== opts.length) row.problems.push('DUPLICATE_OPTIONS');
  opts.forEach((o, i) => { if (/[ÿ�]|\b(uuổi|kmih|kmfh)\b/.test(o)) row.problems.push(`OCR_GARBAGE_OPT_${i + 1}`); });
  if (/[ÿ�]/.test(q.question)) row.problems.push('OCR_GARBAGE_QUESTION');

  // 1. OCR answer marker
  const o = ocr.get(q.number);
  let ocrCi = null;
  if (o) {
    const { blocks, marked } = ocrOptions(o);
    if (marked >= 0 && blocks.length === opts.length) {
      ocrCi = marked;
      // marker position must point at the option with best text match too (sanity)
      if (marked === q.correctIndex) stats.ocrAnswerAgree++;
      else { stats.ocrAnswerDisagree++; row.problems.push(`OCR_MARK_SAYS_${marked + 1}_DATA_SAYS_${q.correctIndex + 1}`); }
    } else stats.ocrNoMarker++;
    // options belong to question
    const full = (o.lines || []).slice(1).join(' ');
    const cov = opts.reduce((s, x) => s + contain(x, full), 0) / Math.max(opts.length, 1);
    if (cov < 0.5) row.problems.push(`OPTIONS_NOT_IN_OCR(${cov.toFixed(2)})`);
  }

  // 2. External reference (only when question AND options match strongly)
  let best = null;
  for (const e of ext) {
    const s = jac(e.q, q.question);
    if (s < 0.6 || e.options.length !== opts.length) continue;
    const os = opts.reduce((a, x, i) => a + jac(x, e.options[i]), 0) / opts.length;
    if (os < 0.6) continue;
    if (!best || s + os > best.score) best = { e, score: s + os };
  }
  if (best) {
    row.ext = best.e.id;
    if (best.e.ci === q.correctIndex) stats.extAgree++;
    else { stats.extDisagree++; row.problems.push(`EXT_SAYS_${best.e.ci + 1}_DATA_SAYS_${q.correctIndex + 1}`); }
  } else stats.extNone++;

  row.ocrCi = ocrCi; row.extCi = best ? best.e.ci : null;
  if (row.problems.length) issues.push({ ...row, question: q.question, options: opts, correctIndex: q.correctIndex, explanation: q.explanation });
}

fs.writeFileSync('reports/full-audit.json', JSON.stringify({ stats, issues }, null, 2));
console.log(stats);
const count = {};
for (const i of issues) for (const p of i.problems) { const k = p.replace(/[\d.()]+/g, '#'); count[k] = (count[k] || 0) + 1; }
console.log('questions with issues:', issues.length, count);
