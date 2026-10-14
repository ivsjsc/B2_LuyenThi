import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const DATA_FILE = path.join(rootDir, 'data', 'questions.json');
const rawQuestions = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
const ocrData = JSON.parse(fs.readFileSync(path.join(rootDir, 'reports', 'ocr-raw-600.json'), 'utf8'));
const ocrMap = new Map(ocrData.map(d => [d.id, d]));

console.log(`Loaded ${rawQuestions.length} questions for complete standardization.`);

// 60 official critical questions (câu điểm liệt)
const CRITICAL_QUESTION_IDS = new Set([
  19, 20, 21, 22, 23, 24, 25, 26, 27, 28,
  30, 32, 34, 35, 47, 48, 52, 53, 55, 58,
  63, 64, 65, 66, 67, 68, 70, 71, 72, 73, 74,
  85, 86, 87, 88, 89, 90, 91, 92, 93,
  97, 98, 102, 117, 163, 165, 167,
  197, 198, 206, 215, 226, 234,
  245, 246, 252, 253, 254, 255, 260
]);

function getChapterInfo(id) {
  if (id >= 1 && id <= 166) {
    return { chapter: 1, chapterName: 'Khái niệm và quy tắc giao thông đường bộ' };
  } else if (id >= 167 && id <= 192) {
    return { chapter: 2, chapterName: 'Nghiệp vụ vận tải' };
  } else if (id >= 193 && id <= 213) {
    return { chapter: 3, chapterName: 'Văn hóa giao thông và đạo đức người lái xe' };
  } else if (id >= 214 && id <= 269) {
    return { chapter: 4, chapterName: 'Kỹ thuật lái xe' };
  } else if (id >= 270 && id <= 304) {
    return { chapter: 5, chapterName: 'Cấu tạo và sửa chữa xe' };
  } else if (id >= 305 && id <= 486) {
    return { chapter: 6, chapterName: 'Hệ thống biển báo hiệu đường bộ' };
  } else {
    return { chapter: 7, chapterName: 'Giải các thế sa hình và kỹ năng xử lý tình huống' };
  }
}

console.log('Script initialized.');
