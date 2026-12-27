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
const { MANOR_STORY, ROOM_STORIES, getRoomStory } = await import('../src/data/stories.js');
const {
  BLUEPRINT_META,
  createDayFloorplan,
  getDraftChoices,
  draftRoomOnFloorplan,
  markFloorplanRoomEscaped,
  isRoom46Escaped,
} = await import('../src/data/manorBlueprint.js');
const {
  generateRoomRun,
  canMakeWeight,
  tracePrismBeam,
  evaluateSafeDials,
  computeNextHint,
} = await import('../src/data/puzzleGenerator.js');
const {
  getState,
  setOption,
  recordClueSolved,
  recordRoomEscaped,
  getDailyAtticCompletedToday,
  advanceDay,
  normalizeState,
  resetAll,
} = await import('../src/state/gameState.js');

test('all 4 escape room DAGs are deadlock-free across Grades 2 & 3 and multiple seeds', () => {
  for (const room of ESCAPE_ROOMS) {
    for (const grade of [2, 3]) {
      for (const seed of [101, 202, 303]) {
        const run = generateRoomRun(room.id, grade, seed);
        assert.ok(run.items[run.masterKeyId], `${room.id} missing masterKey`);

        // Simulate collecting every reachable item until fixed point
        const inv = new Set();
        const solved = new Set();
        const activated = new Set();
        let progressed = true;
        let guard = 0;

        while (progressed && guard++ < 40) {
          progressed = false;
          for (const p of run.props) {
            if (activated.has(p.id)) continue;
            if (p.type === 'cupboard' && p.requiresItemId && !inv.has(p.requiresItemId)) continue;
            if (p.type === 'wallMap' && p.requiresItemId && !inv.has(p.requiresItemId)) continue;
            activated.add(p.id);
            if (p.revealsItemId && !inv.has(p.revealsItemId)) {
              inv.add(p.revealsItemId);
              progressed = true;
            }
            if (p.revealsItemIds) {
              for (const iid of p.revealsItemIds) {
                if (!inv.has(iid)) { inv.add(iid); progressed = true; }
              }
            }
          }
          for (const wb of Object.values(run.workbenches)) {
            if (solved.has(wb.id)) continue;
            if ((wb.requiresItemIds || []).every((id) => inv.has(id))) {
              solved.add(wb.id);
              if (wb.rewardItemId) inv.add(wb.rewardItemId);
              progressed = true;
            }
          }
        }

        assert.ok(
          inv.has(run.masterKeyId),
          `${room.id} g${grade} s${seed} cannot reach ${run.masterKeyId}; got [${[...inv].join(',')}]`
        );
        const finalHint = computeNextHint(run, { inventory: [...inv], solvedIds: solved, activatedProps: activated });
        assert.equal(finalHint.targetId, '__escape_door__');
      }
    }
  }
});

test('all room props and artifacts stay safely inside room bounds', () => {
  for (const room of ESCAPE_ROOMS) {
    for (const art of room.artifacts) {
      assert.ok(Math.abs(art.x) < room.width / 2 - 1.0, `${art.id} too close to side wall`);
      assert.ok(Math.abs(art.z) < room.depth / 2 - 1.0, `${art.id} too close to front/back wall`);
    }
    const anchors = room.propAnchors || {};
    for (const [pid, a] of Object.entries(anchors)) {
      assert.ok(Math.abs(a.x) <= room.width / 2 + 0.05, `${pid} out of X bounds`);
      assert.ok(Math.abs(a.z) <= room.depth / 2 + 0.05, `${pid} out of Z bounds`);
    }
  }
});

test('every tactile workbench puzzle (scale, coins, prism beam, combo safe) is mathematically solvable', () => {
  for (const room of ESCAPE_ROOMS) {
    for (const grade of [2, 3]) {
      const run = generateRoomRun(room.id, grade, 777);
      for (const wb of Object.values(run.workbenches)) {
        if (wb.type === 'balanceScale') {
          assert.ok(canMakeWeight(wb.weights, wb.targetG), `${wb.id} target ${wb.targetG} unreachable`);
        } else if (wb.type === 'coinRegister') {
          assert.ok(wb.targetCents > 0 && wb.targetCents % 5 === 0, `${wb.id} invalid cents ${wb.targetCents}`);
        } else if (wb.type === 'prismBeam') {
          const bad = tracePrismBeam(wb, {}, []);
          assert.equal(bad.matchedTarget, false, `${wb.id} should not start solved`);
          const angles = {};
          wb.mirrors.forEach((m) => { angles[m.id] = m.solutionAngle; });
          const filters = wb.filterSlots.map((f, i) => ({ x: f.x, y: f.y, color: wb.targetNeeds[i] }));
          const good = tracePrismBeam(wb, angles, filters);
          assert.equal(good.hitSensor, true, `${wb.id} beam must hit sensor`);
          assert.equal(good.matchedTarget, true, `${wb.id} beam must match ${wb.targetColor}`);
        } else if (wb.type === 'comboSafe') {
          assert.equal(evaluateSafeDials(wb, wb.target), true);
          assert.equal(evaluateSafeDials(wb, [0, 0, 0]), false || (wb.target[0] === 0 && wb.target[1] === 0 && wb.target[2] === 0));
          // Verify each safe dial digit matches an environmental prop clue in the room!
          const slotMap = new Map();
          run.props.forEach((p) => {
            if (p.clue && typeof p.clue.safeSlot === 'number') slotMap.set(p.clue.safeSlot, p.clue.safeDigit);
          });
          wb.target.forEach((digit, slotIdx) => {
            assert.equal(slotMap.get(slotIdx), digit, `${wb.id} slot ${slotIdx} mismatch with room clue`);
          });
        }
      }
    }
  }
});

test('gameState tracks clues, trophies, daily attic completion, and narrationMuted', () => {
  resetAll();
  setOption('narrationMuted', true);
  assert.equal(getState().narrationMuted, true);
  assert.equal(getState().muted, false);

  recordClueSolved({ subject: 'math', topicId: 'bakery_balanceScale', prompt: 'scale1' });
  recordClueSolved({ subject: 'math', topicId: 'bakery_balanceScale', prompt: 'scale2' });
  const r3 = recordClueSolved({ subject: 'math', topicId: 'bakery_balanceScale', prompt: 'scale3' });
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

test('every escape room has a complete character backstory, beats, and victory epilogue', () => {
  assert.ok(MANOR_STORY.title && MANOR_STORY.subtitle);
  for (const room of ESCAPE_ROOMS) {
    const s = getRoomStory(room.id);
    assert.equal(s.roomId, room.id);
    assert.ok(ROOM_STORIES[room.id], `missing ROOM_STORIES entry for ${room.id}`);
    assert.ok(s.characterName && s.characterEmoji && s.introTitle && s.introBody && s.goalSummary);
    assert.ok(s.victoryTitle && s.victoryBody && s.beats && s.beats.masterKey);
  }
});

test('Blue Prince manor blueprint drafting progresses cleanly from Entrance Hall to Room 46', () => {
  resetAll();
  const fp = createDayFloorplan(1);
  assert.equal(fp.dayNumber, 1);
  assert.equal(fp.slots.length, 4);

  const c1 = getDraftChoices(fp);
  assert.equal(c1.length, 3);
  draftRoomOnFloorplan(fp, c1[0]);
  markFloorplanRoomEscaped(fp, c1[0]);
  assert.equal(fp.currentRoomId, c1[0]);

  const c2 = getDraftChoices(fp);
  assert.ok(c2.length === 3);
  draftRoomOnFloorplan(fp, 'attic');
  assert.equal(isRoom46Escaped(fp), false);
  markFloorplanRoomEscaped(fp, 'attic');
  assert.equal(isRoom46Escaped(fp), true);
  assert.equal(BLUEPRINT_META.attic.code, 'RM-46');

  const nextDay = advanceDay();
  assert.equal(nextDay, 2);
  assert.equal(getState().dayNumber, 2);
});
