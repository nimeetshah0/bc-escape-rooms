/* =====================================================================
   BC Explorer Lodge — Meta Progression Catalog
   Pure ES module (zero DOM, zero Three.js — fully Node-testable!).
   - Companions (BUDDIES), Accessories (BUDDY_HATS), Welcome Hall Themes
   - Unlockable Rare Rooms, 16 BC Collectible Stickers, Daily Events & Quests
   ===================================================================== */

export const BUDDIES = {
  bear: {
    id: 'bear',
    name: 'Pip the Spirit Bear',
    emoji: '🐻',
    cost: 0,
    colorHex: 0xf8f5ec,
    accentHex: 0xd4a24c,
    cheer: 'ROAR-SOME!',
  },
  otter: {
    id: 'otter',
    name: 'Splash the Sea Otter',
    emoji: '🦦',
    cost: 15,
    colorHex: 0x8d5b34,
    accentHex: 0x38bdf8,
    cheer: 'SPLASH-TASTIC!',
  },
  owl: {
    id: 'owl',
    name: 'Hoot the Snowy Owl',
    emoji: '🦉',
    cost: 25,
    colorHex: 0xf1f5f9,
    accentHex: 0xf59e0b,
    cheer: 'WHOO-HOO!',
  },
  fox: {
    id: 'fox',
    name: 'Maple the Red Fox',
    emoji: '🦊',
    cost: 35,
    colorHex: 0xea580c,
    accentHex: 0xfef3c7,
    cheer: 'FOXY MOVE!',
  },
};

export const BUDDY_HATS = {
  none: { id: 'none', name: 'No Hat', emoji: '✨', cost: 0, colorHex: 0xffffff },
  explorer: { id: 'explorer', name: 'Explorer Hat', emoji: '🤠', cost: 8, colorHex: 0xb45309 },
  beanie: { id: 'beanie', name: 'BC Cozy Toque', emoji: '🧶', cost: 10, colorHex: 0xef4444 },
  shades: { id: 'shades', name: 'Cool Shades', emoji: '🕶️', cost: 12, colorHex: 0x11131a },
  crown: { id: 'crown', name: 'Starlight Crown', emoji: '👑', cost: 15, colorHex: 0xfacc15 },
  cape: { id: 'cape', name: 'Aurora Cape', emoji: '🦸', cost: 20, colorHex: 0x8b5cf6 },
};

export const HALL_THEMES = {
  cedar: {
    id: 'cedar',
    name: 'Cedar Cabin',
    emoji: '🪵',
    cost: 0,
    palette: {
      wallColor: '#efe7d4',
      wainscotColor: '#7a5230',
      floorA: '#9e6f45',
      floorB: '#855934',
      ceilingColor: '#e6dfd0',
      trimColor: '#3f2814',
      rugColor: '#163366',
      rugBorder: '#d4a24c',
      windowGlow: '#fff3d4',
      ambientHex: 0xfff3d8,
      accentHex: 0x163366,
      skyBg: 0x10203f,
    },
  },
  aurora: {
    id: 'aurora',
    name: 'Aurora Night',
    emoji: '🌌',
    cost: 12,
    palette: {
      wallColor: '#e4e6f5',
      wainscotColor: '#312e81',
      floorA: '#334155',
      floorB: '#1e293b',
      ceilingColor: '#1e1b4b',
      trimColor: '#c4b5fd',
      rugColor: '#4c1d95',
      rugBorder: '#34d399',
      windowGlow: '#a7f3d0',
      ambientHex: 0xe0e7ff,
      accentHex: 0x7c3aed,
      skyBg: 0x0b1024,
    },
  },
  pacific: {
    id: 'pacific',
    name: 'Pacific Cove',
    emoji: '🌊',
    cost: 14,
    palette: {
      wallColor: '#e3f4f6',
      wainscotColor: '#1e6070',
      floorA: '#7a9e9f',
      floorB: '#5c8285',
      ceilingColor: '#d7ecef',
      trimColor: '#134e4a',
      rugColor: '#0369a1',
      rugBorder: '#fde68a',
      windowGlow: '#e0f2fe',
      ambientHex: 0xecfeff,
      accentHex: 0x0284c7,
      skyBg: 0x0c2d48,
    },
  },
  maple: {
    id: 'maple',
    name: 'Golden Maple',
    emoji: '🍁',
    cost: 16,
    palette: {
      wallColor: '#faf0e1',
      wainscotColor: '#9a3412',
      floorA: '#b4693a',
      floorB: '#924f29',
      ceilingColor: '#f3e5d0',
      trimColor: '#5c2612',
      rugColor: '#991b1b',
      rugBorder: '#facc15',
      windowGlow: '#fef3c7',
      ambientHex: 0xfff7ed,
      accentHex: 0xea580c,
      skyBg: 0x2c1610,
    },
  },
};

export const RARE_ROOMS = {
  otter_cove: {
    id: 'otter_cove',
    name: 'Otter Treasure Cove',
    emoji: '🦦',
    cost: 15,
    hook: 'Balance seashells and treasure weights with Splash the Sea Otter!',
  },
  owl_loft: {
    id: 'owl_loft',
    name: 'Starlight Owl Loft',
    emoji: '🦉',
    cost: 20,
    hook: 'Spin the glowing cipher rings high in Hoot’s treetop lookout!',
  },
  toy_vault: {
    id: 'toy_vault',
    name: 'Aurora Toy Vault',
    emoji: '🎁',
    cost: 25,
    hook: 'Play rainbow chimes inside the sparkling toy treasure room!',
  },
};

export const STICKERS = [
  { id: 'spirit_bear', name: 'Spirit Bear', emoji: '🐻‍❄️', rarity: 'legendary', fact: 'BC’s Kermode spirit bear is a rare white black bear!' },
  { id: 'salish_orca', name: 'Salish Orca', emoji: '🐋', rarity: 'rare', fact: 'Orcas travel in close family pods along the BC coast.' },
  { id: 'sockeye_salmon', name: 'Sockeye Salmon', emoji: '🐟', rarity: 'common', fact: 'Sockeye swim hundreds of kilometres home to spawn.' },
  { id: 'tufted_puffin', name: 'Tufted Puffin', emoji: '🐧', rarity: 'rare', fact: 'Tufted puffins nest on rocky islands off Haida Gwaii.' },
  { id: 'sea_otter', name: 'Sea Otter', emoji: '🦦', rarity: 'common', fact: 'Sea otters hold paws while napping in kelp forests!' },
  { id: 'snowy_owl', name: 'Snowy Owl', emoji: '🦉', rarity: 'rare', fact: 'Snowy owls visit BC beaches and fields every winter.' },
  { id: 'bald_eagle', name: 'Bald Eagle', emoji: '🦅', rarity: 'common', fact: 'Thousands of bald eagles gather along the Squamish River.' },
  { id: 'island_marmot', name: 'Island Marmot', emoji: '🐿️', rarity: 'legendary', fact: 'The Vancouver Island marmot lives nowhere else on Earth!' },
  { id: 'painted_lady', name: 'Painted Lady', emoji: '🦋', rarity: 'common', fact: 'Painted Lady butterflies migrate across BC every spring.' },
  { id: 'giant_cedar', name: 'Giant Cedar', emoji: '🌲', rarity: 'common', fact: 'Western red cedars can live for more than 1,000 years.' },
  { id: 'coast_totem', name: 'Coast Totem', emoji: '🗿', rarity: 'rare', fact: 'Totem poles tell family stories and honour ancestors.' },
  { id: 'northern_lights', name: 'Northern Lights', emoji: '🌌', rarity: 'legendary', fact: 'Aurora Borealis dances green and purple in northern BC.' },
  { id: 'rocky_peak', name: 'Rocky Peak', emoji: '🏔️', rarity: 'common', fact: 'The Canadian Rockies form BC’s dramatic eastern border.' },
  { id: 'maple_leaf', name: 'Maple Leaf', emoji: '🍁', rarity: 'common', fact: 'Bigleaf maples in BC grow leaves wider than a dinner plate!' },
  { id: 'cedar_canoe', name: 'Cedar Canoe', emoji: '🛶', rarity: 'rare', fact: 'Traditional cedar canoes glide smoothly over ocean waves.' },
  { id: 'starlight_key', name: 'Starlight Key', emoji: '🔑', rarity: 'legendary', fact: 'Unlocks Room 46 inside the Spirit Bear Vault!' },
];

export const DAILY_EVENTS = [
  {
    id: 'aurora_boost',
    title: 'Aurora Star Boost',
    emoji: '🌌',
    desc: '2× Maple Stars on every puzzle & secret today!',
    starMult: 2,
    extraSecrets: false,
    bonusSteps: 0,
    bonusKeys: 0,
  },
  {
    id: 'raccoon_loot',
    title: 'Raccoon Treasure Day',
    emoji: '🦝',
    desc: 'Extra hidden secrets tucked inside every room!',
    starMult: 1,
    extraSecrets: true,
    bonusSteps: 0,
    bonusKeys: 0,
  },
  {
    id: 'sunny_trail',
    title: 'Sunny Trail Bonus',
    emoji: '☀️',
    desc: 'Start today’s lodge adventure with +6 extra Steps!',
    starMult: 1,
    extraSecrets: false,
    bonusSteps: 6,
    bonusKeys: 0,
  },
  {
    id: 'lucky_keys',
    title: 'Lucky Key Day',
    emoji: '🔑',
    desc: 'Start today’s lodge adventure with +1 bonus Golden Key!',
    starMult: 1,
    extraSecrets: false,
    bonusSteps: 0,
    bonusKeys: 1,
  },
];

function hashDateKey(dateKey = '') {
  const s = String(dateKey || '2026-01-01');
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function getDailyEvent(dateKey = '') {
  const idx = hashDateKey(dateKey) % DAILY_EVENTS.length;
  return { ...DAILY_EVENTS[idx] };
}

export function getDailyQuests(dateKey = '') {
  return [
    {
      id: 'solve_2',
      dateKey: String(dateKey || ''),
      title: 'Solve 2 BC Puzzles',
      emoji: '🧩',
      target: 2,
      rewardStars: 6,
    },
    {
      id: 'secret_2',
      dateKey: String(dateKey || ''),
      title: 'Find 2 Hidden Secrets',
      emoji: '🔍',
      target: 2,
      rewardStars: 6,
    },
    {
      id: 'lever_or_vault',
      dateKey: String(dateKey || ''),
      title: 'Pull a Lever or Enter the Vault',
      emoji: '⚡',
      target: 1,
      rewardStars: 10,
    },
  ];
}

export function pickUnownedSticker(ownedIds = [], rng = Math.random) {
  const owned = new Set(Array.isArray(ownedIds) ? ownedIds : []);
  const avail = STICKERS.filter((s) => !owned.has(s.id));
  if (avail.length === 0) return null;
  const r = typeof rng === 'function' ? rng() : Math.random();
  const idx = Math.floor(Math.max(0, Math.min(0.999999, r)) * avail.length);
  return { ...avail[idx] };
}
