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
