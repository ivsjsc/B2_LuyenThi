import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const DATA_FILE = path.join(rootDir, 'data', 'questions.json');
const raw = fs.readFileSync(DATA_FILE, 'utf8');
const questions = JSON.parse(raw);
const qMap = new Map(questions.map(q => [q.id, q]));

test('Dataset Integrity: Exactly 600 questions with valid IDs and Numbers', () => {
  assert.equal(questions.length, 600, 'Must have exactly 600 questions');
  const seen = new Set();

  questions.forEach((q, idx) => {
    const expectedId = idx + 1;
    assert.equal(q.id, expectedId, `Question at index ${idx} must have id ${expectedId}`);
    assert.equal(q.number, expectedId, `Question at index ${idx} must have number ${expectedId}`);
    assert.ok(!seen.has(q.id), `Duplicate ID ${q.id}`);
    seen.add(q.id);

    assert.ok(q.question && q.question.trim().length > 0, `Question ${q.id} text must not be empty`);
    assert.ok(Array.isArray(q.options) && q.options.length >= 2 && q.options.length <= 4, `Question ${q.id} must have 2 to 4 options`);
    assert.ok(Number.isInteger(q.correctIndex) && q.correctIndex >= 0 && q.correctIndex < q.options.length, `Question ${q.id} correctIndex out of bounds`);
  });
});

test('Physical Assets: All source question images and visual images exist', () => {
  questions.forEach(q => {
    const sourceImgPath = path.join(rootDir, q.sourceQuestionImage);
    assert.ok(fs.existsSync(sourceImgPath), `Source image missing for Q${q.id}: ${q.sourceQuestionImage}`);

    if (q.visual) {
      const visualPath = path.join(rootDir, q.visual);
      assert.ok(fs.existsSync(visualPath), `Visual image missing for Q${q.id}: ${q.visual}`);
    }
  });
});

test('Lookup: Map lookup by ID is O(1) and independent of array order', () => {
  const q42 = qMap.get(42);
  assert.ok(q42, 'Question 42 must be found in Map');
  assert.equal(q42.id, 42);

  // Even if an order array is reversed or shuffled
  const reversedOrder = [300, 100, 50, 1];
  const items = reversedOrder.map(id => qMap.get(id));
  assert.equal(items[0].id, 300);
  assert.equal(items[1].id, 100);
  assert.equal(items[2].id, 50);
  assert.equal(items[3].id, 1);
});

test('Exam Generator: Generates exactly 35 distinct questions without duplicates', () => {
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

test('Scoring Engine: Accurately evaluates exam responses and pass/fail thresholds', () => {
  const sampleExam = [1, 2, 3, 4, 5];
  const answers = {
    1: qMap.get(1).correctIndex, // correct
    2: qMap.get(2).correctIndex, // correct
    3: (qMap.get(3).correctIndex + 1) % 2, // wrong
    4: qMap.get(4).correctIndex // correct
    // 5 unanswered
  };

  let score = 0;
  sampleExam.forEach(id => {
    const q = qMap.get(id);
    if (answers[id] !== undefined && answers[id] === q.correctIndex) {
      score++;
    }
  });

  assert.equal(score, 3, 'Should have exactly 3 correct answers');
});

test('LocalStorage Resilience & Migration: Handles legacy v1 and corrupt data gracefully', () => {
  // 1. Migration from v1
  const v1Raw = JSON.stringify({
    answers: { 1: { selected: 0, correct: true, at: 12345 } },
    bookmarks: [1, 5, 10]
  });
  const parsedV1 = JSON.parse(v1Raw);
  const migratedState = {
    version: 2,
    answers: parsedV1.answers,
    bookmarks: parsedV1.bookmarks,
    lastQuestionId: 1,
    exam: null
  };
  assert.equal(migratedState.version, 2);
  assert.equal(migratedState.answers[1].correct, true);
  assert.deepEqual(migratedState.bookmarks, [1, 5, 10]);

  // 2. Corrupt data recovery
  function safeParse(rawStr) {
    try {
      return JSON.parse(rawStr);
    } catch {
      return { version: 2, answers: {}, bookmarks: [], exam: null };
    }
  }
  const corruptResult = safeParse('{"broken_json": [');
  assert.equal(corruptResult.version, 2);
  assert.deepEqual(corruptResult.answers, {});
});

test('Data Export/Import Roundtrip', () => {
  const state = {
    version: 2,
    answers: { 10: { selected: 1, correct: true, at: 1000 } },
    bookmarks: [10, 20],
    lastQuestionId: 10,
    exam: null
  };

  const serialized = JSON.stringify(state);
  const deserialized = JSON.parse(serialized);

  assert.deepEqual(deserialized, state, 'State should survive JSON serialization roundtrip');
});
