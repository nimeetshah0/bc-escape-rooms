/* =====================================================================
   Mystery Manor Escape — Grown-Ups Corner (BC Curriculum Audit)
   ===================================================================== */

import { CURRICULUM_PILLARS, CURRICULUM_TOPICS } from '../data/curriculum.js';
import { ESCAPE_ROOMS } from '../data/rooms.js';
import { getState, setOption, getCurriculumSummary, resetAll } from '../state/gameState.js';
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

export function initParentCorner(dialogEl, confirmDialogEl, { onChange } = {}) {
  const bodyEl = dialogEl?.querySelector('#parent-dialog-body');
  const confirmBodyEl = confirmDialogEl?.querySelector('#confirm-reset-dialog-body');

  function openConfirmReset() {
    if (!confirmDialogEl || !confirmBodyEl) return;
    confirmBodyEl.textContent = '';
    const cancelBtn = el('button', { type: 'button', className: 'ui-btn ui-btn-sm', text: 'Keep Progress' });
    cancelBtn.addEventListener('click', () => confirmDialogEl.close());
    const okBtn = el('button', { type: 'button', className: 'ui-btn ui-btn-sm ui-btn-danger', text: 'Reset All' });
    okBtn.addEventListener('click', () => {
      resetAll();
      confirmDialogEl.close();
      render();
      onChange?.();
    });
    confirmBodyEl.appendChild(el('div', { style: 'display:grid;gap:12px;' }, [
      el('h2', { id: 'confirm-reset-dialog-title', style: 'margin:0;', text: 'Reset Escape Room Progress?' }),
      el('p', { style: 'margin:0;color:var(--ink-muted);font-weight:700;', text: 'This clears solved clues, room trophies, best times, and mastered BC topics.' }),
      el('div', { style: 'display:flex;gap:8px;justify-content:flex-end;' }, [cancelBtn, okBtn]),
    ]));
    confirmDialogEl.showModal();
  }

  function render() {
    if (!bodyEl) return;
    bodyEl.textContent = '';
    const s = getState();
    const summary = getCurriculumSummary(CURRICULUM_TOPICS);

    const closeBtn = el('button', { type: 'button', className: 'ui-btn ui-btn-sm', text: '✕ Close' });
    closeBtn.addEventListener('click', () => dialogEl.close());

    const g2Btn = el('button', {
      type: 'button',
      className: `ui-btn ui-btn-sm${s.gradeMode === 2 ? ' ui-btn-primary' : ''}`,
      text: 'Grade 2',
    });
    g2Btn.addEventListener('click', () => {
      playSound('tap');
      setOption('gradeMode', 2);
      render();
      onChange?.();
    });
    const g3Btn = el('button', {
      type: 'button',
      className: `ui-btn ui-btn-sm${s.gradeMode === 3 ? ' ui-btn-primary' : ''}`,
      text: 'Grade 3',
    });
    g3Btn.addEventListener('click', () => {
      playSound('tap');
      setOption('gradeMode', 3);
      render();
      onChange?.();
    });

    const pillarCards = CURRICULUM_PILLARS.map((p) => {
      const b = summary.bySubject[p.id] || { total: 0, mastered: 0, solved: 0 };
      return el('div', { className: 'pillar-card' }, [
        el('div', { text: `${p.emoji} ${p.label}` }),
        el('div', { style: 'font-size:0.78rem;color:var(--ink-muted);margin-top:4px;', text: `${s.stats[p.id] || 0} clues · ${b.mastered}/${b.total} mastered` }),
      ]);
    });

    const lodgeRecords = el('div', { className: 'pillar-grid' }, [
      el('div', { className: 'pillar-card' }, [
        el('div', { text: '🌅 Current Day' }),
        el('div', { style: 'font-size:0.78rem;color:var(--ink-muted);margin-top:4px;', text: `Day ${s.dayNumber || 1}` }),
      ]),
      el('div', { className: 'pillar-card' }, [
        el('div', { text: '🌌 Room 46 Discoveries' }),
        el('div', { style: 'font-size:0.78rem;color:var(--ink-muted);margin-top:4px;', text: `${s.room46Wins || 0} times` }),
      ]),
      el('div', { className: 'pillar-card' }, [
        el('div', { text: '📓 BC Field Notes' }),
        el('div', { style: 'font-size:0.78rem;color:var(--ink-muted);margin-top:4px;', text: `${(s.permanentNotes || []).length} saved` }),
      ]),
      el('div', { className: 'pillar-card' }, [
        el('div', { text: '✨ BC Puzzles Solved' }),
        el('div', { style: 'font-size:0.78rem;color:var(--ink-muted);margin-top:4px;', text: `${s.totalSolved || 0} total` }),
      ]),
    ]);

    const resetBtn = el('button', { type: 'button', className: 'ui-btn ui-btn-sm ui-btn-danger', text: 'Reset Progress' });
    resetBtn.addEventListener('click', openConfirmReset);

    bodyEl.appendChild(el('div', { style: 'display:grid;gap:14px;' }, [
      el('div', { className: 'hub-head' }, [
        el('h2', { id: 'parent-dialog-title', style: 'margin:0;', text: '☕ Grown-Ups Corner' }),
        closeBtn,
      ]),
      el('div', { style: 'display:flex;gap:8px;align-items:center;flex-wrap:wrap;' }, [
        el('span', { style: 'font-weight:800;', text: 'Curriculum Level:' }),
        g2Btn,
        g3Btn,
      ]),
      el('div', { style: 'font-weight:900;font-size:0.9rem;', text: `BC Curriculum Progress (${summary.masteredTopics}/${summary.totalTopics} units mastered · 3+ clues each)` }),
      el('div', { className: 'pillar-grid' }, pillarCards),
      el('div', { style: 'font-weight:900;font-size:0.9rem;', text: 'BC Explorer Lodge Records' }),
      lodgeRecords,
      el('div', { style: 'display:flex;justify-content:flex-end;' }, [resetBtn]),
    ]));
  }

  function open() {
    render();
    if (dialogEl && !dialogEl.open) dialogEl.showModal();
  }

  return { open, render };
}
