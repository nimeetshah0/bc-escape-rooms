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
  GRID_COLS,
  GRID_ROWS,
  DRAFT_POOL,
  rotateDoors,
  pruneOutOfBoundsDoors,
  createDayState,
  buildRoomInstance,
  inspectDoor,
  getDoorDraftOptions,
  draftAndEnterRoom,
  moveThroughDoor,
  pullAntechamberLever,
  collectRoomPickup,
  revealRoomSecret,
  applyPuzzleReward,
  getKidMissionText,
  makeDartboardPuzzle,
  makeParlorPuzzle,
  verifyParlorPuzzle,
  getCurrentRoom,
} = await import('../src/data/mansionEngine.js');
const {
  BUDDIES,
  BUDDY_HATS,
  HALL_THEMES,
  RARE_ROOMS,
  STICKERS,
  getDailyEvent,
  getDailyQuests,
} = await import('../src/data/metaCatalog.js');
const { CURRICULUM_TOPICS } = await import('../src/data/curriculum.js');
const { mulberry32 } = await import('../src/data/puzzleGenerator.js');
const {
  generateRoomRun,
  canMakeWeight,
  tracePrismBeam,
  evaluateSafeDials,
  computeNextHint,
  makeCipherWheelPuzzle,
  simulateCompassPath,
} = await import('../src/data/puzzleGenerator.js');
const {
  getState,
  setOption,
  recordClueSolved,
  recordRoomEscaped,
  getDailyAtticCompletedToday,
  advanceDay,
  recordPermanentNote,
  recordRoom46Reached,
  addMapleStars,
  unlockAndEquip,
  collectSticker,
  recordDailyQuestEvent,
  claimDailyChest,
  addBuddyTreats,
  feedBuddyTreat,
  getBuddyTrickName,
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

test('3x4 BC Explorer Lodge rotates/prunes doors, guarantees free BC rooms & lever, and enters Room 46', () => {
  resetAll();
  assert.equal(GRID_COLS, 3);
  assert.equal(GRID_ROWS, 4);
  assert.deepEqual(rotateDoors(['N', 'S'], 'S').sort(), ['N', 'S']);
  assert.deepEqual(rotateDoors(['N', 'S'], 'W').sort(), ['E', 'W']);
  assert.deepEqual(rotateDoors(['N', 'E', 'S'], 'W').sort(), ['E', 'S', 'W']);

  // Edge pruning strips exterior doors while keeping Room 46 north archway on Vault
  assert.deepEqual(pruneOutOfBoundsDoors(['N', 'E', 'S', 'W'], 0, 3).sort(), ['E', 'N']);
  assert.deepEqual(pruneOutOfBoundsDoors(['N', 'E', 'S', 'W'], 1, 0, 'antechamber').sort(), ['E', 'N', 'S', 'W']);

  const ds = createDayState(1, getState(), 2, 4242);
  const bSteps = ds.dailyEvent?.bonusSteps || 0;
  const bKeys = ds.dailyEvent?.bonusKeys || 0;
  assert.equal(getCurrentRoom(ds).templateId, 'entrance');
  assert.deepEqual(ds.currentCoord, { col: 1, row: 3 });
  assert.equal(ds.steps, 25 + bSteps);
  assert.equal(ds.keys, 1 + bKeys);
  assert.equal(ds.vaultUnlocked, false);
  assert.equal(inspectDoor(ds, 'N').status, 'draft');
  assert.ok(getKidMissionText(ds).length > 5);

  // Every draft choice is FREE (0 gems)
  const opts = getDoorDraftOptions(ds, 'N');
  assert.equal(opts.length, 3);
  assert.ok(opts.every((o) => o.gemCost === 0 && o.canAfford === true), 'all rooms must be free for 7-year-olds');

  // Draft straight north into (1,2) and step back to Pacific Welcome Hall
  const r1 = draftAndEnterRoom(ds, 'N', 'bakery');
  assert.equal(r1.col, 1);
  assert.equal(r1.row, 2);
  assert.equal(ds.steps, 24 + bSteps);
  assert.ok(getKidMissionText(ds).includes('Scale'));

  // After 1st drafted room, if vault is still sealed, a Lever room (greenhouse/sawmill) is guaranteed!
  const opts2 = getDoorDraftOptions(ds, 'N');
  assert.ok(
    opts2.some((o) => o.templateId === 'greenhouse' || o.templateId === 'sawmill'),
    'must guarantee a Lever room after 1st room if vault is sealed'
  );

  // Every BC room in DRAFT_POOL yields an instant-playable puzzle with a real BC topicId
  const validTopicIds = new Set(CURRICULUM_TOPICS.map((t) => t.id));
  for (const tid of DRAFT_POOL) {
    const inst = buildRoomInstance(tid, 1, 2, ['N', 'S'], ds, 7);
    if (inst.puzzle) {
      assert.deepEqual(inst.puzzle.requiresItemIds, [], `${tid} puzzle must be playable immediately`);
      assert.ok(validTopicIds.has(inst.puzzle.topicId), `${tid} missing valid BC topicId (got ${inst.puzzle.topicId})`);
    }
  }

  moveThroughDoor(ds, 'S');
  assert.equal(getCurrentRoom(ds).templateId, 'entrance');

  // Move right below Spirit Bear Vault (1,1) and verify Vault is SEALED until 1 lever is pulled
  ds.currentCoord = { col: 1, row: 1 };
  ds.grid[1][1] = buildRoomInstance('bakery', 1, 1, ['N', 'E', 'S', 'W'], ds, 99);
  assert.equal(inspectDoor(ds, 'N').status, 'antechamber_sealed');

  // Pull 1 lever -> ALL sides of Vault unlock!
  assert.equal(pullAntechamberLever(ds, 'south'), true);
  assert.equal(ds.vaultUnlocked, true);
  assert.equal(ds.levers.south, true);
  assert.equal(ds.levers.side, true);
  assert.equal(inspectDoor(ds, 'N').status, 'open');

  // Enter Spirit Bear Vault -> grab Starlight Key -> enter Room 46!
  const ante = moveThroughDoor(ds, 'N');
  assert.equal(ante.templateId, 'antechamber');
  assert.equal(inspectDoor(ds, 'N').status, 'blocked');
  collectRoomPickup(ds, ante, 'rm46_key');
  assert.ok(getKidMissionText(ds).includes('Room 46'));
  assert.equal(inspectDoor(ds, 'N').status, 'room46_ready');
  const rm46 = moveThroughDoor(ds, 'N');
  assert.equal(rm46.templateId, 'room46');

  // Verify permanent Field Note & Room 46 bonus survive Day reset!
  recordPermanentNote({ id: 'n_test', title: 'Clue', author: 'Ranger Maple', body: 'Test note' });
  recordRoom46Reached();
  const d2 = advanceDay();
  assert.equal(d2, 2);
  const ds2 = createDayState(d2, getState(), 2, 999);
  assert.equal(ds2.steps, 30 + (ds2.dailyEvent?.bonusSteps || 0)); // +5 permanent steps + daily bonus
  assert.equal(ds2.keys, 2 + (ds2.dailyEvent?.bonusKeys || 0));     // +1 permanent key + daily bonus
  assert.equal(getState().permanentNotes.length, 1);
});

test('Meta-progression catalog, Maple Stars shop, stickers, daily quests, secrets & combo streaks work cleanly', () => {
  resetAll();
  assert.equal(Object.keys(BUDDIES).length, 4);
  assert.equal(Object.keys(BUDDY_HATS).length, 6);
  assert.equal(Object.keys(HALL_THEMES).length, 4);
  assert.equal(Object.keys(RARE_ROOMS).length, 3);
  assert.equal(STICKERS.length, 16);
  assert.ok(getDailyEvent('2026-12-30').id);
  assert.equal(getDailyQuests('2026-12-30').length, 3);

  addMapleStars(50);
  assert.equal(getState().mapleStars, 50);
  const unlock = unlockAndEquip('buddy', 'otter', 15);
  assert.equal(unlock.ok, true);
  assert.equal(getState().activeBuddy, 'otter');
  assert.ok(getState().unlockedBuddies.includes('otter'));
  assert.equal(getState().mapleStars, 35);

  const unlockRare = unlockAndEquip('rare_room', 'otter_cove', 15);
  assert.equal(unlockRare.ok, true);
  assert.ok(getState().unlockedRareRooms.includes('otter_cove'));

  assert.equal(collectSticker(STICKERS[0].id).isNew, true);
  assert.equal(collectSticker(STICKERS[0].id).isNew, false);

  // Daily Quests + Gift Chest
  const fixedNow = new Date('2026-12-30T12:00:00Z');
  recordDailyQuestEvent('solve_2', 2, fixedNow);
  recordDailyQuestEvent('secret_2', 2, fixedNow);
  recordDailyQuestEvent('lever_or_vault', 1, fixedNow);
  const chest = claimDailyChest(fixedNow);
  assert.equal(chest.ok, true);
  assert.ok(chest.starsAwarded > 0);
  assert.equal(claimDailyChest(fixedNow).ok, false);

  // Room secrets & puzzle combo rewards
  const ds = createDayState(1, getState(), 2, 777, fixedNow);
  const ent = getCurrentRoom(ds);
  assert.ok(Array.isArray(ent.secrets) && ent.secrets.length >= 1);
  assert.ok(['rug', 'painting', 'chest'].includes(ent.secrets[0].kind));
  const secRes = revealRoomSecret(ds, ent, ent.secrets[0].id, getState().collectedStickers);
  assert.ok(secRes && secRes.rewardText);
  assert.equal(revealRoomSecret(ds, ent, ent.secrets[0].id, []), null);

  const bakery = buildRoomInstance('bakery', 1, 2, ['N', 'S'], ds, 12);
  const pRes = applyPuzzleReward(ds, bakery, { usedHint: false, ownedStickers: [] });
  assert.ok(pRes && pRes.starsEarned >= 4 && pRes.comboStreak === 1);
  assert.ok(pRes.message);
});

test('Buddy treats, bond XP, level-up bonuses & trick names persist cleanly', () => {
  resetAll();
  assert.equal(getState().buddyTreats, 2);
  assert.equal(getState().buddyBondLevel, 1);
  assert.equal(getBuddyTrickName(1), 'Happy Spin');
  assert.equal(getBuddyTrickName(2), 'Disco Hop Dance');

  addBuddyTreats(1);
  assert.equal(getState().buddyTreats, 3);

  const f1 = feedBuddyTreat();
  assert.equal(f1.ok, true);
  assert.equal(f1.leveledUp, false);
  const f2 = feedBuddyTreat();
  assert.equal(f2.leveledUp, false);
  const f3 = feedBuddyTreat();
  assert.equal(f3.ok, true);
  assert.equal(f3.leveledUp, true);
  assert.equal(f3.level, 2);
  assert.equal(f3.bonusStars, 5);
  assert.equal(getState().mapleStars, 5);
  assert.equal(getState().buddyTreats, 0);

  const empty = feedBuddyTreat();
  assert.equal(empty.ok, false);

  const norm = normalizeState({ buddyBondXp: 7, buddyBondLevel: 3, buddyTreats: 4 });
  assert.equal(norm.buddyBondXp, 7);
  assert.equal(norm.buddyBondLevel, 3);
  assert.equal(norm.buddyTreats, 4);
});

test('Dartboard and Three-Box Parlor puzzles generate cleanly across 30 seeds & both grades', () => {
  for (const grade of [2, 3]) {
    for (let s = 1; s <= 15; s++) {
      const rng = mulberry32(s * 131 + grade);
      const db = makeDartboardPuzzle(rng, grade);
      assert.ok(db.rounds.length >= 1);
      db.rounds.forEach((r) => assert.ok(Number.isInteger(r.answer) && r.answer >= 1));
      const parlor = makeParlorPuzzle(rng, grade);
      assert.equal(verifyParlorPuzzle(parlor), true, `parlor invalid for g${grade} s${s}`);
    }
  }
});

test('BC Explorer Compass 3x3 trail maps are solvable across 40 seeds & both grades', () => {
  for (const grade of [2, 3]) {
    for (let s = 1; s <= 20; s++) {
      const rng = mulberry32(s * 211 + grade);
      const p = makeCipherWheelPuzzle(rng, 'compass', grade);
      assert.equal(p.cols, 3);
      assert.equal(p.rows, 3);
      assert.ok(p.start && p.goal && Array.isArray(p.targetPath));
      const res = simulateCompassPath(p, p.targetPath);
      assert.equal(res.blocked, false, `compass path blocked for g${grade} s${s}`);
      assert.equal(res.reachedGoal, true, `compass path missed goal for g${grade} s${s}`);
    }
  }
});
