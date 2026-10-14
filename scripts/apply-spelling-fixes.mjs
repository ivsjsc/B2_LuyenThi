/**
 * apply-spelling-fixes.mjs — Bước 2: thực thi sửa lỗi chính tả có kiểm soát.
 *
 * An toàn:
 *  - Backup data/questions.json -> data/questions.json.bak (chỉ tạo lần đầu,
 *    giữ nguyên bản gốc nếu đã tồn tại).
 *  - Chỉ sửa chuỗi text question/options[i]/explanation qua fixText()
 *    (TYPO_MAP đã đối soát + chuẩn hóa NFC/khoảng trắng/dấu câu).
 *  - Đánh dấu quality.needsReview=true cho các câu còn nghi vấn OCR chưa đủ
 *    căn cứ đối soát (không tự sửa đoán).
 *  - Zero Business Logic Drift: sau khi fix, assertion toàn bộ id/number thứ
 *    tự, số lượng + thứ tự options, correctIndex, schema keys KHÔNG đổi.
 *  - Changelog: reports/spelling-fix-changelog.json (trước/sau từng chuỗi).
 *
 * Chạy: node scripts/apply-spelling-fixes.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fixText } from './spelling-rules.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataFile = path.join(root, 'data', 'questions.json');
const bakFile = dataFile + '.bak';
const raw = fs.readFileSync(dataFile, 'utf8');
const data = JSON.parse(raw);

// 1) Backup (idempotent — không ghi đè backup cũ)
if (!fs.existsSync(bakFile)) {
  fs.writeFileSync(bakFile, raw);
  console.log(`Backup created: ${path.relative(root, bakFile)}`);
} else {
  console.log('Backup already exists (giữ nguyên bản gốc):', path.relative(root, bakFile));
}

// 2) Áp dụng fix text + needsReview cho nghi vấn còn lại
const NEEDS_REVIEW_IDS = [17, 407, 409, 411, 423, 521]; // OCR vỡ chưa đủ căn cứ: coc tiêu/qương (17), W.21bc (407,409), "bên phía bên ph;" (411), "sông trâu" (423), "được45" (521)
const changes = [];
for (const q of data) {
  const fixField = (field, before, set) => {
    if (typeof before !== 'string') return;
    const after = fixText(before);
    if (after !== before) {
      set(after);
      changes.push({ id: q.id, field, before, after });
    }
  };
  fixField('question', q.question, (v) => (q.question = v));
  (q.options || []).forEach((o, i) => fixField(`options[${i}]`, o, (v) => (q.options[i] = v)));
  fixField('explanation', q.explanation, (v) => (q.explanation = v));

  if (NEEDS_REVIEW_IDS.includes(q.id)) {
    q.quality = q.quality || {};
    if (q.quality.needsReview !== true) {
      q.quality.needsReview = true;
      changes.push({ id: q.id, field: 'quality.needsReview', before: false, after: true });
    }
  }
}

// 3) Zero-drift verification trước khi ghi
const before = JSON.parse(fs.readFileSync(bakFile, 'utf8'));
const snapshot = (arr) =>
  arr.map((q) => ({
    id: q.id,
    number: q.number,
    correctIndex: q.correctIndex,
    nOpts: (q.options || []).length,
    keys: Object.keys(q).sort().join(','),
    optShape: (q.options || []).map((o) => typeof o).join(','),
  }));
const a = JSON.stringify(snapshot(before));
const b = JSON.stringify(snapshot(data));
if (a !== b) {
  console.error('ABORT: phát hiện drift ngoài chính tả (id/options order/correctIndex/schema).');
  process.exitCode = 2;
  throw new Error('zero-drift check failed');
}

// 4) Ghi file + changelog
fs.writeFileSync(dataFile, JSON.stringify(data, null, 2) + '\n');
fs.writeFileSync(
  path.join(root, 'reports', 'spelling-fix-changelog.json'),
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      backup: 'data/questions.json.bak',
      changedCount: changes.length,
      needsReviewFlagged: NEEDS_REVIEW_IDS,
      zeroDriftVerified: true,
      changes,
    },
    null,
    2
  ) + '\n'
);
console.log(`Applied ${changes.length} text corrections (zero-drift verified). Changelog: reports/spelling-fix-changelog.json`);
