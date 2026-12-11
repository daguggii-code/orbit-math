import test from 'node:test';
import assert from 'node:assert/strict';
import { generateQuestion, createMission, checkFraction, checkModel, isValidMission, saveMission, loadMission, STORAGE_KEY } from '../src/engine.js';

test('all generated questions preserve the F-A1 constraints and their answers', () => {
  for (let d = 0; d < 6; d++) for (let a = 0; a < 10; a++) for (let b = 0; b < 10; b++) {
    const values = [(d + .5) / 6, a / 10, b / 10]; let i = 0;
    const q = generateQuestion(() => values[i++]);
    assert.ok(q.a > 0 && q.b > 0 && q.a + q.b < q.d);
    assert.equal(checkFraction(q.a + q.b, q.d, q), 'correct');
  }
});
test('unreduced and equivalent fractions are accepted without reduction', () => {
  const q = { a: 2, b: 2, d: 6 };
  for (const [n, d] of [[4, 6], [2, 3], [8, 12], ['004', '006']]) assert.equal(checkFraction(n, d, q), 'correct');
  assert.equal(checkFraction(3, 6, q), 'incorrect');
  for (const [n, d] of [['', 6], [4, 0], ['2.0', 3], [-2, -3], ['x', 6], [10000, 15000]]) assert.equal(checkFraction(n, d, q), 'invalid');
});
test('model completion requires the sum, not a specific arrangement', () => {
  const q = { a: 1, b: 2, d: 6 };
  assert.equal(checkModel([0, 3, 5], q), true);
  assert.equal(checkModel([0, 1], q), false);
});
test('a partially solved mission restores the exact problems, model, input, hints and progress', () => {
  const m = createMission();
  m.responses[0].selected = Array.from({ length: m.questions[0].a + m.questions[0].b }, (_, i) => i);
  m.responses[0].complete = true;
  m.current = 1; m.responses[1].selected = [0]; m.responses[1].help = 2; m.responses[1].attempts = 1;
  let raw;
  const storage = { getItem: () => raw ?? null, setItem: (key, value) => { assert.equal(key, STORAGE_KEY); raw = value; } };
  assert.equal(loadMission(storage), null);
  saveMission(storage, m);
  assert.deepEqual(loadMission(storage), m);
  const bad = structuredClone(m); bad.responses[0].selected = [0, 0];
  assert.equal(isValidMission(bad), false);
  raw = '{bad'; assert.throws(() => loadMission(storage));
  raw = JSON.stringify({ ...m, version: 2 }); assert.throws(() => loadMission(storage));
});
test('new missions have separate identities; all three models and all three answers can complete', () => {
  const m = createMission(); assert.notEqual(m.id, createMission().id);
  m.questions.forEach((q, i) => {
    m.current = i;
    const r = m.responses[i];
    if (q.kind === 'model') r.selected = Array.from({ length: q.a + q.b }, (_, j) => j);
    else { r.numerator = String(q.a + q.b); r.denominator = String(q.d); }
    r.complete = true;
    assert.ok(isValidMission(m));
  });
  assert.ok(m.responses.every(r => r.complete));
});
test('storage failures are surfaced to the caller', () => {
  assert.throws(() => saveMission({ setItem() { throw new Error('quota'); } }, createMission()), /quota/);
});
