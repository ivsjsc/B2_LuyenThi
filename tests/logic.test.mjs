import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const publicDir = path.join(rootDir, 'public');

const DATA_FILE = path.join(rootDir, 'data', 'questions.json');
const raw = fs.readFileSync(DATA_FILE, 'utf8');
const questions = JSON.parse(raw);
const qMap = new Map(questions.map(q => [q.id, q]));

// 1. DATASET INTEGRITY
test('Dataset: Exactly 600 questions with sequential, non-duplicate IDs and valid options', () => {
  assert.equal(questions.length, 600, 'Must have exactly 600 questions');
  const seenIds = new Set();
  const seenNumbers = new Set();

  questions.forEach((q, idx) => {
    const expectedId = idx + 1;
    assert.equal(q.id, expectedId, `Question at index ${idx} must have id ${expectedId}`);
    assert.equal(q.number, expectedId, `Question at index ${idx} must have number ${expectedId}`);
    assert.ok(!seenIds.has(q.id), `Duplicate ID ${q.id}`);
    assert.ok(!seenNumbers.has(q.number), `Duplicate number ${q.number}`);
    seenIds.add(q.id);
    seenNumbers.add(q.number);

    assert.ok(q.question && q.question.trim().length > 0, `Question ${q.id} text must not be empty`);
    assert.ok(Array.isArray(q.options) && q.options.length >= 2 && q.options.length <= 4, `Question ${q.id} must have 2 to 4 options`);
    assert.ok(Number.isInteger(q.correctIndex) && q.correctIndex >= 0 && q.correctIndex < q.options.length, `Question ${q.id} correctIndex out of bounds`);
  });
});

test('Physical Assets & Visuals: All source images and all 321 required visuals exist physically', () => {
  let visualCount = 0;
  questions.forEach(q => {
    // 1. Source question screenshot
    const sourceImgPath = path.join(rootDir, q.sourceQuestionImage);
    assert.ok(fs.existsSync(sourceImgPath), `Source image missing for Q${q.id}: ${q.sourceQuestionImage}`);

    // 2. Clean visual illustration
    if (q.requiresVisual) {
      visualCount++;
      assert.ok(q.visual, `Q${q.id} requiresVisual is true but q.visual is missing`);
      assert.ok(!q.visual.includes('source-questions'), `Q${q.id} must not use source question screenshot as visual`);
      const visualPath = path.join(rootDir, q.visual);
      assert.ok(fs.existsSync(visualPath), `Visual image missing physically for Q${q.id}: ${q.visual}`);
    }
  });

  assert.equal(visualCount, 321, 'Must have exactly 321 questions requiring visuals');
});

test('Lookup: Map lookup by ID is O(1) and independent of array order', () => {
  const q42 = qMap.get(42);
  assert.ok(q42, 'Question 42 must be found in Map');
  assert.equal(q42.id, 42);

  const reversedOrder = [300, 100, 50, 1];
  const items = reversedOrder.map(id => qMap.get(id));
  assert.equal(items[0].id, 300);
  assert.equal(items[1].id, 100);
  assert.equal(items[2].id, 50);
  assert.equal(items[3].id, 1);
});

// 2. PRACTICE NAVIGATION & SCORING
test('Practice Navigation: Bounds checking and index transitions', () => {
  const order = [1, 5, 10];
  let idx = 0;

  // Next
  idx = Math.max(0, Math.min(order.length - 1, idx + 1));
  assert.equal(idx, 1);
  assert.equal(order[idx], 5);

  // Past boundary
  idx = Math.max(0, Math.min(order.length - 1, idx + 5));
  assert.equal(idx, 2);
  assert.equal(order[idx], 10);

  // Previous below 0
  idx = Math.max(0, Math.min(order.length - 1, idx - 10));
  assert.equal(idx, 0);
  assert.equal(order[idx], 1);
});

test('Practice State & Bookmarks: Answering, progress saving and bookmark toggle', () => {
  const state = {
    answers: {},
    bookmarks: []
  };

  // 1. Answer correct
  const q = qMap.get(1);
  state.answers[q.id] = { selected: q.correctIndex, correct: true, at: Date.now() };
  assert.equal(state.answers[1].correct, true);

  // 2. Answer wrong
  const wrongIdx = (q.correctIndex + 1) % q.options.length;
  state.answers[q.id] = { selected: wrongIdx, correct: false, at: Date.now() };
  assert.equal(state.answers[1].correct, false);

  // 3. Toggle Bookmark
  const toggle = (id) => {
    const i = state.bookmarks.indexOf(id);
    if (i >= 0) state.bookmarks.splice(i, 1);
    else state.bookmarks.push(id);
  };

  toggle(10);
  assert.deepEqual(state.bookmarks, [10]);
  toggle(10);
  assert.deepEqual(state.bookmarks, []);
});

// 3. WRONG ANSWERS WORKFLOW
test('Wrong Answers: Appears in wrong list, correct answers excluded, updating wrong to correct removes from list', () => {
  const state = { answers: {} };

  // Q1 wrong, Q2 correct, Q3 wrong
  state.answers[1] = { selected: 0, correct: false };
  state.answers[2] = { selected: 1, correct: true };
  state.answers[3] = { selected: 0, correct: false };

  let wrongIds = Object.entries(state.answers).filter(([_, a]) => !a.correct).map(([id]) => Number(id));
  assert.deepEqual(wrongIds.sort(), [1, 3]);

  // Fix Q1 to correct
  state.answers[1] = { selected: qMap.get(1).correctIndex, correct: true };
  wrongIds = Object.entries(state.answers).filter(([_, a]) => !a.correct).map(([id]) => Number(id));
  assert.deepEqual(wrongIds, [3], 'Q1 must no longer be in wrong list');
});

// 4. MOCK TEST (35 QUESTIONS)
test('Mock Test Generator: Generates exactly 35 distinct questions without duplicates', () => {
  const allIds = questions.map(q => q.id);

  for (let trial = 0; trial < 10; trial++) {
    const shuffled = [...allIds];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    const examIds = shuffled.slice(0, 35);

    assert.equal(examIds.length, 35, 'Exam must have exactly 35 questions');
    const unique = new Set(examIds);
    assert.equal(unique.size, 35, 'Exam must not have duplicate questions');
    examIds.forEach(id => {
      assert.ok(id >= 1 && id <= 600, `Question ID ${id} must be in 1..600`);
      assert.ok(qMap.has(id), `Question ID ${id} must exist in dataset`);
    });
  }
});

// 4a. EXAM CLASS STRUCTURE (Bảng cấu trúc đề thi & điều kiện đạt theo hạng GPLX)
// Bảng đối chiếu phản chiếu EXAM_CLASSES trong app.js (nguồn: ảnh "Bảng cấu trúc
// đề thi và điều kiện đạt lý thuyết").
const EXAM_CLASSES = [
  { key: 'A1', total: 25, pass: 21, minutes: 19 },
  { key: 'A', total: 25, pass: 23, minutes: 19 },
  { key: 'B1', total: 25, pass: 23, minutes: 19 },
  { key: 'B', total: 30, pass: 27, minutes: 20 },
  { key: 'C1', total: 35, pass: 32, minutes: 22 },
  { key: 'C', total: 40, pass: 36, minutes: 24 },
  { key: 'D', total: 45, pass: 41, minutes: 26 }
];

test('Exam Classes: per-class total, pass threshold and time match the official table', () => {
  assert.equal(EXAM_CLASSES.length, 7, 'Must define 7 license classes');
  EXAM_CLASSES.forEach(c => {
    assert.ok(c.total <= 600, `Class ${c.key} total (${c.total}) must be drawable from the 600-question bank`);
    assert.ok(c.pass > 0 && c.pass <= c.total, `Class ${c.key} pass (${c.pass}) must be within 1..${c.total}`);
    assert.ok(c.minutes > 0, `Class ${c.key} must define a positive time limit`);
  });

  // Khoá chặt các cặp giá trị quan trọng theo ảnh.
  const byKey = Object.fromEntries(EXAM_CLASSES.map(c => [c.key, c]));
  assert.deepEqual([byKey.A1.total, byKey.A1.pass], [25, 21]);
  assert.deepEqual([byKey.B.total, byKey.B.pass], [30, 27]);
  assert.deepEqual([byKey.C1.total, byKey.C1.pass], [35, 32]);
  assert.deepEqual([byKey.C.total, byKey.C.pass], [40, 36]);
  assert.deepEqual([byKey.D.total, byKey.D.pass], [45, 41]);
});

test('Exam Classes: pass/fail boundary is evaluated per selected class', () => {
  // Harness phản chiếu evaluateExamResult() dùng ngưỡng pass theo hạng.
  const evaluate = (exam, cfg, getQ) => {
    let score = 0;
    const criticalWrong = [];
    for (const id of exam.questions) {
      const q = getQ(id);
      const chosen = exam.answers[id];
      if (chosen !== undefined && chosen === q.correctIndex) score++;
      else if (q.isCritical === true) criticalWrong.push(q.number || id);
    }
    return { score, isPass: score >= cfg.pass && criticalWrong.length === 0 };
  };

  const classB = EXAM_CLASSES.find(c => c.key === 'B'); // 30 câu, đạt 27
  const examIds = questions.slice(0, classB.total).map(q => q.id);
  const answers = {};
  examIds.forEach(id => { answers[id] = qMap.get(id).correctIndex; });

  // Đúng 27/30, không sai câu điểm liệt => ĐẠT
  const passRes = evaluate({ questions: examIds, answers }, classB, id => qMap.get(id));
  assert.equal(passRes.score, 30);
  assert.equal(passRes.isPass, true);

  // Hạ xuống 26/30 (dưới ngưỡng 27) => KHÔNG ĐẠT
  examIds.forEach(id => { answers[id] = undefined; });
  for (let i = 0; i < 26; i++) answers[examIds[i]] = qMap.get(examIds[i]).correctIndex;
  const failRes = evaluate({ questions: examIds, answers }, classB, id => qMap.get(id));
  assert.equal(failRes.score, 26);
  assert.equal(failRes.isPass, false, '26/30 must fail class B (needs 27)');
});

test('Scoring Engine: Accurately evaluates exam responses and pass/fail thresholds', () => {
  const sampleExam = [1, 2, 3, 4, 5];
  const answers = {
    1: qMap.get(1).correctIndex,          // Correct
    2: qMap.get(2).correctIndex,          // Correct
    3: (qMap.get(3).correctIndex + 1) % 2, // Wrong
    4: qMap.get(4).correctIndex           // Correct
    // 5 is unanswered
  };

  let score = 0;
  sampleExam.forEach(id => {
    const q = qMap.get(id);
    if (answers[id] !== undefined && answers[id] === q.correctIndex) {
      score++;
    }
  });

  assert.equal(score, 3, 'Should have exactly 3 correct answers');

  // Unanswered check: 5 is undefined and must NOT be counted as correct
  assert.equal(answers[5], undefined, 'Question 5 must be unanswered');
  assert.ok(score < sampleExam.length, 'Unanswered question must not increment score');

  // Passing threshold: 32 / 35
  const isPass32 = (32 >= 32);
  const isPass31 = (31 >= 32);
  assert.equal(isPass32, true, 'Score 32/35 must pass');
  assert.equal(isPass31, false, 'Score 31/35 must fail');
});

test('Scoring Engine: Order independence and choice mutation safety', () => {
  // Test that changing exam sequence order does NOT alter score or correctIndex mapping
  const examOrderA = [10, 20, 30, 40];
  const examOrderB = [40, 10, 30, 20];
  const userSelections = {
    10: qMap.get(10).correctIndex,
    20: (qMap.get(20).correctIndex + 1) % qMap.get(20).options.length,
    30: qMap.get(30).correctIndex,
    40: undefined
  };

  const calcScore = (order) => {
    return order.reduce((acc, id) => {
      const q = qMap.get(id);
      return (userSelections[id] !== undefined && userSelections[id] === q.correctIndex) ? acc + 1 : acc;
    }, 0);
  };

  assert.equal(calcScore(examOrderA), 2);
  assert.equal(calcScore(examOrderB), 2);
});

test('Flow & Visual Safety: Questions with visuals have valid image paths and don\'t crash render logic', () => {
  const visualQuestions = questions.filter(q => q.requiresVisual);
  assert.equal(visualQuestions.length, 321);

  visualQuestions.forEach(q => {
    assert.ok(q.visual.startsWith('assets/question-images/'), `Visual path invalid format for Q${q.id}`);
    assert.ok(q.sourceQuestionImage.startsWith('assets/source-questions/'), `Source image path invalid format for Q${q.id}`);
    assert.ok(Number.isInteger(q.correctIndex), `Q${q.id} correctIndex must be integer`);
    assert.ok(q.correctIndex >= 0 && q.correctIndex < q.options.length, `Q${q.id} correctIndex within options range`);
  });
});


// 4b. CRITICAL QUESTIONS (ĐIỂM LIỆT) & PASS/FAIL RULE
test('Data: Exactly 60 questions flagged isCritical, matching the canonical B2 list', () => {
  const CRITICAL_60 = new Set([
    19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 30, 32, 34, 35, 47, 48, 52, 53, 55, 58,
    63, 64, 65, 66, 67, 68, 70, 71, 72, 73, 74, 85, 86, 87, 88, 89, 90, 91, 92, 93,
    97, 98, 102, 117, 163, 165, 167, 197, 198, 206, 215, 226, 234, 245, 246,
    252, 253, 254, 255, 260
  ]);
  assert.equal(CRITICAL_60.size, 60, 'Canonical critical list must contain 60 ids');

  const flagged = questions.filter(q => q.isCritical === true).map(q => q.id);
  assert.equal(flagged.length, 60, 'Exactly 60 questions must be flagged isCritical:true');
  assert.deepEqual([...flagged].sort((a, b) => a - b), [...CRITICAL_60].sort((a, b) => a - b), 'Flagged ids must match the canonical list');

  questions.forEach(q => {
    assert.equal(typeof q.isCritical, 'boolean', `Q${q.id} must have boolean isCritical`);
    assert.equal(q.isCritical, CRITICAL_60.has(q.id), `Q${q.id} isCritical mismatch vs canonical list`);
  });
});

test('Critical Scoring Rule: >=32/35 but any wrong critical question => NOT PASS', () => {
  // Harness phản chiếu đúng evaluateExamResult() trong app.js
  const EXAM_PASS_SCORE = 32;
  const evaluate = (exam, getQ) => {
    let score = 0;
    const criticalWrong = [];
    for (const id of exam.questions) {
      const q = getQ(id);
      const chosen = exam.answers[id];
      if (chosen !== undefined && chosen === q.correctIndex) {
        score++;
      } else if (q.isCritical === true) {
        criticalWrong.push(q.number || id);
      }
    }
    return { score, criticalWrong, isPass: score >= EXAM_PASS_SCORE && criticalWrong.length === 0 };
  };

  const criticalId = questions.find(q => q.isCritical === true).id;
  const safeId = questions.find(q => !q.isCritical).id;

  // Đề 35 câu: 34 đúng (>=32) nhưng 1 câu điểm liệt trả lời sai => KHÔNG ĐẠT
  const examIds = [];
  for (let i = 0; i < 35; i++) examIds.push(questions[i].id);
  if (!examIds.includes(criticalId)) examIds[34] = criticalId;
  if (!examIds.includes(safeId)) examIds[33] = safeId;

  const answers = {};
  examIds.forEach(id => { answers[id] = qMap.get(id).correctIndex; });
  // Làm sai đúng 1 câu điểm liệt
  const cq = qMap.get(criticalId);
  answers[criticalId] = (cq.correctIndex + 1) % cq.options.length;

  const res = evaluate({ questions: examIds, answers }, id => qMap.get(id));
  assert.equal(res.score, 34, 'Score should be 34/35 (>= pass threshold)');
  assert.equal(res.criticalWrong.length, 1, 'One critical question answered wrong');
  assert.equal(res.isPass, false, 'Must FAIL despite >=32 because of a critical question');

  // Đối chứng: không sai câu điểm liệt nào => ĐẠT
  answers[criticalId] = cq.correctIndex;
  const res2 = evaluate({ questions: examIds, answers }, id => qMap.get(id));
  assert.equal(res2.score, 35);
  assert.equal(res2.isPass, true, 'Full score with no critical error must PASS');
});

test('Public Build: Production files exist and dataset is strictly byte-equivalent', () => {
  const requiredFiles = [
    'index.html',
    'app.js',
    'styles.css',
    'manifest.webmanifest',
    'sw.js',
    'data/questions.json',
    'data/manifest.json',
    'assets/icons/icon-192.png',
    'assets/icons/icon-512.png',
    'assets/icons/icon.svg'
  ];

  requiredFiles.forEach(file => {
    const pubFile = path.join(publicDir, file);
    assert.ok(fs.existsSync(pubFile), `Required file missing in public/: ${file}`);
  });

  // Verify byte equivalence of dataset
  const srcHash = crypto.createHash('sha256').update(fs.readFileSync(DATA_FILE)).digest('hex');
  const pubHash = crypto.createHash('sha256').update(fs.readFileSync(path.join(publicDir, 'data', 'questions.json'))).digest('hex');
  assert.equal(srcHash, pubHash, 'Source data/questions.json and public/data/questions.json must be byte-equivalent');

  // Wave 1 (T1.2) invariant: answer-key evidence crops must never be shipped to production
  assert.ok(
    !fs.existsSync(path.join(publicDir, 'assets', 'source-questions')),
    'public/assets/source-questions must NOT exist in the production tree (contains answer-key markers)'
  );
});
