/* =====================================================================
   Mystery Manor — Real 5×5 Blue Prince Architectural Drafting Table & Map
   - Live 25-tile floorplan with doorway notches, lever status & RM-46
   - Doorway-triggered 3-card rotated blueprint draft (Gem cost + exits)
   - Full Map view anytime via HUD [🗺 MAP] with [Call It a Day]
   ===================================================================== */

import { GRID_COLS, GRID_ROWS, ROOM_CATALOG, getCurrentRoom } from '../data/mansionEngine.js';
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

function makeRotatedDoorSVG(doors = ['S']) {
  const wrap = el('div', { className: 'bp-svg-wrap' });
  const d = new Set(doors);
  wrap.innerHTML = `
    <svg viewBox="0 0 120 96" class="bp-svg" aria-hidden="true">
      <rect x="20" y="14" width="80" height="68" fill="none" stroke="#e2eeff" stroke-width="2.5"/>
      ${d.has('N') ? '<line x1="48" y1="14" x2="72" y2="14" stroke="#fde047" stroke-width="6"/>' : ''}
      ${d.has('S') ? '<line x1="48" y1="82" x2="72" y2="82" stroke="#fde047" stroke-width="6"/>' : ''}
      ${d.has('W') ? '<line x1="20" y1="36" x2="20" y2="60" stroke="#fde047" stroke-width="6"/>' : ''}
      ${d.has('E') ? '<line x1="100" y1="36" x2="100" y2="60" stroke="#fde047" stroke-width="6"/>' : ''}
      <text x="60" y="52" text-anchor="middle" fill="#cbd5e1" font-size="11" font-family="monospace">${doors.join(' · ')}</text>
    </svg>
  `;
  return wrap;
}

export function initDraftingOverlay(hostEl, { onSelectDraft, onCallDay, onClose } = {}) {
  let active = false;

  function close() {
    active = false;
    if (hostEl) {
      hostEl.textContent = '';
      hostEl.hidden = true;
    }
  }

  function render5x5Grid(dayState, highlightCoord = null) {
    const colWrap = el('div', { className: 'bp-map-col' }, [
      el('div', { className: 'bp-map-title', text: `DAY ${dayState.dayNumber} · 5×5 ESTATE` }),
      el('div', { className: 'bp-rm46-cap', text: dayState.inRoom46 ? '★ IN ROOM 46 ★' : '▲ ROOM 46 (ABOVE AC-45) ▲' }),
    ]);

    const grid = el('div', { className: 'bp-5x5-grid' });
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        const room = dayState.grid?.[r]?.[c];
        const isPlayer = !dayState.inRoom46 && dayState.currentCoord.col === c && dayState.currentCoord.row === r;
        const isTarget = highlightCoord && highlightCoord.col === c && highlightCoord.row === r;
        const isAnte = room?.templateId === 'antechamber';
        const isEnt = room?.templateId === 'entrance';

        const cell = el('div', {
          className: `bp-tile${room ? ' is-filled' : ''}${isPlayer ? ' is-player' : ''}${isTarget ? ' is-target' : ''}${isAnte ? ' is-ante' : ''}${isEnt ? ' is-ent' : ''}`,
          title: room ? `${room.code} ${room.title}` : `Uncharted (${c},${r})`,
        }, [
          el('span', { className: 'bp-tile-code', text: room ? room.code : (isTarget ? '?' : '') }),
          room && room.doors.includes('N') ? el('span', { className: 'bp-notch n' }) : null,
          room && room.doors.includes('S') ? el('span', { className: 'bp-notch s' }) : null,
          room && room.doors.includes('E') ? el('span', { className: 'bp-notch e' }) : null,
          room && room.doors.includes('W') ? el('span', { className: 'bp-notch w' }) : null,
        ]);
        grid.appendChild(cell);
      }
    }

    const leverRow = el('div', { className: 'bp-lever-status' }, [
      el('div', { text: `South Lever: ${dayState.levers.south ? '✅ PULLED' : '🔒 Hidden'}` }),
      el('div', { text: `Side Lever: ${dayState.levers.side ? '✅ PULLED' : '🔒 Hidden'}` }),
    ]);

    colWrap.append(grid, leverRow);
    return colWrap;
  }

  function openDoorDraft(dayState, dir, choices = [], targetCoord = null) {
    if (!hostEl || !dayState) return;
    active = true;
    hostEl.textContent = '';

    const closeBtn = el('button', { type: 'button', className: 'ui-btn ui-btn-sm', text: '✕ Step Back' });
    closeBtn.addEventListener('click', () => {
      playSound('tap');
      close();
      onClose?.();
    });

    const cur = getCurrentRoom(dayState);
    const header = el('div', { className: 'draft-head' }, [
      el('div', {}, [
        el('div', { className: 'bp-eyebrow', text: `DAY ${dayState.dayNumber} · ${cur?.code || 'E-00'} ${dir}-DOOR  ·  💎 ${dayState.gems} GEMS  ·  👣 ${dayState.steps} STEPS` }),
        el('h2', { className: 'draft-title', text: 'Draft a Room Behind This Door' }),
      ]),
      closeBtn,
    ]);

    const cardsRow = el('div', { className: 'bp-cards-row' });
    choices.forEach((opt) => {
      const tpl = ROOM_CATALOG[opt.templateId];
      const costText = opt.gemCost > 0 ? `💎 ${opt.gemCost} GEM` : 'FREE';
      const card = el('button', {
        type: 'button',
        className: `bp-card${opt.canAfford ? '' : ' is-disabled'}`,
        disabled: !opt.canAfford,
        style: `--bp-accent:${tpl?.palette?.accentHex ? '#' + tpl.palette.accentHex.toString(16).padStart(6, '0') : '#b8893c'};`,
      }, [
        el('div', { className: 'bp-card-top' }, [
          el('span', { className: 'bp-code-tag', style: 'background:#163366;', text: opt.code }),
          el('span', { className: `bp-cost-tag${opt.gemCost > 0 ? ' is-gem' : ''}`, text: costText }),
        ]),
        makeRotatedDoorSVG(opt.doors),
        el('div', { className: 'bp-card-title', text: opt.title }),
        el('div', { className: 'bp-card-sub', text: opt.hook }),
        el('div', { className: 'bp-card-cta', text: opt.canAfford ? 'DRAFT & ENTER (−1 STEP) →' : 'NEED MORE GEMS' }),
      ]);
      card.addEventListener('click', () => {
        if (!opt.canAfford) return;
        playSound('draft');
        close();
        onSelectDraft?.(dir, opt.templateId);
      });
      cardsRow.appendChild(card);
    });

    const body = el('div', { className: 'draft-body-5x5' }, [
      render5x5Grid(dayState, targetCoord),
      el('div', { className: 'bp-cards-col' }, [
        cardsRow,
        el('div', { className: 'draft-tip', text: 'Yellow bars show doorway exits after rotation. Plan north toward AC-45 (The Antechamber)!' }),
      ]),
    ]);

    hostEl.appendChild(el('div', { className: 'drafting-shell', role: 'region', 'aria-label': 'Draft behind doorway' }, [header, body]));
    hostEl.hidden = false;
  }

  function openMap(dayState) {
    if (!hostEl || !dayState) return;
    active = true;
    hostEl.textContent = '';

    const closeBtn = el('button', { type: 'button', className: 'ui-btn ui-btn-sm', text: '✕ Close Map' });
    closeBtn.addEventListener('click', () => {
      playSound('tap');
      close();
      onClose?.();
    });

    const callDayBtn = el('button', {
      type: 'button',
      className: 'ui-btn ui-btn-gold',
      text: `🌙 Call It a Day (Start Day ${dayState.dayNumber + 1})`,
    });
    callDayBtn.addEventListener('click', () => {
      playSound('draft');
      close();
      onCallDay?.();
    });

    const header = el('div', { className: 'draft-head' }, [
      el('div', {}, [
        el('div', { className: 'bp-eyebrow', text: `MANOR SURVEY · DAY ${dayState.dayNumber}` }),
        el('h2', { className: 'draft-title', text: 'Blueprint Floorplan & Status' }),
      ]),
      el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;' }, [callDayBtn, closeBtn]),
    ]);

    const cur = getCurrentRoom(dayState);
    const infoBox = el('div', { className: 'bp-cards-col' }, [
      el('div', { className: 'draft-tip' }, [
        el('strong', { text: `Current Room: ${cur?.code || ''} ${cur?.title || ''}` }),
        el('div', { style: 'margin-top:6px;', text: `👣 Steps: ${dayState.steps}/${dayState.maxSteps}  ·  🔑 Keys: ${dayState.keys}  ·  💎 Gems: ${dayState.gems}  ·  🪙 Coins: ${dayState.coins}¢` }),
        el('div', { style: 'margin-top:6px;', text: `Tools: ${dayState.tools.magnifier ? '🔍 Magnifier ' : ''}${dayState.tools.room46Key ? '👑 Room 46 Key' : ''}${(!dayState.tools.magnifier && !dayState.tools.room46Key) ? 'None yet' : ''}` }),
      ]),
      el('div', { className: 'draft-tip', text: 'Your Estate Notebook clues and permanent Room 46 unlocks carry over forever when you start a new Day!' }),
    ]);

    const body = el('div', { className: 'draft-body-5x5' }, [
      render5x5Grid(dayState, null),
      infoBox,
    ]);

    hostEl.appendChild(el('div', { className: 'drafting-shell', role: 'region', 'aria-label': 'Estate 5x5 Blueprint Map' }, [header, body]));
    hostEl.hidden = false;
  }

  return { openDoorDraft, openMap, close, isOpen: () => active };
}
