/* =====================================================================
   Mystery Manor Escape — Procedural Escape Chain Generator & Solvers
   Pure deterministic module (Node-testable, zero Three.js or DOM).
   Builds deadlock-free item-chaining DAGs, environmental clues, and
   8 bespoke hands-on tactile workbench specs per room × grade × seed.
   ===================================================================== */

export function mulberry32(seed) {
  let a = (Number(seed) || 1337) >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

function shuffle(rng, arr) {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function formatCents(cents) {
  const c = Math.max(0, Math.round(Number(cents) || 0));
  if (c < 100) return `${c}¢`;
  const dollars = Math.floor(c / 100);
  const rem = c % 100;
  return `$${dollars}.${String(rem).padStart(2, '0')}`;
}

export const CANADIAN_COINS = [
  { id: 'toonie', label: '$2', value: 200, color: '#e5e7eb', rim: '#ca8a04', size: 48 },
  { id: 'loonie', label: '$1', value: 100, color: '#facc15', rim: '#a16207', size: 44 },
  { id: 'quarter', label: '25¢', value: 25, color: '#cbd5e1', rim: '#64748b', size: 40 },
  { id: 'dime', label: '10¢', value: 10, color: '#e2e8f0', rim: '#94a3b8', size: 32 },
  { id: 'nickel', label: '5¢', value: 5, color: '#d1d5db', rim: '#6b7280', size: 36 },
];

export const PRISM_FILTERS = [
  { id: 'red', label: 'Red', css: '#ef4444' },
  { id: 'yellow', label: 'Yellow', css: '#facc15' },
  { id: 'blue', label: 'Blue', css: '#3b82f6' },
];

export const CHIME_NOTES = [
  { id: 0, note: 'C', label: 'Do (Low)', freq: 261.63, color: '#ef4444', heightPct: 100 },
  { id: 1, note: 'D', label: 'Re', freq: 293.66, color: '#f97316', heightPct: 88 },
  { id: 2, note: 'E', label: 'Mi', freq: 329.63, color: '#eab308', heightPct: 76 },
  { id: 3, note: 'G', label: 'Sol', freq: 392.0, color: '#10b981', heightPct: 64 },
  { id: 4, note: 'A', label: 'La (High)', freq: 440.0, color: '#3b82f6', heightPct: 54 },
];

/* ---------------------------------------------------------------------
   Pure Solvers & Validators (shared by UI workbenches & Node tests)
   --------------------------------------------------------------------- */

/**
 * Subset-sum check for balance scale weights.
 */
export function canMakeWeight(weights, target) {
  const t = Math.round(Number(target) || 0);
  if (t < 0) return false;
  if (t === 0) return true;
  const dp = new Set([0]);
  for (const w of weights || []) {
    const val = Math.round(Number(w) || 0);
    if (val <= 0) continue;
    const next = [...dp];
    for (const s of next) {
      if (s + val === t) return true;
      if (s + val < t) dp.add(s + val);
    }
  }
  return dp.has(t);
}

/**
 * Mix two primary light/paint filter IDs.
 */
export function mixFilterColors(a, b) {
  if (!a) return b || 'white';
  if (!b || a === b) return a;
  const pair = [a, b].sort().join('+');
  if (pair === 'red+yellow') return 'orange';
  if (pair === 'blue+yellow') return 'green';
  if (pair === 'blue+red') return 'purple';
  return b;
}

/**
 * Trace a sunlit beam across a 5×4 grid (`cols=5, rows=4`).
 * Mirrors are at fixed coordinates with orientation:
 *   0 = '/'  (NE-SW mirror: E->N, N->E, W->S, S->W)
 *   1 = '\\' (NW-SE mirror: E->S, S->E, W->N, N->W)
 */
export function tracePrismBeam(puzzle, mirrorAngles = {}, placedFilters = []) {
  const cols = puzzle?.cols || 5;
  const rows = puzzle?.rows || 4;
  const start = puzzle?.start || { x: 0, y: 1, dir: 'E' };
  const sensor = puzzle?.sensor || { x: 4, y: 3 };
  const mirrorMap = new Map();
  for (const m of puzzle?.mirrors || []) {
    const key = `${m.x},${m.y}`;
    const ang = mirrorAngles[m.id] ?? m.initialAngle ?? 0;
    mirrorMap.set(key, ang & 1);
  }
  const filterMap = new Map();
  for (const f of placedFilters || []) {
    if (f && f.color) filterMap.set(`${f.x},${f.y}`, f.color);
  }

  const DIR = {
    E: [1, 0],
    W: [-1, 0],
    N: [0, -1],
    S: [0, 1],
  };

  function reflect(dir, angle) {
    if (angle === 0) {
      // '/' mirror
      if (dir === 'E') return 'N';
      if (dir === 'N') return 'E';
      if (dir === 'W') return 'S';
      return 'W';
    }
    // '\' mirror
    if (dir === 'E') return 'S';
    if (dir === 'S') return 'E';
    if (dir === 'W') return 'N';
    return 'W';
  }

  const pathSegments = [];
  let cx = start.x;
  let cy = start.y;
  let dir = start.dir;
  let curColor = 'white';
  const colorHistory = [];
  let hitSensor = false;
  const visited = new Set();

  for (let step = 0; step < 30; step++) {
    const stateKey = `${cx},${cy},${dir}`;
    if (visited.has(stateKey)) break;
    visited.add(stateKey);

    const fk = `${cx},${cy}`;
    if (filterMap.has(fk)) {
      const fc = filterMap.get(fk);
      curColor = curColor === 'white' ? fc : mixFilterColors(curColor, fc);
      colorHistory.push(curColor);
    }

    if (cx === sensor.x && cy === sensor.y) {
      hitSensor = true;
      break;
    }

    if (mirrorMap.has(fk) && !(cx === start.x && cy === start.y)) {
      dir = reflect(dir, mirrorMap.get(fk));
    }

    const [dx, dy] = DIR[dir];
    const nx = cx + dx;
    const ny = cy + dy;
    if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) {
      pathSegments.push({ x1: cx, y1: cy, x2: cx + dx * 0.45, y2: cy + dy * 0.45, color: curColor });
      break;
    }
    pathSegments.push({ x1: cx, y1: cy, x2: nx, y2: ny, color: curColor });
    cx = nx;
    cy = ny;
  }

  const matchedTarget = Boolean(hitSensor && curColor === puzzle?.targetColor);
  return {
    pathSegments,
    hitSensor,
    finalColor: curColor,
    colorHistory,
    matchedTarget,
  };
}

export function evaluateSafeDials(workbench, values = []) {
  const target = workbench?.target || [];
  if (values.length !== target.length) return false;
  return target.every((d, i) => Number(values[i]) === Number(d));
}

/* ---------------------------------------------------------------------
   Data Pools for Grade 2 & Grade 3 BC Curriculum
   --------------------------------------------------------------------- */

export function makeScalePuzzle(rng, gradeMode) {
  let targetG;
  let equation;
  let hint;
  if (gradeMode === 3) {
    const mode = rng() < 0.55 ? 'mult' : 'twostep';
    if (mode === 'mult') {
      const a = randInt(rng, 3, 6);
      const b = randInt(rng, 4, 8);
      targetG = a * b;
      equation = `${a} × ${b} = ? g`;
      hint = `Think of ${a} equal groups of ${b} to find the exact grams!`;
    } else {
      const a = randInt(rng, 18, 34);
      const b = randInt(rng, 9, 18);
      const c = randInt(rng, 4, 10);
      targetG = a + b - c;
      equation = `${a} + ${b} − ${c} = ? g`;
      hint = `Add ${a} + ${b} first (${a + b}), then subtract ${c}!`;
    }
  } else {
    const a = randInt(rng, 6, 15);
    const b = randInt(rng, 5, 15);
    targetG = a + b;
    equation = `${a} + ${b} = ? g`;
    hint = `Add ${a} + ${b} to balance the scale!`;
  }
  const weights = gradeMode === 3
    ? [20, 20, 10, 10, 5, 5, 2, 2, 1, 1]
    : [10, 10, 5, 5, 2, 2, 1, 1];
  if (targetG > 55) weights.unshift(20);
  return {
    type: 'balanceScale',
    subject: 'math',
    topicId: 'math_patterns_eq',
    title: 'Cupcake Balance Scale',
    emoji: '⚖️',
    instruction: 'Tap brass weights to balance the scale!',
    equation,
    targetG,
    weights,
    hint,
    why: `Balanced at ${targetG}g! (${equation.replace('?', String(targetG))})`,
  };
}

export function makeCoinPuzzle(rng, gradeMode, theme = 'bakery') {
  const itemsG2 = theme === 'attic'
    ? [
        { name: 'Brass Compass', cents: 65 },
        { name: 'Glowing Marble', cents: 45 },
        { name: 'Feather Bookmark', cents: 80 },
        { name: 'Mini Snowglobe', cents: 75 },
        { name: 'Star Sticker Pack', cents: 55 },
      ]
    : [
        { name: 'BC Crisp Apple', cents: 35 },
        { name: 'Maple Cookie', cents: 45 },
        { name: 'Sockeye Roll', cents: 60 },
        { name: 'Blueberry Muffin', cents: 75 },
        { name: 'Cedar Honey Jar', cents: 85 },
      ];
  const itemsG3 = theme === 'attic'
    ? [
        { name: 'Crystal Magnifier', cents: 185 },
        { name: 'Vintage Music Key', cents: 235 },
        { name: 'Explorer Notebook', cents: 265 },
        { name: 'Golden Hourglass', cents: 285 },
      ]
    : [
        { name: 'Box of 4 Cupcakes', cents: 235 },
        { name: 'Maple Bread Loaf', cents: 165 },
        { name: 'Berry Pie Slice Set', cents: 265 },
        { name: 'Starlight Cookie Tin', cents: 285 },
      ];
  const chosen = pick(rng, gradeMode === 3 ? itemsG3 : itemsG2);
  const coins = gradeMode === 3
    ? CANADIAN_COINS
    : CANADIAN_COINS.filter((c) => c.id !== 'toonie');
  return {
    type: 'coinRegister',
    subject: 'math',
    topicId: 'math_money',
    title: theme === 'attic' ? 'Starlight Register' : 'BC Market Register',
    emoji: '🪙',
    instruction: `Tap Canadian coins to pay for 1 ${chosen.name}!`,
    orderName: chosen.name,
    targetCents: chosen.cents,
    targetLabel: formatCents(chosen.cents),
    coins,
    hint: `Start with big coins first, then add 10¢ or 5¢ to make ${formatCents(chosen.cents)}. (No penny in Canada!)`,
    why: `Ka-ching! Exact Canadian coins (${formatCents(chosen.cents)}) opened the drawer!`,
  };
}

export function makeGearPuzzle(rng, gradeMode) {
  const step = gradeMode === 3 ? pick(rng, [3, 4, 6]) : pick(rng, [2, 5, 10]);
  const start = gradeMode === 3 ? step * randInt(rng, 1, 3) : step * randInt(rng, 1, 2);
  const seq = [start, start + step, start + step * 2, start + step * 3];
  const pegs = seq.map((val, idx) => ({
    pegIndex: idx,
    expected: val,
    teeth: 8 + idx * 2,
    radius: 30 + idx * 5,
  }));
  const gearChoices = shuffle(rng, pegs.map((p) => ({ value: p.expected, teeth: p.teeth, radius: p.radius })));
  return {
    type: 'gearPuzzle',
    subject: 'adst',
    topicId: 'adst_structures',
    title: 'Sawmill Gear Box',
    emoji: '⚙️',
    instruction: `Place gears onto pegs 1 → 4 by skip-counting by +${step}s, then turn the crank!`,
    ruleLabel: `Skip-count by +${step}s starting at ${start}`,
    step,
    start,
    targetOrder: seq,
    pegs,
    gears: gearChoices,
    hint: `Start with ${seq[0]}, then add +${step} each peg: ${seq[0]} → ${seq[1]} → ${seq[2]} → ${seq[3]}.`,
    why: `All gears meshed smoothly in +${step}s (${seq.join(', ')})!`,
  };
}

export function makeSlidingShelfPuzzle(rng, mode = 'books', gradeMode = 2) {
  if (mode === 'science') {
    const setsG2 = [
      {
        topicId: 'sci_lifecycles',
        title: 'BC Sockeye Salmon Cycle',
        emoji: '🐟',
        ruleLabel: 'Order the BC Salmon Life Cycle (1st → 4th)',
        items: [
          { id: 'sal1', label: 'Salmon Egg', emoji: '🥚', sub: 'Under river gravel' },
          { id: 'sal2', label: 'Alevin', emoji: '🟠', sub: 'Tiny fish with sac' },
          { id: 'sal3', label: 'Fry', emoji: '🐠', sub: 'Swims in creek' },
          { id: 'sal4', label: 'Adult Salmon', emoji: '🐟', sub: 'Returns to spawn!' },
        ],
        hint: 'Start as an Egg in the gravel, then Alevin, Fry, and Adult Salmon!',
        why: 'Salmon cycle unlocked! Egg → Alevin → Fry → Adult Salmon.',
      },
      {
        topicId: 'sci_lifecycles',
        title: 'Butterfly Terrarium',
        emoji: '🦋',
        ruleLabel: 'Order the Butterfly Life Cycle (1st → 4th)',
        items: [
          { id: 's1', label: 'Egg', emoji: '🥚', sub: 'On a leaf' },
          { id: 's2', label: 'Caterpillar', emoji: '🐛', sub: 'Eats & grows' },
          { id: 's3', label: 'Chrysalis', emoji: '🫘', sub: 'Transforms inside' },
          { id: 's4', label: 'Butterfly', emoji: '🦋', sub: 'Flies free!' },
        ],
        hint: 'Start tiny on a leaf (Egg), then hungry crawler, resting shell, then wings!',
        why: 'The terrarium dome unlatched! Egg → Caterpillar → Chrysalis → Butterfly.',
      },
      {
        topicId: 'sci_water',
        title: 'BC Water Cycle Rack',
        emoji: '💧',
        ruleLabel: 'Order the Water Cycle (Sun → Cloud → Rain → Lake)',
        items: [
          { id: 'w1', label: 'Evaporation', emoji: '☀️', sub: 'Sun warms water' },
          { id: 'w2', label: 'Condensation', emoji: '☁️', sub: 'Forms a cloud' },
          { id: 'w3', label: 'Precipitation', emoji: '🌧️', sub: 'Rain or snow falls' },
          { id: 'w4', label: 'Collection', emoji: '🌊', sub: 'Flows into lakes' },
        ],
        hint: 'Sun lifts vapour up, clouds form, rain falls, lakes collect it!',
        why: 'Water Cycle complete! Evaporation → Condensation → Precipitation → Collection.',
      },
    ];
    const setsG3 = [
      {
        topicId: 'sci_biodiversity',
        title: 'BC Forest Food Chain',
        emoji: '🐻',
        ruleLabel: 'Order the BC Energy Flow (Start → Decomposer)',
        items: [
          { id: 'f1', label: 'Sunlight', emoji: '☀️', sub: 'Energy source' },
          { id: 'f2', label: 'Berry Bush', emoji: '🫐', sub: 'Producer' },
          { id: 'f3', label: 'Black Bear', emoji: '🐻', sub: 'Consumer' },
          { id: 'f4', label: 'Forest Moss', emoji: '🍄', sub: 'Decomposer' },
        ],
        hint: 'Energy starts with the Sun, feeds the plant, then the bear, then moss/fungi!',
        why: 'Food chain unlocked! Sunlight → Berry Bush → Black Bear → Moss.',
      },
      {
        topicId: 'sci_matter',
        title: 'States of Matter Shelf',
        emoji: '🧪',
        ruleLabel: 'Order from Coldest (Slowest) → Hottest (Fastest)',
        items: [
          { id: 'm1', label: 'Solid Ice', emoji: '🧊', sub: 'Packed tight' },
          { id: 'm2', label: 'Cold Water', emoji: '💧', sub: 'Flows gently' },
          { id: 'm3', label: 'Warm Tea', emoji: '🍵', sub: 'Moves quicker' },
          { id: 'm4', label: 'Steam Vapour', emoji: '💨', sub: 'Spreads everywhere' },
        ],
        hint: 'Think of heating an ice cube on a stove: frozen → liquid → warmer → gas!',
        why: 'Thermal energy unlocks the dome! Ice → Cold Water → Warm Tea → Steam.',
      },
      setsG2[0],
    ];
    const chosen = pick(rng, gradeMode === 3 ? setsG3 : setsG2);
    const targetOrder = chosen.items.map((it) => it.id);
    let initialItems = shuffle(rng, chosen.items);
    if (initialItems.every((it, idx) => it.id === targetOrder[idx])) {
      initialItems = [chosen.items[1], chosen.items[0], ...chosen.items.slice(2)];
    }
    return {
      type: 'slidingShelf',
      subject: 'science',
      topicId: chosen.topicId,
      title: chosen.title,
      emoji: chosen.emoji,
      instruction: 'Slide & swap the cards into the right order!',
      ruleLabel: chosen.ruleLabel,
      items: initialItems,
      targetOrder,
      hint: chosen.hint,
      why: chosen.why,
    };
  }

  // ELA books mode
  const bookSetsG2 = [
    {
      ruleLabel: 'Put these BC nature books in A → Z order!',
      items: [
        { id: 'b1', label: 'Bear', emoji: '🐻', sub: 'Forest tale' },
        { id: 'b2', label: 'Cedar', emoji: '🌲', sub: 'Tall tree' },
        { id: 'b3', label: 'Orca', emoji: '🐋', sub: 'Ocean pod' },
        { id: 'b4', label: 'Salmon', emoji: '🐟', sub: 'River jump' },
      ],
      hint: 'Check the first letter of each book title: B, C, O, S!',
      why: 'Books snapped into A → Z order: Bear, Cedar, Orca, Salmon!',
    },
    {
      ruleLabel: 'Order the story from Beginning → Ending!',
      items: [
        { id: 'e1', label: 'Find Seed', emoji: '🌰', sub: 'First' },
        { id: 'e2', label: 'Water Soil', emoji: '💧', sub: 'Next' },
        { id: 'e3', label: 'Sprout Grows', emoji: '🌱', sub: 'Then' },
        { id: 'e4', label: 'Flower Blooms', emoji: '🌸', sub: 'Finally' },
      ],
      hint: 'How does a garden story grow? First seed, then water, sprout, flower!',
      why: 'Story ordered! First → Next → Then → Finally.',
    },
  ];
  const bookSetsG3 = [
    {
      ruleLabel: 'Put these BC words in strict A → Z dictionary order!',
      items: [
        { id: 'g1', label: 'Maple', emoji: '🍁', sub: 'M-a-p' },
        { id: 'g2', label: 'Marsh', emoji: '🦆', sub: 'M-a-r' },
        { id: 'g3', label: 'Mist', emoji: '🌫️', sub: 'M-i' },
        { id: 'g4', label: 'Mountain', emoji: '⛰️', sub: 'M-o' },
      ],
      hint: 'They all start with M! Compare the 2nd & 3rd letters: Ma-p, Ma-r, Mi, Mo.',
      why: 'Dictionary order unlocked: Maple → Marsh → Mist → Mountain!',
    },
    {
      ruleLabel: 'Build a complete sentence (Who → Action → Where → Ending)!',
      items: [
        { id: 's1', label: 'The brave owl', emoji: '🦉', sub: 'Subject' },
        { id: 's2', label: 'glided quietly', emoji: '🪽', sub: 'Verb' },
        { id: 's3', label: 'over the pines', emoji: '🌲', sub: 'Where' },
        { id: 's4', label: 'at sunset.', emoji: '🌅', sub: 'Ending' },
      ],
      hint: 'Start with WHO, then WHAT they did, then WHERE, and finish with the period!',
      why: 'Smooth sentence unlocked the shelf!',
    },
  ];
  const chosen = pick(rng, gradeMode === 3 ? bookSetsG3 : bookSetsG2);
  const targetOrder = chosen.items.map((it) => it.id);
  let initialItems = shuffle(rng, chosen.items);
  if (initialItems.every((it, idx) => it.id === targetOrder[idx])) {
    initialItems = [chosen.items[1], chosen.items[0], ...chosen.items.slice(2)];
  }
  return {
    type: 'slidingShelf',
    subject: 'word',
    topicId: 'ela_stories',
    title: 'Enchanted Bookshelf',
    emoji: '📚',
    instruction: 'Swap the wooden books until they are in the right order!',
    ruleLabel: chosen.ruleLabel,
    items: initialItems,
    targetOrder,
    hint: chosen.hint,
    why: chosen.why,
  };
}

/**
 * Simulate moving Bear across a 3×3 BC Explorer Compass trail map.
 */
export function simulateCompassPath(puzzle, dirs = []) {
  const cols = puzzle?.cols || 3;
  const rows = puzzle?.rows || 3;
  const obsSet = new Set((puzzle?.obstacles || []).map((o) => `${o.x},${o.y}`));
  const DIR = {
    North: [0, -1],
    South: [0, 1],
    East: [1, 0],
    West: [-1, 0],
  };
  let cx = puzzle?.start?.x ?? 0;
  let cy = puzzle?.start?.y ?? 0;
  const trail = [{ x: cx, y: cy }];
  let blocked = false;
  for (const d of dirs || []) {
    const step = DIR[d];
    if (!step) { blocked = true; break; }
    const nx = cx + step[0];
    const ny = cy + step[1];
    if (nx < 0 || nx >= cols || ny < 0 || ny >= rows || obsSet.has(`${nx},${ny}`)) {
      blocked = true;
      break;
    }
    cx = nx;
    cy = ny;
    trail.push({ x: cx, y: cy });
  }
  const reachedGoal = Boolean(puzzle?.goal && cx === puzzle.goal.x && cy === puzzle.goal.y);
  return { x: cx, y: cy, trail, blocked, reachedGoal };
}

export function makeCipherWheelPuzzle(rng, mode = 'compass', gradeMode = 2) {
  if (mode === 'compass') {
    const mapsG2 = [
      {
        ruleLabel: "Guide 🐻 Bear to 🏛️ Victoria (BC's Capital)!",
        instruction: 'Tap the North, South, East, and West arrows to move 🐻 Bear around the water!',
        start: { x: 1, y: 0, emoji: '🏕️', label: 'Camp' },
        goal: { x: 0, y: 2, emoji: '🏛️', label: 'Victoria' },
        obstacles: [
          { x: 0, y: 0, emoji: '🌊', label: 'Ocean' },
          { x: 0, y: 1, emoji: '🌊', label: 'Strait' },
          { x: 2, y: 1, emoji: '⛰️', label: 'Peaks' },
        ],
        targetPath: ['South', 'South', 'West'],
        hint: 'Try moving Down (South) twice, then Left (West) to Victoria!',
        why: "Hooray! You reached Victoria — British Columbia's capital city in the South-West!",
      },
      {
        ruleLabel: 'Guide 🐻 Bear to the 🏔️ Rocky Mountains!',
        instruction: 'Tap the North, South, East, and West arrows to move 🐻 Bear to the Rockies!',
        start: { x: 0, y: 1, emoji: '🌊', label: 'Coast' },
        goal: { x: 2, y: 0, emoji: '🏔️', label: 'Rockies' },
        obstacles: [
          { x: 0, y: 0, emoji: '🌲', label: 'Woods' },
          { x: 1, y: 0, emoji: '🌊', label: 'Lake' },
        ],
        targetPath: ['East', 'East', 'North'],
        hint: 'Move Right (East) twice past the lake, then Up (North) to the Rockies!',
        why: 'Awesome! The tall Rocky Mountains rise along the East side of BC!',
      },
    ];
    const mapsG3 = [
      {
        ruleLabel: 'Navigate 🐻 Bear from 🏛️ Victoria to 🌌 Northern Lights!',
        instruction: 'Use the Compass Rose to guide 🐻 Bear around water and cliffs!',
        start: { x: 0, y: 2, emoji: '🏛️', label: 'Victoria' },
        goal: { x: 2, y: 0, emoji: '🌌', label: 'Lights' },
        obstacles: [
          { x: 0, y: 1, emoji: '🌊', label: 'Strait' },
          { x: 2, y: 2, emoji: '⛰️', label: 'Cliffs' },
          { x: 1, y: 0, emoji: '🌊', label: 'River' },
        ],
        targetPath: ['East', 'North', 'East', 'North'],
        hint: 'Go East → North → East → North to wind around the strait and river!',
        why: 'Brilliant navigation! You crossed BC all the way North-East to the Northern Lights!',
      },
      {
        ruleLabel: 'Navigate 🐻 Bear from 🏔️ Rockies to 🐋 Pacific Ocean!',
        instruction: 'Use the Compass Rose to travel West to the Pacific Ocean!',
        start: { x: 2, y: 2, emoji: '🏔️', label: 'Rockies' },
        goal: { x: 0, y: 0, emoji: '🐋', label: 'Ocean' },
        obstacles: [
          { x: 1, y: 2, emoji: '⛰️', label: 'Canyon' },
          { x: 0, y: 1, emoji: '🌲', label: 'Woods' },
          { x: 2, y: 0, emoji: '🌊', label: 'Glacier' },
        ],
        targetPath: ['North', 'West', 'North', 'West'],
        hint: 'Try North → West → North → West around the canyon and woods!',
        why: 'Splendid! The Pacific Ocean borders the West coast of British Columbia!',
      },
    ];
    const chosen = pick(rng, gradeMode === 3 ? mapsG3 : mapsG2);
    const dirs = ['North', 'East', 'South', 'West'];
    return {
      type: 'cipherWheel',
      subject: 'world',
      topicId: 'soc_regions',
      mode: 'compass',
      title: 'BC Explorer Compass',
      emoji: '🧭',
      cols: 3,
      rows: 3,
      instruction: chosen.instruction,
      ruleLabel: chosen.ruleLabel,
      start: chosen.start,
      goal: chosen.goal,
      obstacles: chosen.obstacles,
      targetPath: chosen.targetPath,
      clueSummary: chosen.targetPath.join(' → '),
      // Legacy ring fields for any library/test code inspecting rings
      rings: chosen.targetPath.slice(0, 3).map((d, i) => ({
        label: `Step ${i + 1}`,
        options: dirs,
        targetIndex: dirs.indexOf(d),
        startIndex: (dirs.indexOf(d) + 1) % 4,
      })),
      hint: chosen.hint,
      why: chosen.why,
    };
  }

  // ELA word builder mode
  const wordsG2 = [
    { word: 'OWL', parts: ['O', 'W', 'L'], clue: 'A wise night bird in the cedar tree' },
    { word: 'SUN', parts: ['S', 'U', 'N'], clue: 'Shines warm light into our windows' },
    { word: 'MAP', parts: ['M', 'A', 'P'], clue: 'Shows North, East, South, and West' },
    { word: 'CUB', parts: ['C', 'U', 'B'], clue: 'A baby BC black bear' },
    { word: 'FIN', parts: ['F', 'I', 'N'], clue: 'Helps a salmon steer in the river' },
  ];
  const wordsG3 = [
    { word: 'UNLOCK', parts: ['UN-', 'LO', 'CK'], clue: 'Prefix meaning opposite of lock!' },
    { word: 'REPLAY', parts: ['RE-', 'PL', 'AY'], clue: 'Prefix meaning to play again!' },
    { word: 'BRIGHT', parts: ['BR', 'IG', 'HT'], clue: 'Filled with sunny golden light!' },
    { word: 'UNSAFE', parts: ['UN-', 'SA', 'FE'], clue: 'Prefix meaning NOT safe!' },
  ];
  const w = pick(rng, gradeMode === 3 ? wordsG3 : wordsG2);
  const ringOpts = [
    shuffle(rng, [w.parts[0], ...(['A', 'E', 'I', 'O', 'U', 'P', 'T', 'PRE-', 'DIS-'].filter((x) => x !== w.parts[0]).slice(0, 3))]),
    shuffle(rng, [w.parts[1], ...(['A', 'E', 'O', 'R', 'M', 'K', 'N', 'LI', 'GO'].filter((x) => x !== w.parts[1]).slice(0, 3))]),
    shuffle(rng, [w.parts[2], ...(['D', 'N', 'S', 'T', 'G', 'ING', 'ED', 'ER'].filter((x) => x !== w.parts[2]).slice(0, 3))]),
  ];
  return {
    type: 'cipherWheel',
    subject: 'word',
    topicId: gradeMode === 3 ? 'ela_affixes' : 'ela_phonics',
    mode: 'word',
    title: 'Word Spinner Scroll',
    emoji: '📜',
    instruction: 'Spin the 3 brass rings to spell the BC riddle word!',
    ruleLabel: `Riddle: "${w.clue}"`,
    clueSummary: w.clue,
    rings: w.parts.map((part, i) => {
      const ti = ringOpts[i].indexOf(part);
      return {
        label: `Ring ${i + 1}`,
        options: ringOpts[i],
        targetIndex: ti,
        startIndex: (ti + 1) % ringOpts[i].length,
      };
    }),
    hint: `Sound out the riddle answer: "${w.clue}" (${w.word}).`,
    why: `The wax seal broke! You spelled ${w.word}!`,
  };
}

export function makePrismBeamPuzzle(rng) {
  // Guaranteed solvable 5×4 sunlit grid:
  // Start at (0,1) heading East -> hits M1 at (2,1) -> turns South -> hits M2 at (2,3) -> turns East -> sensor at (4,3)
  // Two color filter slots sit right on the beam at (1,1) and (2,2).
  const targetDef = pick(rng, [
    { targetColor: 'green', label: 'Green', needs: ['blue', 'yellow'], emoji: '💚' },
    { targetColor: 'orange', label: 'Orange', needs: ['red', 'yellow'], emoji: '🧡' },
    { targetColor: 'purple', label: 'Purple', needs: ['red', 'blue'], emoji: '💜' },
  ]);
  return {
    type: 'prismBeam',
    subject: 'science',
    topicId: 'sci_matter',
    title: 'Rainbow Crystal Prism',
    emoji: '🔮',
    instruction: `Rotate the mirrors to bounce the sunbeam into the crystal sensor, and mix ${targetDef.emoji} ${targetDef.label}!`,
    cols: 5,
    rows: 4,
    start: { x: 0, y: 1, dir: 'E' },
    sensor: { x: 4, y: 3 },
    targetColor: targetDef.targetColor,
    targetLabel: targetDef.label,
    targetEmoji: targetDef.emoji,
    targetNeeds: targetDef.needs,
    mirrors: [
      { id: 'm1', x: 2, y: 1, initialAngle: 0, solutionAngle: 1 }, // needs '\' (E->S)
      { id: 'm2', x: 2, y: 3, initialAngle: 0, solutionAngle: 1 }, // needs '\' (S->E)
    ],
    filterSlots: [
      { id: 'f1', x: 1, y: 1 },
      { id: 'f2', x: 2, y: 2 },
    ],
    filters: PRISM_FILTERS,
    hint: `Turn both mirrors to "\\" so the beam goes right → down → right, and mix ${targetDef.needs[0]} + ${targetDef.needs[1]} for ${targetDef.label}!`,
    why: `The beam shone ${targetDef.label} into the crystal sensor!`,
  };
}

export function makeChimeRackPuzzle(rng, gradeMode) {
  const len = gradeMode === 3 ? 5 : 4;
  const seq = [];
  for (let i = 0; i < len; i++) {
    let n = randInt(rng, 0, CHIME_NOTES.length - 1);
    if (i > 0 && n === seq[i - 1]) n = (n + 1) % CHIME_NOTES.length;
    seq.push(n);
  }
  const labels = seq.map((idx) => `${CHIME_NOTES[idx].note}`).join(' – ');
  return {
    type: 'chimeRack',
    subject: 'artsPhe',
    topicId: 'art_music_drama',
    title: 'Musical Chime Rack',
    emoji: '🎵',
    instruction: 'Tap the rainbow chimes to play the secret melody!',
    targetSequence: seq,
    melodyLabel: labels,
    notes: CHIME_NOTES,
    hint: `Longest tube = lowest note (C), shortest tube = highest note (A). Melody: ${labels}.`,
    why: `Harmony unlocked! You played ${labels}!`,
  };
}

/* ---------------------------------------------------------------------
   Room Chain Builders (Guaranteed Deadlock-Free!)
   --------------------------------------------------------------------- */

export function generateRoomRun(roomId = 'bakery', gradeMode = 2, seed = null) {
  const actualSeed = seed == null ? Math.floor(Math.random() * 1e9) : Number(seed);
  const rng = mulberry32(actualSeed);
  const grade = Number(gradeMode) === 3 ? 3 : 2;

  if (roomId === 'bakery') {
    const clockHour = randInt(rng, 1, 9);
    const paintNum = randInt(rng, 2, 8);
    const crateNum = randInt(rng, 1, 9);
    const scale = makeScalePuzzle(rng, grade);
    const coin = makeCoinPuzzle(rng, grade, 'bakery');
    const gear = makeGearPuzzle(rng, grade);

    const items = {
      coin_pouch: { id: 'coin_pouch', name: 'Coin Pouch', emoji: '🪙', meshKind: 'coin_pouch' },
      pantry_key: { id: 'pantry_key', name: 'Pantry Key', emoji: '🔑', meshKind: 'key' },
      brass_gear: { id: 'brass_gear', name: 'Brass Gear', emoji: '⚙️', meshKind: 'gear' },
      safe_handle: { id: 'safe_handle', name: 'Safe Handle', emoji: '🔧', meshKind: 'handle' },
      safe_dial_pin: { id: 'safe_dial_pin', name: 'Brass Dial Pin', emoji: '📌', meshKind: 'pin' },
      golden_whisk_key: { id: 'golden_whisk_key', name: 'Golden Whisk Key', emoji: '🗝️', meshKind: 'key', isMasterKey: true },
    };

    const props = [
      {
        id: 'bakery_rug',
        type: 'rug',
        label: 'Cozy Rug Corner',
        emoji: '🧶',
        actionLabel: 'Lift Rug Corner',
        revealsItemId: 'coin_pouch',
        clue: null,
      },
      {
        id: 'bakery_painting',
        type: 'painting',
        label: 'Cupcake Painting',
        emoji: '🖼️',
        actionLabel: 'Slide Painting',
        wallText: ['ORDER TICKET', `${coin.orderName}: ${coin.targetLabel}`, `SAFE #2 = ${paintNum}`],
        clue: {
          id: 'clue_bakery_painting',
          emoji: '🖼️',
          label: 'Behind Painting',
          value: `Order: ${coin.orderName} (${coin.targetLabel}) · Safe #2 = ${paintNum}`,
          safeSlot: 1,
          safeDigit: paintNum,
        },
      },
      {
        id: 'bakery_clock',
        type: 'clock',
        label: 'Bakery Wall Clock',
        emoji: '🕰️',
        actionLabel: 'Read Clock',
        clockHour,
        clockMinute: 0,
        wallText: [`CLOCK READS ${clockHour}:00`, `SAFE #1 = ${clockHour}`],
        clue: {
          id: 'clue_bakery_clock',
          emoji: '🕰️',
          label: 'Wall Clock (Safe #1)',
          value: `${clockHour}:00 → Dial #1 = ${clockHour}`,
          safeSlot: 0,
          safeDigit: clockHour,
        },
      },
      {
        id: 'bakery_crate',
        type: 'crate',
        label: 'Flour Crate',
        emoji: '📦',
        actionLabel: 'Push Crate Aside',
        floorNumber: crateNum,
        wallText: ['FLOOR TILE', `SAFE #3 = ${crateNum}`],
        clue: {
          id: 'clue_bakery_crate',
          emoji: '📦',
          label: 'Under Crate (Safe #3)',
          value: `Floor Tile → Dial #3 = ${crateNum}`,
          safeSlot: 2,
          safeDigit: crateNum,
        },
      },
      {
        id: 'bakery_chalkboard',
        type: 'chalkboard',
        label: 'Recipe Chalkboard',
        emoji: '📋',
        actionLabel: 'Read Chalkboard',
        lines: ['FROSTING FORMULA', scale.equation, 'Balance the scale!'],
        clue: {
          id: 'clue_bakery_chalk',
          emoji: '📋',
          label: 'Chalkboard Formula',
          value: `${scale.equation}`,
        },
      },
      {
        id: 'bakery_cupboard',
        type: 'cupboard',
        label: 'Pantry Cupboard',
        emoji: '🗄️',
        actionLabel: 'Open Cupboard',
        requiresItemId: 'pantry_key',
        revealsItemId: 'brass_gear',
      },
    ];

    const workbenches = {
      bakery_register: { ...coin, id: 'bakery_register', requiresItemIds: ['coin_pouch'], rewardItemId: 'pantry_key' },
      bakery_scale: { ...scale, id: 'bakery_scale', requiresItemIds: [], rewardItemId: 'safe_handle' },
      bakery_gears: { ...gear, id: 'bakery_gears', requiresItemIds: ['brass_gear'], rewardItemId: 'safe_dial_pin' },
      bakery_safe: {
        id: 'bakery_safe',
        type: 'comboSafe',
        subject: 'adst',
        title: 'Enamel Recipe Safe',
        emoji: '🔐',
        instruction: 'Attach both missing parts, then dial the 3 clues from the Clock, Painting, and Floor Tile!',
        requiresItemIds: ['safe_handle', 'safe_dial_pin'],
        rewardItemId: 'golden_whisk_key',
        dialLabels: ['Clock (#1)', 'Painting (#2)', 'Crate (#3)'],
        target: [clockHour, paintNum, crateNum],
        hint: `Check your Clue Journal: Clock = ${clockHour}, Painting = ${paintNum}, Crate Tile = ${crateNum}.`,
        why: `Safe cracked open! You found the Golden Whisk Key!`,
      },
    };

    return {
      roomId,
      gradeMode: grade,
      seed: actualSeed,
      masterKeyId: 'golden_whisk_key',
      items,
      props,
      workbenches,
    };
  }

  if (roomId === 'library') {
    const paintNum = randInt(rng, 1, 9);
    const crateNum = randInt(rng, 1, 9);
    const mapNum = randInt(rng, 2, 8);
    const books = makeSlidingShelfPuzzle(rng, 'books', grade);
    const compass = makeCipherWheelPuzzle(rng, 'compass', grade);
    const word = makeCipherWheelPuzzle(rng, 'word', grade);

    const items = {
      magnifier: { id: 'magnifier', name: 'Magnifying Lens', emoji: '🔍', meshKind: 'magnifier' },
      golden_quill: { id: 'golden_quill', name: 'Golden Quill', emoji: '🪶', meshKind: 'quill' },
      compass_ring: { id: 'compass_ring', name: 'Compass Ring', emoji: '🧭', meshKind: 'gear' },
      owl_latch_pin: { id: 'owl_latch_pin', name: 'Owl Latch Pin', emoji: '📌', meshKind: 'pin' },
      chest_crank: { id: 'chest_crank', name: 'Brass Chest Crank', emoji: '🔧', meshKind: 'handle' },
      sapphire_owl_key: { id: 'sapphire_owl_key', name: 'Sapphire Owl Key', emoji: '🔑', meshKind: 'key', isMasterKey: true },
    };

    const props = [
      {
        id: 'library_rug',
        type: 'rug',
        label: 'Reading Rug Corner',
        emoji: '🧶',
        actionLabel: 'Lift Rug Corner',
        revealsItemId: 'magnifier',
      },
      {
        id: 'library_painting',
        type: 'painting',
        label: 'Owl Portrait',
        emoji: '🖼️',
        actionLabel: 'Slide Portrait',
        wallText: ['SHELF NOTE', books.ruleLabel.slice(0, 28), `CHEST #1 = ${paintNum}`],
        clue: {
          id: 'clue_library_painting',
          emoji: '🖼️',
          label: 'Behind Portrait (Chest #1)',
          value: `Book rule + Dial #1 = ${paintNum}`,
          safeSlot: 0,
          safeDigit: paintNum,
        },
      },
      {
        id: 'library_crate',
        type: 'crate',
        label: 'Story Trunk',
        emoji: '📦',
        actionLabel: 'Push Trunk Aside',
        floorNumber: crateNum,
        wallText: ['TORN RIDDLE', `CHEST #2 = ${crateNum}`],
        clue: {
          id: 'clue_library_crate',
          emoji: '📦',
          label: 'Under Trunk (Chest #2)',
          value: `${word.clueSummary} · Dial #2 = ${crateNum}`,
          safeSlot: 1,
          safeDigit: crateNum,
        },
      },
      {
        id: 'library_cupboard',
        type: 'cupboard',
        label: 'Curio Cabinet',
        emoji: '🗄️',
        actionLabel: 'Open Cabinet',
        requiresItemId: null,
        revealsItemId: 'golden_quill',
      },
      {
        id: 'library_wallmap',
        type: 'wallMap',
        label: 'BC Explorer Map',
        emoji: '🗺️',
        actionLabel: 'Inspect Wall Map',
        requiresItemId: 'magnifier',
        mapRoute: compass.clueSummary,
        mapDigit: mapNum,
        clue: {
          id: 'clue_library_map',
          emoji: '🗺️',
          label: 'BC Wall Map (Chest #3)',
          value: `Trail: ${compass.clueSummary} · Dial #3 = ${mapNum}`,
          safeSlot: 2,
          safeDigit: mapNum,
        },
      },
    ];

    const workbenches = {
      library_bookshelf: { ...books, id: 'library_bookshelf', requiresItemIds: [], rewardItemId: 'compass_ring' },
      library_globe: { ...compass, id: 'library_globe', requiresItemIds: ['compass_ring'], rewardItemId: 'owl_latch_pin' },
      library_scroll: { ...word, id: 'library_scroll', requiresItemIds: ['golden_quill'], rewardItemId: 'chest_crank' },
      library_chest: {
        id: 'library_chest',
        type: 'comboSafe',
        subject: 'world',
        title: 'Cedar Owl Chest',
        emoji: '🦉',
        instruction: 'Attach both brass parts, then enter the 3 digits from the Portrait, Trunk, and BC Wall Map!',
        requiresItemIds: ['owl_latch_pin', 'chest_crank'],
        rewardItemId: 'sapphire_owl_key',
        dialLabels: ['Portrait (#1)', 'Trunk (#2)', 'Wall Map (#3)'],
        target: [paintNum, crateNum, mapNum],
        hint: `Check your Clue Journal: Portrait = ${paintNum}, Trunk = ${crateNum}, Wall Map = ${mapNum}.`,
        why: 'The Cedar Owl Chest clicked open! You claimed the Sapphire Owl Key!',
      },
    };

    return {
      roomId,
      gradeMode: grade,
      seed: actualSeed,
      masterKeyId: 'sapphire_owl_key',
      items,
      props,
      workbenches,
    };
  }

  if (roomId === 'greenhouse') {
    const clockHour = randInt(rng, 1, 9);
    const paintNum = randInt(rng, 2, 8);
    const crateNum = randInt(rng, 1, 9);
    const scienceShelf = makeSlidingShelfPuzzle(rng, 'science', grade);
    const prism = makePrismBeamPuzzle(rng);
    const chimes = makeChimeRackPuzzle(rng, grade);

    const items = {
      specimen_jar: { id: 'specimen_jar', name: 'Specimen Jar', emoji: '🫙', meshKind: 'jar' },
      chime_mallet: { id: 'chime_mallet', name: 'Chime Mallet', emoji: '🥢', meshKind: 'mallet' },
      sun_prism: { id: 'sun_prism', name: 'Sun Prism', emoji: '💎', meshKind: 'prism' },
      pocket_mirror: { id: 'pocket_mirror', name: 'Pocket Mirror', emoji: '🪞', meshKind: 'prism' },
      easel_latch_pin: { id: 'easel_latch_pin', name: 'Easel Latch Pin', emoji: '📌', meshKind: 'pin' },
      flower_dial_handle: { id: 'flower_dial_handle', name: 'Flower Dial Handle', emoji: '🔧', meshKind: 'handle' },
      prism_flower_key: { id: 'prism_flower_key', name: 'Prism Flower Key', emoji: '🗝️', meshKind: 'key', isMasterKey: true },
    };

    const props = [
      {
        id: 'greenhouse_clock',
        type: 'clock',
        label: 'Garden Sun Clock',
        emoji: '🕰️',
        actionLabel: 'Read Clock',
        clockHour,
        clockMinute: 0,
        clue: {
          id: 'clue_gh_clock',
          emoji: '🕰️',
          label: 'Sun Clock (Lock #1)',
          value: `${clockHour}:00 → Dial #1 = ${clockHour}`,
          safeSlot: 0,
          safeDigit: clockHour,
        },
      },
      {
        id: 'greenhouse_painting',
        type: 'painting',
        label: 'Botanical Canvas',
        emoji: '🖼️',
        actionLabel: 'Slide Canvas',
        wallText: [`MELODY: ${chimes.melodyLabel}`, `COLOR: ${prism.targetLabel.toUpperCase()}`, `LOCK #2 = ${paintNum}`],
        clue: {
          id: 'clue_gh_painting',
          emoji: '🖼️',
          label: 'Behind Canvas (Lock #2)',
          value: `Melody: ${chimes.melodyLabel} · Mix ${prism.targetNeeds.join('+')}=${prism.targetLabel} · #2 = ${paintNum}`,
          safeSlot: 1,
          safeDigit: paintNum,
        },
      },
      {
        id: 'greenhouse_crate',
        type: 'crate',
        label: 'Terracotta Planter',
        emoji: '🪴',
        actionLabel: 'Slide Planter',
        floorNumber: crateNum,
        revealsItemId: 'sun_prism',
        clue: {
          id: 'clue_gh_crate',
          emoji: '🪴',
          label: 'Under Planter (Lock #3)',
          value: `Floor Tile → Dial #3 = ${crateNum}`,
          safeSlot: 2,
          safeDigit: crateNum,
        },
      },
      {
        id: 'greenhouse_cupboard',
        type: 'cupboard',
        label: 'Garden Tool Shelf',
        emoji: '🗄️',
        actionLabel: 'Open Shelf',
        requiresItemId: null,
        revealsItemIds: ['specimen_jar', 'chime_mallet'],
      },
      {
        id: 'greenhouse_chalkboard',
        type: 'chalkboard',
        label: 'Science Chalkboard',
        emoji: '📋',
        actionLabel: 'Read Board',
        lines: ['GREENHOUSE LAB', scienceShelf.ruleLabel.slice(0, 26), `Target beam: ${prism.targetLabel}`],
        clue: {
          id: 'clue_gh_chalk',
          emoji: '📋',
          label: 'Science Board',
          value: `${scienceShelf.ruleLabel} · Target beam: ${prism.targetLabel}`,
        },
      },
    ];

    const workbenches = {
      greenhouse_terrarium: { ...scienceShelf, id: 'greenhouse_terrarium', requiresItemIds: ['specimen_jar'], rewardItemId: 'pocket_mirror' },
      greenhouse_prism: { ...prism, id: 'greenhouse_prism', requiresItemIds: ['sun_prism', 'pocket_mirror'], rewardItemId: 'easel_latch_pin' },
      greenhouse_chimes: { ...chimes, id: 'greenhouse_chimes', requiresItemIds: ['chime_mallet'], rewardItemId: 'flower_dial_handle' },
      greenhouse_easel: {
        id: 'greenhouse_easel',
        type: 'comboSafe',
        subject: 'artsPhe',
        title: 'Rainbow Artist Easel',
        emoji: '🎨',
        instruction: 'Attach both brass parts, then spin the 3 dials using the Sun Clock, Canvas, and Planter tile!',
        requiresItemIds: ['easel_latch_pin', 'flower_dial_handle'],
        rewardItemId: 'prism_flower_key',
        dialLabels: ['Clock (#1)', 'Canvas (#2)', 'Planter (#3)'],
        target: [clockHour, paintNum, crateNum],
        hint: `Check your Clue Journal: Clock = ${clockHour}, Canvas = ${paintNum}, Planter = ${crateNum}.`,
        why: 'The secret studio drawer popped open! You earned the Prism Flower Key!',
      },
    };

    return {
      roomId,
      gradeMode: grade,
      seed: actualSeed,
      masterKeyId: 'prism_flower_key',
      items,
      props,
      workbenches,
    };
  }

  // Room 4: Grand Curiosity Attic (All 6 BC Subjects Daily!)
  const coin = makeCoinPuzzle(rng, grade, 'attic');
  const gear = makeGearPuzzle(rng, grade);
  const books = makeSlidingShelfPuzzle(rng, 'books', grade);
  const compass = makeCipherWheelPuzzle(rng, 'compass', grade);
  const prism = makePrismBeamPuzzle(rng);
  const chimes = makeChimeRackPuzzle(rng, grade);

  const items = {
    coin_pouch: { id: 'coin_pouch', name: 'Coin Pouch', emoji: '🪙', meshKind: 'coin_pouch' },
    attic_cabinet_key: { id: 'attic_cabinet_key', name: 'Cabinet Key', emoji: '🔑', meshKind: 'key' },
    brass_gear: { id: 'brass_gear', name: 'Brass Gear', emoji: '⚙️', meshKind: 'gear' },
    sun_prism: { id: 'sun_prism', name: 'Sun Prism', emoji: '💎', meshKind: 'prism' },
    magnifier: { id: 'magnifier', name: 'Magnifying Lens', emoji: '🔍', meshKind: 'magnifier' },
    compass_ring: { id: 'compass_ring', name: 'Compass Ring', emoji: '🧭', meshKind: 'gear' },
    pocket_mirror: { id: 'pocket_mirror', name: 'Pocket Mirror', emoji: '🪞', meshKind: 'prism' },
    chime_mallet: { id: 'chime_mallet', name: 'Chime Mallet', emoji: '🥢', meshKind: 'mallet' },
    grand_master_key: { id: 'grand_master_key', name: 'Grand Master Key', emoji: '👑', meshKind: 'key', isMasterKey: true },
  };

  const props = [
    {
      id: 'attic_rug',
      type: 'rug',
      label: 'Attic Rug Corner',
      emoji: '🧶',
      actionLabel: 'Lift Rug Corner',
      revealsItemId: 'coin_pouch',
    },
    {
      id: 'attic_painting',
      type: 'painting',
      label: 'Starlight Painting',
      emoji: '🖼️',
      actionLabel: 'Slide Painting',
      wallText: [`ORDER: ${coin.targetLabel}`, `BEAM: ${prism.targetLabel.toUpperCase()}`, `CHIMES: ${chimes.melodyLabel}`],
      clue: {
        id: 'clue_attic_painting',
        emoji: '🖼️',
        label: 'Behind Painting',
        value: `Order ${coin.targetLabel} · Beam: ${prism.targetNeeds.join('+')}=${prism.targetLabel} · Chimes: ${chimes.melodyLabel}`,
      },
    },
    {
      id: 'attic_chalkboard',
      type: 'chalkboard',
      label: 'Curiosity Board',
      emoji: '📋',
      actionLabel: 'Read Board',
      lines: ['ATTIC CHALLENGES', books.ruleLabel.slice(0, 26), gear.ruleLabel],
      clue: {
        id: 'clue_attic_board',
        emoji: '📋',
        label: 'Curiosity Board',
        value: `${books.ruleLabel} · ${gear.ruleLabel}`,
      },
    },
    {
      id: 'attic_cupboard',
      type: 'cupboard',
      label: 'Locked Relic Cabinet',
      emoji: '🗄️',
      actionLabel: 'Unlock Cabinet',
      requiresItemId: 'attic_cabinet_key',
      revealsItemIds: ['brass_gear', 'sun_prism'],
    },
    {
      id: 'attic_wallmap',
      type: 'wallMap',
      label: 'Grand BC Wall Map',
      emoji: '🗺️',
      actionLabel: 'Inspect Wall Map',
      requiresItemId: 'magnifier',
      mapRoute: compass.clueSummary,
      clue: {
        id: 'clue_attic_map',
        emoji: '🗺️',
        label: 'BC Wall Map Trail',
        value: `Trail: ${compass.clueSummary}`,
      },
    },
  ];

  const workbenches = {
    attic_math: { ...coin, id: 'attic_math', requiresItemIds: ['coin_pouch'], rewardItemId: 'attic_cabinet_key' },
    attic_word: { ...books, id: 'attic_word', requiresItemIds: [], rewardItemId: 'magnifier' },
    attic_adst: { ...gear, id: 'attic_adst', requiresItemIds: ['brass_gear'], rewardItemId: 'compass_ring' },
    attic_world: { ...compass, id: 'attic_world', requiresItemIds: ['compass_ring'], rewardItemId: 'pocket_mirror' },
    attic_science: { ...prism, id: 'attic_science', requiresItemIds: ['sun_prism', 'pocket_mirror'], rewardItemId: 'chime_mallet' },
    attic_arts: { ...chimes, id: 'attic_arts', requiresItemIds: ['chime_mallet'], rewardItemId: 'grand_master_key' },
  };

  return {
    roomId: 'attic',
    gradeMode: grade,
    seed: actualSeed,
    masterKeyId: 'grand_master_key',
    items,
    props,
    workbenches,
  };
}

/**
 * Context-aware hint engine: inspects the live DAG state and guides the player
 * to the exact next uncompleted physical step without spoiling the puzzle answer!
 */
export function computeNextHint(run, runtime = {}) {
  const inv = new Set(runtime.inventory || []);
  const solved = new Set(runtime.solvedIds || []);
  const activated = new Set(runtime.activatedProps || []);
  const revealedMaps = new Set(runtime.revealedMaps || []);

  if (inv.has(run.masterKeyId)) {
    return { targetId: '__escape_door__', message: `🗝️ You have the ${run.items[run.masterKeyId]?.name}! Unlock the Escape Door!` };
  }

  // 1. Check any unactivated prop that gives a freely accessible item right now
  for (const p of run.props) {
    if (activated.has(p.id)) continue;
    if (p.type === 'rug' || p.type === 'crate' || (p.type === 'cupboard' && (!p.requiresItemId || inv.has(p.requiresItemId)))) {
      if (p.revealsItemId && !inv.has(p.revealsItemId)) {
        return { targetId: p.id, message: `${p.emoji} Try ${p.actionLabel.toLowerCase()} on the ${p.label}!` };
      }
      if (p.revealsItemIds && p.revealsItemIds.some((id) => !inv.has(id))) {
        return { targetId: p.id, message: `${p.emoji} Try ${p.actionLabel.toLowerCase()} on the ${p.label}!` };
      }
    }
  }

  // 2. Check any workbench whose required items are ALL in inventory and not yet solved
  for (const wb of Object.values(run.workbenches)) {
    if (solved.has(wb.id)) continue;
    const reqs = wb.requiresItemIds || [];
    if (reqs.every((id) => inv.has(id))) {
      return { targetId: wb.id, message: `${wb.emoji} You're ready for the ${wb.title}!` };
    }
  }

  // 3. Check wall map if magnifier is held
  for (const p of run.props) {
    if (p.type === 'wallMap' && !revealedMaps.has(p.id) && (!p.requiresItemId || inv.has(p.requiresItemId))) {
      return { targetId: p.id, message: `🔍 Use your Magnifying Lens on the ${p.label}!` };
    }
  }

  // 4. Check any unactivated painting/clock/crate/chalkboard for clues
  for (const p of run.props) {
    if (!activated.has(p.id)) {
      return { targetId: p.id, message: `${p.emoji} Check the ${p.label} for a hidden clue!` };
    }
  }

  // 5. Fallback to first unsolved workbench
  const firstUnsolved = Object.values(run.workbenches).find((wb) => !solved.has(wb.id));
  if (firstUnsolved) {
    return { targetId: firstUnsolved.id, message: `${firstUnsolved.emoji} Inspect the ${firstUnsolved.title}!` };
  }

  return { targetId: '__escape_door__', message: '🚪 Head toward the Escape Door!' };
}
