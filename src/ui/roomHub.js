/* =====================================================================
   Mystery Manor Escape — Cozy Sunlit Room Hub Overlay
   ===================================================================== */

import { ESCAPE_ROOMS } from '../data/rooms.js';
import { MANOR_STORY, getRoomStory } from '../data/stories.js';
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

export function initRoomHub(hostEl, { onEnterRoom, onOpenParent } = {}) {
  function render() {
    if (!hostEl) return;
    hostEl.textContent = '';
    const state = getState();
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
        el('h1', { className: 'hub-title', text: `🏰 ${MANOR_STORY.title}` }),
        el('p', {
          className: 'hub-sub',
          text: MANOR_STORY.subtitle,
        }),
      ]),
      el('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;align-items:center;' }, [g2Btn, g3Btn, parentBtn]),
    ]);

    const grid = el('div', { className: 'room-grid' });
    for (const room of ESCAPE_ROOMS) {
      const rec = state.roomsCompleted?.[room.id] || { wins: 0, bestSec: null };
      const hasTrophy = state.trophies.includes(room.trophyId);
      const story = getRoomStory(room.id);

      const meta = [
        el('span', { className: 'meta-chip is-gold', text: `${story.characterEmoji} ${story.chapterLabel} · ${story.characterName}` }),
        el('span', { className: 'meta-chip', text: `${room.artifacts.length} Workbenches` }),
        el('span', { className: 'meta-chip is-gold', text: room.subjectLabel }),
      ];
      if (hasTrophy) {
        meta.push(el('span', { className: 'meta-chip is-gold', text: `🏆 Escaped ×${rec.wins}` }));
      }
      if (rec.bestSec !== null) {
        meta.push(el('span', { className: 'meta-chip', text: `⏱ ${rec.bestSec}s` }));
      }
      if (room.isDailyAllSix && dailyDone) {
        meta.push(el('span', { className: 'meta-chip is-gold', text: '✅ Done Today!' }));
      }

      const playBtn = el('button', {
        type: 'button',
        className: `ui-btn ${room.isDailyAllSix ? 'ui-btn-gold' : 'ui-btn-primary'}`,
        style: 'width:100%;margin-top:6px;',
        text: `▶ Enter ${room.shortTitle}`,
      });
      playBtn.addEventListener('click', () => {
        playSound('inspect');
        hide();
        onEnterRoom?.(room.id);
      });

      grid.appendChild(
        el('article', { className: `room-tile${room.isDailyAllSix ? ' is-daily' : ''}` }, [
          el('div', { className: 'room-tile-title', text: `${room.emoji} ${room.title}` }),
          el('p', { className: 'room-tile-desc', text: room.description }),
          el('div', { className: 'room-meta' }, meta),
          playBtn,
        ])
      );
    }

    const foot = el('div', {
      style: 'display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;font-size:0.84rem;font-weight:800;color:var(--ink-muted);',
    }, [
      el('span', { text: `🏆 Trophies: ${state.trophies.length}/4 · ✨ Clues Solved: ${state.totalSolved}` }),
      el('span', { text: 'Cozy, sunlit rooms · Zero spooky scares · iPad friendly!' }),
    ]);

    hostEl.appendChild(el('div', { className: 'hub-card' }, [head, grid, foot]));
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
