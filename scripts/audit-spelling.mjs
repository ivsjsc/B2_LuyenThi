/**
 * audit-spelling.mjs — quét toàn bộ chính tả / typing-error / encoding cho dataset 600 câu.
 *
 * Quét các trường text: question, options[], explanation. Phát hiện:
 *  1. TYPO_MAP (scripts/spelling-rules.mjs) — từ điển lỗi đã đối soát với tài
 *     liệu chuẩn, độ tin cậy HIGH, auto-fixable qua scripts/apply-spelling-fixes.mjs.
 *  2. Quy tắc định dạng an toàn (HIGH): NOT_NFC, DOUBLE_SPACE, SPACE_BEFORE_PUNCT,
 *     EDGE_SPACE, CONTROL/REPLACEMENT char, HTML entity, MISSING_SPACE_AFTER_PUNCT.
 *  3. Heuristics REPORT-ONLY (LOW, cần người triage): STUCK_WORD (dính chữ),
 *     W_ANOMALY (token chứa w, trừ mã biển W.xxx), DIGIT_WORD_GLUE (số dính chữ).
 *
 * Không sửa đổi dữ liệu. Xuất reports/spelling-findings.json:
 *   { id, field, originalText, suggestedText, reason, rule, confidence }
 * Exit 1 khi còn finding auto-fixable (quality gate); exit 0 khi sạch.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TYPO_MAP } from './spelling-rules.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(fs.readFileSync(path.join(root, 'data', 'questions.json'), 'utf8'));

const RULES_SAFE = [
  { rule: 'CONTROL_CHAR', re: /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, confidence: 'high' },
  { rule: 'REPLACEMENT_CHAR', re: /\uFFFD/g, confidence: 'high' },
  { rule: 'HTML_ENTITY', re: /&(?:amp|lt|gt|nbsp|#\d+);/g, confidence: 'high' },
  { rule: 'SPACE_BEFORE_PUNCT', re: / [,.:;!?]/g, confidence: 'high' },
  { rule: 'DOUBLE_SPACE', re: /\S {2,}\S/g, confidence: 'high' },
  { rule: 'MISSING_SPACE_AFTER_PUNCT', re: /[,;:](?=\p{L}{2,})/gu, confidence: 'high' },
];

// Whitelist token 'w' hợp lệ (từ mượn) + mã biển QCVN (W.xxx) để giảm false-positive.
const W_WHITELIST = new Set(['w', 'wifi', 'zoom', 'west', 'new']);

const findings = [];

function textFields(q) {
  const out = [];
  if (typeof q.question === 'string') out.push(q.question);
  for (const o of q.options || []) if (typeof o === 'string') out.push(o);
  if (typeof q.explanation === 'string' && q.explanation) out.push(q.explanation);
  return out;
}

function fieldLabel(q, txt) {
  if (txt === q.question) return 'question';
  const i = (q.options || []).indexOf(txt);
  if (i >= 0) return `options[${i}]`;
  return 'explanation';
}

const normalizeToken = (t) => t.toLowerCase().replace(/[^\p{L}\p{M}'-]/gu, '');
const VOWELS = /[aeiouyoăâêôơưàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ]/i;

// Corpus vocabulary + tần suất token cho heuristic STUCK_WORD / DIGIT_WORD_GLUE.
const vocab = new Set();
const tokenFreq = new Map();
for (const q of data) {
  for (const txt of textFields(q)) {
    for (const tok of txt.split(/\s+/)) {
      const nt = normalizeToken(tok);
      if (nt.length >= 2) vocab.add(nt);
      if (nt) tokenFreq.set(nt, (tokenFreq.get(nt) || 0) + 1);
    }
  }
}
const countOccurrences = (t) => tokenFreq.get(t.toLowerCase()) || 0;

/** Thử tách token dính chữ thành 2 từ đều có trong corpus (xảy ra 1 lần). */
function splitStuck(token) {
  const t = token.toLowerCase();
  if (t.length < 6) return null;
  for (let i = 2; i < t.length - 1; i++) {
    const a = t.slice(0, i), b = t.slice(i);
    if (a.length >= 2 && b.length >= 2 && VOWELS.test(a) && VOWELS.test(b) && vocab.has(a) && vocab.has(b)) {
      return [a, b];
    }
  }
  return null;
}

for (const q of data) {
  for (const txt of textFields(q)) {
    const field = fieldLabel(q, txt);
    const add = (patch) => findings.push({ id: q.id, field, originalText: txt, ...patch });

    // 1) TYPO_MAP
    for (const t of TYPO_MAP) {
      t.re.lastIndex = 0;
      if (t.re.test(txt)) {
        t.re.lastIndex = 0;
        add({ rule: 'TYPO_MAP', reason: t.reason, confidence: 'high', suggestedText: txt.replace(t.re, t.fix) });
      }
    }

    // 2) Quy tắc định dạng an toàn
    if (txt !== txt.normalize('NFC')) add({ rule: 'NOT_NFC', confidence: 'high', reason: 'chuỗi chưa chuẩn NFC', suggestedText: txt.normalize('NFC') });
    for (const r of RULES_SAFE) {
      r.re.lastIndex = 0;
      const m = txt.match(r.re);
      if (m) add({ rule: r.rule, confidence: r.confidence, reason: `phát hiện ${r.rule}: ${JSON.stringify(m[0])}`, suggestedText: null });
    }
    if (txt !== txt.trim()) add({ rule: 'EDGE_SPACE', confidence: 'high', reason: 'khoảng trắng đầu/cuối', suggestedText: txt.trim() });

    // 3) Heuristics report-only
    for (const tok of txt.split(/\s+/)) {
      const nt = normalizeToken(tok);
      if (!nt) continue;
      // mã biển W.xxx / S.xx luôn hợp lệ -> loại
      if (/w/i.test(nt) && !W_WHITELIST.has(nt) && !/w\./i.test(tok) && !/^w?\d/.test(nt)) {
        add({ rule: 'W_ANOMALY', confidence: 'low', reason: `token chứa 'w': "${nt}" — kiểm tra OCR nhầm v/y`, suggestedText: null });
      }
      if (nt.length >= 6 && countOccurrences(nt) === 1) {
        const parts = splitStuck(nt);
        if (parts) add({ rule: 'STUCK_WORD', confidence: 'low', reason: `có thể dính chữ: "${nt}" = "${parts[0]} ${parts[1]}"`, suggestedText: null });
      }
      // số dính chữ ("1và2", "được45"): bỏ qua đơn vị dm3/cm3/km/kg và mã biển 1 chữ+d số
      const glueProbe = tok.toLowerCase().replace(/(?:cm|km|kg)(?:3|2)?/g, '').replace(/\d+(?:m|g)(?=[\s;,.]|$)/g, '');
      if (/(?:\p{L}{2,}\d|\d\p{L}{2,})/u.test(glueProbe) && !/^(?:[a-z]\d+|\d+[a-z])[.,;:]?$/i.test(glueProbe)) {
        add({ rule: 'DIGIT_WORD_GLUE', confidence: 'low', reason: `số dính chữ trong token ${JSON.stringify(tok)}`, suggestedText: null });
      }
    }
  }
}

// De-dup theo id+field+rule+reason
const seen = new Set();
const uniq = findings.filter((f) => {
  const k = `${f.id}|${f.field}|${f.rule}|${f.reason}`;
  if (seen.has(k)) return false;
  seen.add(k);
  return true;
});

const autoFixable = uniq.filter((f) => f.confidence === 'high');
const reportOnly = uniq.filter((f) => f.confidence === 'low');

const out = {
  generatedAt: new Date().toISOString(),
  scope: 'question, options[], explanation của 600 câu',
  totals: { findings: uniq.length, autoFixable: autoFixable.length, reportOnly: reportOnly.length },
  byRule: uniq.reduce((acc, f) => ((acc[f.rule] = (acc[f.rule] || 0) + 1), acc), {}),
  findings: uniq,
};
fs.mkdirSync(path.join(root, 'reports'), { recursive: true });
fs.writeFileSync(path.join(root, 'reports', 'spelling-findings.json'), JSON.stringify(out, null, 2) + '\n');

console.log(`Spelling audit: ${uniq.length} findings (${autoFixable.length} auto-fixable, ${reportOnly.length} report-only).`);
console.log('By rule:', JSON.stringify(out.byRule));
for (const f of uniq) console.log(`  [${f.confidence}][${f.rule}] Q${f.id} ${f.field}: ${f.reason}`);
process.exitCode = autoFixable.length > 0 ? 1 : 0;
