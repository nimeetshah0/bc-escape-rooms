/* =====================================================================
   Mystery Manor Escape — Blue Prince Architectural HUD & Satchel Bar
   Minimal cobalt-and-brass plaques: DAY N · WING CODE · FLOORPLAN ·
   JOURNAL (N) · HINT · VOICE · SOUND · GROWN-UPS
   ===================================================================== */

import { BLUEPRINT_META } from '../data/manorBlueprint.js';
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
  let roomRun = null;
  let getRuntime = () => ({ inventory: [], solvedIds: new Set(), discoveredClues: [], selectedItemId: null });

  function clearToasts() {
    const stack = document.getElementById('toast-stack');
    if (stack) stack.textContent = '';
  }

  function showToast(text) {
    const stack = document.getElementById('toast-stack');
    if (!stack || !text) return;
    while (stack.children.length >= 2) {
      stack.firstElementChild?.remove();
    }
    const t = el('div', { className: 'toast', text });
    stack.appendChild(t);
    window.setTimeout(() => t.remove(), 3400);
  }

  function render() {
    if (!hostEl || !activeRoom) return;
    const state = getState();
    const rt = getRuntime();
    const total = activeRoom.artifacts.length;
    const solvedCount = rt.solvedIds?.size || 0;
    const hasMasterKey = roomRun ? rt.inventory.includes(roomRun.masterKeyId) : false;
    const meta = BLUEPRINT_META[activeRoom.id] || { code: 'RM' };

    hostEl.textContent = '';

    const roomsBtn = el('button', { type: 'button', className: 'ui-btn ui-btn-sm', text: '⌂ Estate' });
    roomsBtn.addEventListener('click', () => {
      playSound('tap');
      callbacks.onOpenHub?.();
    });

    const floorplanBtn = el('button', { type: 'button', className: 'ui-btn ui-btn-sm', text: '🗺 Blueprint' });
    floorplanBtn.addEventListener('click', () => {
      playSound('tap');
      callbacks.onOpenFloorplan?.();
    });

    const progressPill = el('span', {
      className: `hud-pill${hasMasterKey ? ' is-ready' : ''}`,
      text: hasMasterKey
        ? `DAY ${state.dayNumber || 1} · ${meta.code} · KEY READY`
        : `DAY ${state.dayNumber || 1} · ${meta.code} · ${solvedCount}/${total}`,
    });

    const journalBtn = el('button', {
      type: 'button',
      className: 'ui-btn ui-btn-sm',
      text: `Journal (${rt.discoveredClues.length})`,
    });
    journalBtn.addEventListener('click', () => {
      playSound('tap');
      callbacks.onOpenJournal?.();
    });

    const hintBtn = el('button', {
      type: 'button',
      className: 'ui-btn ui-btn-sm',
      title: 'Point toward the next clue or item',
      text: hasMasterKey ? 'Door →' : 'Hint',
    });
    hintBtn.addEventListener('click', () => {
      playSound('tap');
      callbacks.onGuideNext?.();
    });

    const voiceMuted = Boolean(state.narrationMuted);
    const voiceBtn = el('button', {
      type: 'button',
      className: 'ui-btn ui-btn-sm',
      'aria-pressed': String(!voiceMuted),
      text: voiceMuted ? 'Voice Off' : 'Voice',
    });
    voiceBtn.addEventListener('click', () => {
      callbacks.onToggleNarration?.();
      render();
    });

    const soundBtn = el('button', {
      type: 'button',
      className: 'ui-btn ui-btn-sm',
      'aria-pressed': String(!state.muted),
      'aria-label': state.muted ? 'Unmute sound effects' : 'Mute sound effects',
      text: state.muted ? 'Muted' : '🔊',
    });
    soundBtn.addEventListener('click', () => {
      callbacks.onToggleSound?.();
      render();
    });

    const parentBtn = el('button', { type: 'button', className: 'ui-btn ui-btn-sm', text: '☕' });
    parentBtn.setAttribute('aria-label', 'Grown-Ups Corner');
    parentBtn.addEventListener('click', () => {
      playSound('tap');
      callbacks.onOpenParent?.();
    });

    const topRow = el('div', { className: 'hud-row' }, [
      el('div', { className: 'hud-group' }, [roomsBtn, floorplanBtn, progressPill]),
      el('div', { className: 'hud-group' }, [journalBtn, hintBtn, voiceBtn, soundBtn, parentBtn]),
    ]);

    const invItems = rt.inventory || [];
    const selectedId = rt.selectedItemId;
    const invSlots = [];

    if (invItems.length === 0) {
      invSlots.push(el('span', { className: 'inv-empty', text: 'SATCHEL EMPTY — INSPECT THE ROOM' }));
    } else {
      invItems.forEach((itemId) => {
        const spec = roomRun?.items?.[itemId] || { emoji: '📦', name: itemId };
        const isSel = selectedId === itemId;
        const btn = el('button', {
          type: 'button',
          className: `inv-item-btn${spec.isMasterKey ? ' is-key-ready' : ''}${isSel ? ' is-selected' : ''}`,
          'aria-pressed': String(isSel),
          title: spec.name,
        }, [
          el('span', { className: 'inv-item-emoji', text: spec.emoji }),
          el('span', { className: 'inv-item-name', text: spec.name }),
        ]);
        btn.addEventListener('click', () => {
          playSound('tap');
          callbacks.onSelectItem?.(isSel ? null : itemId);
        });
        invSlots.push(btn);
      });
    }

    const invBar = el('div', { className: 'inventory-bar', 'aria-label': 'Collected items satchel' }, invSlots);

    const holdingChip = selectedId && roomRun?.items?.[selectedId]
      ? el('div', {
          className: 'holding-chip',
          text: `HOLDING: ${roomRun.items[selectedId].emoji} ${roomRun.items[selectedId].name.toUpperCase()}`,
        })
      : null;

    const bottomWrap = el('div', { className: 'hud-bottom' }, [holdingChip, invBar].filter(Boolean));
    hostEl.append(topRow, bottomWrap);
  }

  function setRoom(room, run, runtimeGetter) {
    activeRoom = room;
    roomRun = run;
    if (runtimeGetter) getRuntime = runtimeGetter;
    render();
    if (hostEl) hostEl.hidden = false;
  }

  function hide() {
    if (hostEl) hostEl.hidden = true;
  }

  return { setRoom, render, hide, showToast, clearToasts };
}
