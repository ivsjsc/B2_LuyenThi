/**
 * Audit chuyên sâu theo yêu cầu Nhiệm vụ 1 (2026-10-15):
 *  - Schema: 600 records, index liên tục 1..600, không trùng id/number, đủ trường bắt buộc
 *  - Visual: kiểm tra thư mục thực tế (assets/question-images/) + định dạng .webp + file tồn tại
 *  - Điểm liệt: kiểm tra flag isCritical trong data so với danh mục 60 câu chính thức
 *  - correctIndex: 0 <= idx < options.length; đáp án rỗng / trùng lặp
 * Nguyên tắc: chỉ báo cáo trên dữ liệu thực tế, không suy đoán.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const DATA_FILE = path.join(rootDir, 'data', 'questions.json');

// Danh mục 60 câu điểm liệt đang được khai báo trong 2 script build (đối chiếu thực tế repo)
const CRITICAL_60 = new Set([
  19, 20, 21, 22, 23, 24, 25, 26, 27, 28,
  30, 32, 34, 35, 47, 48, 52, 53, 55, 58,
  63, 64, 65, 66, 67, 68, 70, 71, 72, 73, 74,
  85, 86, 87, 88, 89, 90, 91, 92, 93,
  97, 98, 102, 117, 163, 165, 167,
  197, 198, 206, 215, 226, 234,
  245, 246, 252, 253, 254, 255, 260,
]);

const REQUIRED_FIELDS = ['id', 'number', 'question', 'options', 'correctIndex', 'group'];

const questions = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
const findings = [];
const add = (sev, qid, code, detail) => findings.push({ sev, qid, code, detail });

// ---------- 1. SCHEMA ----------
if (questions.length !== 600) add('P0', '-', 'COUNT', `Tổng records = ${questions.length}, yêu cầu 600`);

const seen = new Map(); // id -> first index
let indexBroken = 0, dupCount = 0, missingFieldCount = 0, optLenBad = 0;
questions.forEach((q, idx) => {
  const expected = idx + 1;
  if (q.id !== expected) { add('P0', q.id ?? expected, 'IDX_BREAK', `At array position ${expected}, id = ${q.id}`); indexBroken++; }
  if (seen.has(q.id)) { add('P0', q.id, 'DUP_ID', `Trùng id với vị trí ${seen.get(q.id) + 1}`); dupCount++; }
  else seen.set(q.id, idx);

  for (const f of REQUIRED_FIELDS) {
    if (q[f] === undefined || q[f] === null && f !== 'options') {
      add('P0', q.id, 'MISSING_FIELD', `Thiếu trường bắt buộc "${f}"`); missingFieldCount++;
    }
  }
  if (q.number !== q.id) add('P0', q.id, 'NUM_MISMATCH', `number=${q.number} != id=${q.id}`);

  // options: mảng 2..4 phần tử
  if (!Array.isArray(q.options) || q.options.length < 2 || q.options.length > 4) {
    add('P0', q.id, 'OPT_LEN', `options.length = ${Array.isArray(q.options) ? q.options.length : 'not-array'}`); optLenBad++;
  }
});

// ---------- 2. correctIndex + rỗng + trùng lặp đáp án ----------
let ciBad = 0, emptyOpt = 0, dupOpt = 0;
questions.forEach(q => {
  const n = Array.isArray(q.options) ? q.options.length : 0;
  if (typeof q.correctIndex !== 'number' || !Number.isInteger(q.correctIndex) || q.correctIndex < 0 || q.correctIndex >= n) {
    add('P0', q.id, 'CORRECT_INDEX', `correctIndex=${q.correctIndex} ngoài khoảng [0, ${n - 1}]`); ciBad++;
  }
  if (!Array.isArray(q.options)) return;
  const norm = q.options.map(o => (o || '').trim().toLowerCase());
  q.options.forEach((o, i) => {
    if (!o || !String(o).trim()) { add('P0', q.id, 'EMPTY_OPT', `Đáp án rỗng tại vị trí ${i}`); emptyOpt++; }
  });
  const dupSet = new Set();
  norm.forEach((o, i) => { if (o && dupSet.has(o)) { add('P0', q.id, 'DUP_OPT', `Đáp án trùng lặp: "${q.options[i].slice(0, 50)}"`); dupOpt++; } dupSet.add(o); });
});

// ---------- 3. Visual / image ----------
const dirTally = {};
let visualCount = 0, notWebp = 0, missingFile = 0, wrongDirImages = 0;
questions.forEach(q => {
  const v = q.visual;
  if (v === null || v === undefined) {
    if (q.requiresVisual) add('P0', q.id, 'VIS_NULL', 'requiresVisual=true nhưng visual=null');
    return;
  }
  visualCount++;
  const m = v.match(/^(assets)\/([^/]+)\//);
  const dir = m ? `assets/${m[2]}/` : '(khac)';
  dirTally[dir] = (dirTally[dir] || 0) + 1;
  if (!/\.webp$/i.test(v)) { add('P1', q.id, 'VIS_EXT', `Không phải .webp: ${v}`); notWebp++; }
  if (!/^assets\/question-images\//.test(v)) wrongDirImages++; // thư mục visual thực tế của production
  if (!fs.existsSync(path.join(rootDir, v))) { add('P0', q.id, 'VIS_FILE', `File không tồn tại: ${v}`); missingFile++; }
  if (q.requiresVisual === false) add('P2', q.id, 'VIS_FLAG', 'visual có nhưng requiresVisual=false');
});

// ---------- 4. Câu điểm liệt ----------
let hasCriticalField = 0;
const flagged = [];
questions.forEach(q => {
  if (q.isCritical !== undefined || q.paralysis !== undefined || q.critical !== undefined) {
    hasCriticalField++;
    if (q.isCritical === true) flagged.push(q.id);
  }
});
if (hasCriticalField === 0) {
  add('P0', 'ALL', 'NO_CRITICAL_FLAG', `Toàn bộ ${questions.length} records KHÔNG có trường isCritical/paralysis. Danh mục 60 câu điểm liệt chỉ tồn tại trong scripts (build-standardized-dataset.mjs, apply-full-audit-fixes.mjs)`);
} else {
  const flagSet = new Set(flagged);
  const missing = [...CRITICAL_60].filter(id => !flagSet.has(id));
  const extra = flagged.filter(id => !CRITICAL_60.has(id));
  if (missing.length) add('P0', missing.join(','), 'CRIT_MISSING', `Thiếu flag trong ${missing.length}/60 câu điểm liệt`);
  if (extra.length) add('P0', extra.join(','), 'CRIT_EXTRA', `Cờ hóa không thuộc danh mục 60 câu (${extra.length})`);
}

// ---------- Báo cáo ----------
console.log('===== AUDIT NHIỆM VỤ 1 — data/questions.json =====');
console.log(`Records: ${questions.length}`);
console.log('--- Thống kê vi phạm ---');
console.log(`IDX_BREAK=${indexBroken} DUP_ID=${dupCount} MISSING_FIELD=${missingFieldCount} NUM_MISMATCH (đã gộp trên)`);
console.log(`OPT_LEN=${optLenBad} CORRECT_INDEX=${ciBad} EMPTY_OPT=${emptyOpt} DUP_OPT=${dupOpt}`);
console.log(`Visual: total=${visualCount}, notWebp=${notWebp}, missingFile=${missingFile}`);
console.log('Thư mục chứa visual (thực tế):', JSON.stringify(dirTally));
console.log(`Số visual KHÔNG nằm trong assets/question-images/ (thư mục thật): ${wrongDirImages}/${visualCount}`);
console.log(`Trường isCritical/paralysis tồn tại ở ${hasCriticalField}/${questions.length} records. Cờ đang bật: ${flagged.length} (danh mục chính thức: 60)`);
console.log('--- Chi tiết findings (P0/P1) ---');
const sevCount = { P0: 0, P1: 0, P2: 0 };
findings.forEach(f => sevCount[f.sev]++);
findings.filter(f => f.sev !== 'P2' || true).slice(0, 80).forEach(f => {
  console.log(`[${f.sev}] Q${f.qid} ${f.code}: ${f.detail}`);
});
console.log(`\nTỔNG: P0=${sevCount.P0}, P1=${sevCount.P1}, P2=${sevCount.P2}`);
