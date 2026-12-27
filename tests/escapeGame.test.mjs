import test from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
};

const { ESCAPE_ROOMS, getRoomById } = await import('../src/data/rooms.js');
const { getRandomQuest, CURRICULUM_PILLARS } = await import('../src/data/curriculum.js');
const {
  getState,
  setOption,
  recordClueSolved,
  recordRoomEscaped,
  getDailyAtticCompletedToday,
  normalizeState,
  resetAll,
} = await import('../src/state/gameState.js');

test('all 4 escape rooms cover the hybrid BC Grade 2/3 curriculum cleanly', () => {
  assert.equal(ESCAPE_ROOMS.length, 4);
  const bakery = getRoomById('bakery');
  const library = getRoomById('library');
  const greenhouse = getRoomById('greenhouse');
  const attic = getRoomById('attic');

  assert.equal(bakery.artifacts.length, 4);
  assert.deepEqual([...new Set(bakery.artifacts.map((a) => a.subject))].sort(), ['adst', 'math']);

  assert.equal(library.artifacts.length, 4);
  assert.deepEqual([...new Set(library.artifacts.map((a) => a.subject))].sort(), ['word', 'world']);

  assert.equal(greenhouse.artifacts.length, 4);
  assert.deepEqual([...new Set(greenhouse.artifacts.map((a) => a.subject))].sort(), ['artsPhe', 'science']);

  assert.equal(attic.artifacts.length, 6);
  const allPillars = CURRICULUM_PILLARS.map((p) => p.id).sort();
  assert.deepEqual(attic.artifacts.map((a) => a.subject).sort(), allPillars);
});

test('all room artifact positions stay safely inside room walls', () => {
  for (const room of ESCAPE_ROOMS) {
    for (const art of room.artifacts) {
      assert.ok(Math.abs(art.x) < room.width / 2 - 1.0, `${art.id} too close to side wall`);
      assert.ok(Math.abs(art.z) < room.depth / 2 - 1.0, `${art.id} too close to front/back wall`);
    }
  }
});

test('curriculum generates valid Grade 2 & Grade 3 clues for all 6 subjects', () => {
  for (const grade of [2, 3]) {
    for (const p of CURRICULUM_PILLARS) {
      const q = getRandomQuest(p.id, grade, null, {}, []);
      assert.ok(q && typeof q.prompt === 'string' && q.prompt.length > 5);
      assert.ok(Array.isArray(q.options) && q.options.length >= 2);
      assert.ok(q.options.includes(q.answer), `${p.id} grade ${grade} answer missing from options`);
    }
  }
});

test('gameState tracks clues, trophies, daily attic completion, and narrationMuted', () => {
  resetAll();
  setOption('narrationMuted', true);
  assert.equal(getState().narrationMuted, true);
  assert.equal(getState().muted, false);

  recordClueSolved({ subject: 'math', topicId: 'math_add_sub', prompt: 'What is 5+5?' });
  recordClueSolved({ subject: 'math', topicId: 'math_add_sub', prompt: 'What is 6+6?' });
  const r3 = recordClueSolved({ subject: 'math', topicId: 'math_add_sub', prompt: 'What is 7+7?' });
  assert.equal(r3.mastered, true);
  assert.equal(getState().stats.math, 3);
  assert.equal(getState().totalSolved, 3);

  const esc = recordRoomEscaped('attic', { timeSec: 124.4, trophyId: 'trophy_attic' });
  assert.equal(esc.ok, true);
  assert.equal(esc.newTrophy, true);
  assert.equal(esc.dailyJustCompleted, true);
  assert.equal(getDailyAtticCompletedToday(), true);

  const repaired = normalizeState({ gradeMode: 99, stats: { math: -5 }, roomsCompleted: { bakery: { wins: 'abc', bestSec: -1 } } });
  assert.equal(repaired.gradeMode, 2);
  assert.equal(repaired.stats.math, 0);
  assert.equal(repaired.roomsCompleted.bakery.wins, 0);
  assert.equal(repaired.roomsCompleted.bakery.bestSec, null);
});
