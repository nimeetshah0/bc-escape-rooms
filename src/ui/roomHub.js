/* =====================================================================
   Mystery Manor — Blue Prince Estate Entrance Title Screen
   Invites the player directly into the shifting 5×5 manor on Day N!
   ===================================================================== */

import { getState, setOption } from '../state/gameState.js';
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

export function initRoomHub(hostEl, { onStartDay, onOpenParent } = {}) {
  function render() {
    if (!hostEl) return;
    hostEl.textContent = '';
    const s = getState();
    const dayNum = s.dayNumber || 1;

    const g2Btn = el('button', {
      type: 'button',
      className: `ui-btn ui-btn-sm${s.gradeMode === 2 ? ' ui-btn-primary' : ''}`,
      text: 'Grade 2',
    });
    g2Btn.addEventListener('click', () => { playSound('tap'); setOption('gradeMode', 2); render(); });

    const g3Btn = el('button', {
      type: 'button',
      className: `ui-btn ui-btn-sm${s.gradeMode === 3 ? ' ui-btn-primary' : ''}`,
      text: 'Grade 3',
    });
    g3Btn.addEventListener('click', () => { playSound('tap'); setOption('gradeMode', 3); render(); });

    const parentBtn = el('button', { type: 'button', className: 'ui-btn ui-btn-sm', text: '☕ Grown-Ups' });
    parentBtn.addEventListener('click', () => { playSound('tap'); onOpenParent?.(); });

    const topRow = el('div', { className: 'hub-head' }, [
      el('div', {}, [
        el('div', { className: 'bp-eyebrow', text: `MYSTERY MANOR ESTATE  ·  DAY ${dayNum}` }),
        el('h1', { className: 'hub-title', text: 'The Secret of Room 46' }),
      ]),
      el('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;align-items:center;' }, [g2Btn, g3Btn, parentBtn]),
    ]);

    const letter = el('div', { className: 'mural-card', style: 'text-align:left;' }, [
      el('div', { className: 'mural-title', text: "📜 GRANDMA CLARA'S ESTATE WILL" }),
      el('p', {
        className: 'story-body',
        style: 'margin:0;',
        text: 'Every morning the rooms of this 5×5 manor shift. Open closed doors to draft 1 of 3 room blueprints behind them, manage your Steps, Keys, Gems & Coins, uncover hidden levers to unseal the Antechamber, and find the secret 26th chamber — Room 46.',
      }),
    ]);

    const pillars = el('div', { className: 'hub-pillars' }, [
      el('div', { className: 'hub-pillar-chip', text: '🚪 Draft Rooms Behind Doors' }),
      el('div', { className: 'hub-pillar-chip', text: '👣 Manage Steps, Keys & Gems' }),
      el('div', { className: 'hub-pillar-chip', text: '🎯 Dartboard & 3-Box Parlor' }),
      el('div', { className: 'hub-pillar-chip', text: '🔧 Pull Cross-Room Levers' }),
    ]);

    const startBtn = el('button', {
      type: 'button',
      className: 'ui-btn ui-btn-gold draft-hero-btn',
      text: `✦ ENTER ENTRANCE HALL · BEGIN DAY ${dayNum} →`,
    });
    startBtn.addEventListener('click', () => {
      playSound('draft');
      hide();
      onStartDay?.();
    });

    const foot = el('div', { className: 'hub-foot' }, [
      el('span', { text: `ROOM 46 DISCOVERIES: ${s.room46Wins || 0}  ·  NOTES SAVED: ${(s.permanentNotes || []).length}  ·  BC PUZZLES: ${s.totalSolved}` }),
      el('span', { text: 'BLUE PRINCE EDITION · IPAD FRIENDLY' }),
    ]);

    hostEl.appendChild(el('div', { className: 'hub-card', style: 'max-width:720px;' }, [topRow, letter, pillars, startBtn, foot]));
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
