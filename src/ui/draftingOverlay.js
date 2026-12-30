/* =====================================================================
   BC Explorer Lodge — Kid-Friendly 3×4 Blueprint Drafting Table & Map
   - Compact 3×4 floorplan with big room emojis, YOU glow & single Vault badge
   - 3 FREE BC room choices with directional arrow exits & subject badges
   - Highlights Lever Rooms (⚡ HAS LEVER!) so 7-year-olds spot them instantly
   ===================================================================== */

import { GRID_COLS, GRID_ROWS, getCurrentRoom } from '../data/mansionEngine.js';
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
      <rect x="24" y="16" width="72" height="64" rx="4" fill="none" stroke="#e2eeff" stroke-width="2.5"/>
      ${d.has('N') ? '<line x1="48" y1="16" x2="72" y2="16" stroke="#fde047" stroke-width="7"/><text x="60" y="12" text-anchor="middle" fill="#fde047" font-size="13" font-weight="900">⬆</text>' : ''}
      ${d.has('S') ? '<line x1="48" y1="80" x2="72" y2="80" stroke="#fde047" stroke-width="7"/><text x="60" y="93" text-anchor="middle" fill="#fde047" font-size="13" font-weight="900">⬇</text>' : ''}
      ${d.has('W') ? '<line x1="24" y1="36" x2="24" y2="60" stroke="#fde047" stroke-width="7"/><text x="12" y="53" text-anchor="middle" fill="#fde047" font-size="13" font-weight="900">⬅</text>' : ''}
      ${d.has('E') ? '<line x1="96" y1="36" x2="96" y2="60" stroke="#fde047" stroke-width="7"/><text x="108" y="53" text-anchor="middle" fill="#fde047" font-size="13" font-weight="900">➡</text>' : ''}
      <text x="60" y="53" text-anchor="middle" fill="#e2eeff" font-size="11" font-weight="800" font-family="monospace">${doors.length} ${doors.length === 1 ? 'DOOR' : 'DOORS'}</text>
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

  function render3x4Grid(dayState, highlightCoord = null) {
    const colWrap = el('div', { className: 'bp-map-col' }, [
      el('div', { className: 'bp-map-title', text: `DAY ${dayState.dayNumber} · 3×4 LODGE MAP` }),
      el('div', { className: 'bp-rm46-cap', text: dayState.inRoom46 ? '★ IN ROOM 46 ★' : '▲ ROOM 46 · NORTHERN LIGHTS ▲' }),
    ]);

    const grid = el('div', { className: 'bp-3x4-grid' });
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        const room = dayState.grid?.[r]?.[c];
        const isPlayer = !dayState.inRoom46 && dayState.currentCoord.col === c && dayState.currentCoord.row === r;
        const isTarget = highlightCoord && highlightCoord.col === c && highlightCoord.row === r;
        const isAnte = room?.templateId === 'antechamber';
        const isEnt = room?.templateId === 'entrance';

        const shortTag = isEnt
          ? 'START'
          : isAnte
            ? 'VAULT'
            : room
              ? room.title.split(' ')[0].toUpperCase()
              : isTarget
                ? 'NEW!'
                : '';

        const cell = el('div', {
          className: `bp-tile${room ? ' is-filled' : ''}${isPlayer ? ' is-player' : ''}${isTarget ? ' is-target' : ''}${isAnte ? ' is-ante' : ''}${isEnt ? ' is-ent' : ''}`,
          title: room ? `${room.emoji || ''} ${room.title}` : `Open spot (${c},${r})`,
        }, [
          room ? el('span', { className: 'bp-tile-emoji', text: room.emoji || '🏠' }) : null,
          el('span', { className: 'bp-tile-code', text: shortTag || (isTarget ? '?' : '') }),
          room && room.doors.includes('N') ? el('span', { className: 'bp-notch n' }) : null,
          room && room.doors.includes('S') ? el('span', { className: 'bp-notch s' }) : null,
          room && room.doors.includes('E') ? el('span', { className: 'bp-notch e' }) : null,
          room && room.doors.includes('W') ? el('span', { className: 'bp-notch w' }) : null,
        ]);
        grid.appendChild(cell);
      }
    }

    const vaultRow = el('div', { className: 'bp-lever-status' }, [
      el('div', {
        style: `font-weight:900;color:${dayState.vaultUnlocked ? '#86efac' : '#fde68a'};`,
        text: dayState.vaultUnlocked
          ? '🔓 Vault Gate OPEN! Head to 🐻 VAULT!'
          : '🔒 Vault Sealed — Find 1 Red Lever!',
      }),
    ]);

    colWrap.append(grid, vaultRow);
    return colWrap;
  }

  function openDoorDraft(dayState, dir, choices = [], targetCoord = null) {
    if (!hostEl || !dayState) return;
    active = true;
    hostEl.textContent = '';

    const closeBtn = el('button', { type: 'button', className: 'ui-btn ui-btn-sm', text: '✕ Back' });
    closeBtn.addEventListener('click', () => {
      playSound('tap');
      close();
      onClose?.();
    });

    const cur = getCurrentRoom(dayState);
    const header = el('div', { className: 'draft-head' }, [
      el('div', {}, [
        el('div', { className: 'bp-eyebrow', text: `${cur?.emoji || '🏕️'} ${cur?.title?.toUpperCase() || 'LODGE'} · ${dir} DOOR  ·  STEPS ${dayState.steps}  ·  🔑 ${dayState.keys}` }),
        el('h2', { className: 'draft-title', text: 'Pick a BC Room Behind This Door!' }),
      ]),
      closeBtn,
    ]);

    const cardsRow = el('div', { className: 'bp-cards-row' });
    choices.forEach((opt) => {
      const card = el('button', {
        type: 'button',
        className: `bp-card${opt.hasLever ? ' has-lever' : ''}${opt.isRare ? ' is-rare' : ''}`,
      }, [
        el('div', { className: 'bp-card-top' }, [
          el('span', { className: 'bp-code-tag', style: 'background:#163366;', text: opt.subjectBadge || 'BC Room' }),
          opt.isRare
            ? el('span', { className: 'bp-rare-badge', text: '✨ RARE!' })
            : opt.hasLever
              ? el('span', { className: 'bp-lever-badge', text: '⚡ HAS LEVER!' })
              : el('span', { className: 'bp-cost-tag', text: 'FREE' }),
        ]),
        makeRotatedDoorSVG(opt.doors),
        el('div', { className: 'bp-card-title', text: `${opt.emoji || '🏠'} ${opt.title}` }),
        el('div', { className: 'bp-card-sub', text: opt.hook }),
        el('div', { className: 'bp-reward-pill', text: opt.rewardBadge || 'BC Adventure!' }),
        el('div', { className: 'bp-card-cta', text: 'BUILD THIS ROOM →' }),
      ]);
      card.addEventListener('click', () => {
        playSound('draft');
        close();
        onSelectDraft?.(dir, opt.templateId);
      });
      cardsRow.appendChild(card);
    });

    const body = el('div', { className: 'draft-body-5x5' }, [
      render3x4Grid(dayState, targetCoord),
      el('div', { className: 'bp-cards-col' }, [
        cardsRow,
        el('div', { className: 'draft-tip', text: 'Yellow arrows show where the new room’s doors open! Head UP toward the 🐻 Spirit Bear Vault.' }),
      ]),
    ]);

    hostEl.appendChild(el('div', { className: 'drafting-shell', role: 'region', 'aria-label': 'Pick a BC room' }, [header, body]));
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
      text: `🌙 Start a Fresh Day (Day ${dayState.dayNumber + 1})`,
    });
    callDayBtn.addEventListener('click', () => {
      playSound('draft');
      close();
      onCallDay?.();
    });

    const header = el('div', { className: 'draft-head' }, [
      el('div', {}, [
        el('div', { className: 'bp-eyebrow', text: `BC EXPLORER LODGE · DAY ${dayState.dayNumber}` }),
        el('h2', { className: 'draft-title', text: 'Lodge Floorplan & Goal' }),
      ]),
      el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;' }, [callDayBtn, closeBtn]),
    ]);

    const cur = getCurrentRoom(dayState);
    const infoBox = el('div', { className: 'bp-cards-col' }, [
      el('div', { className: 'draft-tip' }, [
        el('strong', { text: `You are in: ${cur?.emoji || ''} ${cur?.title || ''}` }),
        el('div', { style: 'margin-top:8px;', text: `STEPS: ${dayState.steps}/${dayState.maxSteps}  ·  🔑 Keys: ${dayState.keys}  ·  Vault: ${dayState.vaultUnlocked ? '🔓 OPEN!' : '🔒 Sealed'}` }),
        el('div', { style: 'margin-top:8px;', text: `Starlight Key: ${dayState.tools?.room46Key ? '👑 Collected! Go North from Vault!' : 'Inside the 🐻 Spirit Bear Vault'}` }),
      ]),
      el('div', { className: 'draft-tip', text: 'Your saved BC Field Notes and permanent Room 46 bonuses carry over to every new Day!' }),
    ]);

    const body = el('div', { className: 'draft-body-5x5' }, [
      render3x4Grid(dayState, null),
      infoBox,
    ]);

    hostEl.appendChild(el('div', { className: 'drafting-shell', role: 'region', 'aria-label': 'Lodge 3x4 Blueprint Map' }, [header, body]));
    hostEl.hidden = false;
  }

  return { openDoorDraft, openMap, close, isOpen: () => active };
}
