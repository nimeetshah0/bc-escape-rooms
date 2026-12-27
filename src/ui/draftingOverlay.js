/* =====================================================================
   Mystery Manor Escape — Blue Prince-Style Blueprint Drafting Table
   Renders:
     1) Live 3×5 Manor Floorplan Grid (ENTRANCE HALL → Ranks 1–3 → RM 46)
     2) 3 Selectable Architectural Blueprint Cards with crisp SVG schematics
     3) Full Floorplan inspection modal anytime via HUD [FLOORPLAN]
   ===================================================================== */

import { ESCAPE_ROOMS, getRoomById } from '../data/rooms.js';
import { getRoomStory } from '../data/stories.js';
import { BLUEPRINT_META } from '../data/manorBlueprint.js';
import { playSound } from '../audio/sound.js';

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'className') node.className = v;
    else if (k === 'text') node.textContent = v;
    else node.setAttribute(k, v === true ? '' : String(v));
  }
  for (const ch of children) {
    if (ch == null || ch === false) continue;
    node.appendChild(typeof ch === 'string' ? document.createTextNode(ch) : ch);
  }
  return node;
}

function makeBlueprintSVG(schematic = 'workshop') {
  const wrap = el('div', { className: 'bp-svg-wrap' });
  let inner = '';
  if (schematic === 'workshop') {
    inner = `
      <rect x="16" y="14" width="128" height="82" fill="none" stroke="#e2eeff" stroke-width="2.5"/>
      <rect x="26" y="24" width="44" height="28" fill="none" stroke="#fde68a" stroke-width="1.8"/>
      <circle cx="114" cy="40" r="14" fill="none" stroke="#fde68a" stroke-width="1.8"/>
      <rect x="26" y="64" width="46" height="20" fill="none" stroke="#e2eeff" stroke-width="1.5"/>
      <line x1="68" y1="96" x2="92" y2="96" stroke="#fde047" stroke-width="4"/>
      <line x1="68" y1="14" x2="92" y2="14" stroke="#fde047" stroke-width="4"/>
    `;
  } else if (schematic === 'study') {
    inner = `
      <rect x="16" y="14" width="128" height="82" fill="none" stroke="#e2eeff" stroke-width="2.5"/>
      <rect x="24" y="22" width="18" height="66" fill="none" stroke="#93c5fd" stroke-width="1.8"/>
      <circle cx="80" cy="55" r="22" fill="none" stroke="#fde68a" stroke-width="1.8"/>
      <line x1="80" y1="33" x2="80" y2="77" stroke="#e2eeff" stroke-width="1.2"/>
      <line x1="58" y1="55" x2="102" y2="55" stroke="#e2eeff" stroke-width="1.2"/>
      <line x1="68" y1="96" x2="92" y2="96" stroke="#fde047" stroke-width="4"/>
      <line x1="68" y1="14" x2="92" y2="14" stroke="#fde047" stroke-width="4"/>
      <line x1="144" y1="45" x2="144" y2="65" stroke="#fde047" stroke-width="4"/>
    `;
  } else if (schematic === 'conservatory') {
    inner = `
      <rect x="16" y="14" width="128" height="82" fill="none" stroke="#e2eeff" stroke-width="2.5"/>
      <path d="M16 55 L144 55 M80 14 L80 96" stroke="rgba(167,243,208,0.45)" stroke-width="1.5" stroke-dasharray="4 3"/>
      <circle cx="50" cy="38" r="12" fill="none" stroke="#6ee7b7" stroke-width="1.8"/>
      <polygon points="110,26 126,50 94,50" fill="none" stroke="#fde68a" stroke-width="1.8"/>
      <line x1="68" y1="96" x2="92" y2="96" stroke="#fde047" stroke-width="4"/>
      <line x1="68" y1="14" x2="92" y2="14" stroke="#fde047" stroke-width="4"/>
      <line x1="16" y1="45" x2="16" y2="65" stroke="#fde047" stroke-width="4"/>
    `;
  } else {
    inner = `
      <polygon points="80,8 144,44 128,96 32,96 16,44" fill="none" stroke="#e2eeff" stroke-width="2.5"/>
      <circle cx="80" cy="54" r="24" fill="none" stroke="#fde047" stroke-width="2"/>
      <circle cx="80" cy="54" r="9" fill="none" stroke="#c7d2fe" stroke-width="1.6"/>
      <line x1="80" y1="22" x2="80" y2="86" stroke="rgba(255,255,255,0.45)" stroke-width="1.2"/>
      <line x1="48" y1="54" x2="112" y2="54" stroke="rgba(255,255,255,0.45)" stroke-width="1.2"/>
      <line x1="68" y1="96" x2="92" y2="96" stroke="#fde047" stroke-width="4"/>
    `;
  }
  wrap.innerHTML = `<svg viewBox="0 0 160 110" class="bp-svg" aria-hidden="true">${inner}</svg>`;
  return wrap;
}

export function initDraftingOverlay(hostEl, { onDraftRoom, onClose, onNewDay } = {}) {
  let active = false;

  function close() {
    active = false;
    if (hostEl) {
      hostEl.textContent = '';
      hostEl.hidden = true;
    }
  }

  function renderFloorplanColumn(floorplan, { clickable = false } = {}) {
    const col = el('div', { className: 'bp-map-col' }, [
      el('div', { className: 'bp-map-title', text: `DAY ${floorplan.dayNumber} · FLOORPLAN` }),
      el('div', { className: 'bp-map-sub', text: 'ENTRANCE → ROOM 46' }),
    ]);

    const stack = el('div', { className: 'bp-grid-stack' });
    // Render top (row 0 = Room 46) down to bottom (row 4 = Entrance Hall)
    const ordered = [...floorplan.slots].sort((a, b) => a.row - b.row);
    for (const slot of ordered) {
      const meta = slot.roomId ? BLUEPRINT_META[slot.roomId] : null;
      const room = slot.roomId ? getRoomById(slot.roomId) : null;
      const isCurrent = slot.roomId && slot.roomId === floorplan.currentRoomId;
      const cell = el(clickable && room ? 'button' : 'div', {
        type: clickable && room ? 'button' : undefined,
        className: `bp-cell${slot.isApex ? ' is-apex' : ''}${meta ? ' is-drafted' : ''}${isCurrent ? ' is-current' : ''}${slot.escaped ? ' is-escaped' : ''}`,
        style: meta ? `border-color:${meta.colorHex};` : undefined,
      }, [
        el('span', { className: 'bp-cell-code', text: meta ? meta.code : (slot.isApex ? 'RM-46' : slot.label) }),
        el('span', { className: 'bp-cell-name', text: room ? room.shortTitle : (slot.isApex ? 'Observatory' : 'Uncharted') }),
        slot.escaped ? el('span', { className: 'bp-cell-flag', text: '✓ SEALED' }) : null,
      ]);
      if (clickable && room) {
        cell.addEventListener('click', () => {
          playSound('draft');
          close();
          onDraftRoom?.(room.id);
        });
      }
      stack.appendChild(cell);
    }

    stack.appendChild(el('div', { className: 'bp-cell is-entrance' }, [
      el('span', { className: 'bp-cell-code', text: 'FOYER' }),
      el('span', { className: 'bp-cell-name', text: 'Entrance Hall' }),
    ]));

    col.appendChild(stack);
    return col;
  }

  function openDrafting(floorplan, choiceIds = []) {
    if (!hostEl || !floorplan) return;
    active = true;
    hostEl.textContent = '';

    const closeBtn = el('button', { type: 'button', className: 'ui-btn ui-btn-sm', text: '✕ Back' });
    closeBtn.addEventListener('click', () => {
      playSound('tap');
      close();
      onClose?.();
    });

    const header = el('div', { className: 'draft-head' }, [
      el('div', {}, [
        el('div', { className: 'bp-eyebrow', text: `MYSTERY MANOR · DAY ${floorplan.dayNumber} · ARCHITECTURAL DRAFT` }),
        el('h2', { className: 'draft-title', text: 'Select a Room Blueprint to Draft' }),
      ]),
      closeBtn,
    ]);

    const cardsRow = el('div', { className: 'bp-cards-row' });
    choiceIds.forEach((rid) => {
      const room = getRoomById(rid);
      const story = getRoomStory(rid);
      const meta = BLUEPRINT_META[rid] || BLUEPRINT_META.bakery;

      const btn = el('button', {
        type: 'button',
        className: 'bp-card',
        style: `--bp-accent:${meta.colorHex};`,
      }, [
        el('div', { className: 'bp-card-top' }, [
          el('span', { className: 'bp-code-tag', style: `background:${meta.badgeBg};`, text: meta.code }),
          el('span', { className: 'bp-rank-tag', text: meta.rankLabel }),
        ]),
        makeBlueprintSVG(meta.schematic),
        el('div', { className: 'bp-card-title', text: room.shortTitle }),
        el('div', { className: 'bp-card-char', text: `${story.characterEmoji} ${story.characterName}` }),
        el('div', { className: 'bp-card-sub', text: room.subjectLabel }),
        el('div', { className: 'bp-card-cta', text: 'DRAFT WING →' }),
      ]);
      btn.addEventListener('click', () => {
        playSound('draft');
        close();
        onDraftRoom?.(rid);
      });
      cardsRow.appendChild(btn);
    });

    const body = el('div', { className: 'draft-body' }, [
      renderFloorplanColumn(floorplan, { clickable: false }),
      el('div', { className: 'bp-cards-col' }, [
        cardsRow,
        el('div', { className: 'draft-tip', text: 'Each drafted wing generates fresh puzzles, tools & hidden clues. Reach ROOM 46 to begin the Lantern Parade.' }),
      ]),
    ]);

    hostEl.appendChild(el('div', { className: 'drafting-shell', role: 'region', 'aria-label': 'Draft a room blueprint' }, [header, body]));
    hostEl.hidden = false;
  }

  function openFloorplan(floorplan) {
    if (!hostEl || !floorplan) return;
    active = true;
    hostEl.textContent = '';

    const closeBtn = el('button', { type: 'button', className: 'ui-btn ui-btn-sm', text: '✕ Close' });
    closeBtn.addEventListener('click', () => {
      playSound('tap');
      close();
      onClose?.();
    });

    const newDayBtn = el('button', { type: 'button', className: 'ui-btn ui-btn-gold', text: `🌅 Begin Day ${floorplan.dayNumber + 1}` });
    newDayBtn.addEventListener('click', () => {
      playSound('draft');
      close();
      onNewDay?.();
    });

    const header = el('div', { className: 'draft-head' }, [
      el('div', {}, [
        el('div', { className: 'bp-eyebrow', text: `ESTATE SURVEY · DAY ${floorplan.dayNumber}` }),
        el('h2', { className: 'draft-title', text: 'Manor Blueprint Floorplan' }),
      ]),
      el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;' }, [newDayBtn, closeBtn]),
    ]);

    const quickRow = el('div', { className: 'bp-cards-row' });
    ESCAPE_ROOMS.forEach((room) => {
      const meta = BLUEPRINT_META[room.id];
      const story = getRoomStory(room.id);
      const isCur = floorplan.currentRoomId === room.id;
      const b = el('button', {
        type: 'button',
        className: `bp-card bp-card-compact${isCur ? ' is-current' : ''}`,
        style: `--bp-accent:${meta.colorHex};`,
      }, [
        el('div', { className: 'bp-card-top' }, [
          el('span', { className: 'bp-code-tag', style: `background:${meta.badgeBg};`, text: meta.code }),
          isCur ? el('span', { className: 'bp-rank-tag', text: 'YOU ARE HERE' }) : null,
        ]),
        el('div', { className: 'bp-card-title', text: room.shortTitle }),
        el('div', { className: 'bp-card-char', text: `${story.characterEmoji} ${story.characterName}` }),
      ]);
      b.addEventListener('click', () => {
        playSound('draft');
        close();
        onDraftRoom?.(room.id);
      });
      quickRow.appendChild(b);
    });

    const body = el('div', { className: 'draft-body' }, [
      renderFloorplanColumn(floorplan, { clickable: true }),
      el('div', { className: 'bp-cards-col' }, [
        quickRow,
        el('div', { className: 'draft-tip', text: 'Tap any wing blueprint to step inside, or begin a new Day to draft a fresh floorplan.' }),
      ]),
    ]);

    hostEl.appendChild(el('div', { className: 'drafting-shell', role: 'region', 'aria-label': 'Manor Floorplan Map' }, [header, body]));
    hostEl.hidden = false;
  }

  return { openDrafting, openFloorplan, close, isOpen: () => active };
}
