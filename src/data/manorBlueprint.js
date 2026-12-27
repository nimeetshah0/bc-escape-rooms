/* =====================================================================
   Mystery Manor Escape — Blue Prince-Style Manor Blueprint & Drafting
   Pure Node-testable module (zero Three.js or DOM imports).
   Tracks the daily 3×5 estate floorplan from ENTRANCE HALL → Ranks 1–3
   → ROOM 46 · OBSERVATORY, plus 3-card blueprint drafting choices!
   ===================================================================== */

export const BLUEPRINT_META = {
  bakery: {
    code: 'W-01',
    rankLabel: 'GOLD WORKSHOP',
    wingTitle: 'Starlight Bakery',
    colorHex: '#b45309',
    badgeBg: '#78350f',
    doors: ['N', 'S'],
    schematic: 'workshop',
  },
  library: {
    code: 'B-02',
    rankLabel: 'COBALT STUDY',
    wingTitle: 'Treehouse Library',
    colorHex: '#1d4ed8',
    badgeBg: '#1e3a8a',
    doors: ['N', 'S', 'E'],
    schematic: 'study',
  },
  greenhouse: {
    code: 'G-03',
    rankLabel: 'EMERALD CONSERVATORY',
    wingTitle: 'Butterfly Greenhouse',
    colorHex: '#047857',
    badgeBg: '#065f46',
    doors: ['N', 'S', 'W'],
    schematic: 'conservatory',
  },
  attic: {
    code: 'RM-46',
    rankLabel: 'ROOM 46 · OBSERVATORY',
    wingTitle: 'Grand Curiosity Attic',
    colorHex: '#4338ca',
    badgeBg: '#1e1b4b',
    doors: ['S'],
    schematic: 'observatory',
  },
};

const CORE_WINGS = ['bakery', 'library', 'greenhouse'];

export function createDayFloorplan(dayNumber = 1) {
  return {
    dayNumber: Math.max(1, Math.round(Number(dayNumber) || 1)),
    rows: 5,
    cols: 3,
    slots: [
      { slotIndex: 0, row: 3, col: 1, label: 'RANK 1', roomId: null, escaped: false },
      { slotIndex: 1, row: 2, col: 1, label: 'RANK 2', roomId: null, escaped: false },
      { slotIndex: 2, row: 1, col: 1, label: 'RANK 3', roomId: null, escaped: false },
      { slotIndex: 3, row: 0, col: 1, label: 'ROOM 46', roomId: null, escaped: false, isApex: true },
    ],
    currentRoomId: null,
    steps: 0,
  };
}

export function getDraftedRoomIds(floorplan) {
  return (floorplan?.slots || []).map((s) => s.roomId).filter(Boolean);
}

/**
 * Always return up to 3 architectural blueprint cards for the next doorway.
 * Prioritizes undrafted wings and unlocks Room 46 prominently as the apex choice.
 */
export function getDraftChoices(floorplan) {
  const drafted = new Set(getDraftedRoomIds(floorplan));
  const undraftedWings = CORE_WINGS.filter((id) => !drafted.has(id));
  const draftedWings = CORE_WINGS.filter((id) => drafted.has(id));

  const pool = [...undraftedWings];
  if (undraftedWings.length <= 1 || drafted.size >= 2) {
    if (!drafted.has('attic')) pool.push('attic');
  }
  for (const id of draftedWings) {
    if (!pool.includes(id)) pool.push(id);
  }
  if (!pool.includes('attic')) pool.push('attic');
  return pool.slice(0, 3);
}

/**
 * Place a drafted room blueprint onto the floorplan (next open Rank slot, or
 * Room 46 apex for 'attic') and mark it as the current active wing.
 */
export function draftRoomOnFloorplan(floorplan, roomId) {
  if (!floorplan || !roomId || !BLUEPRINT_META[roomId]) return null;
  floorplan.currentRoomId = roomId;
  floorplan.steps = (floorplan.steps || 0) + 1;

  const existing = floorplan.slots.find((s) => s.roomId === roomId);
  if (existing) return existing;

  if (roomId === 'attic') {
    const apex = floorplan.slots.find((s) => s.isApex);
    if (apex) {
      apex.roomId = 'attic';
      return apex;
    }
  }

  const nextOpen = floorplan.slots.find((s) => !s.isApex && !s.roomId);
  if (nextOpen) {
    nextOpen.roomId = roomId;
    return nextOpen;
  }

  return floorplan.slots[0] || null;
}

export function markFloorplanRoomEscaped(floorplan, roomId) {
  if (!floorplan || !roomId) return false;
  const slot = floorplan.slots.find((s) => s.roomId === roomId);
  if (!slot) return false;
  slot.escaped = true;
  return true;
}

export function isRoom46Escaped(floorplan) {
  return Boolean(floorplan?.slots?.some((s) => s.isApex && s.roomId === 'attic' && s.escaped));
}
