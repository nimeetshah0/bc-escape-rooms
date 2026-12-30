/* =====================================================================
   BC Explorer Lodge — Kid-Friendly 3×4 Shifting Blueprint Engine
   Pure ES module (zero DOM, zero Three.js — fully Node-testable!).
   - Compact 3×4 floorplan: Pacific Welcome Hall (1,3) → Spirit Bear Vault (1,0) → Room 46
   - Blue Prince doorway blueprint drafting with automatic rotation & edge pruning
   - Simple 2-resource economy: Steps & Golden Keys (ALL rooms FREE to draft!)
   - Single-lever unseal: Greenhouse OR Sawmill opens ALL Vault doors
   - 100% British Columbia Grade 2 & Grade 3 Curriculum story & hands-on puzzles
   ===================================================================== */

import {
  mulberry32,
  makeScalePuzzle,
  makeCoinPuzzle,
  makeGearPuzzle,
  makeSlidingShelfPuzzle,
  makeCipherWheelPuzzle,
  makePrismBeamPuzzle,
  makeChimeRackPuzzle,
} from './puzzleGenerator.js';
import {
  HALL_THEMES,
  RARE_ROOMS,
  getDailyEvent,
  pickUnownedSticker,
} from './metaCatalog.js';

function formatDateKey(now = new Date()) {
  const d = now instanceof Date ? now : new Date(now);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const GRID_COLS = 3;
export const GRID_ROWS = 4;
export const DIRS = ['N', 'E', 'S', 'W'];
export const OPPOSITE = { N: 'S', E: 'W', S: 'N', W: 'E' };
export const DIR_DELTA = {
  N: { dc: 0, dr: -1 },
  E: { dc: 1, dr: 0 },
  S: { dc: 0, dr: 1 },
  W: { dc: -1, dr: 0 },
};

/**
 * Rotate a room template's default doorway list (authored assuming entry is 'S')
 * so that entering from `entryFromDir` (e.g., walking North into a room means
 * entering through the new room's 'S' door) aligns every exit correctly!
 */
export function rotateDoors(baseDoors = ['S'], entryFromDir = 'S') {
  const shift = DIRS.indexOf(entryFromDir);
  if (shift < 0) return [...new Set(baseDoors)];
  const rot = (shift - 2 + 4) % 4;
  return [...new Set(baseDoors.map((d) => {
    const idx = DIRS.indexOf(d);
    return idx < 0 ? d : DIRS[(idx + rot) % 4];
  }))];
}

export function getNeighborCoord(col, row, dir) {
  const d = DIR_DELTA[dir];
  if (!d) return null;
  const nc = col + d.dc;
  const nr = row + d.dr;
  if (nc < 0 || nc >= GRID_COLS || nr < 0 || nr >= GRID_ROWS) return null;
  return { col: nc, row: nr };
}

/**
 * Remove any doorway pointing outside the 3×4 Lodge grid
 * (except 'N' on the Spirit Bear Vault, which opens to Room 46!).
 */
export function pruneOutOfBoundsDoors(doors = ['S'], col = 1, row = 3, templateId = '') {
  return [...new Set(doors)].filter((dir) => {
    if (templateId === 'antechamber' && dir === 'N') return true;
    return getNeighborCoord(col, row, dir) !== null;
  });
}

/* ---------------------------------------------------------------------
   BC Explorer Field Notes (permanent across Days!)
   --------------------------------------------------------------------- */

export const ESTATE_NOTES = {
  note_welcome: {
    id: 'note_welcome',
    title: "Ranger Maple's Welcome Guide",
    author: 'Ranger Maple',
    body: 'Welcome to BC Explorer Lodge! Open any door to pick a BC room behind it. Solve hands-on puzzles to earn Steps and Golden Keys, flip 1 Red Vault Lever, and reach Room 46 at the very top!',
  },
  note_levers: {
    id: 'note_levers',
    title: 'How to Open the Spirit Bear Vault',
    author: 'Ranger Maple',
    body: 'To unlock the Spirit Bear Vault at the top center of the map, find EITHER the BC Rainforest Greenhouse OR the Fraser River Sawmill. Solve its BC puzzle, then pull the Red Lever on the wall!',
  },
  note_salmon: {
    id: 'note_salmon',
    title: 'BC Science Note · Pacific Salmon',
    author: 'Dr. Cedar',
    body: 'Sockeye salmon hatch in cool BC mountain rivers as tiny eggs, grow into alevin and fry, swim out to the Pacific Ocean, and travel all the way home to the very same creek!',
  },
  note_regions: {
    id: 'note_regions',
    title: 'BC Social Studies · Coast to Rockies',
    author: 'Captain Salish',
    body: 'On a BC map, the Pacific Ocean is to the WEST, our capital city Victoria is to the SOUTH on Vancouver Island, the boreal forests stretch NORTH, and the tall Rocky Mountains rise to the EAST!',
  },
  note_indigenous: {
    id: 'note_indigenous',
    title: 'BC Indigenous Innovations',
    author: 'Storykeeper Kora',
    body: 'First Peoples across BC have engineered amazing tools for thousands of years — like steam-bent cedar boxes that hold water without nails and sturdy cedar canoes carved for coastal waves!',
  },
  note_room46: {
    id: 'note_room46',
    title: 'Observatory Sky Map',
    author: 'Professor Hoot',
    body: 'You made it inside the Spirit Bear Vault! Grab the glowing Starlight Key on the center pedestal, then open the North Archway right ahead to step into Room 46: The Northern Lights Observatory!',
  },
  note_victory46: {
    id: 'note_victory46',
    title: 'Northern Lights Explorer Certificate',
    author: 'Ranger Maple',
    body: 'Hooray! You explored British Columbia from Coast to Rockies and discovered Room 46! Starting tomorrow, every new Day begins with +1 extra Golden Key and +5 extra Steps!',
  },
};

/* ---------------------------------------------------------------------
   Room Catalog (3 Anchor Rooms + 10 Kid-Friendly BC Curriculum Rooms)
   ALL draftable rooms cost 0 Gems — completely free to pick!
   --------------------------------------------------------------------- */

export const ROOM_CATALOG = {
  entrance: {
    id: 'entrance',
    code: 'START',
    emoji: '🏕️',
    title: 'Pacific Welcome Hall',
    subject: 'welcome',
    subjectBadge: '🏕️ Welcome',
    gemCost: 0,
    hasLever: false,
    rewardBadge: '🔑 Free Key Inside',
    baseDoors: ['N', 'E', 'W'],
    palette: {
      wallColor: '#efe7d4', wainscotColor: '#7a5230', floorA: '#9e6f45', floorB: '#855934',
      ceilingColor: '#e6dfd0', trimColor: '#3f2814', rugColor: '#163366', rugBorder: '#d4a24c',
      windowGlow: '#fff3d4', ambientHex: 0xfff3d8, accentHex: 0x163366, skyBg: 0x10203f,
    },
    hook: 'Start here! Open any door to build your BC Explorer Lodge.',
  },
  antechamber: {
    id: 'antechamber',
    code: 'VAULT',
    emoji: '🐻',
    title: 'Spirit Bear Vault',
    subject: 'vault',
    subjectBadge: '🐻 Goal Vault',
    gemCost: 0,
    hasLever: false,
    rewardBadge: '👑 Starlight Key',
    baseDoors: ['N', 'E', 'S', 'W'],
    palette: {
      wallColor: '#e9e4d9', wainscotColor: '#4a4e69', floorA: '#6c757d', floorB: '#495057',
      ceilingColor: '#dcd8cf', trimColor: '#22223b', rugColor: '#78350f', rugBorder: '#fde047',
      windowGlow: '#fff8dc', ambientHex: 0xf6f0e2, accentHex: 0xb45309, skyBg: 0x151b2e,
    },
    hook: 'Guards the glowing Starlight Key to Room 46!',
  },
  room46: {
    id: 'room46',
    code: 'RM-46',
    emoji: '🌌',
    title: 'Room 46 · Northern Lights',
    subject: 'observatory',
    subjectBadge: '🌌 Observatory',
    gemCost: 0,
    hasLever: false,
    rewardBadge: '🏆 You Win!',
    baseDoors: ['S'],
    palette: {
      wallColor: '#e6e4f2', wainscotColor: '#2e3866', floorA: '#222a4d', floorB: '#181e38',
      ceilingColor: '#141a33', trimColor: '#d4a24c', rugColor: '#1e1b4b', rugBorder: '#fde047',
      windowGlow: '#fff3c4', ambientHex: 0xf2eeff, accentHex: '#d4a24c', skyBg: 0x0b1024,
    },
    hook: 'The secret Northern Lights Observatory at the top of BC!',
  },
  bakery: {
    id: 'bakery',
    code: 'M-01',
    emoji: '🧁',
    title: 'Maple Bakery',
    subject: 'math',
    subjectBadge: '🔢 BC Math',
    gemCost: 0,
    hasLever: false,
    rewardBadge: '🥾 +6 Steps · 🔑 +1 Key',
    baseDoors: ['N', 'E', 'S'],
    palette: {
      wallColor: '#efe7d4', wainscotColor: '#9c7144', floorA: '#a8764a', floorB: '#8e5f36',
      ceilingColor: '#e9e1cf', trimColor: '#4c321c', rugColor: '#163366', rugBorder: '#c9973e',
      windowGlow: '#fff2cc', ambientHex: 0xfff0d4, accentHex: 0xb45309, skyBg: 0x182b4d,
    },
    hook: 'Balance brass weights on the Cupcake Scale!',
  },
  market: {
    id: 'market',
    code: 'M-02',
    emoji: '🪙',
    title: 'Island Market',
    subject: 'math',
    subjectBadge: '🔢 BC Math',
    gemCost: 0,
    hasLever: false,
    rewardBadge: '🔑 +2 Keys',
    baseDoors: ['N', 'W', 'S'],
    palette: {
      wallColor: '#f2ead6', wainscotColor: '#8d5b34', floorA: '#b4875e', floorB: '#9a704a',
      ceilingColor: '#e9e0ca', trimColor: '#4a2e19', rugColor: '#7c2d12', rugBorder: '#fde047',
      windowGlow: '#fff4d0', ambientHex: 0xfff3d8, accentHex: 0xd97706, skyBg: 0x241d16,
    },
    hook: 'Count Canadian coins to buy yummy BC treats!',
  },
  sawmill: {
    id: 'sawmill',
    code: 'T-03',
    emoji: '⚙️',
    title: 'Fraser Sawmill',
    subject: 'adst',
    subjectBadge: '🛠️ BC ADST',
    gemCost: 0,
    hasLever: true,
    rewardBadge: '⚡ VAULT LEVER + 4 Steps',
    baseDoors: ['N', 'E', 'W', 'S'],
    palette: {
      wallColor: '#e3e8ee', wainscotColor: '#475569', floorA: '#8c623d', floorB: '#734f30',
      ceilingColor: '#d7dfe8', trimColor: '#1e293b', rugColor: '#0f172a', rugBorder: '#f59e0b',
      windowGlow: '#fef3c7', ambientHex: 0xedf2f7, accentHex: 0xd97706, skyBg: 0x111827,
    },
    hook: 'Skip-count gears to unlock the Red Vault Lever!',
  },
  library: {
    id: 'library',
    code: 'R-04',
    emoji: '📚',
    title: 'Cedar Library',
    subject: 'word',
    subjectBadge: '📖 BC Reading',
    gemCost: 0,
    hasLever: false,
    rewardBadge: '🔑 +1 Key · 🥾 +5 Steps',
    baseDoors: ['N', 'E', 'S'],
    palette: {
      wallColor: '#eae3d2', wainscotColor: '#6f482c', floorA: '#8c5d3a', floorB: '#734a2c',
      ceilingColor: '#e6dfd0', trimColor: '#3f2614', rugColor: '#1d4ed8', rugBorder: '#d4a24c',
      windowGlow: '#e8f4ff', ambientHex: 0xf4ecd9, accentHex: 0x1d4ed8, skyBg: 0x132645,
    },
    hook: 'Slide BC nature books into A → Z or story order!',
  },
  storyroom: {
    id: 'storyroom',
    code: 'R-05',
    emoji: '🪶',
    title: 'Totem Story Room',
    subject: 'word',
    subjectBadge: '📖 BC Words',
    gemCost: 0,
    hasLever: false,
    rewardBadge: '🔑 +1 Key · 🥾 +5 Steps',
    baseDoors: ['N', 'W', 'S'],
    palette: {
      wallColor: '#f2ece1', wainscotColor: '#5c4033', floorA: '#a0724c', floorB: '#875f3e',
      ceilingColor: '#e8e0d2', trimColor: '#38251c', rugColor: '#1e3a8a', rugBorder: '#d4a24c',
      windowGlow: '#fff2cc', ambientHex: 0xfff3dc, accentHex: 0x7c3aed, skyBg: 0x11203f,
    },
    hook: 'Spin the brass rings to spell a BC nature word!',
  },
  maproom: {
    id: 'maproom',
    code: 'S-06',
    emoji: '🗺️',
    title: 'Rockies Map Room',
    subject: 'world',
    subjectBadge: '🌎 BC Social',
    gemCost: 0,
    hasLever: false,
    rewardBadge: '🔑 +2 Keys',
    baseDoors: ['N', 'E', 'S'],
    palette: {
      wallColor: '#e8eef5', wainscotColor: '#334e68', floorA: '#8b6f4e', floorB: '#735a3d',
      ceilingColor: '#dde6f0', trimColor: '#1e293b', rugColor: '#1d4ed8', rugBorder: '#fde047',
      windowGlow: '#e8f4ff', ambientHex: 0xf0f6ff, accentHex: 0x0284c7, skyBg: 0x102542,
    },
    hook: 'Match North, East, South & West across BC!',
  },
  greenhouse: {
    id: 'greenhouse',
    code: 'G-07',
    emoji: '🌿',
    title: 'BC Greenhouse',
    subject: 'science',
    subjectBadge: '🔬 BC Science',
    gemCost: 0,
    hasLever: true,
    rewardBadge: '⚡ VAULT LEVER + 4 Steps',
    baseDoors: ['N', 'E', 'W', 'S'],
    palette: {
      wallColor: '#e5efe7', wainscotColor: '#547d64', floorA: '#bfa982', floorB: '#a68f68',
      ceilingColor: '#ddece4', trimColor: '#2d4e3b', rugColor: '#065f46', rugBorder: '#d4a24c',
      windowGlow: '#fff9d8', ambientHex: 0xeffaf2, accentHex: 0x047857, skyBg: 0x12322b,
    },
    hook: 'Mix rainbow light to unlock the Red Vault Lever!',
  },
  tidepool: {
    id: 'tidepool',
    code: 'G-08',
    emoji: '🦋',
    title: 'Tidepool Lab',
    subject: 'science',
    subjectBadge: '🔬 BC Science',
    gemCost: 0,
    hasLever: false,
    rewardBadge: '🔑 +1 Key · 🥾 +5 Steps',
    baseDoors: ['N', 'W', 'S'],
    palette: {
      wallColor: '#e3f2f0', wainscotColor: '#2b6a6c', floorA: '#a59a84', floorB: '#8e836e',
      ceilingColor: '#d9ece9', trimColor: '#1b4345', rugColor: '#0f766e', rugBorder: '#fde68a',
      windowGlow: '#e6fffb', ambientHex: 0xecfdf5, accentHex: 0x0d9488, skyBg: 0x113336,
    },
    hook: 'Put salmon, butterfly & water cycles in order!',
  },
  music: {
    id: 'music',
    code: 'A-09',
    emoji: '🎵',
    title: 'Aurora Music Room',
    subject: 'artsPhe',
    subjectBadge: '🎨 BC Arts',
    gemCost: 0,
    hasLever: false,
    rewardBadge: '🥾 +8 Steps · 🔑 +1 Key',
    baseDoors: ['N', 'E', 'S'],
    palette: {
      wallColor: '#eee6ee', wainscotColor: '#6d3f5e', floorA: '#9b7454', floorB: '#815f43',
      ceilingColor: '#e5dce6', trimColor: '#3f2336', rugColor: '#701a75', rugBorder: '#fde047',
      windowGlow: '#fff3da', ambientHex: 0xf9f0f9, accentHex: 0xa21caf, skyBg: 0x24142b,
    },
    hook: 'Play the rainbow chimes to earn bonus Steps!',
  },
  cabin: {
    id: 'cabin',
    code: 'C-10',
    emoji: '🏕️',
    title: 'Cozy Cabin Nook',
    subject: 'artsPhe',
    subjectBadge: '💚 Rest Stop',
    gemCost: 0,
    hasLever: false,
    rewardBadge: '🥾 +8 Steps + Apple',
    baseDoors: ['N', 'E', 'W', 'S'],
    palette: {
      wallColor: '#f0e6d2', wainscotColor: '#8d5f37', floorA: '#a6764c', floorB: '#8e623c',
      ceilingColor: '#e4dccb', trimColor: '#4b311b', rugColor: '#15803d', rugBorder: '#fde68a',
      windowGlow: '#fff5d6', ambientHex: 0xfff3d8, accentHex: 0x16a34a, skyBg: 0x152c22,
    },
    hook: 'Free rest stop! Gives +8 Steps and a crispy apple.',
  },
  otter_cove: {
    id: 'otter_cove',
    code: 'X-11',
    emoji: '🦦',
    title: 'Otter Treasure Cove',
    subject: 'math',
    subjectBadge: '⭐ Rare Math',
    isRare: true,
    gemCost: 0,
    hasLever: false,
    rewardBadge: '⭐ +7 Stars · 🥾 +6 Steps',
    baseDoors: ['N', 'E', 'W', 'S'],
    palette: {
      wallColor: '#e0f2fe', wainscotColor: '#0c4a6e', floorA: '#38bdf8', floorB: '#0284c7',
      ceilingColor: '#bae6fd', trimColor: '#082f49', rugColor: '#0369a1', rugBorder: '#fde047',
      windowGlow: '#e0f2fe', ambientHex: 0xecfeff, accentHex: 0x0284c7, skyBg: 0x082f49,
    },
    hook: 'Balance seashells & treasure weights with Splash the Sea Otter!',
  },
  owl_loft: {
    id: 'owl_loft',
    code: 'X-12',
    emoji: '🦉',
    title: 'Starlight Owl Loft',
    subject: 'word',
    subjectBadge: '⭐ Rare Words',
    isRare: true,
    gemCost: 0,
    hasLever: false,
    rewardBadge: '⭐ +7 Stars · 🔑 +1 Key',
    baseDoors: ['N', 'E', 'W', 'S'],
    palette: {
      wallColor: '#ede9fe', wainscotColor: '#4c1d95', floorA: '#6d28d9', floorB: '#4c1d95',
      ceilingColor: '#ddd6fe', trimColor: '#2e1065', rugColor: '#312e81', rugBorder: '#facc15',
      windowGlow: '#fef3c7', ambientHex: 0xf5f3ff, accentHex: 0x7c3aed, skyBg: 0x1e1b4b,
    },
    hook: 'Spin glowing cipher rings high in Hoot’s treetop lookout!',
  },
  toy_vault: {
    id: 'toy_vault',
    code: 'X-13',
    emoji: '🎁',
    title: 'Aurora Toy Vault',
    subject: 'artsPhe',
    subjectBadge: '⭐ Rare Arts',
    isRare: true,
    gemCost: 0,
    hasLever: false,
    rewardBadge: '⭐ +7 Stars · 🥾 +8 Steps',
    baseDoors: ['N', 'E', 'W', 'S'],
    palette: {
      wallColor: '#fdf2f8', wainscotColor: '#831843', floorA: '#be185d', floorB: '#9d174d',
      ceilingColor: '#fce7f3', trimColor: '#500724', rugColor: '#581c87', rugBorder: '#fde047',
      windowGlow: '#fef9c3', ambientHex: 0xfff1f2, accentHex: 0xdb2777, skyBg: 0x2e1065,
    },
    hook: 'Play rainbow chimes inside the sparkling toy treasure room!',
  },
};

export const DRAFT_POOL = [
  'bakery',
  'market',
  'sawmill',
  'library',
  'storyroom',
  'maproom',
  'greenhouse',
  'tidepool',
  'music',
  'cabin',
];

/* ---------------------------------------------------------------------
   Legacy Exports (kept for backward compatibility)
   --------------------------------------------------------------------- */

export function makeDartboardPuzzle(rng, gradeMode = 2) {
  const start = 2 + Math.floor(rng() * 6);
  const add = 2 + Math.floor(rng() * 6);
  const sub = 1 + Math.floor(rng() * Math.min(4, start + add - 1));
  return {
    type: 'dartboard',
    subject: 'math',
    topicId: 'math_operations',
    title: 'BC Camp Dartboard',
    emoji: '🎯',
    instruction: 'Read each ring outward (Blue = +, Gold = −) and tap the answer!',
    rounds: [
      {
        steps: [
          { color: 'blue', op: '+', val: start, label: `Blue +${start}` },
          { color: 'blue', op: '+', val: add, label: `Blue +${add}` },
          { color: 'gold', op: '−', val: sub, label: `Gold −${sub}` },
        ],
        answer: start + add - sub,
        formula: `${start} +${add} −${sub}`,
      },
    ],
    rewardText: '🔑 +2 Golden Keys',
    hint: `Start at ${start}, add ${add}, then subtract ${sub}.`,
    why: 'Bullseye! Nice mental math!',
  };
}

export function makeParlorPuzzle(rng, gradeMode = 2) {
  const colors = ['blue', 'white', 'black'];
  const labels = { blue: 'Blue Box', white: 'White Box', black: 'Black Box' };
  const winner = colors[Math.floor(rng() * 3)];
  const others = colors.filter((c) => c !== winner);
  const boxes = colors.map((c) => ({
    id: c,
    label: labels[c],
    statement: c === winner
      ? `The prize is in the ${labels[winner]}.`
      : `The prize is in the ${labels[others[0] === c ? others[1] : others[0]]}.`,
  }));
  return {
    type: 'parlorBoxes',
    subject: 'word',
    topicId: 'ela_stories',
    title: 'Three-Box Logic',
    emoji: '🎁',
    instruction: 'Only ONE box tells the truth about where the prize hides!',
    boxes,
    answerBoxId: winner,
    truthfulIds: [winner],
    rewardText: '🔑 +1 Golden Key',
    hint: gradeMode === 3 ? `Only ${labels[winner]} agrees with itself!` : 'Look for the box that matches the prize rule.',
    why: `Great detective work! It was the ${labels[winner]}!`,
  };
}

export function verifyParlorPuzzle(puzzle) {
  if (!puzzle?.boxes?.length || !puzzle.answerBoxId) return false;
  const ids = puzzle.boxes.map((b) => b.id);
  return ids.includes(puzzle.answerBoxId) && puzzle.truthfulIds.length >= 1 && puzzle.truthfulIds.length < ids.length;
}

/* ---------------------------------------------------------------------
   Day State Creation & Actions
   --------------------------------------------------------------------- */

export function createDayState(dayNumber = 1, meta = {}, gradeMode = 2, seed = null, now = new Date()) {
  const actualSeed = seed == null ? Math.floor(Math.random() * 1e9) : Number(seed);
  const rng = mulberry32(actualSeed);
  const grade = Number(gradeMode) === 3 ? 3 : 2;
  const stepsBonus = Math.min(20, Math.max(0, Number(meta?.permanentStepsBonus) || 0));
  const keysBonus = Math.min(3, Math.max(0, Number(meta?.permanentKeysBonus) || 0));
  const dateKey = formatDateKey(now);
  const dailyEvent = getDailyEvent(dateKey);
  const themeEntry = HALL_THEMES[meta?.activeTheme] || HALL_THEMES.cedar;
  const unlockedRareRooms = Array.isArray(meta?.unlockedRareRooms)
    ? meta.unlockedRareRooms.filter((id) => Boolean(RARE_ROOMS[id] && ROOM_CATALOG[id]))
    : [];
  const trophyCount = (Number(meta?.room46Wins) || 0)
    + (Array.isArray(meta?.collectedStickers) ? meta.collectedStickers.length : 0);

  const grid = Array.from({ length: GRID_ROWS }, () => Array(GRID_COLS).fill(null));

  const entrance = {
    templateId: 'entrance',
    code: 'START',
    emoji: '🏕️',
    title: 'Pacific Welcome Hall',
    subjectBadge: '🏕️ Welcome',
    col: 1,
    row: 3,
    doors: ['N', 'E', 'W'],
    lockedDoors: [],
    pickups: [{ id: 'ent_key', kind: 'key', amount: 1, label: 'Golden Key', emoji: '🔑', collected: false }],
    secrets: [
      { id: 'ent_rug', kind: 'rug', label: 'Loose Rug Corner', emoji: '🧶', revealed: false, rewardKind: 'stars' },
    ],
    palette: { ...themeEntry.palette },
    activeTheme: themeEntry.id,
    noteId: 'note_welcome',
    puzzleSolved: true,
    puzzle: null,
    lever: null,
    visited: true,
    seed: actualSeed,
  };

  const antechamber = {
    templateId: 'antechamber',
    code: 'VAULT',
    emoji: '🐻',
    title: 'Spirit Bear Vault',
    subjectBadge: '🐻 Goal Vault',
    col: 1,
    row: 0,
    doors: ['N', 'E', 'S', 'W'],
    lockedDoors: [],
    pickups: [{ id: 'rm46_key', kind: 'room46Key', amount: 1, label: 'Starlight Key', emoji: '👑', collected: false }],
    secrets: [],
    noteId: 'note_room46',
    puzzleSolved: true,
    puzzle: null,
    lever: null,
    visited: false,
    seed: actualSeed + 45,
  };

  grid[3][1] = entrance;
  grid[0][1] = antechamber;

  const totalSteps = 25 + stepsBonus + (dailyEvent.bonusSteps || 0);
  const totalKeys = 1 + keysBonus + (dailyEvent.bonusKeys || 0);

  return {
    dayNumber: Math.max(1, Math.round(Number(dayNumber) || 1)),
    dateKey,
    dailyEvent,
    gradeMode: grade,
    seed: actualSeed,
    rngState: Math.floor(rng() * 1e9),
    steps: totalSteps,
    maxSteps: totalSteps,
    keys: totalKeys,
    gems: 0,
    coins: 0,
    vaultUnlocked: false,
    comboStreak: 0,
    secretsFoundToday: 0,
    unlockedRareRooms,
    trophyCount,
    tools: {
      magnifier: false,
      room46Key: false,
    },
    levers: {
      south: false,
      side: false,
    },
    grid,
    currentCoord: { col: 1, row: 3 },
    inRoom46: false,
    room46Instance: {
      templateId: 'room46',
      code: 'RM-46',
      emoji: '🌌',
      title: 'Room 46 · Northern Lights',
      subjectBadge: '🌌 Observatory',
      col: 1,
      row: -1,
      doors: ['S'],
      lockedDoors: [],
      pickups: [],
      secrets: [],
      noteId: 'note_victory46',
      puzzleSolved: true,
      puzzle: null,
      lever: null,
      visited: false,
      seed: actualSeed + 46,
    },
    draftedCounts: { entrance: 1 },
    dayEnded: false,
  };
}

export function getCurrentRoom(state) {
  if (!state) return null;
  if (state.inRoom46) return state.room46Instance;
  const { col, row } = state.currentCoord || { col: 1, row: 3 };
  return state.grid?.[row]?.[col] || null;
}

export function getKidMissionText(state) {
  if (!state) return '';
  if (state.inRoom46) return '🏆 Hooray! You discovered Room 46 · Northern Lights!';
  const cur = getCurrentRoom(state);
  if (!cur) return '🚪 Open a door to explore BC Explorer Lodge!';

  if (cur.templateId === 'antechamber') {
    return state.tools.room46Key
      ? '👑 Open the North Archway to enter ★ Room 46 ★!'
      : '👑 Pick up the glowing Starlight Key on the pedestal!';
  }
  if (cur.lever?.unlocked && !cur.lever.pulled) {
    return '⚡ Pull the Red Vault Lever on the wall to open the Vault!';
  }
  if (cur.puzzle && !cur.puzzleSolved) {
    return `✨ Play the ${cur.puzzle.title} (${cur.subjectBadge || 'BC Puzzle'})!`;
  }
  if (state.vaultUnlocked) {
    return '🔓 Vault is OPEN! Head to the top center room (🐻 VAULT)!';
  }
  if (cur.templateId === 'entrance') {
    return '🚪 Walk to any door and tap [ PICK ROOM ] to start!';
  }
  return '🧭 Build rooms north & look for a ⚡ Vault Lever room!';
}

export function buildRoomInstance(templateId, col, row, doors, state, seedOffset = 0) {
  const tpl = ROOM_CATALOG[templateId] || ROOM_CATALOG.cabin;
  const rng = mulberry32((state.seed + seedOffset + col * 31 + row * 97) >>> 0);
  const grade = state.gradeMode || 2;
  const safeDoors = pruneOutOfBoundsDoors(doors, col, row, templateId);

  // Mild locked-door chance (30%) ONLY on upper row (row <= 1), never on the door back or into the Vault
  const lockedDoors = [];
  if (row <= 1 && rng() < 0.30) {
    const candidates = safeDoors.filter((d) => {
      const nbCoord = getNeighborCoord(col, row, d);
      if (!nbCoord) return false;
      const nb = state.grid[nbCoord.row]?.[nbCoord.col];
      return !nb; // only lock unexplored doors
    });
    if (candidates.length > 0) lockedDoors.push(candidates[0]);
  }

  let pickups = [];
  let noteId = null;
  let puzzle = null;
  let lever = null;

  if (templateId === 'bakery') {
    puzzle = { ...makeScalePuzzle(rng, grade), requiresItemIds: [], rewardText: '🥾 +6 Steps & 🔑 +1 Key' };
  } else if (templateId === 'market') {
    puzzle = { ...makeCoinPuzzle(rng, grade, 'bakery'), requiresItemIds: [], rewardText: '🔑 +2 Golden Keys' };
  } else if (templateId === 'sawmill') {
    puzzle = { ...makeGearPuzzle(rng, grade), requiresItemIds: [], rewardText: '⚡ Unlocks Red Vault Lever!' };
    lever = { id: 'side', label: 'Red Vault Lever', unlocked: false, pulled: false };
  } else if (templateId === 'library') {
    noteId = 'note_levers';
    puzzle = { ...makeSlidingShelfPuzzle(rng, 'books', grade), requiresItemIds: [], rewardText: '🔑 +1 Key & 🥾 +5 Steps' };
  } else if (templateId === 'storyroom') {
    noteId = 'note_indigenous';
    puzzle = { ...makeCipherWheelPuzzle(rng, 'word', grade), requiresItemIds: [], rewardText: '🔑 +1 Key & 🥾 +5 Steps' };
  } else if (templateId === 'maproom') {
    noteId = 'note_regions';
    puzzle = { ...makeCipherWheelPuzzle(rng, 'compass', grade), requiresItemIds: [], rewardText: '🔑 +2 Golden Keys' };
  } else if (templateId === 'greenhouse') {
    puzzle = { ...makePrismBeamPuzzle(rng), requiresItemIds: [], rewardText: '⚡ Unlocks Red Vault Lever!' };
    lever = { id: 'south', label: 'Red Vault Lever', unlocked: false, pulled: false };
  } else if (templateId === 'tidepool') {
    noteId = 'note_salmon';
    puzzle = { ...makeSlidingShelfPuzzle(rng, 'science', grade), requiresItemIds: [], rewardText: '🔑 +1 Key & 🥾 +5 Steps' };
  } else if (templateId === 'music') {
    puzzle = { ...makeChimeRackPuzzle(rng, grade), requiresItemIds: [], rewardText: '🥾 +8 Steps & 🔑 +1 Key' };
  } else if (templateId === 'cabin') {
    noteId = 'note_levers';
    pickups = [{ id: `${col}_${row}_apple`, kind: 'steps', amount: 5, label: 'BC Apple (+5 Steps)', emoji: '🍎', collected: false }];
  } else if (templateId === 'otter_cove') {
    puzzle = { ...makeScalePuzzle(rng, grade), requiresItemIds: [], rewardText: '⭐ +7 Stars & 🥾 +6 Steps' };
  } else if (templateId === 'owl_loft') {
    puzzle = { ...makeCipherWheelPuzzle(rng, 'word', grade), requiresItemIds: [], rewardText: '⭐ +7 Stars & 🔑 +1 Key' };
  } else if (templateId === 'toy_vault') {
    puzzle = { ...makeChimeRackPuzzle(rng, grade), requiresItemIds: [], rewardText: '⭐ +7 Stars & 🥾 +8 Steps' };
  }

  // Generate 1-2 deterministic interactive room secrets (rug / painting / chest)
  const secretDefs = [
    { kind: 'rug', label: 'Loose Rug Corner', emoji: '🧶' },
    { kind: 'painting', label: 'Crooked Frame', emoji: '🖼️' },
    { kind: 'chest', label: 'Tiny Cedar Box', emoji: '📦' },
  ];
  const rewardKinds = ['sticker', 'stars', 'steps', 'key'];
  const secretCount = (state.dailyEvent?.extraSecrets || tpl.isRare) ? 2 : 1;
  const secrets = [];
  for (let i = 0; i < secretCount; i += 1) {
    const def = secretDefs[(Math.floor(rng() * secretDefs.length) + i) % secretDefs.length];
    const rewardKind = rewardKinds[Math.floor(rng() * rewardKinds.length)];
    secrets.push({
      id: `${templateId}_${col}_${row}_sec_${i}`,
      kind: def.kind,
      label: def.label,
      emoji: def.emoji,
      revealed: false,
      rewardKind,
    });
  }

  return {
    templateId,
    code: tpl.code,
    emoji: tpl.emoji,
    title: tpl.title,
    subject: tpl.subject,
    subjectBadge: tpl.subjectBadge,
    isRare: Boolean(tpl.isRare),
    hasLever: Boolean(tpl.hasLever),
    rewardBadge: tpl.rewardBadge,
    col,
    row,
    doors: safeDoors,
    lockedDoors,
    pickups,
    secrets,
    noteId,
    puzzle,
    puzzleSolved: !puzzle,
    lever,
    visited: true,
    seed: (state.seed + col * 17 + row * 53) >>> 0,
  };
}

export function inspectDoor(state, dir) {
  const cur = getCurrentRoom(state);
  if (!cur) return { status: 'blocked', reason: 'No active room.' };

  if (state.inRoom46 && dir === 'S') {
    return { status: 'open', targetCoord: { col: 1, row: 0 }, fromRoom46: true };
  }

  // North archway inside Spirit Bear Vault leads to Room 46!
  if (cur.templateId === 'antechamber' && dir === 'N') {
    if (state.tools.room46Key) {
      return { status: 'room46_ready' };
    }
    return { status: 'blocked', reason: 'Grab the glowing Starlight Key on the pedestal first!' };
  }

  const next = getNeighborCoord(cur.col, cur.row, dir);
  if (!next) return { status: 'wall', reason: 'Outside lodge wall.' };

  const neighbor = state.grid[next.row][next.col];
  const entrySide = OPPOSITE[dir];

  // Spirit Bear Vault gate check — 1 lever opens ALL sides!
  if (neighbor && neighbor.templateId === 'antechamber') {
    if (!state.vaultUnlocked) {
      return {
        status: 'antechamber_sealed',
        gateSide: entrySide,
        reason: 'Vault sealed! Find the BC Greenhouse or Fraser Sawmill and pull 1 Red Lever.',
      };
    }
    return { status: 'open', targetCoord: next, neighbor };
  }

  if (cur.lockedDoors?.includes(dir)) {
    return { status: 'locked', targetCoord: next, neighbor, reason: 'Locked door — needs 1 Golden Key!' };
  }

  if (neighbor) {
    return { status: 'open', targetCoord: next, neighbor };
  }

  return { status: 'draft', targetCoord: next };
}

export function unlockDoor(state, dir) {
  const cur = getCurrentRoom(state);
  if (!cur || !cur.lockedDoors?.includes(dir)) return false;
  if (state.keys < 1) return false;
  state.keys -= 1;
  cur.lockedDoors = cur.lockedDoors.filter((d) => d !== dir);
  return true;
}

export function getDoorDraftOptions(state, dir) {
  const cur = getCurrentRoom(state);
  const next = cur ? getNeighborCoord(cur.col, cur.row, dir) : null;
  if (!cur || !next) return [];
  const entryFromDir = OPPOSITE[dir];
  const rng = mulberry32((state.seed + state.steps * 13 + cur.col * 7 + cur.row * 29 + DIRS.indexOf(dir)) >>> 0);

  const picked = [];
  const leverRooms = ['greenhouse', 'sawmill'];
  const draftedLever = Boolean(state.draftedCounts.greenhouse || state.draftedCounts.sawmill);

  // Guarantee a Vault Lever room shows up after the 1st room if the Vault is still sealed!
  if (!state.vaultUnlocked && !draftedLever && Object.keys(state.draftedCounts).length >= 2) {
    picked.push(rng() < 0.5 ? 'greenhouse' : 'sawmill');
  }

  const pickNext = (pool, requireDifferentSubject = true) => {
    const usedSubjects = new Set(picked.map((id) => ROOM_CATALOG[id]?.subject));
    let avail = pool.filter((id) => !picked.includes(id));
    if (requireDifferentSubject) {
      const diffSub = avail.filter((id) => !usedSubjects.has(ROOM_CATALOG[id]?.subject));
      if (diffSub.length > 0) avail = diffSub;
    }
    const unvisited = avail.filter((id) => !state.draftedCounts[id]);
    const list = unvisited.length > 0 ? unvisited : avail;
    if (list.length === 0) return null;
    const chosen = list[Math.floor(rng() * list.length) % list.length];
    picked.push(chosen);
    return chosen;
  };

  const extraRare = Array.isArray(state.unlockedRareRooms)
    ? state.unlockedRareRooms.filter((id) => Boolean(ROOM_CATALOG[id] && !DRAFT_POOL.includes(id)))
    : [];
  const candidatePool = extraRare.length > 0 ? [...DRAFT_POOL, ...extraRare] : DRAFT_POOL;

  while (picked.length < 3) {
    pickNext(candidatePool, true);
    if (picked.length < 3 && draftedLever === false && picked.length === 2 && !picked.some((id) => leverRooms.includes(id)) && rng() < 0.45) {
      picked.push(rng() < 0.5 ? 'greenhouse' : 'sawmill');
    }
  }

  // Build rotated + edge-pruned doorway previews (ensure at least 2 options have >= 2 doors)
  const options = picked.slice(0, 3).map((id) => {
    const tpl = ROOM_CATALOG[id];
    const rotated = pruneOutOfBoundsDoors(rotateDoors(tpl.baseDoors, entryFromDir), next.col, next.row, id);
    if (!rotated.includes(entryFromDir)) rotated.push(entryFromDir);
    return {
      templateId: id,
      code: tpl.code,
      emoji: tpl.emoji,
      title: tpl.title,
      subject: tpl.subject,
      subjectBadge: tpl.subjectBadge,
      isRare: Boolean(tpl.isRare),
      hasLever: Boolean(tpl.hasLever),
      rewardBadge: tpl.rewardBadge,
      gemCost: 0,
      hook: tpl.hook,
      doors: rotated,
      entryFromDir,
      canAfford: true,
    };
  });

  return options;
}

export function draftAndEnterRoom(state, dir, roomId) {
  const cur = getCurrentRoom(state);
  const next = cur ? getNeighborCoord(cur.col, cur.row, dir) : null;
  const tpl = ROOM_CATALOG[roomId];
  if (!cur || !next || !tpl) return null;

  state.steps = Math.max(0, state.steps - 1);
  const entryFromDir = OPPOSITE[dir];
  const rotatedDoors = pruneOutOfBoundsDoors(rotateDoors(tpl.baseDoors, entryFromDir), next.col, next.row, roomId);
  if (!rotatedDoors.includes(entryFromDir)) rotatedDoors.push(entryFromDir);
  const inst = buildRoomInstance(roomId, next.col, next.row, rotatedDoors, state, state.steps * 11);

  state.grid[next.row][next.col] = inst;
  state.currentCoord = { col: next.col, row: next.row };
  state.inRoom46 = false;
  state.draftedCounts[roomId] = (state.draftedCounts[roomId] || 0) + 1;

  // Immediate cozy cabin rest bonus!
  if (roomId === 'cabin') {
    state.steps = Math.min(state.maxSteps + 15, state.steps + 8);
  }
  if (state.steps <= 0) state.dayEnded = true;
  return inst;
}

export function moveThroughDoor(state, dir) {
  const info = inspectDoor(state, dir);
  if (info.status === 'room46_ready') {
    state.steps = Math.max(0, state.steps - 1);
    state.inRoom46 = true;
    state.room46Instance.visited = true;
    return state.room46Instance;
  }
  if (info.status !== 'open') return null;

  state.steps = Math.max(0, state.steps - 1);
  if (info.fromRoom46) {
    state.inRoom46 = false;
    state.currentCoord = { col: 1, row: 0 };
    return getCurrentRoom(state);
  }
  state.currentCoord = { col: info.targetCoord.col, row: info.targetCoord.row };
  const targetRoom = getCurrentRoom(state);
  if (targetRoom) {
    targetRoom.visited = true;
    const entrySide = OPPOSITE[dir];
    if (Array.isArray(targetRoom.doors) && !targetRoom.doors.includes(entrySide)) {
      targetRoom.doors.push(entrySide);
    }
  }
  if (state.steps <= 0) state.dayEnded = true;
  return targetRoom;
}

export function collectRoomPickup(state, room, pickupId) {
  const p = room?.pickups?.find((it) => it.id === pickupId && !it.collected);
  if (!p) return null;
  p.collected = true;
  if (p.kind === 'key') state.keys += p.amount || 1;
  else if (p.kind === 'gem') state.gems += p.amount || 1;
  else if (p.kind === 'coins') state.coins += p.amount || 25;
  else if (p.kind === 'steps') state.steps += p.amount || 5;
  else if (p.kind === 'tool' && p.toolId) state.tools[p.toolId] = true;
  else if (p.kind === 'room46Key') state.tools.room46Key = true;
  return p;
}

export function revealRoomSecret(state, room, secretId, ownedStickers = []) {
  const secret = room?.secrets?.find((s) => s.id === secretId && !s.revealed);
  if (!secret) return null;
  secret.revealed = true;
  state.secretsFoundToday = (state.secretsFoundToday || 0) + 1;
  const starMult = state.dailyEvent?.starMult || 1;
  const rng = mulberry32(((room.seed || state.seed || 1) + state.secretsFoundToday * 43) >>> 0);

  let starsEarned = 0;
  let sticker = null;
  let rewardText = '';

  if (secret.rewardKind === 'sticker') {
    sticker = pickUnownedSticker(ownedStickers, rng);
    if (sticker) {
      starsEarned = 3 * starMult;
      rewardText = `${sticker.emoji} Sticker: ${sticker.name}! +${starsEarned} ⭐`;
    } else {
      starsEarned = 5 * starMult;
      rewardText = `⭐ +${starsEarned} Maple Stars!`;
    }
  } else if (secret.rewardKind === 'steps') {
    state.steps += 3;
    starsEarned = 2 * starMult;
    rewardText = `🥾 +3 Steps & +${starsEarned} ⭐!`;
  } else if (secret.rewardKind === 'key') {
    state.keys += 1;
    starsEarned = 2 * starMult;
    rewardText = `🔑 +1 Golden Key & +${starsEarned} ⭐!`;
  } else {
    starsEarned = 4 * starMult;
    rewardText = `⭐ +${starsEarned} Maple Stars!`;
  }

  return { secret, rewardText, starsEarned, sticker };
}

export function applyPuzzleReward(state, room, { usedHint = false, ownedStickers = [] } = {}) {
  if (!room || room.puzzleSolved) return null;
  room.puzzleSolved = true;

  state.comboStreak = usedHint ? 1 : (state.comboStreak || 0) + 1;
  const starMult = state.dailyEvent?.starMult || 1;
  const comboBonus = Math.min(6, Math.max(0, state.comboStreak - 1) * 2);
  const rareBonus = room.isRare ? 3 : 0;
  const starsEarned = (4 + comboBonus + rareBonus) * starMult;

  let bonusSticker = null;
  if (state.comboStreak >= 2 || room.isRare) {
    const rng = mulberry32(((room.seed || state.seed || 1) + state.comboStreak * 79) >>> 0);
    bonusSticker = pickUnownedSticker(ownedStickers, rng);
  }

  let message = '✨ Puzzle solved!';
  if (room.templateId === 'bakery') {
    state.steps += 6;
    state.keys += 1;
    message = '🥾 +6 Steps & 🔑 +1 Golden Key!';
  } else if (room.templateId === 'market') {
    state.keys += 2;
    message = '🔑 +2 Golden Keys earned!';
  } else if (room.templateId === 'sawmill' && room.lever) {
    room.lever.unlocked = true;
    state.steps += 4;
    message = '⚡ Red Vault Lever unlocked! Pull it on the wall (+4 Steps)!';
  } else if (room.templateId === 'greenhouse' && room.lever) {
    room.lever.unlocked = true;
    state.steps += 4;
    message = '⚡ Red Vault Lever unlocked! Pull it on the wall (+4 Steps)!';
  } else if (room.templateId === 'library' || room.templateId === 'storyroom' || room.templateId === 'tidepool') {
    state.keys += 1;
    state.steps += 5;
    message = '🔑 +1 Golden Key & 🥾 +5 Steps!';
  } else if (room.templateId === 'maproom') {
    state.keys += 2;
    message = '🔑 +2 Golden Keys earned!';
  } else if (room.templateId === 'music') {
    state.steps += 8;
    state.keys += 1;
    message = '🎵 +8 Steps & 🔑 +1 Golden Key!';
  } else if (room.templateId === 'otter_cove') {
    state.steps += 6;
    message = '🦦 +6 Steps & Treasure Stars!';
  } else if (room.templateId === 'owl_loft') {
    state.keys += 1;
    message = '🦉 +1 Golden Key & Starlight Stars!';
  } else if (room.templateId === 'toy_vault') {
    state.steps += 8;
    message = '🎁 +8 Steps & Aurora Stars!';
  }

  return {
    message,
    starsEarned,
    comboStreak: state.comboStreak,
    bonusSticker,
  };
}

/**
 * Kid-friendly single-lever rule: pulling EITHER the Greenhouse lever OR
 * the Sawmill lever immediately unseals ALL entrances (S, E, W) to the Vault!
 */
export function pullAntechamberLever(state, leverId) {
  if (leverId !== 'south' && leverId !== 'side') return false;
  if (state.vaultUnlocked) return false;
  state.vaultUnlocked = true;
  state.levers.south = true;
  state.levers.side = true;
  const cur = getCurrentRoom(state);
  if (cur?.lever) cur.lever.pulled = true;
  return true;
}

export function buyCommissaryItem(state, itemId, room) {
  const item = room?.puzzle?.items?.find((it) => it.id === itemId);
  if (!item) return { ok: false, reason: 'Item unavailable.' };
  if (state.coins < item.cost) return { ok: false, reason: `Need ${item.cost}¢ (have ${state.coins}¢).` };
  state.coins -= item.cost;
  if (item.kind === 'key') state.keys += item.amount || 1;
  else if (item.kind === 'gem') state.gems += item.amount || 1;
  else if (item.kind === 'steps') state.steps += item.amount || 10;
  else if (item.kind === 'tool' && item.toolId) state.tools[item.toolId] = true;
  return { ok: true, item };
}
