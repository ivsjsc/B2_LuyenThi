import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const DATA_FILE = path.join(rootDir, 'data', 'questions.json');
const questions = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));

console.log(`Loaded ${questions.length} questions for final repairs.\n`);

let fixCount = 0;

// ============================
// Q91: "cẳu" → "cầu", "đường ngắm" → "đường ngầm", exp fix
// Source image confirms: "trên cầu, đường ngầm hay khu vực đường bộ giao nhau cùng mức với đường sắt?"
// ============================
const q91 = questions.find(x => x.id === 91);
if (q91) {
  q91.question = 'Người lái xe phải làm gì khi quay đầu xe trên cầu, đường ngầm hay khu vực đường bộ giao nhau cùng mức với đường sắt?';
  q91.options = [
    'Không được quay đầu xe.',
    'Lợi dụng chỗ rộng và phải có người làm tín hiệu sau xe để bảo đảm an toàn.',
    'Lợi dụng chỗ rộng có thể quay đầu được để quay đầu xe cho an toàn.'
  ];
  q91.correctIndex = 0;
  q91.explanation = 'Không được quay đầu xe trên cầu, đường ngầm hay khu vực đường bộ giao nhau cùng mức với đường sắt.';
  fixCount++;
  console.log('✅ Q91: Fixed "cẳu"→"cầu", "ngắm"→"ngầm", and explanation typo');
}

// ============================
// Q158: Options 2 and 3 are duplicates. From source image:
// Option 0: Phải cho xe dừng lại trước vạch dừng, trường hợp đã đi quá vạch dừng hoặc đã quá gần vạch dừng nếu dừng lại thấy nguy hiểm thì được đi tiếp.
// Option 1: Trong trường hợp tín hiệu vàng nhấp nháy là được đi nhưng phải giảm tốc độ, chú ý quan sát nhường đường cho người đi bộ qua đường.
// Option 2: Nhanh chóng tăng tốc độ, vượt qua nút giao và chú ý đảm bảo an toàn.
// Option 3: Cả ý 1 và ý 2. (CORRECT)
// ============================
const q158 = questions.find(x => x.id === 158);
if (q158) {
  q158.options = [
    'Phải cho xe dừng lại trước vạch dừng, trường hợp đã đi quá vạch dừng hoặc đã quá gần vạch dừng nếu dừng lại thấy nguy hiểm thì được đi tiếp.',
    'Trong trường hợp tín hiệu vàng nhấp nháy là được đi nhưng phải giảm tốc độ, chú ý quan sát nhường đường cho người đi bộ qua đường.',
    'Nhanh chóng tăng tốc độ, vượt qua nút giao và chú ý đảm bảo an toàn.',
    'Cả ý 1 và ý 2.'
  ];
  q158.correctIndex = 3;
  q158.explanation = 'Tại nơi đường giao nhau, khi đèn tín hiệu vàng, người điều khiển phải cho xe dừng trước vạch dừng (trừ trường hợp đã quá gần vạch dừng) và khi tín hiệu vàng nhấp nháy thì được đi nhưng phải giảm tốc độ, chú ý nhường đường cho người đi bộ.';
  fixCount++;
  console.log('✅ Q158: Fixed duplicate options (restored all 4 correct options from source)');
}

// ============================
// Q218: 2 options are duplicates but differ in content. From source image:
// Option 0 (CORRECT): "Quan sát biển báo hiệu để biết nơi được phép quay đầu; quan sát kỹ địa hình nơi chọn để quay đầu; lựa chọn quỹ đạo quay đầu xe cho thích hợp; quay đầu xe với tốc độ thấp; thường xuyên báo tín hiệu để người, các phương tiện xung quanh được biết; nếu quay đầu xe ở nơi nguy hiểm thì đưa đầu xe về phía nguy hiểm đuôi xe về phía an toàn."
// Option 1: "Quan sát biển báo hiệu để biết nơi được phép quay đầu; quan sát kỹ địa hình nơi chọn để quay đầu; quay đầu xe với tốc độ tối đa; thường xuyên báo tín hiệu để người, các phương tiện xung quanh được biết; nếu quay đầu xe ở nơi nguy hiểm thì đưa đuôi xe về phía nguy hiểm và đầu xe về phía an toàn."
// ============================
const q218 = questions.find(x => x.id === 218);
if (q218) {
  q218.options = [
    'Quan sát biển báo hiệu để biết nơi được phép quay đầu; quan sát kỹ địa hình nơi chọn để quay đầu; lựa chọn quỹ đạo quay đầu xe cho thích hợp; quay đầu xe với tốc độ thấp; thường xuyên báo tín hiệu để người, các phương tiện xung quanh được biết; nếu quay đầu xe ở nơi nguy hiểm thì đưa đầu xe về phía nguy hiểm, đuôi xe về phía an toàn.',
    'Quan sát biển báo hiệu để biết nơi được phép quay đầu; quan sát kỹ địa hình nơi chọn để quay đầu; quay đầu xe với tốc độ tối đa; thường xuyên báo tín hiệu để người, các phương tiện xung quanh được biết; nếu quay đầu xe ở nơi nguy hiểm thì đưa đuôi xe về phía nguy hiểm và đầu xe về phía an toàn.'
  ];
  q218.correctIndex = 0;
  q218.explanation = 'Đưa đầu xe về phía nguy hiểm, đuôi xe về phía an toàn.';
  fixCount++;
  console.log('✅ Q218: Fixed duplicate options (2 distinct options from source)');
}

// ============================
// Q226: Options 0 and 2 are duplicates. From source image:
// Option 0: Gài số một (1) và từ từ cho hai bánh xe trước xuống rãnh, tăng ga cho hai bánh xe trước vượt lên khỏi rãnh, tăng số, tăng tốc độ để bánh xe sau vượt qua rãnh.
// Option 1: Tăng ga, tăng số để hai bánh xe trước và bánh xe sau vượt qua khỏi rãnh và chạy bình thường.
// Option 2 (CORRECT): Gài số một (1) và từ từ cho hai bánh xe trước xuống rãnh, tăng ga cho hai bánh xe trước vượt lên khỏi rãnh, tiếp tục để bánh xe sau từ từ xuống rãnh rồi tăng dần ga cho xe ô tô lên khỏi rãnh.
// ============================
const q226 = questions.find(x => x.id === 226);
if (q226) {
  q226.options = [
    'Gài số một (1) và từ từ cho hai bánh xe trước xuống rãnh, tăng ga cho hai bánh xe trước vượt lên khỏi rãnh, tăng số, tăng tốc độ để bánh xe sau vượt qua rãnh.',
    'Tăng ga, tăng số để hai bánh xe trước và bánh xe sau vượt qua khỏi rãnh và chạy bình thường.',
    'Gài số một (1) và từ từ cho hai bánh xe trước xuống rãnh, tăng ga cho hai bánh xe trước vượt lên khỏi rãnh, tiếp tục để bánh xe sau từ từ xuống rãnh rồi tăng dần ga cho xe ô tô lên khỏi rãnh.'
  ];
  q226.correctIndex = 2;
  q226.explanation = 'Khi vượt qua rãnh lớn, cần gài số một từ từ cho bánh trước xuống rãnh, tăng ga vượt lên, rồi tiếp tục để bánh sau từ từ xuống rãnh và tăng dần ga cho xe lên khỏi rãnh.';
  fixCount++;
  console.log('✅ Q226: Fixed duplicate options (restored correct option 2 from source)');
}

// ============================
// Q445: "đẳng" → "đằng" in explanation
// ============================
const q445 = questions.find(x => x.id === 445);
if (q445) {
  q445.explanation = q445.explanation.replace(/đẳng/g, 'đằng');
  fixCount++;
  console.log('✅ Q445: Fixed "đẳng"→"đằng" in explanation');
}

// ============================
// Q68: Short explanation - enrich
// ============================
const q68 = questions.find(x => x.id === 68);
if (q68) {
  q68.explanation = 'Giấy phép lái xe hạng D cho phép điều khiển ô tô chở người đến 30 chỗ ngồi. Đây là quy định phân hạng giấy phép lái xe theo Luật Giao thông đường bộ.';
  fixCount++;
  console.log('✅ Q68: Enriched short explanation');
}

// ============================
// Global: Clean remaining "cẳ" patterns (broader search)
// ============================
let globalCaFixes = 0;
questions.forEach(q => {
  const fields = ['question', 'explanation'];
  fields.forEach(f => {
    if (q[f] && /cẳ/.test(q[f])) {
      q[f] = q[f].replace(/cẳu/g, 'cầu').replace(/cẳn/g, 'cần').replace(/cẳ/g, 'cả');
      globalCaFixes++;
    }
  });
  q.options = q.options.map(opt => {
    if (/cẳ/.test(opt)) {
      globalCaFixes++;
      return opt.replace(/cẳu/g, 'cầu').replace(/cẳn/g, 'cần').replace(/cẳ/g, 'cả');
    }
    return opt;
  });
});
if (globalCaFixes > 0) {
  console.log(`✅ Global: Fixed ${globalCaFixes} remaining "cẳ" patterns`);
}

// ============================
// Global: Clean remaining "đẳ" patterns
// ============================
let globalDaFixes = 0;
questions.forEach(q => {
  const fields = ['question', 'explanation'];
  fields.forEach(f => {
    if (q[f] && /đẳ/.test(q[f])) {
      q[f] = q[f].replace(/đẳng/g, 'đằng').replace(/đẳ/g, 'đả');
      globalDaFixes++;
    }
  });
  q.options = q.options.map(opt => {
    if (/đẳ/.test(opt)) {
      globalDaFixes++;
      return opt.replace(/đẳng/g, 'đằng').replace(/đẳ/g, 'đả');
    }
    return opt;
  });
});
if (globalDaFixes > 0) {
  console.log(`✅ Global: Fixed ${globalDaFixes} remaining "đẳ" patterns`);
}

// ============================
// SAVE
// ============================
fs.writeFileSync(DATA_FILE, JSON.stringify(questions, null, 2) + '\n', 'utf8');
console.log(`\nTotal fixes applied: ${fixCount}`);
console.log(`Saved to: ${DATA_FILE}`);
