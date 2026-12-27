/* =====================================================================
   Hands-On Workbench 3: Clockwork Skip-Count Gear Box (ADST)
   Place 4 numbered brass gears onto pegs 1 → 4 in skip-count order,
   then spin the crank to watch all 4 SVG gears mesh and turn!
   ===================================================================== */

import { playSound } from '../../audio/sound.js';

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

export function mountGearPuzzle(host, wb, { onSolved }) {
  const placed = [null, null, null, null];
  let selectedGearIdx = null;
  let spinning = false;
  let solved = false;

  function isGearPlaced(gVal) {
    return placed.includes(gVal);
  }

  function render() {
    host.textContent = '';
    const rule = el('div', { className: 'wb-banner', text: `⚙️ ${wb.ruleLabel}` });

    const pegRow = el('div', { className: 'gear-peg-row', 'aria-label': 'Gear pegs 1 to 4' });
    wb.pegs.forEach((p, idx) => {
      const val = placed[idx];
      const pegBtn = el('button', {
        type: 'button',
        className: `gear-peg${val != null ? ' has-gear' : ''}${spinning ? ' is-spinning' : ''}`,
        'aria-label': `Peg ${idx + 1}${val != null ? ` with gear ${val}` : ' empty'}`,
      }, [
        el('span', { className: 'peg-num', text: `Peg ${idx + 1}` }),
        el('span', { className: 'peg-val', text: val != null ? `⚙️ ${val}` : '+' }),
      ]);
      pegBtn.addEventListener('click', () => {
        if (solved) return;
        playSound('click');
        if (selectedGearIdx != null) {
          const gVal = wb.gears[selectedGearIdx].value;
          const prev = placed.indexOf(gVal);
          if (prev !== -1) placed[prev] = null;
          placed[idx] = gVal;
          selectedGearIdx = null;
        } else if (val != null) {
          placed[idx] = null;
        }
        render();
      });
      pegRow.appendChild(pegBtn);
    });

    const tray = el('div', { className: 'wb-chip-grid', 'aria-label': 'Available brass gears' });
    wb.gears.forEach((g, idx) => {
      const used = isGearPlaced(g.value);
      const isSel = selectedGearIdx === idx;
      const btn = el('button', {
        type: 'button',
        className: `gear-chip${used ? ' is-used' : ''}${isSel ? ' is-selected' : ''}`,
        text: `⚙️ ${g.value}`,
      });
      btn.addEventListener('click', () => {
        if (solved) return;
        playSound('tap');
        // Quick tap auto-places into first empty peg if nothing else selected!
        const emptyIdx = placed.indexOf(null);
        if (!used && emptyIdx !== -1 && selectedGearIdx === null) {
          placed[emptyIdx] = g.value;
        } else {
          selectedGearIdx = isSel ? null : idx;
        }
        render();
      });
      tray.appendChild(btn);
    });

    const allFilled = placed.every((v) => v != null);
    const allMatch = placed.every((v, i) => v === wb.targetOrder[i]);

    const status = el('div', {
      className: `wb-status${spinning ? ' is-good' : ''}`,
      text: spinning
        ? '✨ Clunk-whirr! All gears mesh smoothly!'
        : allFilled
          ? 'All 4 pegs filled — turn the crank to test!'
          : 'Tap gears to place them onto pegs 1 → 4 in order.',
    });

    const resetBtn = el('button', { type: 'button', className: 'ui-btn ui-btn-sm', text: '↺ Clear Pegs' });
    resetBtn.addEventListener('click', () => {
      if (solved) return;
      playSound('tap');
      placed.fill(null);
      selectedGearIdx = null;
      render();
    });

    const crankBtn = el('button', {
      type: 'button',
      className: `ui-btn ${allFilled ? 'ui-btn-gold' : 'ui-btn-primary'}`,
      disabled: solved || !allFilled,
      text: '🔄 Turn Hand Crank',
    });
    crankBtn.addEventListener('click', () => {
      if (solved || !allFilled) return;
      if (allMatch) {
        spinning = true;
        solved = true;
        playSound('unlock');
        render();
        onSolved?.();
      } else {
        playSound('retry');
        pegRow.classList.remove('wb-wiggle');
        void pegRow.offsetWidth;
        pegRow.classList.add('wb-wiggle');
        status.textContent = `Jammed! Check the skip-count order (+${wb.step}s starting at ${wb.start}).`;
      }
    });

    host.append(rule, pegRow, tray, status, el('div', { className: 'wb-actions' }, [resetBtn, crankBtn]));
  }

  render();
}
