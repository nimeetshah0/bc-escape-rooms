/* =====================================================================
   Hands-On Workbench 4: 3-Dial Brass Combination Safe / Chest Lock
   Spin 3 knurled tumblers (▲/▼) using clues discovered in the 3D room,
   then twist the brass handle to pop the lock open!
   ===================================================================== */

import { playSound } from '../../audio/sound.js';
import { evaluateSafeDials } from '../../data/puzzleGenerator.js';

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

export function mountComboSafe(host, wb, { onSolved, clues = [] }) {
  const values = [0, 0, 0];
  let solved = false;

  function render() {
    host.textContent = '';

    const dialRow = el('div', { className: 'dial-row', 'aria-label': 'Combination dials' });
    (wb.dialLabels || ['Dial 1', 'Dial 2', 'Dial 3']).forEach((lbl, idx) => {
      const up = el('button', { type: 'button', className: 'dial-step', 'aria-label': `Increase ${lbl}`, text: '▲' });
      const down = el('button', { type: 'button', className: 'dial-step', 'aria-label': `Decrease ${lbl}`, text: '▼' });
      const drum = el('div', { className: 'dial-drum', text: String(values[idx]) });

      up.addEventListener('click', () => {
        if (solved) return;
        playSound('click');
        values[idx] = (values[idx] + 1) % 10;
        render();
      });
      down.addEventListener('click', () => {
        if (solved) return;
        playSound('click');
        values[idx] = (values[idx] + 9) % 10;
        render();
      });

      dialRow.appendChild(el('div', { className: 'dial-col' }, [
        el('span', { className: 'dial-lbl', text: lbl }),
        up,
        drum,
        down,
      ]));
    });

    const clueStrip = el('div', { className: 'clue-mini-list' });
    if (clues.length === 0) {
      clueStrip.appendChild(el('span', { className: 'dish-empty', text: '💡 Explore the Clock, Painting, and Crate/Map in the room for digits!' }));
    } else {
      clues.forEach((c) => {
        clueStrip.appendChild(el('div', { className: 'clue-mini-pill', text: `${c.emoji} ${c.label}: ${c.value}` }));
      });
    }

    const openBtn = el('button', {
      type: 'button',
      className: 'ui-btn ui-btn-gold',
      disabled: solved,
      text: '🔓 Twist Brass Handle',
    });
    const statusEl = el('div', {
      className: 'wb-status',
      text: 'Spin each dial to match the 3 clues from the room.',
    });

    openBtn.addEventListener('click', () => {
      if (solved) return;
      if (evaluateSafeDials(wb, values)) {
        solved = true;
        playSound('unlock');
        statusEl.className = 'wb-status is-good';
        statusEl.textContent = `✨ Click! ${wb.why}`;
        onSolved?.();
      } else {
        playSound('retry');
        statusEl.textContent = 'Locked tight — double-check your Clue Journal!';
        dialRow.classList.remove('wb-wiggle');
        void dialRow.offsetWidth;
        dialRow.classList.add('wb-wiggle');
      }
    });

    host.append(dialRow, clueStrip, statusEl, el('div', { className: 'wb-actions' }, [openBtn]));
  }

  render();
}
