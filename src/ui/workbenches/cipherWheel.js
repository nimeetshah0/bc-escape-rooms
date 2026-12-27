/* =====================================================================
   Hands-On Workbench 6: Concentric Brass Cipher Wheel (ELA / BC Compass)
   Spin 3 engraved rings until the target word or 3-step BC Compass
   route lines up with the golden arrow!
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

export function mountCipherWheel(host, wb, { onSolved }) {
  const indices = wb.rings.map((r) => r.startIndex ?? 0);
  let solved = false;

  function aligned() {
    return wb.rings.every((r, i) => indices[i] === r.targetIndex);
  }

  function render() {
    host.textContent = '';
    const rule = el('div', { className: 'wb-banner', text: `${wb.emoji} ${wb.ruleLabel}` });

    const readout = el('div', {
      className: 'cipher-preview',
      text: wb.rings.map((r, i) => r.options[indices[i]]).join(wb.mode === 'compass' ? ' → ' : ' · '),
    });

    const ringRows = el('div', { className: 'cipher-rings' });
    wb.rings.forEach((r, idx) => {
      const prevBtn = el('button', { type: 'button', className: 'dial-step', 'aria-label': `Turn ${r.label} left`, text: '◀' });
      const nextBtn = el('button', { type: 'button', className: 'dial-step', 'aria-label': `Turn ${r.label} right`, text: '▶' });
      const slot = el('div', { className: 'cipher-slot', text: r.options[indices[idx]] });

      prevBtn.addEventListener('click', () => {
        if (solved) return;
        playSound('click');
        indices[idx] = (indices[idx] + r.options.length - 1) % r.options.length;
        render();
      });
      nextBtn.addEventListener('click', () => {
        if (solved) return;
        playSound('click');
        indices[idx] = (indices[idx] + 1) % r.options.length;
        render();
      });

      ringRows.appendChild(el('div', { className: 'cipher-ring-row' }, [
        el('span', { className: 'cipher-lbl', text: r.label }),
        prevBtn,
        slot,
        nextBtn,
      ]));
    });

    const status = el('div', {
      className: 'wb-status',
      text: wb.mode === 'compass'
        ? 'Spin each compass ring to match Step 1, Step 2, and Step 3.'
        : 'Spin each brass ring to spell the secret word.',
    });

    const checkBtn = el('button', {
      type: 'button',
      className: `ui-btn ${aligned() ? 'ui-btn-gold' : 'ui-btn-primary'}`,
      disabled: solved,
      text: '🔓 Align Seal',
    });
    checkBtn.addEventListener('click', () => {
      if (solved) return;
      if (aligned()) {
        solved = true;
        playSound('unlock');
        render();
        onSolved?.();
      } else {
        playSound('retry');
        status.textContent = 'Almost! Read the clue above and try spinning the rings again!';
        ringRows.classList.remove('wb-wiggle');
        void ringRows.offsetWidth;
        ringRows.classList.add('wb-wiggle');
      }
    });

    if (wb.mode === 'compass') {
      const clueBox = el('div', { className: 'cipher-clue-box', text: `🗺️ ${wb.clueSummary || ''}` });
      const compassBar = el('div', { className: 'cipher-compass-bar', text: '⬆️ North  ·  ➡️ East  ·  ⬇️ South  ·  ⬅️ West' });
      host.append(rule, clueBox, compassBar, readout, ringRows, status, el('div', { className: 'wb-actions' }, [checkBtn]));
    } else {
      host.append(rule, readout, ringRows, status, el('div', { className: 'wb-actions' }, [checkBtn]));
    }
  }

  render();
}
