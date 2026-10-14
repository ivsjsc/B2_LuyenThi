/**
 * audit-sign-count.mjs — Wave-1 regression audit for multi-sign questions.
 *
 * Detects production visuals (assets/question-images/qNNN.webp) that likely
 * lost one of the "Biển 1 / Biển 2 / ... / Vạch N" sign clusters due to bad
 * auto-cropping (the #366 / #409 failure class).
 *
 * Method (evidence-based, no answer changes):
 *  1. Select questions whose OPTIONS reference >= 2 distinct numbered signs
 *     ("Biển 1", "Biển 2", ... or "Vạch 1", ...) AND which have a visual.
 *  2. Count horizontal content clusters (signs) in the production visual using
 *     row-band + column-cluster analysis (same detector family as crop-visuals).
 *  3. Compare against the number of signs referenced in text, and against the
 *     sign-cluster count measurable in the source crop (assets/source-questions).
 *  4. Flag: cluster count < referenced sign count, collapsed/degenerate images,
 *     or visual byte-identical to another question's visual (wrong-file class).
 *
 * Output: reports/sign-count-audit.json + console summary. Exit 1 on findings.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(fs.readFileSync(path.join(root, 'data', 'questions.json'), 'utf8'));

const readRgba = (file) => {
  const info = execFileSync('magick', ['identify', '-format', '%w %h', file]).toString().trim().split(' ');
  const w = +info[0], h = +info[1];
  const buf = execFileSync('magick', [file, '-depth', '8', 'rgba:-'], { maxBuffer: 40 * 1024 * 1024 });
  return { w, h, buf };
};

/** Largest horizontal cluster count among content bands (sign rows). */
function detectSignClusters(file, minClusterWidth = 40) {
  const { w, h, buf } = readRgba(file);
  if (w < 20 || h < 20) return { w, h, clusters: 0, degenerate: true };
  const dark = (x, y) => {
    const i = (y * w + x) * 4;
    return buf[i] < 235 || buf[i + 1] < 235 || buf[i + 2] < 235;
  };
  const bands = [];
  let start = -1;
  for (let y = 0; y < h; y++) {
    let c = 0;
    for (let x = 0; x < w; x++) if (dark(x, y)) c++;
    if (c > 4 && start === -1) start = y;
    if (c <= 4 && start !== -1) { if (y - start > 8) bands.push([start, y - 1]); start = -1; }
  }
  if (start !== -1 && h - start > 8) bands.push([start, h - 1]);

  let best = 0;
  for (const [y0, y1] of bands) {
    const colHas = new Array(w).fill(false);
    for (let x = 0; x < w; x++) {
      for (let y = y0; y <= y1; y++) if (dark(x, y)) { colHas[x] = true; break; }
    }
    let n = 0, cs = -1, gap = 0;
    for (let x = 0; x < w; x++) {
      if (colHas[x]) { if (cs === -1) cs = x; gap = 0; }
      else if (cs !== -1 && ++gap > 12) { if (x - gap >= cs + minClusterWidth) n++; cs = -1; }
    }
    if (cs !== -1) n++;
    best = Math.max(best, n);
  }
  return { w, h, clusters: best, degenerate: false };
}

function referencedSigns(options) {
  const nums = new Set();
  for (const opt of options) {
    const m = String(opt).matchAll(/(?:Biển|Vạch)\s*(\d+)/gi);
    for (const x of m) nums.add(Number(x[1]));
  }
  return [...nums].sort((a, b) => a - b);
}

const sha256 = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');

const findings = [];
const hashOwner = new Map();
const checked = [];

for (const q of data) {
  const signs = referencedSigns(q.options || []);
  if (signs.length < 2 || !q.visual) continue;

  const visualAbs = path.join(root, q.visual);
  if (!fs.existsSync(visualAbs)) {
    findings.push({ id: q.id, type: 'MISSING_VISUAL', detail: q.visual });
    continue;
  }

  const v = detectSignClusters(visualAbs);
  const expected = signs.length;
  const record = { id: q.id, expectedSigns: expected, visualSize: `${v.w}x${v.h}`, visualClusters: v.clusters, question: q.question.slice(0, 80) };

  if (v.degenerate) {
    findings.push({ ...record, type: 'DEGENERATE_IMAGE', detail: 'visual collapsed (too small to contain signs)' });
  } else if (v.clusters < expected) {
    // Cross-check the source crop to distinguish "crop lost signs" from
    // "question legitimately shows fewer signs than referenced".
    const srcAbs = q.sourceQuestionImage ? path.join(root, q.sourceQuestionImage) : null;
    let sourceClusters = null;
    if (srcAbs && fs.existsSync(srcAbs)) {
      const s = detectSignClusters(srcAbs);
      sourceClusters = s.clusters;
      record.sourceClusters = sourceClusters;
    }
    findings.push({
      ...record,
      type: 'SIGN_COUNT_MISMATCH',
      detail: `visual shows ${v.clusters} cluster(s) but options reference ${expected} signs` +
        (sourceClusters !== null ? `; source crop shows ${sourceClusters}` : '; source crop unavailable')
    });
  }

  // Wrong-file class: identical bytes reused across different questions
  const h = sha256(visualAbs);
  if (hashOwner.has(h)) {
    findings.push({ ...record, type: 'DUPLICATE_VISUAL', detail: `byte-identical to visual of Q${hashOwner.get(h)}` });
  } else {
    hashOwner.set(h, q.id);
  }

  checked.push(record);
}

const out = {
  generatedAt: new Date().toISOString(),
  method: 'row-band + column-cluster sign counting on production visuals of multi-sign questions',
  multiSignQuestionsChecked: checked.length,
  findingsCount: findings.length,
  findings,
  all: checked
};
fs.mkdirSync(path.join(root, 'reports'), { recursive: true });
fs.writeFileSync(path.join(root, 'reports', 'sign-count-audit.json'), JSON.stringify(out, null, 2) + '\n');

console.log(`Checked ${checked.length} multi-sign questions. Findings: ${findings.length}`);
for (const f of findings) console.log(`  [${f.type}] Q${f.id}: ${f.detail}`);
process.exitCode = findings.length > 0 ? 1 : 0;
