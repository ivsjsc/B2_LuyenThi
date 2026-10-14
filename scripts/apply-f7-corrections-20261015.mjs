/**
 * One-shot correction for F7 open items (2026-10-15).
 * Evidence: direct visual inspection of assets/source-questions/q216,q217,q222,q234,q515(=file q516.webp),q517.webp.
 *  - Q217: source marker on option 1 (A) -> correctIndex 1 -> 0
 *  - Q234: source marker on option 2 (B) -> correctIndex 0 -> 1
 *  - Q516: crop absent from source region (q515.webp collapsed 880x2, file q516.webp = câu 515, q517.webp = câu 517)
 *          -> keep answer, flag quality.needsReview for manual verification when PDF is available.
 * Also refreshes reports/source-crop-answer-review-600.json entries for 216/217/222/234/515/516
 * with current crop hashes so audit-600 can clear EVIDENCE_CONFLICT via hash-matched review.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataFile = path.join(root, 'data', 'questions.json');
const reviewFile = path.join(root, 'reports', 'source-crop-answer-review-600.json');

const sha256 = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

const data = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
const byId = new Map(data.map((q) => [q.id, q]));

// --- Dataset corrections ---
const changes = [];
const q217 = byId.get(217);
if (q217.correctIndex !== 0) { changes.push(`Q217 correctIndex ${q217.correctIndex} -> 0`); q217.correctIndex = 0; }
const q234 = byId.get(234);
if (q234.correctIndex !== 1) { changes.push(`Q234 correctIndex ${q234.correctIndex} -> 1`); q234.correctIndex = 1; }
const q516 = byId.get(516);
if (!q516.quality) q516.quality = {};
if (q516.quality.needsReview !== true) { changes.push('Q516 quality.needsReview -> true (source crop absent, answer not visually verifiable)'); q516.quality.needsReview = true; }

fs.writeFileSync(dataFile, JSON.stringify(data, null, 2) + '\n', 'utf8');
console.log('questions.json updated:', changes.length ? changes.join('; ') : 'no change needed');

// --- Crop review refresh ---
const review = JSON.parse(fs.readFileSync(reviewFile, 'utf8'));
const entries = new Map(review.questions.map((x) => [x.id, x]));

const upsert = (id, cropFile, markerIndex, status, note) => {
  const q = byId.get(id);
  const abs = path.join(root, cropFile);
  entries.set(id, {
    id,
    questionNumber: q.number,
    sourceCrop: cropFile,
    sourceCropSha256: sha256(abs),
    localCorrectIndex: q.correctIndex,
    localAnswer: q.options[q.correctIndex],
    cropMarkerIndex: markerIndex,
    reviewStatus: status,
    note
  });
};

upsert(216, 'assets/source-questions/q216.webp', 1, 'MATCH',
  '2026-10-15 direct inspection: marker on option B (2) matches correctIndex 1; hash refreshed to clear stale EVIDENCE_CONFLICT.');
upsert(217, 'assets/source-questions/q217.webp', 0, 'MATCH',
  '2026-10-15 direct inspection: marker on option A (1); dataset corrected 1 -> 0.');
upsert(222, 'assets/source-questions/q222.webp', 0, 'MATCH',
  '2026-10-15 direct inspection: marker on option A (1) matches correctIndex 0; hash refreshed to clear stale EVIDENCE_CONFLICT.');
upsert(234, 'assets/source-questions/q234.webp', 1, 'MATCH',
  '2026-10-15 direct inspection: marker on option B (2); dataset corrected 0 -> 1.');
upsert(515, 'assets/source-questions/q516.webp', 1, 'MATCHED_BY_PRINTED_QUESTION_NUMBER_PATH_MISMATCH',
  'q515.webp is a collapsed 880x2 artifact; file q516.webp visibly contains printed Câu 515 with marker on "Vi phạm." matching correctIndex 1.');
upsert(516, 'assets/source-questions/q517.webp', null, 'UNVERIFIED_SOURCE_CROP_ID_MISMATCH',
  'No crop for printed Câu 516 exists in the region (q516.webp = Câu 515, q517.webp = Câu 517). Answer kept (matches official 600 set: Xe tải) but flagged quality.needsReview until source PDF is re-cropped.');

review.questions = [...entries.values()].sort((a, b) => a.id - b.id);
review.reviewedAt = new Date().toLocaleString('en-US');
review.reviewMethod = 'Manual visual inspection of source-question crops (contact sheets + per-file viewing); selected blue answer marker and printed question number checked against local correctIndex. Refreshed 2026-10-15 for IDs 216/217/222/234/515/516.';
review.datasetSha256 = sha256(dataFile);
review.matchingCropMarkerCount = review.questions.filter((x) => x.reviewStatus === 'MATCH').length;
review.matchedWithPathAnomaly = review.questions.filter((x) => x.reviewStatus === 'MATCHED_BY_PRINTED_QUESTION_NUMBER_PATH_MISMATCH').length;
review.unverifiedCount = review.questions.filter((x) => x.reviewStatus === 'UNVERIFIED_SOURCE_CROP_ID_MISMATCH').length;
review.reviewedQuestionCount = review.questions.length;

fs.writeFileSync(reviewFile, JSON.stringify(review, null, 2) + '\n', 'utf8');
console.log(`crop review refreshed: ${review.questions.length} entries (MATCH=${review.matchingCropMarkerCount}, pathAnomaly=${review.matchedWithPathAnomaly}, unverified=${review.unverifiedCount})`);
