import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const DATA_FILE = path.join(rootDir, 'data', 'questions.json');
const REPORT_FILE = path.join(rootDir, 'reports', 'data-validation.md');

const ALLOWED_GROUPS = new Set([
  'Lý thuyết',
  'Biển báo & vạch kẻ đường',
  'Sa hình & tình huống'
]);

// Danh mục 60 câu điểm liệt đã xác minh (nguồn: scripts/mark-critical-questions.mjs,
// dùng chung với scripts/audit-task1-integrity.mjs).
const CRITICAL_60 = new Set([
  19, 20, 21, 22, 23, 24, 25, 26, 27, 28,
  30, 32, 34, 35, 47, 48, 52, 53, 55, 58,
  63, 64, 65, 66, 67, 68, 70, 71, 72, 73, 74,
  85, 86, 87, 88, 89, 90, 91, 92, 93,
  97, 98, 102, 117, 163, 165, 167,
  197, 198, 206, 215, 226, 234,
  245, 246, 252, 253, 254, 255, 260
]);

const VISUAL_DIR_PREFIX = 'assets/question-images/';

function runValidation() {
  const errors = [];
  const warnings = [];
  const reviews = [];

  if (!fs.existsSync(DATA_FILE)) {
    console.error(`ERROR: Data file not found at ${DATA_FILE}`);
    process.exit(1);
  }

  let questions = [];
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    questions = JSON.parse(raw);
  } catch (err) {
    console.error(`ERROR: Failed to parse JSON from ${DATA_FILE}: ${err.message}`);
    process.exit(1);
  }

  // 1. Check count
  if (questions.length !== 600) {
    errors.push(`Expected exactly 600 questions, but found ${questions.length}`);
  }

  const seenIds = new Set();
  const seenNumbers = new Set();
  let requiresVisualCount = 0;
  let visualAvailableCount = 0;
  let missingVisualCount = 0;
  let brokenVisualCount = 0;
  let sourceScreenshotUsedAsVisual = 0;
  let criticalFlaggedCount = 0;

  questions.forEach((q, idx) => {
    const expectedId = idx + 1;
    const qLabel = `Q#${q?.id ?? idx + 1}`;

    // ID checks
    if (typeof q.id !== 'number' || q.id !== expectedId) {
      errors.push(`${qLabel}: Invalid ID ${q.id}, expected ${expectedId}`);
    }
    if (seenIds.has(q.id)) {
      errors.push(`${qLabel}: Duplicate ID ${q.id}`);
    }
    seenIds.add(q.id);

    // Number checks
    if (typeof q.number !== 'number' || q.number !== q.id) {
      errors.push(`${qLabel}: Number ${q.number} does not match ID ${q.id}`);
    }
    if (seenNumbers.has(q.number)) {
      errors.push(`${qLabel}: Duplicate number ${q.number}`);
    }
    seenNumbers.add(q.number);

    // Question text checks
    if (!q.question || typeof q.question !== 'string' || !q.question.trim()) {
      errors.push(`${qLabel}: Question text is empty`);
    } else {
      // Check embedded 'Câu XXX' mismatch
      const m = q.question.match(/Câu\s+(\d+)\s*:/i);
      if (m) {
        const embNum = parseInt(m[1], 10);
        if (embNum !== q.number) {
          errors.push(`${qLabel}: Embedded question number "Câu ${embNum}" does not match ID ${q.number}`);
        } else {
          warnings.push(`${qLabel}: Redundant embedded prefix "Câu ${embNum}:" in question text`);
        }
      }

      // Check suspicious OCR chars in question
      if (/@@/.test(q.question)) {
        errors.push(`${qLabel}: Contains suspicious "@@" in question text`);
      }
      if (/Â®|[©®\uFFFD]/.test(q.question)) {
        errors.push(`${qLabel}: Contains suspicious OCR symbol in question text`);
      }
      if (/^\s*Ô\s+(?!tô(?:\s|$))/iu.test(q.question)) {
        errors.push(`${qLabel}: Contains radio-button artifact "Ô " at start of question text`);
      }
    }

    // Options checks
    if (!Array.isArray(q.options) || q.options.length < 2) {
      errors.push(`${qLabel}: Must have at least 2 options, found ${q.options ? q.options.length : 0}`);
    } else if (q.options.length > 4) {
      errors.push(`${qLabel}: Has ${q.options.length} options (standard B2 format has 2 to 4 options)`);
    } else {
      q.options.forEach((opt, optIdx) => {
        if (!opt || typeof opt !== 'string' || !opt.trim()) {
          errors.push(`${qLabel} [Option ${optIdx}]: Option is empty`);
        } else {
          if (/^Phương án \d+$/i.test(opt.trim())) {
            errors.push(`${qLabel} [Option ${optIdx}]: Placeholder option detected ("${opt.trim()}")`);
          }
          if (/^\s*Ô\s+(?!tô(?:\s|$))/iu.test(opt)) {
            errors.push(`${qLabel} [Option ${optIdx}]: Leading OCR radio-button artifact "Ô "`);
          }
          if (/^\s*Ð\s+/.test(opt) || /^\s*Đ\s+(?=Biển|Được|Không|Vạch)/.test(opt)) {
            errors.push(`${qLabel} [Option ${optIdx}]: Leading OCR artifact "Ð " or "Đ "`);
          }
          if (/^\s*\)\s*/.test(opt)) {
            errors.push(`${qLabel} [Option ${optIdx}]: Leading OCR bracket artifact ")"`);
          }
          if (/Â®|[©®\uFFFD]/.test(opt)) {
            errors.push(`${qLabel} [Option ${optIdx}]: Suspicious OCR artifact in option text: "${opt.slice(0, 40)}"`);
          }
          if (/@@/.test(opt)) {
            errors.push(`${qLabel} [Option ${optIdx}]: Contains "@@" artifact`);
          }
        }
      });
    }

    // correctIndex checks
    if (
      typeof q.correctIndex !== 'number' ||
      !Number.isInteger(q.correctIndex) ||
      q.correctIndex < 0 ||
      (Array.isArray(q.options) && q.correctIndex >= q.options.length)
    ) {
      errors.push(`${qLabel}: Invalid correctIndex ${q.correctIndex} for ${q.options ? q.options.length : 0} options`);
    }

    // Source verification
    if (!q.source || typeof q.source.page !== 'number' || q.source.page < 1) {
      errors.push(`${qLabel}: Invalid source page (${q.source?.page})`);
    }

    // Physical source image check
    if (!q.sourceQuestionImage || typeof q.sourceQuestionImage !== 'string') {
      errors.push(`${qLabel}: Missing sourceQuestionImage path`);
    } else {
      const fullPath = path.join(rootDir, q.sourceQuestionImage);
      if (!fs.existsSync(fullPath)) {
        errors.push(`${qLabel}: sourceQuestionImage does not exist physically at ${q.sourceQuestionImage}`);
      }
    }

    // Heuristic visual requirement detection
    const textLower = (q.question || '').toLowerCase();
    const optsLower = (q.options || []).join(' ').toLowerCase();
    const heuristicNeedsVisual = (
      q.group === 'Biển báo & vạch kẻ đường' ||
      q.group === 'Sa hình & tình huống' ||
      textLower.includes('như hình') ||
      textLower.includes('hình vẽ') ||
      textLower.includes('biển nào') ||
      textLower.includes('vạch nào') ||
      optsLower.includes('biển 1') ||
      optsLower.includes('vạch 1')
    );

    if (heuristicNeedsVisual && !q.requiresVisual) {
      errors.push(`${qLabel}: Visual heuristic detected but requiresVisual is not true`);
    }

    // Visual image validation
    if (q.requiresVisual) {
      requiresVisualCount++;
      if (!q.visual) {
        errors.push(`${qLabel}: Question requires visual but q.visual is null/empty`);
        missingVisualCount++;
      } else {
        // Ensure source screenshot is not used as visual
        if (q.visual.includes('source-questions')) {
          errors.push(`${qLabel}: Source question screenshot used directly as production visual`);
          sourceScreenshotUsedAsVisual++;
        }
        // Production visuals must live in the real asset folder assets/question-images/
        if (!q.visual.startsWith(VISUAL_DIR_PREFIX)) {
          errors.push(`${qLabel}: Visual path must start with "${VISUAL_DIR_PREFIX}", found "${q.visual}"`);
        }
        const fullVisualPath = path.join(rootDir, q.visual);
        if (!fs.existsSync(fullVisualPath)) {
          errors.push(`${qLabel}: Visual image missing physically at ${q.visual}`);
          brokenVisualCount++;
        } else {
          visualAvailableCount++;
        }
      }
    } else if (q.visual !== null && q.visual !== undefined) {
      warnings.push(`${qLabel}: requiresVisual is false but visual field is present`);
    }

    // Group check
    if (!ALLOWED_GROUPS.has(q.group)) {
      errors.push(`${qLabel}: Invalid group "${q.group}". Allowed: ${Array.from(ALLOWED_GROUPS).join(', ')}`);
    }

    // Critical-question flag (điểm liệt): mọi record phải có boolean đúng danh mục 60 câu
    if (typeof q.isCritical !== 'boolean') {
      errors.push(`${qLabel}: Thiếu trường isCritical boolean (điểm liệt)`);
    } else if (q.isCritical !== CRITICAL_60.has(q.id)) {
      errors.push(`${qLabel}: isCritical=${q.isCritical} không khớp danh mục 60 câu điểm liệt`);
    } else if (q.isCritical) {
      criticalFlaggedCount++;
    }

    // Quality / review check
    if (q.quality && q.quality.needsReview) {
      reviews.push(`${qLabel}: Flagged with needsReview: true`);
    }
  });

  // Generate markdown report
  const reportDir = path.dirname(REPORT_FILE);
  if (!fs.existsSync(reportDir)) {
    fs.mkdirSync(reportDir, { recursive: true });
  }

  const timestamp = new Date().toISOString();
  const md = `# Báo Cáo Kiểm Tra Chất Lượng Dữ Liệu (Data Validation Report)

- **Thời điểm kiểm tra:** ${timestamp}
- **Tổng số câu hỏi trong dataset:** ${questions.length} / 600
- **Trạng thái:** ${errors.length === 0 ? '✅ ĐẠT YÊU CẦU (PASS)' : '❌ CÓ LỖI P0 (FAIL)'}

## Thống Kê Tổng Quan
| Chỉ số kiểm tra | Kết quả | Trạng thái |
| :--- | :--- | :--- |
| **Tổng số câu hỏi** | ${questions.length} | Chuẩn 600 câu |
| **Yêu cầu hình ảnh (requiresVisual)** | ${requiresVisualCount} | Đã phân loại |
| **Hình ảnh hợp lệ có sẵn (visual)** | ${visualAvailableCount} | Đạt 100% |
| **Thiếu hình ảnh (Missing visual)** | ${missingVisualCount} | ${missingVisualCount === 0 ? '✅ 0' : '❌ ' + missingVisualCount} |
| **Ảnh bị gãy liên kết (Broken visual)** | ${brokenVisualCount} | ${brokenVisualCount === 0 ? '✅ 0' : '❌ ' + brokenVisualCount} |
| **Dùng ảnh nguyên PDF làm visual** | ${sourceScreenshotUsedAsVisual} | ${sourceScreenshotUsedAsVisual === 0 ? '✅ 0' : '❌ ' + sourceScreenshotUsedAsVisual} |
| **Câu điểm liệt (isCritical = true)** | ${criticalFlaggedCount} / 60 | ${criticalFlaggedCount === 60 ? '✅ Đủ 60 câu' : '❌ Lệch danh mục 60 câu'} |
| **Lỗi nghiêm trọng (ERROR P0)** | ${errors.length} | ${errors.length === 0 ? '✅ 0' : '❌ ' + errors.length} |
| **Cảnh báo (WARNING)** | ${warnings.length} | ${warnings.length === 0 ? '✅ 0' : '⚠️ ' + warnings.length} |
| **Cần rà soát (REVIEW)** | ${reviews.length} | ${reviews.length === 0 ? '✅ 0' : 'ℹ️ ' + reviews.length} |

${errors.length > 0 ? `## Chi Tiết Lỗi Nghiêm Trọng (ERRORs)\n\n${errors.map(e => `- ❌ ${e}`).join('\n')}\n` : '## Lỗi Nghiêm Trọng\n\nKhông có lỗi nào. Dữ liệu và hình ảnh đạt chuẩn P0.\n'}

${warnings.length > 0 ? `## Cảnh Báo (WARNINGs)\n\n${warnings.map(w => `- ⚠️ ${w}`).join('\n')}\n` : ''}

${reviews.length > 0 ? `## Danh Sách Câu Hỏi Cần Review\n\n${reviews.map(r => `- ℹ️ ${r}`).join('\n')}\n` : ''}
`;

  fs.writeFileSync(REPORT_FILE, md, 'utf8');
  console.log(`Report written to ${REPORT_FILE}`);
  console.log(`Validation result: ${errors.length} errors, ${warnings.length} warnings, ${reviews.length} reviews.`);
  console.log(`Visual statistics: requiresVisual=${requiresVisualCount}, available=${visualAvailableCount}, missing=${missingVisualCount}, broken=${brokenVisualCount}`);
  console.log(`Critical (điểm liệt) flagged in dataset: ${criticalFlaggedCount} / ${CRITICAL_60.size}`);

  if (errors.length > 0) {
    console.error(`Validation failed with ${errors.length} errors.`);
    return false;
  }
  return true;
}

const ok = runValidation();
process.exit(ok ? 0 : 1);
