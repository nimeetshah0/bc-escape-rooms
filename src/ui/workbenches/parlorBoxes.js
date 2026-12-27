/* =====================================================================
   Iconic Blue Prince Workbench: Three-Box Parlor Logic Puzzle
   Rule: Exactly ONE box holds +2 Gems. At least ONE lid tells the truth,
   and at least ONE lid tells a lie!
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

export function mountParlorBoxes(host, wb, { onSolved }) {
  let pickedWrong = new Set();
  let solved = false;
  let statusMsg = 'Read all three lids carefully before turning a brass key!';

  function render() {
    host.textContent = '';

    const rule = el('div', {
      className: 'wb-banner',
      text: 'RULE: 1+ box tells the TRUTH · 1+ box LIES · 1 box holds 💎 +2 Gems',
    });

    const row = el('div', { className: 'parlor-boxes-row' });
    (wb.boxes || []).forEach((b) => {
      const isWrong = pickedWrong.has(b.id);
      const isWinner = solved && b.id === wb.answerBoxId;
      const card = el('button', {
        type: 'button',
        className: `parlor-box-card box-${b.id}${isWrong ? ' is-wrong' : ''}${isWinner ? ' is-right' : ''}`,
        disabled: solved,
      }, [
        el('div', { className: 'parlor-box-head', text: isWinner ? `💎 ${b.label}` : isWrong ? `Empty · ${b.label}` : `🎁 ${b.label}` }),
        el('p', { className: 'parlor-box-quote', text: `“${b.statement}”` }),
        el('span', { className: 'parlor-box-cta', text: isWinner ? 'UNLOCKED!' : isWrong ? 'TRY ANOTHER' : 'OPEN BOX →' }),
      ]);

      card.addEventListener('click', () => {
        if (solved) return;
        if (b.id === wb.answerBoxId) {
          solved = true;
          playSound('unlock');
          statusMsg = `✨ ${wb.why}`;
          render();
          onSolved?.();
        } else {
          pickedWrong.add(b.id);
          playSound('retry');
          statusMsg = `The ${b.label} was empty! Check which box makes both rules true.`;
          render();
          row.classList.remove('wb-wiggle');
          void row.offsetWidth;
          row.classList.add('wb-wiggle');
        }
      });
      row.appendChild(card);
    });

    const status = el('div', {
      className: `wb-status${solved ? ' is-good' : ''}`,
      text: statusMsg,
    });

    host.append(rule, row, status);
  }

  render();
}
