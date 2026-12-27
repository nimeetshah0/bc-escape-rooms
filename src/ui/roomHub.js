/* =====================================================================
   Mystery Manor Escape — Blue Prince Architectural Blueprint Hub
   Deep cobalt blueprint table + serif estate typography + Draft CTA
   ===================================================================== */

import { ESCAPE_ROOMS } from '../data/rooms.js';
import { MANOR_STORY, getRoomStory } from '../data/stories.js';
import { BLUEPRINT_META } from '../data/manorBlueprint.js';
import { getState, setOption, getDailyAtticCompletedToday } from '../state/gameState.js';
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

export function initRoomHub(hostEl, { onEnterRoom, onOpenDrafting, onOpenParent } = {}) {
  function render() {
    if (!hostEl) return;
    hostEl.textContent = '';
    const state = getState();
    const dayNum = state.dayNumber || 1;
    const dailyDone = getDailyAtticCompletedToday();

    const g2Btn = el('button', {
      type: 'button',
      className: `ui-btn ui-btn-sm${state.gradeMode === 2 ? ' ui-btn-primary' : ''}`,
      text: 'Grade 2',
    });
    g2Btn.addEventListener('click', () => {
      playSound('tap');
      setOption('gradeMode', 2);
      render();
    });

    const g3Btn = el('button', {
      type: 'button',
      className: `ui-btn ui-btn-sm${state.gradeMode === 3 ? ' ui-btn-primary' : ''}`,
      text: 'Grade 3',
    });
    g3Btn.addEventListener('click', () => {
      playSound('tap');
      setOption('gradeMode', 3);
      render();
    });

    const parentBtn = el('button', {
      type: 'button',
      className: 'ui-btn ui-btn-sm',
      text: '☕ Grown-Ups',
    });
    parentBtn.addEventListener('click', () => {
      playSound('tap');
      onOpenParent?.();
    });

    const head = el('div', { className: 'hub-head' }, [
      el('div', {}, [
        el('div', { className: 'bp-eyebrow', text: `MYSTERY MANOR ESTATE · DAY ${dayNum}` }),
        el('h1', { className: 'hub-title', text: MANOR_STORY.title }),
        el('p', { className: 'hub-sub', text: MANOR_STORY.subtitle }),
      ]),
      el('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;align-items:center;' }, [g2Btn, g3Btn, parentBtn]),
    ]);

    const draftBtn = el('button', {
      type: 'button',
      className: 'ui-btn ui-btn-gold draft-hero-btn',
      text: `✦ DRAFT TODAY'S MANOR (DAY ${dayNum}) →`,
    });
    draftBtn.addEventListener('click', () => {
      playSound('draft');
      hide();
      onOpenDrafting?.();
    });

    const grid = el('div', { className: 'room-grid' });
    for (const room of ESCAPE_ROOMS) {
      const rec = state.roomsCompleted?.[room.id] || { wins: 0, bestSec: null };
      const hasTrophy = state.trophies.includes(room.trophyId);
      const story = getRoomStory(room.id);
      const metaBp = BLUEPRINT_META[room.id] || BLUEPRINT_META.bakery;

      const meta = [
        el('span', { className: 'bp-code-tag', style: `background:${metaBp.badgeBg};`, text: metaBp.code }),
        el('span', { className: 'meta-chip', text: `${story.characterEmoji} ${story.characterName}` }),
        el('span', { className: 'meta-chip is-gold', text: room.subjectLabel }),
      ];
      if (hasTrophy) {
        meta.push(el('span', { className: 'meta-chip is-gold', text: `✓ ×${rec.wins}` }));
      }
      if (room.isDailyAllSix && dailyDone) {
        meta.push(el('span', { className: 'meta-chip is-gold', text: 'Sealed Today' }));
      }

      const playBtn = el('button', {
        type: 'button',
        className: `ui-btn ${room.isDailyAllSix ? 'ui-btn-gold' : 'ui-btn-primary'}`,
        style: 'width:100%;margin-top:4px;',
        text: `ENTER ${metaBp.code} · ${room.shortTitle.toUpperCase()}`,
      });
      playBtn.addEventListener('click', () => {
        playSound('draft');
        hide();
        onEnterRoom?.(room.id);
      });

      grid.appendChild(
        el('article', {
          className: `room-tile${room.isDailyAllSix ? ' is-daily' : ''}`,
          style: `border-top:4px solid ${metaBp.colorHex};`,
        }, [
          el('div', { className: 'room-tile-title', text: `${room.title}` }),
          el('p', { className: 'room-tile-desc', text: room.description }),
          el('div', { className: 'room-meta' }, meta),
          playBtn,
        ])
      );
    }

    const foot = el('div', { className: 'hub-foot' }, [
      el('span', { text: `SEALS COLLECTED: ${state.trophies.length}/4  ·  PUZZLES SOLVED: ${state.totalSolved}` }),
      el('span', { text: 'BLUEPRINT EDITION · COZY & IPAD FRIENDLY' }),
    ]);

    hostEl.appendChild(el('div', { className: 'hub-card' }, [head, draftBtn, grid, foot]));
  }

  function show() {
    render();
    if (hostEl) hostEl.hidden = false;
  }

  function hide() {
    if (hostEl) hostEl.hidden = true;
  }

  return { show, hide, render };
}
