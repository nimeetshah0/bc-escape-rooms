/* =====================================================================
   Mystery Manor Escape — Tactile Artifact Clue Inspector Panel
   Displays zoomed-in artifact clue flavor, BC Grade 2/3 prompt,
   themed lock buttons (keypad / runes / gears / vials / swatches),
   Read Aloud (respects narrationMuted), Hint, and instant feedback!
   ===================================================================== */

import { CURRICULUM_PILLARS } from '../data/curriculum.js';
import { getState } from '../state/gameState.js';
import { playSound, speakText, stopSpeaking } from '../audio/sound.js';

const PILLAR_MAP = new Map(CURRICULUM_PILLARS.map((p) => [p.id, p]));
const BADGES = ['A', 'B', 'C', 'D'];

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

export function initPuzzleInspector(hostEl, { onSolved, onClose } = {}) {
  let activeArtifact = null;
  let activeQuest = null;
  let hintVisible = false;
  let solvedFlag = false;
  let wrongSet = new Set();
  let cardEl = null;

  function render() {
    if (!hostEl) return;
    hostEl.textContent = '';
    if (!activeArtifact || !activeQuest) {
      hostEl.hidden = true;
      return;
    }

    const s = getState();
    const pillar = PILLAR_MAP.get(activeArtifact.subject);
    const voiceMuted = Boolean(s.muted || s.narrationMuted);

    const closeBtn = el('button', {
      type: 'button',
      className: 'ui-btn ui-btn-sm',
      'aria-label': 'Step back from artifact',
      text: '✕ Back',
    });
    closeBtn.addEventListener('click', () => {
      playSound('tap');
      stopSpeaking();
      close();
      onClose?.();
    });

    const head = el('div', { className: 'inspector-head' }, [
      el('div', { style: 'display:grid;gap:4px;' }, [
        el('span', { className: 'subject-tag', text: `${pillar?.emoji || '✨'} ${pillar?.fullLabel || 'BC Quest'}` }),
        el('div', { style: 'font-weight:900;font-size:1.18rem;', text: `${activeArtifact.emoji} ${activeArtifact.title}` }),
      ]),
      closeBtn,
    ]);

    const flavor = el('p', { className: 'inspector-flavor', text: activeArtifact.flavor || '' });

    const storyBox = activeQuest.story
      ? el('div', { className: 'inspector-story', text: activeQuest.story })
      : null;

    const promptEl = el('p', { className: 'inspector-prompt', text: activeQuest.prompt || '' });

    const readBtn = el('button', {
      type: 'button',
      className: 'ui-btn ui-btn-sm',
      disabled: voiceMuted,
      text: voiceMuted ? '🔇 Voice Off' : '🗣️ Read Aloud',
    });
    readBtn.addEventListener('click', () => {
      speakText([activeQuest.story, activeQuest.prompt].filter(Boolean).join(' '));
    });

    const hintBtn = el('button', {
      type: 'button',
      className: 'ui-btn ui-btn-sm',
      text: hintVisible ? '💡 Hint Shown' : '💡 Hint',
    });
    hintBtn.addEventListener('click', () => {
      playSound('tap');
      hintVisible = true;
      render();
    });

    const toolRow = el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;' }, [readBtn, hintBtn]);

    const opts = Array.isArray(activeQuest.options) ? activeQuest.options : [];
    const lockStyle = activeArtifact.lockStyle || 'keypad';
    const grid = el('div', { className: 'lock-grid' });

    opts.forEach((opt, idx) => {
      const optStr = String(opt ?? '');
      const isRight = optStr.trim().toLowerCase() === String(activeQuest.answer ?? '').trim().toLowerCase();
      const isWrong = wrongSet.has(optStr);

      const btn = el('button', {
        type: 'button',
        className: `lock-btn style-${lockStyle}${isWrong ? ' is-wrong' : ''}${solvedFlag && isRight ? ' is-right' : ''}`,
        disabled: solvedFlag,
      }, [
        el('span', { className: 'lock-badge', text: BADGES[idx] || String(idx + 1) }),
        el('span', { text: optStr }),
      ]);

      btn.addEventListener('click', () => {
        if (solvedFlag) return;
        if (isRight) {
          solvedFlag = true;
          playSound('unlock');
          render();
          const art = activeArtifact;
          const q = activeQuest;
          window.setTimeout(() => {
            close();
            onSolved?.(art, q);
          }, 1150);
        } else {
          wrongSet.add(optStr);
          hintVisible = true;
          playSound('retry');
          render();
          if (cardEl) {
            cardEl.classList.remove('shake');
            void cardEl.offsetWidth;
            cardEl.classList.add('shake');
          }
        }
      });
      grid.appendChild(btn);
    });

    const hintEl = hintVisible && !solvedFlag
      ? el('div', { className: 'inspector-hint', role: 'status', text: `💡 ${activeQuest.hint || 'Read the clue carefully and try another lock!'}` })
      : null;

    const whyEl = solvedFlag
      ? el('div', { className: 'inspector-why', role: 'status', text: `✨ Unlocked! ${activeQuest.why || 'Clue gem added to your inventory!'}` })
      : null;

    cardEl = el(
      'div',
      { className: 'inspector-card', role: 'region', 'aria-label': `Inspect ${activeArtifact.title}` },
      [head, flavor, storyBox, promptEl, toolRow, grid, hintEl, whyEl].filter(Boolean)
    );
    hostEl.appendChild(cardEl);
    hostEl.hidden = false;
  }

  function open(artifactSpec, quest) {
    activeArtifact = artifactSpec;
    activeQuest = quest;
    hintVisible = false;
    solvedFlag = false;
    wrongSet = new Set();
    render();
  }

  function close() {
    activeArtifact = null;
    activeQuest = null;
    hintVisible = false;
    solvedFlag = false;
    wrongSet = new Set();
    if (hostEl) {
      hostEl.textContent = '';
      hostEl.hidden = true;
    }
  }

  return { open, close, isOpen: () => Boolean(activeArtifact && activeQuest) };
}
