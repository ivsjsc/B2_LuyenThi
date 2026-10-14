/**
 * Nạp cờ "điểm liệt" (isCritical) vào data/questions.json.
 *
 * Nguồn sự thật: danh mục 60 câu điểm liệt đã được xác minh (CRITICAL_60) - trùng
 * khớp tuyệt đối với danh mục đang dùng trong scripts/audit-task1-integrity.mjs,
 * scripts/build-standardized-dataset.mjs và scripts/apply-full-audit-fixes.mjs.
 *
 * Hành vi:
 *  - Ghi `isCritical: true` cho đúng 60 câu thuộc danh mục.
 *  - Ghi `isCritical: false` cho 540 câu còn lại (schema đồng nhất cho mọi record).
 *  - KHÔNG sửa đổi bất kỳ trường nào khác (id/number/question/options/correctIndex/
 *    explanation/visual/source/quality/sourceQuestionImage/group/requiresVisual/visualType).
 *  - Idempotent: chạy nhiều lần cho ra byte giống hệt nhau.
 *  - Backup: data/questions.json.bak (file này bị build.mjs loại khỏi public/).
 *
 * Chạy: node scripts/mark-critical-questions.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const DATA_FILE = path.join(rootDir, 'data', 'questions.json');
const BACKUP_FILE = path.join(rootDir, 'data', 'questions.json.bak');

// Danh mục 60 câu điểm liệt (B2 - bộ 600 câu chuẩn 2023).
const CRITICAL_60 = [
  19, 20, 21, 22, 23, 24, 25, 26, 27, 28,
  30, 32, 34, 35, 47, 48, 52, 53, 55, 58,
  63, 64, 65, 66, 67, 68, 70, 71, 72, 73, 74,
  85, 86, 87, 88, 89, 90, 91, 92, 93,
  97, 98, 102, 117, 163, 165, 167,
  197, 198, 206, 215, 226, 234,
  245, 246, 252, 253, 254, 255, 260
];

const CRITICAL_SET = new Set(CRITICAL_60);

function run() {
  if (CRITICAL_SET.size !== 60) {
    console.error(`FATAL: Danh mục điểm liệt có ${CRITICAL_SET.size} phần tử, yêu cầu đúng 60.`);
    process.exit(1);
  }

  const raw = fs.readFileSync(DATA_FILE, 'utf8');
  const questions = JSON.parse(raw);

  if (!Array.isArray(questions) || questions.length !== 600) {
    console.error(`FATAL: questions.json phải có đúng 600 record (đang là ${Array.isArray(questions) ? questions.length : 'not-array'}).`);
    process.exit(1);
  }

  // Chỉ báo dựa trên dữ liệu thực tế: mọi ID điểm liệt phải tồn tại trong dataset.
  const missing = CRITICAL_60.filter((id) => questions[id - 1]?.id !== id);
  if (missing.length) {
    console.error(`FATAL: Không tìm thấy record khớp id cho các câu điểm liệt: ${missing.join(', ')}`);
    process.exit(1);
  }

  const before = JSON.stringify(questions);
  let touched = 0;

  // Sắp xếp thứ tự khóa ổn định: isCritical đặt ngay sau group để dễ diff & review.
  const questionsOut = questions.map((q) => {
    const rebuilt = {};
    for (const key of Object.keys(q)) {
      if (key === 'isCritical') continue;
      rebuilt[key] = q[key];
      if (key === 'group') rebuilt.isCritical = CRITICAL_SET.has(q.id);
    }
    if (rebuilt.isCritical === undefined) rebuilt.isCritical = CRITICAL_SET.has(q.id);
    if (q.isCritical !== rebuilt.isCritical) touched++;
    return rebuilt;
  });

  const flagged = questionsOut.filter((q) => q.isCritical === true).length;
  if (flagged !== 60) {
    console.error(`FATAL: Sau khi ghi cờ, số câu isCritical=true = ${flagged} (kỳ vọng 60). Dừng để bảo toàn dữ liệu.`);
    process.exit(1);
  }

  // Bảo đảm không thất thoát nội dung: mọi khóa/giá trị khác phải giữ nguyên.
  const normalizedOut = JSON.parse(JSON.stringify(questionsOut));
  for (let i = 0; i < questions.length; i++) {
    const src = { ...questions[i] };
    delete src.isCritical;
    const dst = { ...normalizedOut[i] };
    delete dst.isCritical;
    if (JSON.stringify(src) !== JSON.stringify(dst)) {
      console.error(`FATAL: Nội dung câu ${questions[i].id} bị thay đổi ngoài cờ isCritical. Dừng ghi.`);
      process.exit(1);
    }
  }

  fs.writeFileSync(BACKUP_FILE, before, 'utf8');
  fs.writeFileSync(DATA_FILE, JSON.stringify(questionsOut, null, 2) + '\n', 'utf8');

  console.log('Đã nạp cờ điểm liệt vào data/questions.json');
  console.log(`  - isCritical=true : ${flagged} / 60 (danh mục chuẩn)`);
  console.log(`  - isCritical=false: ${questionsOut.length - flagged}`);
  console.log(`  - Số record thay đổi cờ trong lần chạy này: ${touched}`);
  console.log(`  - Backup: ${path.relative(rootDir, BACKUP_FILE)}`);
}

run();
