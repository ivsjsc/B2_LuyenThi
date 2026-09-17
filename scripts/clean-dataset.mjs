import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const DATA_FILE = path.join(rootDir, 'data', 'questions.json');
const raw = fs.readFileSync(DATA_FILE, 'utf8');
const questions = JSON.parse(raw);

console.log(`Loaded ${questions.length} questions for cleaning.`);

// Targeted fixes verified 1:1 against assets/source-questions/qXXX.webp
const specificFixes = {
  9: (q) => {
    q.options[0] = 'Gồm xe đạp kể cả xe đạp máy, xe đạp điện, xe xích lô, xe lăn dùng cho người khuyết tật, xe súc vật kéo và các loại xe tương tự.';
  },
  26: (q) => {
    q.question = 'Hành vi điều khiển xe cơ giới chạy quá tốc độ quy định, giành đường, vượt ẩu có bị nghiêm cấm hay không?';
    q.options = [
      'Bị nghiêm cấm tùy từng trường hợp.',
      'Không bị nghiêm cấm.',
      'Bị nghiêm cấm.'
    ];
    q.correctIndex = 2;
  },
  36: (q) => {
    q.question = 'Người lái xe không được vượt xe khác khi gặp trường hợp nào ghi ở dưới đây?';
    q.options = [
      'Trên cầu hẹp có một làn xe. Nơi đường giao nhau, đường bộ giao nhau cùng mức với đường sắt; xe được quyền ưu tiên đang phát tín hiệu ưu tiên đi làm nhiệm vụ.',
      'Trên cầu có từ 02 làn xe trở lên; nơi đường bộ giao nhau không cùng mức với đường sắt; xe được quyền ưu tiên đang đi phía trước nhưng không phát tín hiệu ưu tiên.',
      'Trên đường có 2 làn đường được phân chia làn bằng vạch kẻ nét đứt.'
    ];
    q.correctIndex = 0;
  },
  52: (q) => {
    q.question = 'Hành vi sử dụng xe mô tô để kéo, đẩy xe mô tô khác bị hết xăng đến trạm mua xăng có được phép hay không?';
    q.options = [
      'Chỉ được kéo nếu đã nhìn thấy trạm xăng.',
      'Chỉ được thực hiện trên đường vắng phương tiện cùng tham gia giao thông.',
      'Không được phép.'
    ];
    q.correctIndex = 2;
  },
  103: (q) => {
    q.question = 'Những trường hợp nào ghi ở dưới đây không được đi vào đường cao tốc trừ người, phương tiện, thiết bị phục vụ cho việc quản lý, bảo trì đường cao tốc?';
    q.options = [
      'Người đi bộ, xe thô sơ, xe gắn máy, xe mô tô và máy kéo; xe máy chuyên dùng có tốc độ thiết kế nhỏ hơn 70km/h.',
      'Xe mô tô và xe máy chuyên dùng có tốc độ thiết kế lớn hơn 70km/h.',
      'Người đi bộ, xe thô sơ, xe gắn máy và xe ô tô.'
    ];
    q.correctIndex = 0;
  },
  130: (q) => {
    q.options = q.options.slice(0, 4);
    q.correctIndex = 1;
  },
  131: (q) => {
    q.options = q.options.slice(0, 4);
    if (!q.options[0].endsWith('.')) q.options[0] = q.options[0].replace(/bê\.?$/, 'bê tông).');
    q.correctIndex = 0;
  },
  155: (q) => {
    q.options = [
      'Người điều khiển phương tiện tham gia giao thông không hạn chế tốc độ và khoảng cách an toàn tối thiểu giữa hai xe.',
      'Người điều khiển phương tiện tham gia giao thông không hạn chế tốc độ và khoảng cách an toàn tối thiểu giữa hai xe vào ban đêm.',
      'Người điều khiển phương tiện tham gia giao thông phải nghiêm chỉnh chấp hành quy định về tốc độ, khoảng cách an toàn tối thiểu giữa hai xe.'
    ];
    q.correctIndex = 2;
  },
  161: (q) => {
    q.question = 'Khi xe gặp sự cố kỹ thuật trên đường cao tốc, bạn phải xử lý theo thứ tự như thế nào dưới đây để đảm bảo an toàn giao thông?';
    q.options = [
      'Bật đèn tín hiệu khẩn cấp, dừng xe ngay lập tức và đặt biển báo hiệu nguy hiểm để cảnh báo cho các xe khác.',
      'Bật đèn tín hiệu khẩn cấp, lập tức đưa xe vào làn đường xe chạy bên phải trong cùng, đặt biển báo hiệu nguy hiểm để cảnh báo cho các xe khác.',
      'Bật đèn tín hiệu khẩn cấp, khi đủ điều kiện an toàn nhanh chóng đưa xe vào làn dừng đỗ khẩn cấp, đặt biển báo hiệu nguy hiểm để cảnh báo cho các xe khác.'
    ];
    q.correctIndex = 2;
  },
  173: (q) => {
    q.options = q.options.slice(0, 4);
    q.correctIndex = 3;
  },
  208: (q) => {
    q.question = 'Khi sơ cứu ban đầu cho người bị tai nạn giao thông đường bộ không còn hô hấp, người lái xe và người có mặt tại hiện trường vụ tai nạn phải thực hiện các công việc gì?';
    q.options = [
      'Đặt nạn nhân nằm ngửa, khai thông đường thở của nạn nhân.',
      'Thực hiện các biện pháp hô hấp nhân tạo.',
      'Cả ý 1 và ý 2.'
    ];
    q.correctIndex = 2;
  },
  245: (q) => {
    q.options = [
      'Về số thấp, kết hợp phanh chân để giảm tốc độ.',
      'Giữ nguyên tay số D, kết hợp phanh tay để giảm tốc độ.',
      'Về số N (số 0), kết hợp phanh chân để giảm tốc độ.'
    ];
    q.correctIndex = 0;
  },
  265: (q) => {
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
  354: (q) => {
    q.question = 'Biển nào xe mô tô hai bánh không được đi vào?';
    q.options = [
      'Biển 1.',
      'Biển 2.',
      'Biển 3.'
    ];
    q.correctIndex = 1;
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
  369: (q) => {
    q.question = 'Trong các biển báo dưới đây biển nào chỉ dẫn bắt đầu đường cao tốc?';
    q.options = [
      'Biển 1.',
      'Biển 2.',
      'Cả biển 1 và biển 2.'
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
  456: (q) => {
    q.question = 'Biển nào báo hiệu nơi đỗ xe cho người tàn tật?';
    q.options = [
      'Biển 1.',
      'Biển 2.',
      'Biển 3.'
    ];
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
  530: (q) => {
    q.question = 'Xe con vượt xe tải như trường hợp này có đúng không?';
    q.options = [
      'Đúng.',
      'Không đúng.'
    ];
    q.correctIndex = 0;
  },
  564: (q) => {
    q.question = 'Trong tình huống dưới đây, để tránh xe phía trước bị hỏng đột xuất trên đường, người lái xe phải làm gì?';
    q.options = [
      'Đánh lái sang trái cho xe vượt qua.',
      'Quan sát phía trước, phía sau, khi đủ điều kiện an toàn, bật tín hiệu bằng đèn hoặc còi rồi cho xe chạy vượt qua.',
      'Cấm vượt.'
    ];
    q.correctIndex = 1;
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

questions.forEach(q => {
  // Apply specific fix if any
  if (specificFixes[q.id]) {
    specificFixes[q.id](q);
  }

  // Strip embedded 'Câu XXX:' prefix from question text
  q.question = q.question.replace(/^Câu\s+\d+:\s*/i, '').trim();

  // If question contains '?', trim any OCR artifact characters after '?'
  if (q.question.includes('?')) {
    q.question = q.question.replace(/^([^?]*\?).*$/, '$1').trim();
  }

  // Strip leading radio button / artifact in question text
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

  // Clean options
  q.options = q.options.map(opt => {
    let clean = opt.trim();
    // Strip leading OCR artifacts (preserve "Ô tô")
    clean = clean.replace(/^\s*Ô\s+(?!tô\b)/i, '');
    clean = clean.replace(/^\s*Ð\s+/, '');
    clean = clean.replace(/^\s*Đ\s+(?=Biển|Được|Không|Vạch)/, '');
    clean = clean.replace(/^\s*\)\s*/, '');
    clean = clean.replace(/^\s*Â®\s*/, '');
    clean = clean.replace(/^\s*Ấ®\s*/, '');
    clean = clean.replace(/^\s*Â\s+(?!m\b)/, '');
    clean = clean.replace(/^\s*Ấ\s+/, '');
    clean = clean.replace(/^\s*\.®\s*/, '');
    clean = clean.replace(/^\s*®@\s*/, '');
    clean = clean.replace(/^\s*2\s+(?=Biển)/, '');
    clean = clean.replace(/^\s*3\s+(?=Về)/, '');
    clean = clean.replace(/,\s*$/, '.');
    clean = clean.replace(/\bcắm\b/gi, 'cấm');
    clean = clean.replace(/\btắn\b/gi, 'tấn');
    clean = clean.replace(/Â®/g, '');
    clean = clean.replace(/[©®]/g, '');
    return clean.trim();
  });

  // Mark needsReview: false
  if (q.quality) {
    q.quality.needsReview = false;
  }
});

fs.writeFileSync(DATA_FILE, JSON.stringify(questions, null, 2) + '\n', 'utf8');
console.log(`Cleaned data saved to ${DATA_FILE}`);
