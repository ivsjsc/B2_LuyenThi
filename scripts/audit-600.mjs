import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const selectedArg = args.find((arg) => arg.startsWith('--question='));
const selectedId = selectedArg ? Number(selectedArg.split('=')[1]) : null;
if (selectedArg && (!Number.isInteger(selectedId) || selectedId < 1 || selectedId > 600)) {
  console.error('Usage: node scripts/audit-600.mjs [--question=1..600]');
  process.exit(2);
}

const readJson = (relative) => JSON.parse(fs.readFileSync(path.join(root, relative), 'utf8'));
const data = readJson('data/questions.json');
const manifest = readJson('data/manifest.json');
const priorFull = readJson('reports/full-audit.json');
const priorPost = readJson('reports/post-fix-audit.json');
const priorAnswers = readJson('reports/source-answer-audit-600.json');
const cropAnswerReview = fs.existsSync(path.join(root, 'reports/source-crop-answer-review-600.json'))
  ? readJson('reports/source-crop-answer-review-600.json')
  : { questions: [] };
const productionUrl = 'https://b2driver.ivstech.store/data/questions.json';
let productionQuestions = null;
let productionCheckError = null;
try {
  const response = await fetch(productionUrl, { signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  productionQuestions = await response.json();
  if (!Array.isArray(productionQuestions)) throw new Error('Production response is not an array');
} catch (error) {
  productionCheckError = error.message;
}
const sourcePdf = path.join(root, manifest.sourceDocument || '');
const fullById = new Map((priorFull.issues || []).map((x) => [x.n, x]));
const postById = new Map([
  ...(priorPost.content?.issues || []).map((x) => [x.id, x]),
  ...(priorPost.visual?.issues || []).map((x) => [x.id, x])
]);
const priorAnswerById = new Map((Array.isArray(priorAnswers) ? priorAnswers : []).map((x) => [x.id, x]));
const cropReviewById = new Map((cropAnswerReview.questions || []).map((x) => [x.id, x]));
const norm = (s) => String(s ?? '').normalize('NFC').toLocaleLowerCase('vi').replace(/\s+/g, ' ').trim();
const sha256 = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const ids = selectedId ? [selectedId] : Array.from({ length: 600 }, (_, i) => i + 1);
const rows = [];

for (const id of ids) {
  const q = data.find((item) => item.id === id);
  const issues = [];
  const sourceEvidence = q?.sourceQuestionImage || `assets/source-questions/q${String(id).padStart(3, '0')}.webp`;
  const sourcePath = path.join(root, sourceEvidence);
  const sourceExists = fs.existsSync(sourcePath);
  const sourceBytes = sourceExists ? fs.statSync(sourcePath).size : 0;
  const sourceHash = sourceExists ? sha256(sourcePath) : null;
  const prior = fullById.get(id);
  const post = postById.get(id);
  const answerEvidence = priorAnswerById.get(id);
  const cropReview = cropReviewById.get(id);
  const productionQ = productionQuestions?.find((item) => item.id === id);
  const productionDiffFields = q && productionQ
    ? [...new Set([...Object.keys(q), ...Object.keys(productionQ)])].filter((key) => JSON.stringify(q[key]) !== JSON.stringify(productionQ[key]))
    : [];
  const cropReviewImage = cropReview?.sourceCrop ? path.join(root, cropReview.sourceCrop) : null;
  const cropReviewValid = Boolean(q && cropReview && ['MATCH', 'MATCHED_BY_PRINTED_QUESTION_NUMBER_PATH_MISMATCH'].includes(cropReview.reviewStatus)
    && Number.isInteger(cropReview.cropMarkerIndex)
    && cropReview.cropMarkerIndex === q.correctIndex
    && cropReview.localCorrectIndex === q.correctIndex
    && cropReview.localAnswer === q.options?.[q.correctIndex]
    && cropReviewImage && fs.existsSync(cropReviewImage)
    && sha256(cropReviewImage) === cropReview.sourceCropSha256);

  if (!q) issues.push({ type: 'STRUCTURE', severity: 'CRITICAL', detail: 'Missing question ID' });
  else {
    if (q.number !== id) issues.push({ type: 'STRUCTURE', severity: 'CRITICAL', detail: `number=${q.number}, expected ${id}` });
    if (!q.question?.trim()) issues.push({ type: 'STRUCTURE', severity: 'CRITICAL', detail: 'Question text is empty' });
    if (!Array.isArray(q.options) || q.options.length < 2 || q.options.some((x) => typeof x !== 'string' || !x.trim())) issues.push({ type: 'STRUCTURE', severity: 'CRITICAL', detail: 'Missing/empty answer option' });
    if (Array.isArray(q.options) && new Set(q.options.map(norm)).size !== q.options.length) issues.push({ type: 'CONTENT', severity: 'MAJOR', detail: 'Duplicate options' });
    if (!Number.isInteger(q.correctIndex) || q.correctIndex < 0 || q.correctIndex >= (q.options?.length || 0)) issues.push({ type: 'ANSWER', severity: 'CRITICAL', detail: `Invalid correctIndex ${q.correctIndex}` });
    if (!q.explanation?.trim()) issues.push({ type: 'EXPLANATION', severity: 'MAJOR', detail: 'Missing explanation' });
    if (/[\uFFFDÿ]|Cảý\s*\d+\s*vàý/i.test([q.question, ...(q.options || []), q.explanation || ''].join(' '))) issues.push({ type: 'CONTENT', severity: 'MAJOR', detail: 'Known OCR/corruption pattern detected' });
    if (q.quality?.needsReview) issues.push({ type: 'CONTENT', severity: 'REVIEW', detail: 'Dataset quality.needsReview flag is set' });
    if (productionQuestions && !productionQ) issues.push({ type: 'PRODUCTION_DRIFT', severity: 'CRITICAL', detail: 'Question is missing from production dataset' });
    else if (productionDiffFields.length) issues.push({ type: 'PRODUCTION_DRIFT', severity: 'REVIEW', detail: `Production differs in fields: ${productionDiffFields.join(', ')}` });
    if (prior?.problems?.length && !cropReviewValid) issues.push({ type: 'EVIDENCE_CONFLICT', severity: 'REVIEW', detail: `Prior OCR/reference audit flags not cleared by a hash-matched source-crop review: ${prior.problems.join('; ')}` });
    if (post?.type === 'ocr-artifact' || post?.type === 'duplicate-option') issues.push({ type: 'CONTENT', severity: 'REVIEW', detail: `Prior audit finding: ${post.type} (${post.detail})` });
    if (q.requiresVisual && !q.visual) issues.push({ type: 'IMAGE', severity: 'CRITICAL', detail: 'Required illustration path missing' });
    if (q.visual && !fs.existsSync(path.join(root, q.visual))) issues.push({ type: 'IMAGE', severity: 'CRITICAL', detail: `Illustration file missing: ${q.visual}` });
  }
  if (!sourceExists) issues.push({ type: 'IMAGE', severity: 'CRITICAL', detail: `Source crop missing: ${sourceEvidence}` });
  else if (sourceBytes < 1000) issues.push({ type: 'IMAGE', severity: 'REVIEW', detail: `Source crop unusually small (${sourceBytes} bytes)` });
  if (!sourcePdf) issues.push({ type: 'SOURCE', severity: 'REVIEW', detail: `Declared source PDF not present: ${manifest.sourceDocument}` });
  if ((!answerEvidence || !['verified-with-source-crop', 'manual-source-verified'].includes(answerEvidence.status) || !answerEvidence.sourceEvidenceExists) && !cropReviewValid) issues.push({ type: 'ANSWER', severity: 'REVIEW', detail: 'Prior answer audit lacks a source-crop verification record' });

  rows.push({
    id,
    status: issues.some((x) => x.severity === 'CRITICAL' || x.severity === 'MAJOR') ? 'FAIL' : 'NEEDS_MANUAL_REVIEW',
    source: { document: manifest.sourceDocument, version: manifest.sourceVersion, page: q?.source?.page ?? null, crop: sourceEvidence, cropExists: sourceExists, cropBytes: sourceBytes, cropSha256: sourceHash, pdfPresent: fs.existsSync(sourcePdf) },
    question: q?.question ?? null,
    options: q?.options ?? [],
    correctIndex: q?.correctIndex ?? null,
    explanation: q?.explanation ?? null,
    illustration: { required: Boolean(q?.requiresVisual), path: q?.visual ?? null, exists: Boolean(q?.visual && fs.existsSync(path.join(root, q.visual))) },
    explanationSource: q?.explanationSource ?? null,
    production: productionQ ? { matchesLocal: productionDiffFields.length === 0, differingFields: productionDiffFields, correctIndex: productionQ.correctIndex } : null,
    priorAnswerAudit: answerEvidence ? { status: answerEvidence.status, verificationType: answerEvidence.verificationType, sourceEvidencePath: answerEvidence.sourceEvidencePath } : null,
    currentCropAnswerReview: cropReviewValid ? { status: cropReview.reviewStatus, sourceCrop: cropReview.sourceCrop, sourceCropSha256: cropReview.sourceCropSha256, reviewedAt: cropAnswerReview.reviewedAt } : null,
    issues
  });
}

const allData = data;
const categoryCounts = Object.fromEntries([...new Set(allData.map((q) => q.group || 'UNCLASSIFIED'))].map((group) => [group, allData.filter((q) => (q.group || 'UNCLASSIFIED') === group).length]));
const summary = {
  status: 'INCOMPLETE',
  checked: rows.length,
  total: 600,
  structurallyValidCount: rows.filter((r) => !r.issues.some((x) => x.type === 'STRUCTURE' && x.severity === 'CRITICAL')).length,
  fullyComparedWithSource: 0,
  evidenceBackedPass: 0,
  textOrOptionErrorQuestions: rows.filter((r) => r.issues.some((x) => x.type === 'CONTENT')).length,
  answerErrorQuestions: rows.filter((r) => r.issues.some((x) => x.type === 'ANSWER' && x.severity !== 'REVIEW')).length,
  answerDisputeQuestions: rows.filter((r) => r.issues.some((x) => x.type === 'EVIDENCE_CONFLICT' || (x.type === 'ANSWER' && x.severity === 'REVIEW'))).length,
  sourceCropAnswerReviewQuestions: rows.filter((r) => r.currentCropAnswerReview).length,
  sourceCropAnswerReviewPathAnomalies: rows.filter((r) => r.currentCropAnswerReview?.status === 'MATCHED_BY_PRINTED_QUESTION_NUMBER_PATH_MISMATCH').length,
  sourceCropAnswerReviewUnverifiedMappings: cropAnswerReview.questions?.filter((x) => x.reviewStatus === 'UNVERIFIED_SOURCE_CROP_ID_MISMATCH').length ?? 0,
  productionDriftQuestions: rows.filter((r) => r.production && !r.production.matchesLocal).length,
  explanationIssueQuestions: rows.filter((r) => r.issues.some((x) => x.type === 'EXPLANATION')).length,
  explanationsFromTemplate: allData.filter((q) => q.explanationSource === 'verified-curated').length,
  explanationsNotDirectlyCompared: rows.length,
  imageIssueQuestions: rows.filter((r) => r.issues.some((x) => x.type === 'IMAGE')).length,
  manualReviewQuestions: rows.filter((r) => r.status !== 'PASS').length,
  unverifiedAgainstCurrentOfficialSet: rows.length,
  categoryCounts,
  source: { document: manifest.sourceDocument, version: manifest.sourceVersion, pdfPresent: fs.existsSync(sourcePdf), declaredOfficialCurrentSetVerified: Boolean(manifest.officialCurrentSetVerified) },
  production: { url: productionUrl, checkedByThisRun: Boolean(productionQuestions), questionCount: productionQuestions?.length ?? null, sha256: productionQuestions ? crypto.createHash('sha256').update(JSON.stringify(productionQuestions)).digest('hex') : null, error: productionCheckError },
  limitations: ['Source PDF is absent from the repository.', 'Presence of a page crop or previous generated audit record is not equivalent to a human visual comparison.', 'Current official question set and current regulations have not been established.']
};

const reportDir = path.join(root, 'reports');
fs.mkdirSync(reportDir, { recursive: true });
fs.writeFileSync(path.join(reportDir, 'audit-600-details.json'), JSON.stringify({ generatedAt: new Date().toISOString(), summary, questions: rows }, null, 2) + '\n');
const failureRows = rows.filter((r) => r.status !== 'PASS');
const csv = ['id,status,issueTypes,details,sourceCrop,sourcePage', ...failureRows.map((r) => [r.id, r.status, [...new Set(r.issues.map((x) => x.type))].join('|'), r.issues.map((x) => x.detail).join(' | '), r.source.crop, r.source.page ?? ''].map((v) => `"${String(v).replaceAll('"', '""')}"`).join(','))].join('\n');
fs.writeFileSync(path.join(reportDir, 'audit-600-failures.csv'), csv + '\n');
fs.writeFileSync(path.join(reportDir, 'audit-600-summary.md'), `# Audit 600 câu GPLX B2\n\n- **Kết luận:** INCOMPLETE\n- **Số câu quét:** ${rows.length}/${summary.total}${selectedId ? ` (chỉ câu ${selectedId})` : ''}\n- **Đối chiếu đầy đủ với tài liệu nguồn:** ${summary.fullyComparedWithSource}\n- **Đạt có bằng chứng đầy đủ:** ${summary.evidenceBackedPass}\n- **Có dấu hiệu lỗi câu chữ/phương án:** ${summary.textOrOptionErrorQuestions}\n- **Mâu thuẫn đáp án còn lại:** ${summary.answerDisputeQuestions}\n- **Đáp án đã so với marker trên crop:** ${summary.sourceCropAnswerReviewQuestions}; bất thường đường dẫn ${summary.sourceCropAnswerReviewPathAnomalies}; mapping còn chưa xác minh ${summary.sourceCropAnswerReviewUnverifiedMappings}\n- **Lỗi đáp án đã xác minh trực tiếp trong lần audit này:** ${summary.answerErrorQuestions} (chưa đủ nguồn để xác nhận)\n- **Khác biệt dữ liệu production/local:** ${summary.productionDriftQuestions}\n- **Thiếu giải thích:** ${summary.explanationIssueQuestions}; ${summary.explanationsFromTemplate} explanation dạng curated/template chưa được so với nguồn\n- **Vấn đề hình ảnh/tệp nguồn:** ${summary.imageIssueQuestions}\n- **Cần rà soát thủ công hoặc có issue:** ${summary.manualReviewQuestions}\n- **Chưa đối chiếu được bộ đề chính thức hiện hành:** ${summary.unverifiedAgainstCurrentOfficialSet}\n- **Nguồn khai báo:** ${manifest.sourceDocument}, phiên bản ${manifest.sourceVersion}; PDF ${summary.source.pdfPresent ? 'có trong repo' : 'không có trong repo'}.\n\n## Số lượng theo nhóm\n\n${Object.entries(categoryCounts).map(([k, v]) => `- ${k}: ${v}`).join('\n')}\n\n## Giới hạn\n\n${summary.limitations.map((x) => `- ${x}`).join('\n')}\n\nXem [audit-600-details.json](./audit-600-details.json), [audit-600-failures.csv](./audit-600-failures.csv) và [audit-600-evidence.md](./audit-600-evidence.md).\n`);
fs.writeFileSync(path.join(reportDir, 'audit-600-evidence.md'), `# Bằng chứng audit 600 câu\n\n| Câu | Trang khai báo | Ảnh crop | SHA-256 crop | Answer crop review | Bằng chứng đáp án cũ | Trạng thái lần chạy |\n|---:|---:|---|---|---|---|---|\n${rows.map((r) => `| ${r.id} | ${r.source.page ?? '—'} | ${r.source.cropExists ? `[${r.source.crop}]` : 'MISSING'} | ${r.source.cropSha256 ?? '—'} | ${r.currentCropAnswerReview?.status ?? 'not reviewed'} | ${r.priorAnswerAudit?.status ?? 'none'} | ${r.status} |`).join('\n')}\n\n**Giới hạn bằng chứng:** Crop review chỉ xác nhận answer marker với correctIndex ở các ID được liệt kê trong [source-crop-answer-review-600.json](./source-crop-answer-review-600.json); nó không xác minh câu chữ/phương án của toàn bộ dataset. Câu 516 thiếu crop đúng ID. PDF nguồn không có trong repository; không có đối chiếu đầy đủ 600 câu.\n`);
console.log(JSON.stringify(summary, null, 2));
if (summary.status !== 'PASS' || rows.some((r) => r.issues.some((x) => x.severity === 'CRITICAL' || x.severity === 'MAJOR'))) process.exitCode = 1;
