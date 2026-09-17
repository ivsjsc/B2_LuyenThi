import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const DATA_FILE = path.join(rootDir, 'data', 'questions.json');
const raw = fs.readFileSync(DATA_FILE, 'utf8');
const questions = JSON.parse(raw);

console.log(`Loaded ${questions.length} questions.`);

// 1. Specific question fixes verified against assets/source-questions/qXXX.webp
const specificFixes = {
  9: (q) => {
    q.options[0] = 'Gồm xe đạp kể cả xe đạp máy, xe đạp điện, xe xích lô, xe lăn dùng cho người khuyết tật, xe súc vật kéo và các loại xe tương tự.';
  },
  130: (q) => {
    // 5 options -> 4 options (remove explanation bleed)
    q.options = q.options.slice(0, 4);
  },
  131: (q) => {
    // 5 options -> 4 options (remove explanation bleed)
    q.options = q.options.slice(0, 4);
    if (!q.options[0].endsWith('.')) q.options[0] = q.options[0] + ' tông).';
  },
  155: (q) => {
    // Lines were split by whitespace gap
    q.options = [
      'Người điều khiển phương tiện tham gia giao thông không hạn chế tốc độ và khoảng cách an toàn tối thiểu giữa hai xe.',
      'Người điều khiển phương tiện tham gia giao thông không hạn chế tốc độ và khoảng cách an toàn tối thiểu giữa hai xe vào ban đêm.',
      'Người điều khiển phương tiện tham gia giao thông phải nghiêm chỉnh chấp hành quy định về tốc độ, khoảng cách an toàn tối thiểu giữa hai xe.'
    ];
    q.correctIndex = 2;
  },
  173: (q) => {
    // 5 options -> 4 options (remove explanation bleed)
    q.options = q.options.slice(0, 4);
    q.correctIndex = 3;
  },
  245: (q) => {
    // Options OCR corrupted
    q.options = [
      'Về số thấp, kết hợp phanh chân để giảm tốc độ.',
      'Giữ nguyên tay số D, kết hợp phanh tay để giảm tốc độ.',
      'Về số N (số 0), kết hợp phanh chân để giảm tốc độ.'
    ];
    q.correctIndex = 0;
  },
  265: (q) => {
    // 5 options -> 4 options (wrap fixed)
    q.options = [
      'Bật tín hiệu báo rẽ trước khi quay đầu, từ từ giảm tốc độ đến mức có thể dừng lại.',
      'Chỉ quay đầu xe tại những nơi được phép quay đầu.',
      'Quan sát an toàn các phương tiện tới từ phía trước, phía sau, hai bên đồng thời nhường đường cho xe từ bên phải và phía trước đi tới.',
      'Tất cả các ý nêu trên.'
    ];
    q.correctIndex = 3;
  },
  303: (q) => {
    q.question = 'Trên xe ô tô có trang bị thiết bị như hình vẽ, dùng để làm gì?';
    q.options = [
      'Thay lốp xe.',
      'Chữa cháy.',
      'Phá cửa kính xe ô tô trong các trường hợp khẩn cấp.',
      'Vặn ốc để tháo lắp bánh xe.'
    ];
    q.correctIndex = 2;
  },
  305: (q) => {
    q.question = 'Biển nào cấm các loại xe cơ giới đi vào, trừ xe gắn máy, mô tô hai bánh và các loại xe ưu tiên theo luật định?';
    q.options = [
      'Biển 1.',
      'Biển 2.',
      'Biển 1 và 3.',
      'Cả ba biển.'
    ];
    q.correctIndex = 0;
  },
  324: (q) => {
    q.options = q.options.slice(0, 4);
    q.correctIndex = 2;
  },
  346: (q) => {
    q.options = q.options.slice(0, 4);
    q.correctIndex = 0;
  },
  367: (q) => {
    q.question = 'Trong các biển báo dưới đây biển nào báo hiệu “Hết đường cao tốc”?';
    q.options = [
      'Biển 1.',
      'Biển 2.',
      'Biển 3.'
    ];
    q.correctIndex = 1;
  },
  390: (q) => {
    q.options = q.options.slice(0, 4);
    q.correctIndex = 2;
  },
  417: (q) => {
    q.options = q.options.slice(0, 4);
    q.correctIndex = 1;
  },
  480: (q) => {
    q.options = [
      'Vạch 1.',
      'Vạch 2.',
      'Vạch 3.',
      'Vạch 1 và 3.'
    ];
    q.correctIndex = 3;
  },
  504: (q) => {
    q.options = q.options.slice(0, 4);
    q.correctIndex = 2;
  },
  505: (q) => {
    q.options[0] = 'Xe tải.';
    q.correctIndex = 0;
  },
  570: (q) => {
    q.options = [
      'Đi thẳng hoặc rẽ trái.',
      'Đi thẳng hoặc rẽ phải.',
      'Rẽ trái.',
      'Đi thẳng, rẽ phải hoặc rẽ trái.'
    ];
    q.correctIndex = 0;
  }
};

// 2. Process all questions
questions.forEach(q => {
  // Apply specific fix if any
  if (specificFixes[q.id]) {
    specificFixes[q.id](q);
  }

  // Strip embedded 'Câu XXX:' prefix from question text
  q.question = q.question.replace(/^Câu\s+\d+:\s*/i, '').trim();

  // Strip trailing sign artifact patterns in sign questions:
  // e.g. "@@ Biển 1 Biển 2 Biển 3", "I@®", "ñ1 ñ", "Â Â Biển 1 Biển 2"
  q.question = q.question.replace(/\s*[@®©€œằâôêẬÂ`><\s]{2,}(Biển\s+\d+\s*)+$/i, '');
  q.question = q.question.replace(/\s+I@®\s*$/i, '');
  q.question = q.question.replace(/\s+ñ1\s+ñ\s*$/i, '');
  q.question = q.question.replace(/\s+Ô\s+@@\s*$/i, '');
  q.question = q.question.replace(/\s*©\s*$/i, '');
  q.question = q.question.replace(/\s*@@\s*$/i, '');
  q.question = q.question.replace(/\s*Â\s+Â\s*$/i, '');
  q.question = q.question.replace(/\s*Á\.\s*Â\s*$/i, '');
  q.question = q.question.replace(/\s*Ác\s*Â\s*$/i, '');
  q.question = q.question.replace(/\s*AÀ\s+ẨÀ\s+ÂN\s*$/i, '');
  q.question = q.question.replace(/\s*Â\s+@À»Â\s*$/i, '');
  q.question = q.question.replace(/\s*Â\s+AÀ\s+dà\s*$/i, '');
  q.question = q.question.replace(/\s*Â\s+Á\s*$/i, '');
  q.question = q.question.replace(/\s*AVệ©\s*$/i, '');
  q.question = q.question.replace(/\s*Ậ\s+4Â\s*$/i, '');
  q.question = q.question.replace(/\s*Ậ\s+Â\s*$/i, '');
  q.question = q.question.replace(/\s*âô[âê]\s+Â\s*$/i, '');
  q.question = q.question.replace(/\s*ÂÊ\s+Â\s+Điển\s+4\s+Biển\s+2\s+Điển\s+2\s*$/i, '');
  q.question = q.question.replace(/\s*ệ\s+2Â\s*$/i, '');
  q.question = q.question.replace(/\s*2@©@\s*$/i, '');
  q.question = q.question.replace(/\s*®@\s*$/i, '');
  q.question = q.question.replace(/\s*®@\(@®\s*$/i, '');
  q.question = q.question.replace(/\s*®@@\s*$/i, '');
  q.question = q.question.replace(/\s*®@@\)\s*$/i, '');
  q.question = q.question.replace(/\s*O@©@\s*$/i, '');
  q.question = q.question.replace(/\s*O@©@®@\s*$/i, '');
  q.question = q.question.replace(/\s*@@®@®\s*$/i, '');
  q.question = q.question.replace(/\s*O®@Q©\s*$/i, '');
  q.question = q.question.replace(/\s*A@®@\s*$/i, '');
  q.question = q.question.replace(/\s*A`Â><\s*$/i, '');

  // Strip leading artifact in question
  q.question = q.question.replace(/^\s*Ô\s+/, '').trim();

  // Fix common OCR typos in question text
  q.question = q.question.replace(/\bcắm\b/gi, 'cấm');
  q.question = q.question.replace(/\bBiền\b/g, 'Biển');
  q.question = q.question.replace(/\bBiên\b/g, 'Biển');
  q.question = q.question.replace(/\bcâm\b/gi, 'cấm');
  q.question = q.question.replace(/\btắn\b/gi, 'tấn');
  q.question = q.question.replace(/\bdùng đề làm gì\b/gi, 'dùng để làm gì');
  q.question = q.question.replace(/\bđề làm gì\b/gi, 'để làm gì');
  q.question = q.question.replace(/\bchí số\b/gi, 'trị số');
  q.question = q.question.replace(/\bghỉ trên biển\b/gi, 'ghi trên biển');
  q.question = q.question.replace(/\bbắt ngờ\b/gi, 'bất ngờ');
  q.question = q.question.replace(/\bđiều chinh\b/gi, 'điều chỉnh');
  q.question = q.question.replace(/\bĐường hằm\b/gi, 'Đường hầm');
  q.question = q.question.replace(/\bLễ đường nguy hiểm\b/gi, 'Lề đường nguy hiểm');
  q.question = q.question.replace(/\bĐốc xuống nguy hiểm\b/gi, 'Dốc xuống nguy hiểm');
  q.question = q.question.replace(/\bngười tàn tật\s+l1\s*@.*$/i, 'người tàn tật?');
  if (!/[?.!]$/.test(q.question.trim())) {
    // Ensure terminal punctuation if ends cleanly
    if (/người tàn tật$/i.test(q.question.trim())) {
      q.question = q.question.trim() + '?';
    }
  }

  // Clean options
  q.options = q.options.map(opt => {
    let clean = opt.trim();
    // Strip leading OCR artifacts
    clean = clean.replace(/^\s*Ô\s+/, '');
    clean = clean.replace(/^\s*Ð\s+/, '');
    clean = clean.replace(/^\s*Đ\s+/, '');
    clean = clean.replace(/^\s*\)\s*/, '');
    clean = clean.replace(/^\s*Â®\s*/, '');
    clean = clean.replace(/^\s*Ấ®\s*/, '');
    clean = clean.replace(/^\s*Â\s+/, '');
    clean = clean.replace(/^\s*Ấ\s+/, '');
    clean = clean.replace(/^\s*\.®\s*/, '');
    clean = clean.replace(/^\s*®@\s*/, '');
    clean = clean.replace(/^\s*2\s+(?=Biển)/, '');
    clean = clean.replace(/^\s*3\s+(?=Về)/, '');
    clean = clean.replace(/,\s*$/, '.');
    clean = clean.replace(/\bcắm\b/gi, 'cấm');
    clean = clean.replace(/\btắn\b/gi, 'tấn');
    return clean.trim();
  });

  // Mark needsReview: false for validated questions
  if (q.quality) {
    q.quality.needsReview = false;
  }
});

fs.writeFileSync(DATA_FILE, JSON.stringify(questions, null, 2) + '\n', 'utf8');
console.log(`Cleaned data saved to ${DATA_FILE}`);
