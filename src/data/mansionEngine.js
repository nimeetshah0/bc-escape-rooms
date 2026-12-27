/* =====================================================================
   Mystery Manor — Authentic Blue Prince-Style 5×5 Shifting Mansion Engine
   Pure ES module (zero DOM, zero Three.js — fully Node-testable!).
   - Real 5×5 floorplan: Entrance Hall (2,4) → Antechamber (2,0) → Room 46
   - Door-to-door architectural blueprint drafting with automatic rotation
   - Steps, Keys, Gems, Coins, Locked Doors, Tools, Permanent Lore Notes
   - Cross-room Antechamber Levers (Greenhouse South Lever & Breaker Side Lever)
   - Iconic Dartboard Math & Three-Box Parlor Logic generators
   ===================================================================== */

import { mulberry32, generateRoomRun } from './puzzleGenerator.js';

export const GRID_COLS = 5;
export const GRID_ROWS = 5;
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
  // Default entry is index 2 ('S'); rotate clockwise so 'S' maps to `entryFromDir`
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

/* ---------------------------------------------------------------------
   Permanent Estate Lore Notes (survive across Day resets!)
   --------------------------------------------------------------------- */

export const ESTATE_NOTES = {
  note_will: {
    id: 'note_will',
    title: "Grandma Clara's Will",
    author: 'Clara Hawthorne',
    body: 'Inside this shifting manor lies a hidden 26th chamber — Room 46. Open doors to draft your estate each Day. Watch your Steps, gather Keys & Gems, and discover how to unseal the Antechamber at the North end of the house.',
  },
  note_levers: {
    id: 'note_levers',
    title: "Caretaker's Torn Memo",
    author: 'Estate Groundskeeper',
    body: 'The Antechamber gates are heavy stone! Two hidden brass levers control them: one sits inside the Secret Greenhouse (fix the sunbeam prism!), and the other is wired in the Clockwork Breaker Room (align the skip-count gears!).',
  },
  note_room46: {
    id: 'note_room46',
    title: 'Observatory Blueprint Scrap',
    author: 'Professor Hoot',
    body: 'When any Antechamber gate opens, claim the golden Observatory Key inside. Carry it through the North Archway of the Antechamber to step into Room 46: The Starlight Observatory!',
  },
  note_dartboard: {
    id: 'note_dartboard',
    title: 'Billiard Room Rules',
    author: 'Chef Barnaby',
    body: 'Evaluate the dartboard from the center outward! Blue rings ADD, Gold rings SUBTRACT, and Rose rings MULTIPLY. Solve two rounds to open the hidden brass key niche.',
  },
  note_victory46: {
    id: 'note_victory46',
    title: 'Welcome to Room 46',
    author: 'Grandma Clara',
    body: 'You solved the shifting manor, read the rooms like a true detective, and unlocked the Starlight Observatory! From tomorrow onward, you begin every Day with +1 permanent Brass Key and +5 extra Steps.',
  },
};

/* ---------------------------------------------------------------------
   Room Catalog (15 Draftable/Anchor Rooms + Room 46!)
   --------------------------------------------------------------------- */

export const ROOM_CATALOG = {
  entrance: {
    id: 'entrance',
    code: 'E-00',
    title: 'Entrance Hall',
    category: 'foyer',
    gemCost: 0,
    baseDoors: ['N', 'E', 'W'],
    palette: {
      wallColor: '#efe7d4', wainscotColor: '#7a5230', floorA: '#9e6f45', floorB: '#855934',
      ceilingColor: '#e6dfd0', trimColor: '#3f2814', rugColor: '#163366', rugBorder: '#d4a24c',
      windowGlow: '#fff3d4', ambientHex: 0xfff3d8, accentHex: 0x163366, skyBg: 0x10203f,
    },
    hook: 'Grandma Clara’s marble foyer. Three closed doors await your draft.',
  },
  antechamber: {
    id: 'antechamber',
    code: 'AC-45',
    title: 'The Antechamber',
    category: 'sanctum',
    gemCost: 0,
    baseDoors: ['N', 'E', 'S', 'W'],
    palette: {
      wallColor: '#e9e4d9', wainscotColor: '#4a4e69', floorA: '#6c757d', floorB: '#495057',
      ceilingColor: '#dcd8cf', trimColor: '#22223b', rugColor: '#78350f', rugBorder: '#fde047',
      windowGlow: '#fff8dc', ambientHex: 0xf6f0e2, accentHex: '#b45309', skyBg: 0x151b2e,
    },
    hook: 'Sealed stone sanctum guarding the golden Room 46 Key!',
  },
  room46: {
    id: 'room46',
    code: 'RM-46',
    title: 'Room 46 · Observatory',
    category: 'observatory',
    gemCost: 0,
    baseDoors: ['S'],
    palette: {
      wallColor: '#e6e4f2', wainscotColor: '#2e3866', floorA: '#222a4d', floorB: '#181e38',
      ceilingColor: '#141a33', trimColor: '#d4a24c', rugColor: '#1e1b4b', rugBorder: '#fde047',
      windowGlow: '#fff3c4', ambientHex: 0xf2eeff, accentHex: '#d4a24c', skyBg: 0x0b1024,
    },
    hook: 'The legendary hidden 26th chamber beneath the stars!',
  },
  corridor: {
    id: 'corridor',
    code: 'H-01',
    title: 'Grand Hallway',
    category: 'hallway',
    gemCost: 0,
    baseDoors: ['N', 'E', 'S', 'W'],
    palette: {
      wallColor: '#ede4d1', wainscotColor: '#8d5f37', floorA: '#a6764c', floorB: '#8e623c',
      ceilingColor: '#e4dccb', trimColor: '#4b311b', rugColor: '#8b2635', rugBorder: '#d4a24c',
      windowGlow: '#fff2cc', ambientHex: 0xfff0d4, accentHex: '#8b2635', skyBg: 0x192a4a,
    },
    hook: '4-way sunlit connector — keeps your drafting path wide open!',
  },
  passage: {
    id: 'passage',
    code: 'H-02',
    title: 'Sunlit Passage',
    category: 'hallway',
    gemCost: 0,
    baseDoors: ['N', 'S'],
    palette: {
      wallColor: '#f0e9d8', wainscotColor: '#9c7144', floorA: '#b4875d', floorB: '#9c714a',
      ceilingColor: '#e8e0cf', trimColor: '#4f351e', rugColor: '#1d4ed8', rugBorder: '#d4a24c',
      windowGlow: '#fff5d6', ambientHex: 0xfff3d8, accentHex: '#1d4ed8', skyBg: 0x162947,
    },
    hook: 'Straight north-south corridor leading swiftly toward the Antechamber.',
  },
  nook: {
    id: 'nook',
    code: 'H-03',
    title: 'Corner Nook',
    category: 'hallway',
    gemCost: 0,
    baseDoors: ['S', 'E'],
    palette: {
      wallColor: '#ece4d2', wainscotColor: '#7b5434', floorA: '#996c45', floorB: '#815a38',
      ceilingColor: '#e3dac8', trimColor: '#402a17', rugColor: '#0f766e', rugBorder: '#d4a24c',
      windowGlow: '#fff4d0', ambientHex: 0xfff2d6, accentHex: '#0f766e', skyBg: 0x142c33,
    },
    hook: 'Cozy corner turn hiding a spare key or gem + estate diary note.',
  },
  closet: {
    id: 'closet',
    code: 'C-04',
    title: 'Coat Closet',
    category: 'storage',
    gemCost: 0,
    baseDoors: ['S'],
    palette: {
      wallColor: '#e6dcc8', wainscotColor: '#6d4c30', floorA: '#8b623f', floorB: '#734f31',
      ceilingColor: '#dbd0ba', trimColor: '#3a2515', rugColor: '#5b21b6', rugBorder: '#d4a24c',
      windowGlow: '#fff0cc', ambientHex: 0xf4e8d2, accentHex: '#5b21b6', skyBg: 0x1a1c36,
    },
    hook: 'Dead-end room, but ALWAYS hides 2 valuable items inside!',
  },
  bedroom: {
    id: 'bedroom',
    code: 'R-05',
    title: 'Sunlit Bedroom',
    category: 'rest',
    gemCost: 0,
    baseDoors: ['N', 'S'],
    palette: {
      wallColor: '#eee8f5', wainscotColor: '#6b5b7b', floorA: '#9e7c64', floorB: '#86654f',
      ceilingColor: '#e5dff0', trimColor: '#3c2e4a', rugColor: '#4c1d95', rugBorder: '#fde68a',
      windowGlow: '#fff4dc', ambientHex: 0xf6f0ff, accentHex: '#6d28d9', skyBg: 0x1c1b3a,
    },
    hook: 'Rest here on entry: restores +8 Steps and holds a manor memo!',
  },
  billiard: {
    id: 'billiard',
    code: 'M-06',
    title: 'Billiard Room',
    category: 'puzzle',
    gemCost: 0,
    subject: 'math',
    baseDoors: ['N', 'E', 'S'],
    palette: {
      wallColor: '#e3ece4', wainscotColor: '#2d5a43', floorA: '#8c623d', floorB: '#734f30',
      ceilingColor: '#d9e3da', trimColor: '#2b2016', rugColor: '#065f46', rugBorder: '#d4a24c',
      windowGlow: '#fff5d4', ambientHex: 0xf0faf2, accentHex: '#047857', skyBg: 0x102822,
    },
    hook: 'Colored Math Dartboard! Solve 2 rounds to open the +2 Keys niche.',
  },
  parlor: {
    id: 'parlor',
    code: 'L-07',
    title: 'Three-Box Parlor',
    category: 'puzzle',
    gemCost: 0,
    subject: 'word',
    baseDoors: ['N', 'W', 'S'],
    palette: {
      wallColor: '#f2ece1', wainscotColor: '#5c4033', floorA: '#a0724c', floorB: '#875f3e',
      ceilingColor: '#e8e0d2', trimColor: '#38251c', rugColor: '#1e3a8a', rugBorder: '#d4a24c',
      windowGlow: '#fff2cc', ambientHex: 0xfff3dc, accentHex: '#1d4ed8', skyBg: 0x11203f,
    },
    hook: 'One box holds +2 Gems! Use the true & false clues to pick wisely.',
  },
  bakery: {
    id: 'bakery',
    code: 'W-08',
    title: 'Starlight Bakery',
    category: 'workshop',
    gemCost: 0,
    subject: 'math',
    baseDoors: ['N', 'E', 'S'],
    palette: {
      wallColor: '#efe7d4', wainscotColor: '#9c7144', floorA: '#a8764a', floorB: '#8e5f36',
      ceilingColor: '#e9e1cf', trimColor: '#4c321c', rugColor: '#163366', rugBorder: '#c9973e',
      windowGlow: '#fff2cc', ambientHex: 0xfff0d4, accentHex: '#b45309', skyBg: 0x182b4d,
    },
    hook: 'Balance the frosting scale to earn +10 Steps & +50¢!',
  },
  commissary: {
    id: 'commissary',
    code: 'S-09',
    title: 'Manor Commissary',
    category: 'shop',
    gemCost: 0,
    subject: 'math',
    baseDoors: ['N', 'W', 'S'],
    palette: {
      wallColor: '#f2ead6', wainscotColor: '#8d5b34', floorA: '#b4875e', floorB: '#9a704a',
      ceilingColor: '#e9e0ca', trimColor: '#4a2e19', rugColor: '#7c2d12', rugBorder: '#fde047',
      windowGlow: '#fff4d0', ambientHex: 0xfff3d8, accentHex: '#b45309', skyBg: 0x241d16,
    },
    hook: 'Spend Canadian coins on Keys, Gems, Cupcakes (+Steps) & Tools!',
  },
  study: {
    id: 'study',
    code: 'B-10',
    title: 'Treehouse Study',
    category: 'study',
    gemCost: 1,
    subject: 'word',
    baseDoors: ['N', 'W', 'S'],
    palette: {
      wallColor: '#eae3d2', wainscotColor: '#6f482c', floorA: '#8c5d3a', floorB: '#734a2c',
      ceilingColor: '#e6dfd0', trimColor: '#3f2614', rugColor: '#1d4ed8', rugBorder: '#d4a24c',
      windowGlow: '#e8f4ff', ambientHex: 0xf4ecd9, accentHex: '#1d4ed8', skyBg: 0x132645,
    },
    hook: 'Sort the enchanted books to reveal +1 Key, +1 Gem & Room 46 lore.',
  },
  greenhouse: {
    id: 'greenhouse',
    code: 'G-11',
    title: 'Secret Greenhouse',
    category: 'conservatory',
    gemCost: 1,
    subject: 'science',
    baseDoors: ['N', 'S'],
    palette: {
      wallColor: '#e5efe7', wainscotColor: '#547d64', floorA: '#bfa982', floorB: '#a68f68',
      ceilingColor: '#ddece4', trimColor: '#2d4e3b', rugColor: '#065f46', rugBorder: '#d4a24c',
      windowGlow: '#fff9d8', ambientHex: 0xeffaf2, accentHex: '#047857', skyBg: 0x12322b,
    },
    hook: 'Mix the sunbeam prism to free the SOUTH ANTECHAMBER LEVER!',
  },
  utility: {
    id: 'utility',
    code: 'U-12',
    title: 'Breaker Room',
    category: 'workshop',
    gemCost: 1,
    subject: 'adst',
    baseDoors: ['E', 'W', 'S'],
    palette: {
      wallColor: '#e3e8ee', wainscotColor: '#475569', floorA: '#64748b', floorB: '#475569',
      ceilingColor: '#d7dfe8', trimColor: '#1e293b', rugColor: '#0f172a', rugBorder: '#f59e0b',
      windowGlow: '#fef3c7', ambientHex: 0xedf2f7, accentHex: '#d97706', skyBg: 0x111827,
    },
    hook: 'Mesh the breaker gears to power the SIDE ANTECHAMBER LEVER!',
  },
  gallery: {
    id: 'gallery',
    code: 'A-13',
    title: 'Music Gallery',
    category: 'arts',
    gemCost: 1,
    subject: 'artsPhe',
    baseDoors: ['N', 'E', 'S'],
    palette: {
      wallColor: '#eee6ee', wainscotColor: '#6d3f5e', floorA: '#9b7454', floorB: '#815f43',
      ceilingColor: '#e5dce6', trimColor: '#3f2336', rugColor: '#701a75', rugBorder: '#fde047',
      windowGlow: '#fff3da', ambientHex: 0xf9f0f9, accentHex: '#a21caf', skyBg: 0x24142b,
    },
    hook: 'Play the rainbow chimes for +2 Keys, +1 Gem & a secret lore scrap.',
  },
};

export const DRAFT_POOL = [
  'corridor',
  'passage',
  'nook',
  'closet',
  'bedroom',
  'billiard',
  'parlor',
  'bakery',
  'commissary',
  'study',
  'greenhouse',
  'utility',
  'gallery',
];

/* ---------------------------------------------------------------------
   Iconic Puzzle Generators: Billiard Dartboard & Three-Box Parlor
   --------------------------------------------------------------------- */

export function makeDartboardPuzzle(rng, gradeMode = 2) {
  const rounds = [];
  for (let r = 0; r < 2; r++) {
    const start = 2 + Math.floor(rng() * 8);
    const add = 2 + Math.floor(rng() * 9);
    const afterAdd = start + add;
    const sub = 1 + Math.floor(rng() * Math.min(7, afterAdd - 1));
    let answer = afterAdd - sub;
    const steps = [
      { color: 'blue', op: '+', val: start, label: `Blue +${start}` },
      { color: 'blue', op: '+', val: add, label: `Blue +${add}` },
      { color: 'gold', op: '−', val: sub, label: `Gold −${sub}` },
    ];
    if (gradeMode === 3 && r === 1) {
      const m = answer <= 6 ? 2 : 1;
      const multBase = 2 + Math.floor(rng() * 4);
      const multK = 2 + Math.floor(rng() * 3);
      const sub3 = Math.floor(rng() * Math.min(4, multBase * multK - 1));
      steps.length = 0;
      steps.push(
        { color: 'blue', op: '+', val: multBase, label: `Blue +${multBase}` },
        { color: 'rose', op: '×', val: multK, label: `Rose ×${multK}` },
        { color: 'gold', op: '−', val: sub3, label: `Gold −${sub3}` }
      );
      answer = multBase * multK - sub3;
      void m;
    }
    rounds.push({
      steps,
      answer,
      formula: steps.map((s) => `${s.op}${s.val}`).join(' ').replace(/^\+/, ''),
    });
  }
  return {
    type: 'dartboard',
    subject: 'math',
    title: 'Billiard Dartboard',
    emoji: '🎯',
    instruction: 'Read each colored ring from the bullseye outward (Blue = +, Gold = −, Rose = ×), then tap the matching number!',
    rounds,
    rewardText: '🔑 +2 Brass Keys',
    hint: 'Start at 0, apply the inner ring first, then the middle ring, then the outer ring.',
    why: ' Bullseye! The hidden brass niche popped open with +2 Keys!',
  };
}

export function makeParlorPuzzle(rng, gradeMode = 2) {
  const colors = ['blue', 'white', 'black'];
  const labels = { blue: 'Blue Box', white: 'White Box', black: 'Black Box' };
  const winnerIdx = Math.floor(rng() * 3);
  const winner = colors[winnerIdx];
  const otherA = colors[(winnerIdx + 1) % 3];
  const otherB = colors[(winnerIdx + 2) % 3];

  // Guarantee: winner box claims truthfully, one other box lies, third box gives a distinct true/false statement
  const templates = [
    {
      statements: {
        [winner]: `The gems are in the ${labels[winner]}.`,
        [otherA]: `The gems are in the ${labels[otherB]}.`,
        [otherB]: `The ${labels[otherA]} is telling a lie.`,
      },
      truthful: [winner, otherB],
    },
    {
      statements: {
        [winner]: `The gems are NOT in the ${labels[otherA]}.`,
        [otherA]: `The gems are in the ${labels[otherA]}.`,
        [otherB]: `The gems are NOT in the ${labels[winner]}.`,
      },
      truthful: [winner],
    },
    {
      statements: {
        [winner]: `The ${labels[otherA]} is empty.`,
        [otherA]: `The ${labels[winner]} is empty.`,
        [otherB]: `Either ${labels[winner]} or ${labels[otherB]} holds the gems.`,
      },
      truthful: [winner, otherB],
    },
  ];
  const chosen = templates[Math.floor(rng() * templates.length)];
  const boxes = colors.map((c) => ({
    id: c,
    label: labels[c],
    statement: chosen.statements[c],
  }));
  return {
    type: 'parlorBoxes',
    subject: 'word',
    title: 'Three-Box Parlor',
    emoji: '🎁',
    instruction: 'Rule: Exactly ONE box holds the gems. At least ONE lid tells the truth, and at least ONE lid lies!',
    boxes,
    answerBoxId: winner,
    truthfulIds: chosen.truthful,
    rewardText: '💎 +2 Drafting Gems',
    hint: gradeMode === 3
      ? `Test each box as if it held the gems — only ${labels[winner]} follows both rules without contradiction!`
      : `Compare the lids carefully: one statement clashes with the others!`,
    why: `Clever deduction! The ${labels[winner]} held +2 sparkling Gems!`,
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

export function createDayState(dayNumber = 1, meta = {}, gradeMode = 2, seed = null) {
  const actualSeed = seed == null ? Math.floor(Math.random() * 1e9) : Number(seed);
  const rng = mulberry32(actualSeed);
  const grade = Number(gradeMode) === 3 ? 3 : 2;
  const stepsBonus = Math.min(20, Math.max(0, Number(meta?.permanentStepsBonus) || 0));
  const keysBonus = Math.min(3, Math.max(0, Number(meta?.permanentKeysBonus) || 0));

  const grid = Array.from({ length: GRID_ROWS }, () => Array(GRID_COLS).fill(null));

  const entrance = {
    templateId: 'entrance',
    code: 'E-00',
    title: 'Entrance Hall',
    col: 2,
    row: 4,
    doors: ['N', 'E', 'W'],
    lockedDoors: [],
    pickups: [{ id: 'ent_key', kind: 'key', amount: 1, label: 'Brass Key', emoji: '🔑', collected: false }],
    noteId: 'note_will',
    puzzleSolved: true,
    puzzle: null,
    lever: null,
    visited: true,
    seed: actualSeed,
  };

  const antechamber = {
    templateId: 'antechamber',
    code: 'AC-45',
    title: 'The Antechamber',
    col: 2,
    row: 0,
    doors: ['N', 'E', 'S', 'W'],
    lockedDoors: [],
    pickups: [{ id: 'rm46_key', kind: 'room46Key', amount: 1, label: 'Observatory Key', emoji: '👑', collected: false }],
    noteId: 'note_room46',
    puzzleSolved: true,
    puzzle: null,
    lever: null,
    visited: false,
    seed: actualSeed + 45,
  };

  grid[4][2] = entrance;
  grid[0][2] = antechamber;

  return {
    dayNumber: Math.max(1, Math.round(Number(dayNumber) || 1)),
    gradeMode: grade,
    seed: actualSeed,
    rngState: Math.floor(rng() * 1e9),
    steps: 40 + stepsBonus,
    maxSteps: 40 + stepsBonus,
    keys: 1 + keysBonus,
    gems: 2,
    coins: 25,
    tools: {
      magnifier: false,
      room46Key: false,
    },
    levers: {
      south: false, // unseals Antechamber South gate (Greenhouse)
      side: false,  // unseals Antechamber East & West gates (Breaker Room)
    },
    grid,
    currentCoord: { col: 2, row: 4 },
    inRoom46: false,
    room46Instance: {
      templateId: 'room46',
      code: 'RM-46',
      title: 'Room 46 · Observatory',
      col: 2,
      row: -1,
      doors: ['S'],
      lockedDoors: [],
      pickups: [],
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
  const { col, row } = state.currentCoord || { col: 2, row: 4 };
  return state.grid?.[row]?.[col] || null;
}

export function buildRoomInstance(templateId, col, row, doors, state, seedOffset = 0) {
  const tpl = ROOM_CATALOG[templateId] || ROOM_CATALOG.corridor;
  const rng = mulberry32((state.seed + seedOffset + col * 31 + row * 97) >>> 0);
  const grade = state.gradeMode || 2;
  const baseRun = generateRoomRun(
    templateId === 'bakery' ? 'bakery' : templateId === 'study' ? 'library' : templateId === 'greenhouse' ? 'greenhouse' : 'attic',
    grade,
    (state.seed + col * 17 + row * 53) >>> 0
  );

  // Randomly lock 0–1 forward door in northern Ranks (row <= 2) for authentic tension!
  const lockedDoors = [];
  if (row <= 2 && rng() < 0.45) {
    const candidates = doors.filter((d) => d === 'N' || d === 'E' || d === 'W');
    if (candidates.length > 0) lockedDoors.push(candidates[0]);
  }

  let pickups = [];
  let noteId = null;
  let puzzle = null;
  let lever = null;

  if (templateId === 'corridor') {
    pickups = [{ id: `${col}_${row}_coin`, kind: 'coins', amount: 25, label: '25¢ Silver', emoji: '🪙', collected: false }];
  } else if (templateId === 'passage') {
    pickups = [{ id: `${col}_${row}_cup`, kind: 'steps', amount: 5, label: 'Apple (+5 Steps)', emoji: '🍎', collected: false }];
  } else if (templateId === 'nook') {
    pickups = [{ id: `${col}_${row}_key`, kind: 'key', amount: 1, label: 'Brass Key', emoji: '🔑', collected: false }];
    noteId = 'note_levers';
  } else if (templateId === 'closet') {
    pickups = [
      { id: `${col}_${row}_gem`, kind: 'gem', amount: 1, label: 'Drafting Gem', emoji: '💎', collected: false },
      state.tools.magnifier
        ? { id: `${col}_${row}_key`, kind: 'key', amount: 1, label: 'Brass Key', emoji: '🔑', collected: false }
        : { id: `${col}_${row}_mag`, kind: 'tool', toolId: 'magnifier', amount: 1, label: 'Magnifying Lens', emoji: '🔍', collected: false },
    ];
  } else if (templateId === 'bedroom') {
    noteId = 'note_levers';
  } else if (templateId === 'billiard') {
    noteId = 'note_dartboard';
    puzzle = makeDartboardPuzzle(rng, grade);
  } else if (templateId === 'parlor') {
    puzzle = makeParlorPuzzle(rng, grade);
  } else if (templateId === 'bakery') {
    puzzle = { ...baseRun.workbenches.bakery_scale, rewardText: '🧁 +10 Steps & +50¢' };
  } else if (templateId === 'commissary') {
    puzzle = {
      type: 'commissaryShop',
      subject: 'math',
      title: 'Manor Commissary',
      emoji: '🪙',
      instruction: 'Spend your Canadian coins wisely to survive deeper into the manor!',
      items: [
        { id: 'buy_cupcake', label: 'Starlight Cupcake (+10 Steps)', emoji: '🧁', cost: 40, kind: 'steps', amount: 10 },
        { id: 'buy_key', label: 'Brass Door Key', emoji: '🔑', cost: 50, kind: 'key', amount: 1 },
        { id: 'buy_gem', label: 'Drafting Gem', emoji: '💎', cost: 75, kind: 'gem', amount: 1 },
        { id: 'buy_mag', label: 'Magnifying Lens', emoji: '🔍', cost: 90, kind: 'tool', toolId: 'magnifier', amount: 1 },
      ],
      hint: 'Check your coin wallet above and pick what helps you reach the Antechamber!',
      why: 'Thank you for shopping at the Manor Commissary!',
    };
  } else if (templateId === 'study') {
    noteId = 'note_room46';
    puzzle = { ...baseRun.workbenches.library_bookshelf, rewardText: '🔑 +1 Key & 💎 +1 Gem' };
  } else if (templateId === 'greenhouse') {
    puzzle = { ...baseRun.workbenches.greenhouse_prism, rewardText: 'Unjams South Antechamber Lever!' };
    lever = { id: 'south', label: 'South Antechamber Lever', unlocked: false, pulled: false };
  } else if (templateId === 'utility') {
    puzzle = { ...baseRun.workbenches.bakery_gears, title: 'Breaker Gear Box', rewardText: 'Powers Side Antechamber Lever!' };
    lever = { id: 'side', label: 'Side Antechamber Lever', unlocked: false, pulled: false };
  } else if (templateId === 'gallery') {
    noteId = 'note_room46';
    puzzle = { ...baseRun.workbenches.greenhouse_chimes, rewardText: '🔑 +2 Keys & 💎 +1 Gem' };
  }

  return {
    templateId,
    code: tpl.code,
    title: tpl.title,
    category: tpl.category,
    col,
    row,
    doors,
    lockedDoors,
    pickups,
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
    return { status: 'open', targetCoord: { col: 2, row: 0 }, fromRoom46: true };
  }

  // North archway inside Antechamber leads to Room 46!
  if (cur.templateId === 'antechamber' && dir === 'N') {
    if (state.tools.room46Key) {
      return { status: 'room46_ready' };
    }
    return { status: 'blocked', reason: 'Pick up the golden Observatory Key on the pedestal first!' };
  }

  const next = getNeighborCoord(cur.col, cur.row, dir);
  if (!next) return { status: 'wall', reason: 'Exterior manor wall.' };

  const neighbor = state.grid[next.row][next.col];
  const entrySide = OPPOSITE[dir];

  // Antechamber gate check!
  if (neighbor && neighbor.templateId === 'antechamber') {
    const isOpen = entrySide === 'S' ? state.levers.south : (entrySide === 'E' || entrySide === 'W') ? state.levers.side : false;
    if (!isOpen) {
      return {
        status: 'antechamber_sealed',
        gateSide: entrySide,
        reason: entrySide === 'S'
          ? 'Heavy South Gate sealed! Find the South Lever in the Secret Greenhouse.'
          : 'Side Gate sealed! Find the Side Lever in the Clockwork Breaker Room.',
      };
    }
    return { status: 'open', targetCoord: next, neighbor };
  }

  if (cur.lockedDoors?.includes(dir)) {
    return { status: 'locked', targetCoord: next, neighbor, reason: 'Locked door — needs 1 Brass Key!' };
  }

  if (neighbor) {
    // Ensure mutual doorway connection exists when entering an already-drafted room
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

  // Filter out templates already over-drafted
  const freePool = DRAFT_POOL.filter((id) => ROOM_CATALOG[id].gemCost === 0);
  const gemPool = DRAFT_POOL.filter((id) => ROOM_CATALOG[id].gemCost > 0);

  // Ensure key lever rooms show up reliably!
  const picked = [];
  const pickUnique = (pool) => {
    const avail = pool.filter((id) => !picked.includes(id));
    if (avail.length === 0) return null;
    // Slight bias toward unvisited puzzle/lever rooms
    const unvisited = avail.filter((id) => !state.draftedCounts[id]);
    const list = unvisited.length > 0 ? unvisited : avail;
    const id = list[Math.floor(rng() * list.length) % list.length];
    picked.push(id);
    return id;
  };

  // Always offer 1 free hallway/utility/puzzle, 1 free puzzle/loot, and 1 rich gem room (or greenhouse/utility if levers unpulled!)
  if (!state.levers.south && !state.draftedCounts.greenhouse && rng() < 0.55) {
    picked.push('greenhouse');
  } else if (!state.levers.side && !state.draftedCounts.utility && rng() < 0.55) {
    picked.push('utility');
  }
  while (picked.length < 2) pickUnique(freePool);
  if (picked.length < 3) pickUnique(rng() < 0.75 ? gemPool : freePool);
  while (picked.length < 3) pickUnique(DRAFT_POOL);

  return picked.slice(0, 3).map((id) => {
    const tpl = ROOM_CATALOG[id];
    const rotated = rotateDoors(tpl.baseDoors, entryFromDir);
    return {
      templateId: id,
      code: tpl.code,
      title: tpl.title,
      category: tpl.category,
      gemCost: tpl.gemCost,
      hook: tpl.hook,
      doors: rotated,
      entryFromDir,
      canAfford: state.gems >= tpl.gemCost,
    };
  });
}

export function draftAndEnterRoom(state, dir, roomId) {
  const cur = getCurrentRoom(state);
  const next = cur ? getNeighborCoord(cur.col, cur.row, dir) : null;
  const tpl = ROOM_CATALOG[roomId];
  if (!cur || !next || !tpl) return null;
  if (state.gems < tpl.gemCost) return null;

  state.gems -= tpl.gemCost;
  state.steps = Math.max(0, state.steps - 1);
  const entryFromDir = OPPOSITE[dir];
  const rotatedDoors = rotateDoors(tpl.baseDoors, entryFromDir);
  const inst = buildRoomInstance(roomId, next.col, next.row, rotatedDoors, state, state.steps * 11);

  state.grid[next.row][next.col] = inst;
  state.currentCoord = { col: next.col, row: next.row };
  state.inRoom46 = false;
  state.draftedCounts[roomId] = (state.draftedCounts[roomId] || 0) + 1;

  // Immediate room entry bonus (e.g., Bedroom restores +8 Steps!)
  if (roomId === 'bedroom') {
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
    state.currentCoord = { col: 2, row: 0 };
    return getCurrentRoom(state);
  }
  state.currentCoord = { col: info.targetCoord.col, row: info.targetCoord.row };
  const targetRoom = getCurrentRoom(state);
  if (targetRoom) targetRoom.visited = true;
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

export function applyPuzzleReward(state, room) {
  if (!room || room.puzzleSolved) return null;
  room.puzzleSolved = true;
  if (room.templateId === 'billiard') {
    state.keys += 2;
    return '🔑 +2 Brass Keys earned!';
  }
  if (room.templateId === 'parlor') {
    state.gems += 2;
    return '💎 +2 Drafting Gems earned!';
  }
  if (room.templateId === 'bakery') {
    state.steps += 10;
    state.coins += 50;
    return '🧁 +10 Steps & 🪙 +50¢ earned!';
  }
  if (room.templateId === 'study') {
    state.keys += 1;
    state.gems += 1;
    return '🔑 +1 Key & 💎 +1 Gem earned!';
  }
  if (room.templateId === 'greenhouse' && room.lever) {
    room.lever.unlocked = true;
    return '☀️ Lever unjammed! Pull the brass lever on the wall!';
  }
  if (room.templateId === 'utility' && room.lever) {
    room.lever.unlocked = true;
    return '⚡ Power restored! Pull the Side Lever on the wall!';
  }
  if (room.templateId === 'gallery') {
    state.keys += 2;
    state.gems += 1;
    return '🎵 +2 Keys & 💎 +1 Gem earned!';
  }
  return '✨ Puzzle solved!';
}

export function pullAntechamberLever(state, leverId) {
  if (leverId !== 'south' && leverId !== 'side') return false;
  if (state.levers[leverId]) return false;
  state.levers[leverId] = true;
  const cur = getCurrentRoom(state);
  if (cur?.lever?.id === leverId) cur.lever.pulled = true;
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
