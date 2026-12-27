/* =====================================================================
   Mystery Manor Escape — Clean First-Person HUD & Clue Inventory Bar
   ===================================================================== */

import { getState } from '../state/gameState.js';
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

export function initHud(hostEl, callbacks = {}) {
  let activeRoom = null;
  let solvedIds = new Set();

  function showToast(text) {
    const stack = document.getElementById('toast-stack');
    if (!stack || !text) return;
    const t = el('div', { className: 'toast', text });
    stack.appendChild(t);
    window.setTimeout(() => t.remove(), 3000);
  }

  function render() {
    if (!hostEl || !activeRoom) return;
    const state = getState();
    const total = activeRoom.artifacts.length;
    const solvedCount = solvedIds.size;
    const keyReady = solvedCount >= total;

    hostEl.textContent = '';

    const roomsBtn = el('button', { type: 'button', className: 'ui-btn ui-btn-sm', text: '🏠 Rooms' });
    roomsBtn.addEventListener('click', () => {
      playSound('tap');
      callbacks.onOpenHub?.();
    });

    const roomPill = el('span', { className: 'hud-pill', text: `${activeRoom.emoji} ${activeRoom.shortTitle}` });
    const progressPill = el('span', {
      className: `hud-pill${keyReady ? ' is-ready' : ''}`,
      text: keyReady ? `${activeRoom.keyEmoji} Door Key Ready!` : `🔎 ${solvedCount}/${total} Clues`,
    });

    const guideBtn = el('button', {
      type: 'button',
      className: 'ui-btn ui-btn-sm',
      title: 'Turn toward the next unsolved clue',
      text: keyReady ? '🚪 Find Door' : '🧭 Next Clue',
    });
    guideBtn.addEventListener('click', () => {
      playSound('tap');
      callbacks.onGuideNext?.();
    });

    const voiceMuted = Boolean(state.narrationMuted);
    const voiceBtn = el('button', {
      type: 'button',
      className: 'ui-btn ui-btn-sm',
      'aria-pressed': String(!voiceMuted),
      title: 'Mute read-aloud voice while keeping chimes on (great for FaceTime!)',
      text: voiceMuted ? '🔇 Voice Off' : '🗣️ Voice',
    });
    voiceBtn.addEventListener('click', () => {
      callbacks.onToggleNarration?.();
      render();
    });

    const soundBtn = el('button', {
      type: 'button',
      className: 'ui-btn ui-btn-sm',
      'aria-pressed': String(!state.muted),
      text: state.muted ? '🔇' : '🔊',
    });
    soundBtn.addEventListener('click', () => {
      callbacks.onToggleSound?.();
      render();
    });

    const parentBtn = el('button', { type: 'button', className: 'ui-btn ui-btn-sm', text: '☕ Grown-Ups' });
    parentBtn.addEventListener('click', () => {
      playSound('tap');
      callbacks.onOpenParent?.();
    });

    const topRow = el('div', { className: 'hud-row' }, [
      el('div', { className: 'hud-group' }, [roomsBtn, roomPill, progressPill]),
      el('div', { className: 'hud-group' }, [guideBtn, voiceBtn, soundBtn, parentBtn]),
    ]);

    const invSlots = activeRoom.artifacts.map((art) => {
      const done = solvedIds.has(art.id);
      return el('div', {
        className: `inv-slot${done ? ' is-solved' : ''}`,
        title: `${art.title}${done ? ' (Solved!)' : ' (Locked)'}`,
        text: done ? '💎' : art.emoji,
      });
    });
    invSlots.push(
      el('div', {
        className: `inv-slot${keyReady ? ' is-key-ready' : ''}`,
        title: keyReady ? `${activeRoom.keyName} Ready!` : `Unlock all ${total} clues for the ${activeRoom.keyName}`,
        text: keyReady ? '🗝️' : '🔒',
      })
    );

    const invBar = el('div', { className: 'inventory-bar', 'aria-label': 'Clue gems and key inventory' }, invSlots);

    hostEl.append(topRow, invBar);
  }

  function setRoom(room, solvedSet) {
    activeRoom = room;
    solvedIds = solvedSet || new Set();
    render();
    if (hostEl) hostEl.hidden = false;
  }

  function hide() {
    if (hostEl) hostEl.hidden = true;
  }

  return { setRoom, render, hide, showToast };
}
