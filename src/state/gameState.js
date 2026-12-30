/* =====================================================================
   Mystery Manor Escape — Persistent Reactive State Store
   Storage key: bc_escape_rooms_v1 (pure ESM, Node-testable)
   ===================================================================== */

const STORAGE_KEY = 'bc_escape_rooms_v1';
const ROOM_IDS = ['bakery', 'library', 'greenhouse', 'attic'];
const SUBJECT_IDS = ['math', 'word', 'science', 'world', 'adst', 'artsPhe'];

export function getLocalDateKey(now = new Date()) {
  const d = now instanceof Date ? now : new Date(now);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function createDefaultState() {
  return {
    gradeMode: 2,
    dayNumber: 1,
    muted: false,
    narrationMuted: false,
    roomsCompleted: {
      bakery: { wins: 0, bestSec: null },
      library: { wins: 0, bestSec: null },
      greenhouse: { wins: 0, bestSec: null },
      attic: { wins: 0, bestSec: null },
    },
    dailyAtticDates: [],
    stats: {
      math: 0,
      word: 0,
      science: 0,
      world: 0,
      adst: 0,
      artsPhe: 0,
    },
    topicStats: {},
    seenPrompts: [],
    trophies: [],
    totalSolved: 0,
    permanentNotes: [],
    permanentStepsBonus: 0,
    permanentKeysBonus: 0,
    room46Wins: 0,
    mapleStars: 0,
    unlockedBuddies: ['bear'],
    activeBuddy: 'bear',
    unlockedHats: ['none'],
    activeHat: 'none',
    unlockedThemes: ['cedar'],
    activeTheme: 'cedar',
    unlockedRareRooms: [],
    collectedStickers: [],
    dailyProgress: {
      dateKey: '',
      solve_2: 0,
      secret_2: 0,
      lever_or_vault: 0,
      claimedIds: [],
      chestClaimed: false,
    },
    bestCombo: 0,
    secretsFound: 0,
    buddyBondXp: 0,
    buddyBondLevel: 1,
    buddyTreats: 2,
  };
}

export function normalizeState(parsed) {
  const def = createDefaultState();
  if (!parsed || typeof parsed !== 'object') return def;

  const gradeMode = Number(parsed.gradeMode) === 3 ? 3 : 2;
  const dayNumber = Math.max(1, Math.round(Number(parsed.dayNumber) || 1));
  const roomsCompleted = { ...def.roomsCompleted };
  for (const rid of ROOM_IDS) {
    const raw = parsed.roomsCompleted?.[rid];
    const wins = Math.max(0, Math.round(Number(raw?.wins) || 0));
    const rawBest = Number(raw?.bestSec);
    const bestSec = Number.isFinite(rawBest) && rawBest > 0 ? Math.round(rawBest * 10) / 10 : null;
    roomsCompleted[rid] = { wins, bestSec };
  }

  const stats = { ...def.stats };
  for (const sid of SUBJECT_IDS) {
    stats[sid] = Math.max(0, Math.round(Number(parsed.stats?.[sid]) || 0));
  }

  const topicStats = {};
  if (parsed.topicStats && typeof parsed.topicStats === 'object') {
    for (const [k, v] of Object.entries(parsed.topicStats)) {
      if (typeof k === 'string' && k) {
        topicStats[k] = Math.max(0, Math.round(Number(v) || 0));
      }
    }
  }

  const seenPrompts = Array.isArray(parsed.seenPrompts)
    ? parsed.seenPrompts.filter((p) => typeof p === 'string' && p).slice(-400)
    : [];

  const dailyAtticDates = Array.isArray(parsed.dailyAtticDates)
    ? [...new Set(parsed.dailyAtticDates.filter((d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)))].slice(-365)
    : [];

  const trophies = Array.isArray(parsed.trophies)
    ? [...new Set(parsed.trophies.filter((t) => typeof t === 'string' && t))]
    : [];

  const permanentNotes = Array.isArray(parsed.permanentNotes)
    ? parsed.permanentNotes.filter((n) => n && typeof n.id === 'string' && typeof n.title === 'string').slice(-60)
    : [];
  const permanentStepsBonus = Math.max(0, Math.min(20, Math.round(Number(parsed.permanentStepsBonus) || 0)));
  const permanentKeysBonus = Math.max(0, Math.min(3, Math.round(Number(parsed.permanentKeysBonus) || 0)));
  const room46Wins = Math.max(0, Math.round(Number(parsed.room46Wins) || 0));

  const mapleStars = Math.max(0, Math.round(Number(parsed.mapleStars) || 0));
  const cleanIds = (arr, mustInclude = null) => {
    const out = Array.isArray(arr)
      ? [...new Set(arr.filter((v) => typeof v === 'string' && v.trim()))]
      : [];
    if (mustInclude && !out.includes(mustInclude)) out.unshift(mustInclude);
    return out;
  };
  const unlockedBuddies = cleanIds(parsed.unlockedBuddies, 'bear');
  const activeBuddy = unlockedBuddies.includes(parsed.activeBuddy) ? parsed.activeBuddy : 'bear';
  const unlockedHats = cleanIds(parsed.unlockedHats, 'none');
  const activeHat = unlockedHats.includes(parsed.activeHat) ? parsed.activeHat : 'none';
  const unlockedThemes = cleanIds(parsed.unlockedThemes, 'cedar');
  const activeTheme = unlockedThemes.includes(parsed.activeTheme) ? parsed.activeTheme : 'cedar';
  const unlockedRareRooms = cleanIds(parsed.unlockedRareRooms);
  const collectedStickers = cleanIds(parsed.collectedStickers);

  const rawDaily = parsed.dailyProgress && typeof parsed.dailyProgress === 'object' ? parsed.dailyProgress : {};
  const dailyProgress = {
    dateKey: typeof rawDaily.dateKey === 'string' ? rawDaily.dateKey : '',
    solve_2: Math.max(0, Math.round(Number(rawDaily.solve_2) || 0)),
    secret_2: Math.max(0, Math.round(Number(rawDaily.secret_2) || 0)),
    lever_or_vault: Math.max(0, Math.round(Number(rawDaily.lever_or_vault) || 0)),
    claimedIds: cleanIds(rawDaily.claimedIds),
    chestClaimed: Boolean(rawDaily.chestClaimed),
  };

  const bestCombo = Math.max(0, Math.round(Number(parsed.bestCombo) || 0));
  const secretsFound = Math.max(0, Math.round(Number(parsed.secretsFound) || 0));
  const buddyBondXp = Math.max(0, Math.round(Number(parsed.buddyBondXp) || 0));
  const buddyBondLevel = Math.max(1, Math.round(Number(parsed.buddyBondLevel) || (Math.floor(buddyBondXp / 3) + 1)));
  const rawTreats = parsed.buddyTreats;
  const buddyTreats = rawTreats === undefined ? 2 : Math.max(0, Math.round(Number(rawTreats) || 0));

  return {
    gradeMode,
    dayNumber,
    muted: Boolean(parsed.muted),
    narrationMuted: Boolean(parsed.narrationMuted),
    roomsCompleted,
    dailyAtticDates,
    stats,
    topicStats,
    seenPrompts,
    trophies,
    totalSolved: Math.max(0, Math.round(Number(parsed.totalSolved) || 0)),
    permanentNotes,
    permanentStepsBonus,
    permanentKeysBonus,
    room46Wins,
    mapleStars,
    unlockedBuddies,
    activeBuddy,
    unlockedHats,
    activeHat,
    unlockedThemes,
    activeTheme,
    unlockedRareRooms,
    collectedStickers,
    dailyProgress,
    bestCombo,
    secretsFound,
    buddyBondXp,
    buddyBondLevel,
    buddyTreats,
  };
}

function loadState() {
  try {
    if (typeof localStorage === 'undefined') return createDefaultState();
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    return normalizeState(JSON.parse(raw));
  } catch {
    return createDefaultState();
  }
}

let _state = loadState();
const _listeners = new Set();

export function persist() {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(_state));
    return true;
  } catch {
    return false;
  }
}

function emit(reason = 'update') {
  for (const fn of _listeners) {
    try {
      fn(_state, reason);
    } catch (err) {
      console.error('State subscriber error:', err);
    }
  }
}

function notify(reason = 'update') {
  persist();
  emit(reason);
}

export function getState() {
  return _state;
}

export function subscribe(fn) {
  if (typeof fn !== 'function') return () => {};
  _listeners.add(fn);
  return () => _listeners.delete(fn);
}

export function setOption(key, val) {
  if (key === 'gradeMode') {
    _state.gradeMode = Number(val) === 3 ? 3 : 2;
  } else if (key === 'muted') {
    _state.muted = Boolean(val);
  } else if (key === 'narrationMuted') {
    _state.narrationMuted = Boolean(val);
  } else {
    return false;
  }
  notify(`option:${key}`);
  return true;
}

export function advanceDay() {
  _state.dayNumber = Math.max(1, Math.round(Number(_state.dayNumber) || 1)) + 1;
  notify('day-advanced');
  return _state.dayNumber;
}

export function recordPermanentNote(note) {
  if (!note?.id || !note?.title) return false;
  if (_state.permanentNotes.some((n) => n.id === note.id)) return false;
  _state.permanentNotes.push({
    id: String(note.id),
    title: String(note.title),
    author: String(note.author || 'Mystery Manor'),
    body: String(note.body || ''),
  });
  notify('note-saved');
  return true;
}

export function recordRoom46Reached() {
  _state.room46Wins = (_state.room46Wins || 0) + 1;
  if ((_state.permanentKeysBonus || 0) < 1) _state.permanentKeysBonus = 1;
  if ((_state.permanentStepsBonus || 0) < 5) _state.permanentStepsBonus = 5;
  if (!_state.trophies.includes('trophy_room46')) _state.trophies.push('trophy_room46');
  notify('room46-reached');
  return {
    room46Wins: _state.room46Wins,
    permanentKeysBonus: _state.permanentKeysBonus,
    permanentStepsBonus: _state.permanentStepsBonus,
  };
}

export function getSeenPrompts() {
  return Array.isArray(_state.seenPrompts) ? _state.seenPrompts : [];
}

export function recordSeenPrompt(promptKey) {
  if (typeof promptKey !== 'string') return;
  const key = promptKey.trim();
  if (!key) return;
  const idx = _state.seenPrompts.indexOf(key);
  if (idx !== -1) _state.seenPrompts.splice(idx, 1);
  _state.seenPrompts.push(key);
  if (_state.seenPrompts.length > 400) {
    _state.seenPrompts.splice(0, _state.seenPrompts.length - 400);
  }
  persist();
}

export function recordClueSolved({ subject, topicId = null, prompt = null } = {}) {
  if (subject && Object.prototype.hasOwnProperty.call(_state.stats, subject)) {
    _state.stats[subject] += 1;
  }
  let mastered = false;
  if (topicId) {
    const next = (_state.topicStats[topicId] || 0) + 1;
    _state.topicStats[topicId] = next;
    mastered = next === 3;
  }
  if (prompt) {
    recordSeenPrompt(prompt);
  }
  _state.totalSolved += 1;
  notify('clue-solved');
  return { totalSolved: _state.totalSolved, mastered };
}

export function recordRoomEscaped(roomId, { timeSec = null, trophyId = null, now = new Date() } = {}) {
  if (!ROOM_IDS.includes(roomId)) return { ok: false };
  const rec = _state.roomsCompleted[roomId] || { wins: 0, bestSec: null };
  rec.wins += 1;
  let isNewBest = false;
  if (typeof timeSec === 'number' && Number.isFinite(timeSec) && timeSec > 0) {
    const rounded = Math.round(timeSec * 10) / 10;
    if (rec.bestSec === null || rounded < rec.bestSec) {
      rec.bestSec = rounded;
      isNewBest = true;
    }
  }
  _state.roomsCompleted[roomId] = rec;

  let newTrophy = false;
  if (trophyId && !_state.trophies.includes(trophyId)) {
    _state.trophies.push(trophyId);
    newTrophy = true;
  }

  let dailyJustCompleted = false;
  if (roomId === 'attic') {
    const today = getLocalDateKey(now);
    if (!_state.dailyAtticDates.includes(today)) {
      _state.dailyAtticDates.push(today);
      dailyJustCompleted = true;
    }
  }

  notify('room-escaped');
  return {
    ok: true,
    wins: rec.wins,
    bestSec: rec.bestSec,
    isNewBest,
    newTrophy,
    dailyJustCompleted,
  };
}

export function getDailyAtticCompletedToday(now = new Date()) {
  return _state.dailyAtticDates.includes(getLocalDateKey(now));
}

export function getCurriculumSummary(topicsList = []) {
  const bySubject = {};
  let masteredTopics = 0;
  let totalTopicSolved = 0;
  for (const t of topicsList) {
    const solved = _state.topicStats[t.id] || 0;
    const mastered = solved >= 3;
    totalTopicSolved += solved;
    if (mastered) masteredTopics += 1;
    if (!bySubject[t.subject]) {
      bySubject[t.subject] = { total: 0, mastered: 0, solved: 0 };
    }
    bySubject[t.subject].total += 1;
    if (mastered) bySubject[t.subject].mastered += 1;
    bySubject[t.subject].solved += solved;
  }
  return {
    totalTopics: topicsList.length,
    masteredTopics,
    totalTopicSolved,
    bySubject,
  };
}

export function resetAll() {
  _state = createDefaultState();
  notify('reset');
  return _state;
}

export function reloadFromStorage() {
  _state = loadState();
  return _state;
}

/* ---------------------------------------------------------------------
   Meta Progression Actions (Maple Stars, Shop, Stickers, Daily Quests)
   --------------------------------------------------------------------- */

const DAILY_QUEST_TARGETS = {
  solve_2: { target: 2, rewardStars: 6 },
  secret_2: { target: 2, rewardStars: 6 },
  lever_or_vault: { target: 1, rewardStars: 10 },
};

export function addMapleStars(amount) {
  const delta = Math.round(Number(amount) || 0);
  _state.mapleStars = Math.max(0, (_state.mapleStars || 0) + delta);
  notify('maple-stars');
  return _state.mapleStars;
}

export function unlockAndEquip(category, itemId, cost = 0) {
  if (typeof itemId !== 'string' || !itemId.trim()) {
    return { ok: false, reason: 'Invalid item id.' };
  }
  const map = {
    buddy: { listKey: 'unlockedBuddies', activeKey: 'activeBuddy' },
    hat: { listKey: 'unlockedHats', activeKey: 'activeHat' },
    theme: { listKey: 'unlockedThemes', activeKey: 'activeTheme' },
    rare_room: { listKey: 'unlockedRareRooms', activeKey: null },
  };
  const cfg = map[category];
  if (!cfg) return { ok: false, reason: 'Invalid category.' };

  if (!Array.isArray(_state[cfg.listKey])) _state[cfg.listKey] = [];
  const list = _state[cfg.listKey];
  const price = Math.max(0, Math.round(Number(cost) || 0));

  if (list.includes(itemId)) {
    if (cfg.activeKey) _state[cfg.activeKey] = itemId;
    notify(`equip:${category}`);
    return {
      ok: true,
      alreadyOwned: true,
      unlocked: true,
      equipped: Boolean(cfg.activeKey),
      mapleStars: _state.mapleStars,
    };
  }

  if ((_state.mapleStars || 0) < price) {
    return {
      ok: false,
      reason: `Need ${price} Maple Stars (have ${_state.mapleStars || 0}).`,
      mapleStars: _state.mapleStars || 0,
    };
  }

  _state.mapleStars = (_state.mapleStars || 0) - price;
  list.push(itemId);
  if (cfg.activeKey) _state[cfg.activeKey] = itemId;
  notify(`unlock:${category}`);
  return {
    ok: true,
    alreadyOwned: false,
    unlocked: true,
    equipped: Boolean(cfg.activeKey),
    mapleStars: _state.mapleStars,
  };
}

export function collectSticker(stickerId) {
  if (typeof stickerId !== 'string' || !stickerId.trim()) {
    return { ok: false, isNew: false, total: _state.collectedStickers?.length || 0 };
  }
  if (!Array.isArray(_state.collectedStickers)) _state.collectedStickers = [];
  const isNew = !_state.collectedStickers.includes(stickerId);
  if (isNew) {
    _state.collectedStickers.push(stickerId);
    notify('sticker-collected');
  }
  return { ok: true, isNew, total: _state.collectedStickers.length };
}

export function getDailyProgress(now = new Date()) {
  const dateKey = getLocalDateKey(now);
  if (!_state.dailyProgress || _state.dailyProgress.dateKey !== dateKey) {
    _state.dailyProgress = {
      dateKey,
      solve_2: 0,
      secret_2: 0,
      lever_or_vault: 0,
      claimedIds: [],
      chestClaimed: false,
    };
    persist();
  }
  return _state.dailyProgress;
}

export function recordDailyQuestEvent(kind, amount = 1, now = new Date()) {
  const dp = getDailyProgress(now);
  const inc = Math.max(0, Math.round(Number(amount) || 0));
  if (!Object.prototype.hasOwnProperty.call(DAILY_QUEST_TARGETS, kind)) {
    return { progress: dp, newlyClaimed: [], starsAwarded: 0 };
  }
  dp[kind] = (dp[kind] || 0) + inc;
  if (kind === 'secret_2' && inc > 0) {
    _state.secretsFound = (_state.secretsFound || 0) + inc;
  }

  const newlyClaimed = [];
  let starsAwarded = 0;
  for (const [qid, meta] of Object.entries(DAILY_QUEST_TARGETS)) {
    if ((dp[qid] || 0) >= meta.target && !dp.claimedIds.includes(qid)) {
      dp.claimedIds.push(qid);
      newlyClaimed.push(qid);
      starsAwarded += meta.rewardStars;
    }
  }
  if (starsAwarded > 0) {
    _state.mapleStars = (_state.mapleStars || 0) + starsAwarded;
  }
  notify('daily-quest');
  return { progress: dp, newlyClaimed, starsAwarded };
}

export function claimDailyChest(now = new Date()) {
  const dp = getDailyProgress(now);
  if (dp.chestClaimed) {
    return { ok: false, reason: 'Already claimed today.', mapleStars: _state.mapleStars };
  }
  const allDone = Object.entries(DAILY_QUEST_TARGETS).every(
    ([qid, meta]) => dp.claimedIds.includes(qid) || (dp[qid] || 0) >= meta.target
  );
  if (!allDone) {
    return { ok: false, reason: 'Complete all 3 daily quests first!', mapleStars: _state.mapleStars };
  }
  dp.chestClaimed = true;
  const starsAwarded = 10;
  _state.mapleStars = (_state.mapleStars || 0) + starsAwarded;
  notify('daily-chest');
  return { ok: true, starsAwarded, mapleStars: _state.mapleStars };
}

export function recordBestCombo(combo) {
  const val = Math.max(0, Math.round(Number(combo) || 0));
  if (val > (_state.bestCombo || 0)) {
    _state.bestCombo = val;
    notify('best-combo');
    return { isNewBest: true, bestCombo: _state.bestCombo };
  }
  return { isNewBest: false, bestCombo: _state.bestCombo || 0 };
}

export function getBuddyTrickName(level = 1) {
  const lv = Math.max(1, Math.round(Number(level) || 1));
  if (lv === 1) return 'Happy Spin';
  if (lv === 2) return 'Disco Hop Dance';
  if (lv === 3) return 'Super Backflip';
  return 'Starlight Somersault';
}

export function addBuddyTreats(amount = 1) {
  const delta = Math.max(0, Math.round(Number(amount) || 0));
  if (delta > 0) {
    _state.buddyTreats = Math.max(0, Number(_state.buddyTreats) || 0) + delta;
    notify('buddy-treats');
  }
  return _state.buddyTreats || 0;
}

export function grantBuddyBond(xpGain = 1) {
  const xpPerLevel = 3;
  const gain = Math.max(0, Math.round(Number(xpGain) || 0));
  const prevLevel = Math.max(1, Number(_state.buddyBondLevel) || 1);
  _state.buddyBondXp = Math.max(0, Number(_state.buddyBondXp) || 0) + gain;
  const nextLevel = Math.floor(_state.buddyBondXp / xpPerLevel) + 1;
  const leveledUp = nextLevel > prevLevel;
  let bonusStars = 0;
  if (leveledUp) {
    _state.buddyBondLevel = nextLevel;
    bonusStars = (nextLevel - prevLevel) * 5;
    _state.mapleStars = (Number(_state.mapleStars) || 0) + bonusStars;
  }
  notify('buddy-bond');
  return {
    leveledUp,
    level: _state.buddyBondLevel || 1,
    xp: _state.buddyBondXp,
    xpInLevel: _state.buddyBondXp % xpPerLevel,
    xpPerLevel,
    bonusStars,
    trickName: getBuddyTrickName(_state.buddyBondLevel || 1),
  };
}

export function feedBuddyTreat() {
  const cur = Math.max(0, Number(_state.buddyTreats) || 0);
  if (cur < 1) {
    return { ok: false, reason: 'No treats left — solve a BC puzzle to earn a 🍓 Berry Treat!' };
  }
  _state.buddyTreats = cur - 1;
  const bond = grantBuddyBond(1);
  return {
    ok: true,
    treatsLeft: _state.buddyTreats,
    ...bond,
  };
}
