// Audit + repair: options that don't belong to their question.
// Ground truth = raw OCR of the source PDF (reports/ocr-raw-600.json).
// Candidate option sets: current, baseline, external reference (MinhMVP). The
// candidate whose options best cover the OCR option text wins.
import fs from 'node:fs';

const APPLY = process.argv.includes('--apply');
const norm = (s) => String(s || '').toLowerCase().normalize('NFC')
  .replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
const toks = (s) => norm(s).split(' ').filter((t) => t.length > 1);
const set = (s) => new Set(toks(s));
const jac = (a, b) => {
  const A = set(a), B = set(b);
  if (!A.size || !B.size) return 0;
  let i = 0; for (const t of A) if (B.has(t)) i++;
  return i / (A.size + B.size - i);
};

// OCR option lines = everything after the question stem
function ocrOptionText(raw, question) {
  const lines = raw.lines || String(raw.rawText || '').split('\n');
  const qTok = set(question);
  const out = [];
  let inStem = true;
  for (const l of lines.slice(1)) {
    if (inStem) {
      const lt = toks(l);
      const overlap = lt.filter((t) => qTok.has(t)).length / Math.max(lt.length, 1);
      if (overlap > 0.7 && !/^\W*[O0®©]/.test(l)) continue;
      inStem = false;
    }
    out.push(l);
  }
  return out;
}

// how well an option set is supported by OCR text (each option -> fraction of its tokens in OCR)
function coverage(options, ocrLines) {
  if (!options?.length || !ocrLines.length) return 0;
  const O = set(ocrLines.join(' '));
  const per = options.map((o) => {
    const t = toks(o);
    if (!t.length) return 0;
    return t.filter((x) => O.has(x)).length / t.length;
  });
  // also penalise if OCR has much more text than the options cover
  const optTok = set(options.join(' '));
  const back = [...O].filter((x) => optTok.has(x)).length / Math.max(O.size, 1);
  return (per.reduce((a, b) => a + b, 0) / per.length) * 0.7 + back * 0.3;
}

const cur = JSON.parse(fs.readFileSync('data/questions.json', 'utf8'));
const baseRaw = JSON.parse(fs.readFileSync('backup_baseline/questions.baseline.json', 'utf8'));
const base = new Map((baseRaw.questions || baseRaw).map((q) => [q.number, q]));
const ocrRaw = JSON.parse(fs.readFileSync('reports/ocr-raw-600.json', 'utf8'));
const ocr = new Map(Object.values(ocrRaw).map((o) => [o.id, o]));
const ext = JSON.parse(fs.readFileSync('reports/external-minhmvp-600.json', 'utf8'))
  .map((e) => ({ q: e.q, options: e.opts.map((o) => o.t), correctIndex: e.ans - 1, id: e.id }));

const report = [];
let fixed = 0;
for (const q of cur) {
  const o = ocr.get(q.number);
  if (!o) { report.push({ n: q.number, status: 'NO_OCR' }); continue; }
  const lines = ocrOptionText(o, q.question);
  const curCov = coverage(q.options, lines);

  const cands = [];
  const b = base.get(q.number);
  if (b?.options?.length) cands.push({ src: 'baseline', options: b.options, correctIndex: b.correctIndex });
  for (const e of ext) {
    if (jac(e.q, q.question) >= 0.45) cands.push({ src: `ext#${e.id}`, options: e.options, correctIndex: e.correctIndex });
  }
  for (const c of cands) c.cov = coverage(c.options, lines);
  cands.sort((a, b2) => b2.cov - a.cov);
  const best = cands[0];

  const row = { n: q.number, curCov: +curCov.toFixed(2), best: best?.src, bestCov: best ? +best.cov.toFixed(2) : null };
  const better = best && best.cov >= 0.6 && best.cov > curCov + 0.15;
  if (!better && curCov >= 0.6) row.status = 'OK';
  else if (better) {
    // answer: OCR ® marker -> map marked line to closest candidate option
    let ci = best.src === 'baseline' && best.options.length === q.options.length ? q.correctIndex : best.correctIndex;
    const marked = lines.find((l) => /^\W{0,3}[®©]/.test(l));
    if (marked) {
      const sims = best.options.map((op) => jac(op, marked.replace(/^\W*[®©]/, '')));
      const mi = sims.indexOf(Math.max(...sims));
      if (sims[mi] >= 0.3) ci = mi;
    }
    row.status = 'FIXED';
    row.from = q.options; row.to = best.options; row.correctIndex = ci;
    if (APPLY) {
      q.options = best.options.slice();
      q.correctIndex = ci;
      q.quality = { ...(q.quality || {}), optionsRepairedFrom: best.src };
    }
    fixed++;
  } else {
    row.status = 'NEEDS_MANUAL';
    row.ocr = lines;
    row.current = q.options;
  }
  report.push(row);
}

const by = (s) => report.filter((r) => r.status === s);
console.log('OK', by('OK').length, 'FIXED', by('FIXED').length, 'NEEDS_MANUAL', by('NEEDS_MANUAL').length, 'NO_OCR', by('NO_OCR').length);
console.log('manual:', by('NEEDS_MANUAL').map((r) => r.n).join(','));
fs.writeFileSync('reports/option-mismatch.json', JSON.stringify(report, null, 2));
if (APPLY) fs.writeFileSync('data/questions.json', JSON.stringify(cur, null, 2));
