/* =====================================================================
   Mystery Manor Escape — Hands-On Workbench & Environmental Clue Inspector
   Replaces A/B/C/D quiz popups with:
     1) Required-item tactile brass slots ("Insert [Item]" one-tap!)
     2) All 8 bespoke hands-on tactile workbenches
     3) Environmental Clue Viewer (Clocks, Chalkboards, Murals, Wall Maps)
   ===================================================================== */

import { CURRICULUM_PILLARS } from '../data/curriculum.js';
import { getState } from '../state/gameState.js';
import { playSound, speakText, stopSpeaking } from '../audio/sound.js';
import { mountBalanceScale } from './workbenches/balanceScale.js';
import { mountCoinRegister } from './workbenches/coinRegister.js';
import { mountGearPuzzle } from './workbenches/gearPuzzle.js';
import { mountComboSafe } from './workbenches/comboSafe.js';
import { mountSlidingShelf } from './workbenches/slidingShelf.js';
import { mountCipherWheel } from './workbenches/cipherWheel.js';
import { mountPrismBeam } from './workbenches/prismBeam.js';
import { mountChimeRack } from './workbenches/chimeRack.js';
import { mountDartboard } from './workbenches/dartboard.js';
import { mountParlorBoxes } from './workbenches/parlorBoxes.js';
import { mountCommissaryShop } from './workbenches/commissaryShop.js';

const PILLAR_MAP = new Map(CURRICULUM_PILLARS.map((p) => [p.id, p]));

const MOUNTERS = {
  balanceScale: mountBalanceScale,
  coinRegister: mountCoinRegister,
  gearPuzzle: mountGearPuzzle,
  comboSafe: mountComboSafe,
  slidingShelf: mountSlidingShelf,
  cipherWheel: mountCipherWheel,
  prismBeam: mountPrismBeam,
  chimeRack: mountChimeRack,
  dartboard: mountDartboard,
  parlorBoxes: mountParlorBoxes,
  commissaryShop: mountCommissaryShop,
};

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

export function initPuzzleInspector(hostEl, { onSolved, onClose, onInsertItem, onUseMagnifier } = {}) {
  let mode = null; // 'workbench' | 'clue'
  let activeArtifact = null;
  let activeWb = null;
  let activeProp = null;
  let activeCtx = null;
  let hintVisible = false;
  let solvedFlag = false;
  let solvedSummary = null;

  function close() {
    mode = null;
    activeArtifact = null;
    activeWb = null;
    activeProp = null;
    activeCtx = null;
    hintVisible = false;
    solvedFlag = false;
    solvedSummary = null;
    if (hostEl) {
      hostEl.textContent = '';
      hostEl.hidden = true;
    }
  }

  function makeCloseBtn() {
    const btn = el('button', {
      type: 'button',
      className: 'ui-btn ui-btn-sm',
      'aria-label': 'Step back',
      text: '✕ Back',
    });
    btn.addEventListener('click', () => {
      playSound('tap');
      stopSpeaking();
      close();
      onClose?.();
    });
    return btn;
  }

  function renderWorkbench() {
    hostEl.textContent = '';
    const s = getState();
    const pillar = PILLAR_MAP.get(activeWb.subject);
    const voiceMuted = Boolean(s.muted || s.narrationMuted);
    const inserted = new Set(activeCtx?.insertedItems || []);
    const inventory = new Set(activeCtx?.inventory || []);
    const reqs = activeWb.requiresItemIds || [];
    const missing = reqs.filter((id) => !inserted.has(id));

    const head = el('div', { className: 'inspector-head' }, [
      el('div', { style: 'display:grid;gap:4px;' }, [
        el('span', { className: 'subject-tag', text: `${pillar?.emoji || '✨'} ${pillar?.fullLabel || 'Hands-On Puzzle'}` }),
        el('div', { style: 'font-weight:900;font-size:1.14rem;', text: `${activeWb.emoji} ${activeWb.title}` }),
      ]),
      makeCloseBtn(),
    ]);

    const instr = el('p', { className: 'inspector-flavor', text: activeWb.instruction || '' });

    const readBtn = el('button', {
      type: 'button',
      className: 'ui-btn ui-btn-sm',
      disabled: voiceMuted,
      text: voiceMuted ? '🔇 Voice Off' : '🗣️ Read',
    });
    readBtn.addEventListener('click', () => {
      speakText([activeWb.title, activeWb.instruction, activeWb.ruleLabel].filter(Boolean).join('. '));
    });

    const hintBtn = el('button', {
      type: 'button',
      className: 'ui-btn ui-btn-sm',
      text: hintVisible ? '💡 Hint Shown' : '💡 Hint',
    });
    hintBtn.addEventListener('click', () => {
      playSound('tap');
      hintVisible = true;
      renderWorkbench();
    });

    const tools = el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;' }, [readBtn, hintBtn]);

    const body = el('div', { className: 'wb-body' });

    if (missing.length > 0 && !solvedFlag) {
      const slotBox = el('div', { className: 'req-slot-box' }, [
        el('div', { className: 'wb-banner', text: '🧰 Missing Part(s) Needed' }),
      ]);
      missing.forEach((itemId) => {
        const spec = activeCtx?.items?.[itemId] || { name: itemId, emoji: '🔧' };
        const hasInInv = inventory.has(itemId);
        const row = el('div', { className: `req-slot-row${hasInInv ? ' is-have' : ''}` }, [
          el('span', { text: `${spec.emoji} ${spec.name}` }),
        ]);
        if (hasInInv) {
          const insertBtn = el('button', {
            type: 'button',
            className: 'ui-btn ui-btn-sm ui-btn-gold',
            text: `Insert ${spec.emoji}`,
          });
          insertBtn.addEventListener('click', () => {
            playSound('click');
            if (activeCtx) {
              if (!activeCtx.insertedItems) activeCtx.insertedItems = [];
              activeCtx.insertedItems.push(itemId);
            }
            onInsertItem?.(activeWb.id, itemId);
            renderWorkbench();
          });
          row.appendChild(insertBtn);
        } else {
          row.appendChild(el('span', { className: 'req-missing-tag', text: 'Search the room!' }));
        }
        slotBox.appendChild(row);
      });
      body.appendChild(slotBox);
    } else if (solvedFlag) {
      const explainBox = el('div', { className: 'inspector-why', role: 'status', text: `✨ ${activeWb.why}` });
      body.appendChild(explainBox);

      const rewards = Array.isArray(solvedSummary?.rewards) ? solvedSummary.rewards : [];
      if (rewards.length > 0) {
        const list = el('div', { className: 'reward-explain-list' }, rewards.map((line) =>
          el('div', { className: 'reward-explain-item', text: line })
        ));
        body.appendChild(el('div', { className: 'discovery-howto' }, [
          el('div', { className: 'discovery-label', text: '🎁 What You Earned & How to Use It' }),
          list,
        ]));
      }

      if (solvedSummary?.nextStep) {
        body.appendChild(el('div', { className: 'discovery-next', text: solvedSummary.nextStep }));
      }

      const readoutParts = [
        activeWb.why,
        ...rewards,
        solvedSummary?.nextStep || '',
      ].filter(Boolean).join('. ');

      const readSolvedBtn = el('button', { type: 'button', className: 'ui-btn ui-btn-sm', text: '🗣️ Read Aloud' });
      readSolvedBtn.addEventListener('click', () => {
        playSound('tap');
        speakText(readoutParts);
      });

      const doneBtn = el('button', { type: 'button', className: 'ui-btn ui-btn-gold', text: '✓ Awesome! Keep Exploring →' });
      doneBtn.addEventListener('click', () => {
        stopSpeaking();
        playSound('tap');
        close();
        onClose?.();
      });

      body.appendChild(el('div', { className: 'wb-actions' }, [readSolvedBtn, doneBtn]));
    } else {
      const mountFn = MOUNTERS[activeWb.type];
      if (mountFn) {
        mountFn(body, activeWb, {
          clues: activeCtx?.clues || [],
          onBuyItem: activeCtx?.onBuyItem,
          getCoins: activeCtx?.getCoins,
          onSolved() {
            solvedFlag = true;
            const art = activeArtifact;
            const wb = activeWb;
            solvedSummary = onSolved?.(art, wb, { usedHint: hintVisible }) || null;
            renderWorkbench();
          },
        });
      }
    }

    const hintEl = hintVisible && !solvedFlag
      ? el('div', { className: 'inspector-hint', role: 'status', text: `💡 ${activeWb.hint || 'Explore the room for more clues!'}` })
      : null;

    const card = el(
      'div',
      { className: 'inspector-card', role: 'region', 'aria-label': `Workbench ${activeWb.title}` },
      [head, instr, tools, hintEl, body].filter(Boolean)
    );
    hostEl.appendChild(card);
    hostEl.hidden = false;
  }

  function renderClueView() {
    hostEl.textContent = '';
    const p = activeProp;
    const isMap = p.type === 'wallMap';
    const mapRevealed = Boolean(activeCtx?.mapRevealed);
    const hasMag = Boolean(activeCtx?.hasMagnifier);

    const head = el('div', { className: 'inspector-head' }, [
      el('div', { style: 'display:grid;gap:4px;' }, [
        el('span', { className: 'subject-tag', text: '🔎 Room Discovery' }),
        el('div', { style: 'font-weight:900;font-size:1.18rem;', text: `${p.emoji} ${p.label}` }),
      ]),
      makeCloseBtn(),
    ]);

    const body = el('div', { className: 'clue-viewer-body' });

    if (p.type === 'clock') {
      body.appendChild(el('div', { className: 'clue-big-badge', text: `🕰️ ${p.clockHour}:00` }));
      body.appendChild(el('p', { className: 'inspector-prompt', text: `The wall clock points to ${p.clockHour} o'clock!` }));
    } else if (p.type === 'chalkboard') {
      const board = el('div', { className: 'chalk-card' });
      (p.lines || []).forEach((ln, i) => {
        board.appendChild(el('div', { className: i === 0 ? 'chalk-title' : 'chalk-line', text: ln }));
      });
      body.appendChild(board);
    } else if (p.type === 'painting') {
      const plaque = el('div', { className: 'mural-card' });
      (p.wallText || []).forEach((ln, i) => {
        plaque.appendChild(el('div', { className: i === 0 ? 'mural-title' : 'mural-line', text: ln }));
      });
      body.appendChild(plaque);
    } else if (p.type === 'crate') {
      body.appendChild(el('div', { className: 'clue-big-badge', text: `Tile #${p.floorNumber}` }));
      body.appendChild(el('p', { className: 'inspector-prompt', text: `Under the ${p.label}, a painted floor tile reads ${p.floorNumber}!` }));
    } else if (isMap) {
      if (mapRevealed) {
        body.appendChild(el('div', { className: 'mural-card' }, [
          el('div', { className: 'mural-title', text: '✨ INVISIBLE INK REVEALED!' }),
          el('div', { className: 'mural-line', text: `Compass Trail: ${p.mapRoute}` }),
          p.mapDigit != null ? el('div', { className: 'mural-line', text: `Secret Digit: ${p.mapDigit}` }) : null,
        ]));
      } else {
        body.appendChild(el('p', { className: 'inspector-prompt', text: 'There is faint invisible ink on this BC Explorer Map!' }));
        if (hasMag) {
          const lensBtn = el('button', {
            type: 'button',
            className: 'ui-btn ui-btn-gold',
            text: '🔍 Hold Up Magnifying Lens',
          });
          lensBtn.addEventListener('click', () => {
            playSound('unlock');
            if (activeCtx) activeCtx.mapRevealed = true;
            onUseMagnifier?.(p);
            renderClueView();
          });
          body.appendChild(lensBtn);
        } else {
          body.appendChild(el('div', { className: 'inspector-hint', text: '💡 Find the 🔍 Magnifying Lens hidden somewhere in the room!' }));
        }
      }
    }

    if (p.clue && (!isMap || mapRevealed)) {
      body.appendChild(el('div', { className: 'inspector-why', text: `📓 Saved to Clue Journal: ${p.clue.value}` }));
    }

    const card = el(
      'div',
      { className: 'inspector-card', role: 'region', 'aria-label': `Inspect ${p.label}` },
      [head, body]
    );
    hostEl.appendChild(card);
    hostEl.hidden = false;
  }

  function openWorkbench(artifactSpec, workbenchSpec, ctx) {
    mode = 'workbench';
    activeArtifact = artifactSpec;
    activeWb = workbenchSpec;
    activeProp = null;
    activeCtx = ctx || {};
    hintVisible = false;
    solvedFlag = false;
    renderWorkbench();
  }

  function openClueView(propSpec, ctx) {
    mode = 'clue';
    activeProp = propSpec;
    activeArtifact = null;
    activeWb = null;
    activeCtx = ctx || {};
    hintVisible = false;
    solvedFlag = false;
    renderClueView();
  }

  function openNoteView(noteSpec) {
    mode = 'clue';
    activeProp = null;
    activeArtifact = null;
    activeWb = null;
    activeCtx = {};
    hostEl.textContent = '';

    const readBtn = el('button', {
      type: 'button',
      className: 'ui-btn ui-btn-sm',
      text: '🗣️ Read Aloud',
    });
    readBtn.addEventListener('click', () => {
      playSound('tap');
      speakText(`${noteSpec.title}. ${noteSpec.body}`);
    });

    const head = el('div', { className: 'inspector-head' }, [
      el('div', { style: 'display:grid;gap:4px;' }, [
        el('span', { className: 'subject-tag', text: '📓 BC EXPLORER FIELD NOTE' }),
        el('div', { style: 'font-weight:900;font-size:1.18rem;font-family:var(--font-serif);', text: noteSpec.title }),
      ]),
      makeCloseBtn(),
    ]);

    const body = el('div', { className: 'clue-viewer-body' }, [
      el('div', { className: 'mural-card' }, [
        el('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;' }, [
          el('div', { className: 'mural-title', text: `— ${noteSpec.author || 'BC Explorer Lodge'}` }),
          readBtn,
        ]),
        el('p', { className: 'story-body', style: 'margin:0;text-align:left;', text: noteSpec.body }),
      ]),
      el('div', { className: 'inspector-why', text: '📓 Saved forever in your BC Field Notes!' }),
    ]);

    hostEl.appendChild(el('div', { className: 'inspector-card', role: 'region', 'aria-label': noteSpec.title }, [head, body]));
    hostEl.hidden = false;
  }

  function openDiscoveryView(spec = {}) {
    mode = 'discovery';
    activeProp = null;
    activeArtifact = null;
    activeWb = null;
    activeCtx = {};
    solvedFlag = false;
    solvedSummary = null;
    hostEl.textContent = '';

    const readText = [spec.title, spec.story, spec.whatItDoes, spec.nextStep].filter(Boolean).join('. ');
    const readBtn = el('button', { type: 'button', className: 'ui-btn ui-btn-sm', text: '🗣️ Read Aloud' });
    readBtn.addEventListener('click', () => {
      playSound('tap');
      speakText(readText);
    });

    const closeBtn = el('button', { type: 'button', className: 'ui-btn ui-btn-sm', 'aria-label': 'Close discovery card', text: '✕' });
    closeBtn.addEventListener('click', () => {
      stopSpeaking();
      playSound('tap');
      close();
      onClose?.();
    });

    const head = el('div', { className: 'inspector-head' }, [
      el('div', { style: 'display:grid;gap:4px;' }, [
        el('span', { className: 'subject-tag', text: spec.tag || '✨ DISCOVERY!' }),
        el('div', { style: 'font-weight:900;font-size:1.18rem;font-family:var(--font-serif);', text: `${spec.emoji || '✨'} ${spec.title || 'You Found Something!'}` }),
      ]),
      closeBtn,
    ]);

    const body = el('div', { className: 'wb-body' }, [
      spec.story ? el('div', { className: 'discovery-story', text: spec.story }) : null,
      spec.whatItDoes ? el('div', { className: 'discovery-howto' }, [
        el('div', { className: 'discovery-label', text: '💡 What It Does & How to Use It' }),
        el('div', { text: spec.whatItDoes }),
      ]) : null,
      spec.nextStep ? el('div', { className: 'discovery-next', text: spec.nextStep }) : null,
    ].filter(Boolean));

    const actions = [readBtn];
    if (spec.actionLabel && typeof spec.onAction === 'function') {
      const actBtn = el('button', { type: 'button', className: 'ui-btn ui-btn-primary', text: spec.actionLabel });
      actBtn.addEventListener('click', () => {
        stopSpeaking();
        playSound('tap');
        close();
        spec.onAction();
      });
      actions.push(actBtn);
    }
    const okBtn = el('button', { type: 'button', className: 'ui-btn ui-btn-gold', text: spec.closeLabel || '✓ Got It!' });
    okBtn.addEventListener('click', () => {
      stopSpeaking();
      playSound('tap');
      close();
      onClose?.();
    });
    actions.push(okBtn);

    hostEl.appendChild(el('div', { className: 'inspector-card', role: 'region', 'aria-label': spec.title || 'Discovery' }, [
      head,
      body,
      el('div', { className: 'wb-actions' }, actions),
    ]));
    hostEl.hidden = false;
  }

  return {
    openWorkbench,
    openClueView,
    openNoteView,
    openDiscoveryView,
    close,
    isOpen: () => Boolean(mode),
  };
}
