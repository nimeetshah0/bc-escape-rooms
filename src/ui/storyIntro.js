/* =====================================================================
   Mystery Manor Escape — Cozy Illustrated Room Story Intro Card
   Shown when entering a room so kids immediately feel invested in WHO
   they're helping and WHY the room's puzzles matter!
   ===================================================================== */

import { getState } from '../state/gameState.js';
import { playSound, speakText, stopSpeaking } from '../audio/sound.js';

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

export function initStoryIntro(hostEl, { onStart } = {}) {
  let active = false;

  function hide() {
    active = false;
    stopSpeaking();
    if (hostEl) {
      hostEl.textContent = '';
      hostEl.hidden = true;
    }
  }

  function show(roomDef, story) {
    if (!hostEl || !roomDef || !story) return;
    active = true;
    hostEl.textContent = '';

    const s = getState();
    const voiceMuted = Boolean(s.muted || s.narrationMuted);

    const pills = el('div', { className: 'story-pill-row' }, [
      el('span', { className: 'meta-chip is-gold', text: story.chapterLabel }),
      el('span', { className: 'meta-chip', text: `${roomDef.emoji} ${story.themeTag}` }),
    ]);

    const charRow = el('div', { className: 'story-char' }, [
      el('span', { className: 'story-char-avatar', text: story.characterEmoji }),
      el('div', {}, [
        el('div', { className: 'story-char-name', text: story.characterName }),
        el('div', { className: 'story-char-role', text: story.characterRole }),
      ]),
    ]);

    const title = el('h2', { className: 'story-title', text: story.introTitle });
    const body = el('p', { className: 'story-body', text: story.introBody });
    const goal = el('div', { className: 'story-goal', text: `🎯 Mission: ${story.goalSummary}` });

    const readBtn = el('button', {
      type: 'button',
      className: 'ui-btn ui-btn-sm',
      disabled: voiceMuted,
      text: voiceMuted ? '🔇 Voice Off' : '🗣️ Read Story',
    });
    readBtn.addEventListener('click', () => {
      speakText(`${story.introTitle}. ${story.introBody}`);
    });

    const startBtn = el('button', {
      type: 'button',
      className: 'ui-btn ui-btn-gold',
      text: '✋ Step Inside & Explore!',
    });
    startBtn.addEventListener('click', () => {
      playSound('inspect');
      hide();
      onStart?.();
    });

    const actions = el('div', { className: 'story-actions' }, [readBtn, startBtn]);
    const card = el('div', { className: 'story-card', role: 'region', 'aria-label': `${roomDef.shortTitle} Story` }, [
      pills,
      charRow,
      title,
      body,
      goal,
      actions,
    ]);
    hostEl.appendChild(card);
    hostEl.hidden = false;
  }

  return {
    show,
    hide,
    isOpen: () => active,
  };
}
