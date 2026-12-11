export const DENOMINATORS = [3, 4, 5, 6, 8, 10];
export const STORAGE_KEY = 'orbit-math-v1';

export function generateQuestion(random = Math.random) {
  const d = DENOMINATORS[Math.floor(random() * DENOMINATORS.length)];
  const a = 1 + Math.floor(random() * (d - 2));
  const b = 1 + Math.floor(random() * (d - a - 1));
  return { d, a, b };
}

export function createMission(random = Math.random) {
  const questions = [];
  while (questions.length < 6) {
    // A bounded search also works with a deterministic random source.
    let q;
    for (let attempt = 0; attempt < 30; attempt++) {
      q = generateQuestion(random);
      if (!questions.some(p => p.d === q.d && p.a === q.a && p.b === q.b)) break;
    }
    questions.push({ ...q, kind: questions.length < 3 ? 'model' : 'number' });
  }
  return {
    version: 1, id: globalThis.crypto.randomUUID(), unit: 'F-A1', questions,
    current: 0, responses: questions.map(() => ({ selected: [], numerator: '', denominator: '', help: 0, attempts: 0, complete: false }))
  };
}

export function checkFraction(numerator, denominator, q) {
  const n = String(numerator).trim();
  const d = String(denominator).trim();
  if (!/^\d{1,4}$/.test(n) || !/^\d{1,4}$/.test(d) || Number(d) === 0) return 'invalid';
  return Number(n) * q.d === (q.a + q.b) * Number(d) ? 'correct' : 'incorrect';
}

export function checkModel(selected, q) {
  return selected.length === q.a + q.b;
}

export function isValidMission(m) {
  if (m?.version === 2) return isCurriculumMission(m);
  if (!m || m.version !== 1 || m.unit !== 'F-A1' || typeof m.id !== 'string' || !Number.isInteger(m.current) || m.current < 0 || m.current > 5) return false;
  if (!Array.isArray(m.questions) || m.questions.length !== 6 || !Array.isArray(m.responses) || m.responses.length !== 6) return false;
  return m.questions.every((q, i) => {
    const r = m.responses[i];
    return q && DENOMINATORS.includes(q.d) && Number.isInteger(q.a) && Number.isInteger(q.b) && q.a > 0 && q.b > 0 && q.a + q.b < q.d
      && q.kind === (i < 3 ? 'model' : 'number') && r && Array.isArray(r.selected)
      && r.selected.every(v => Number.isInteger(v) && v >= 0 && v < q.d) && new Set(r.selected).size === r.selected.length
      && typeof r.numerator === 'string' && /^\d{0,4}$/.test(r.numerator)
      && typeof r.denominator === 'string' && /^\d{0,4}$/.test(r.denominator)
      && Number.isInteger(r.help) && r.help >= 0 && r.help <= 2 && Number.isInteger(r.attempts) && r.attempts >= 0
      && typeof r.complete === 'boolean'
      && (!r.complete || (q.kind === 'model' ? checkModel(r.selected, q) : checkFraction(r.numerator, r.denominator, q) === 'correct'))
      && (i >= m.current || r.complete) && (i <= m.current || !r.complete);
  });
}

export function loadMission(storage) {
  const raw = storage.getItem(STORAGE_KEY);
  if (raw === null) return null;
  const m = JSON.parse(raw);
  if (!isValidMission(m)) throw new Error('저장된 탐사를 읽을 수 없어요.');
  return m;
}

export function saveMission(storage, mission) {
  storage.setItem(STORAGE_KEY, JSON.stringify(mission));
}
import { isCurriculumMission } from './curriculum.js';
