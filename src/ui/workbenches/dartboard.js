/* =====================================================================
   Iconic Blue Prince Workbench: Colored Math Dartboard (Billiard Room)
   Read colored rings from the bullseye outward:
     Blue = ADD (+), Gold = SUBTRACT (−), Rose = MULTIPLY (×)
   Solve 2 quick rounds to pop open the hidden brass key niche (+2 Keys)!
   ===================================================================== */

import { playSound } from '../../audio/sound.js';

const RING_HEX = {
  blue: '#2563eb',
  gold: '#d97706',
  rose: '#db2777',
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

export function mountDartboard(host, wb, { onSolved }) {
  let roundIdx = 0;
  let solved = false;
  let statusMsg = 'Start at 0 in the center and work outward!';

  function render() {
    host.textContent = '';
    const round = wb.rounds[roundIdx] || wb.rounds[0];

    const legend = el('div', { className: 'dart-legend' }, [
      el('span', { className: 'dart-leg-chip is-blue', text: 'BLUE = +' }),
      el('span', { className: 'dart-leg-chip is-gold', text: 'GOLD = −' }),
      el('span', { className: 'dart-leg-chip is-rose', text: 'ROSE = ×' }),
    ]);

    // Concentric SVG dartboard visualizing the active 3 rings!
    const svgWrap = el('div', { className: 'wb-stage dart-stage' });
    const s = round.steps;
    svgWrap.innerHTML = `
      <svg viewBox="0 0 220 220" class="dartboard-svg" role="img" aria-label="Math Dartboard round ${roundIdx + 1}">
        <circle cx="110" cy="110" r="102" fill="#0f2752" stroke="#d4a24c" stroke-width="6"/>
        <circle cx="110" cy="110" r="82" fill="${RING_HEX[s[2]?.color] || '#d97706'}" stroke="#f6eedc" stroke-width="2.5"/>
        <text x="110" y="47" text-anchor="middle" fill="#ffffff" font-size="18" font-weight="900">${s[2]?.op || ''}${s[2]?.val ?? ''}</text>
        <circle cx="110" cy="110" r="56" fill="${RING_HEX[s[1]?.color] || '#2563eb'}" stroke="#f6eedc" stroke-width="2.5"/>
        <text x="110" y="75" text-anchor="middle" fill="#ffffff" font-size="18" font-weight="900">${s[1]?.op || ''}${s[1]?.val ?? ''}</text>
        <circle cx="110" cy="110" r="30" fill="${RING_HEX[s[0]?.color] || '#2563eb'}" stroke="#fde047" stroke-width="3"/>
        <text x="110" y="116" text-anchor="middle" fill="#ffffff" font-size="18" font-weight="900">${s[0]?.val ?? 0}</text>
      </svg>
    `;

    const header = el('div', {
      className: 'wb-banner',
      text: `ROUND ${roundIdx + 1} / ${wb.rounds.length}  ·  ${s.map((x) => x.label).join('  →  ')}`,
    });

    const numGrid = el('div', { className: 'dart-num-grid', 'aria-label': 'Throw dart at number' });
    const maxNum = Math.max(20, round.answer + 2);
    const startNum = Math.max(1, Math.min(maxNum - 19, round.answer - 9));
    for (let n = startNum; n < startNum + 20; n++) {
      const btn = el('button', {
        type: 'button',
        className: 'dart-num-btn',
        text: String(n),
      });
      btn.addEventListener('click', () => {
        if (solved) return;
        if (n === round.answer) {
          playSound('clink');
          if (roundIdx + 1 >= wb.rounds.length) {
            solved = true;
            playSound('unlock');
            statusMsg = '🎯 Bullseye! Hidden key niche opened (+2 Keys)!';
            render();
            onSolved?.();
          } else {
            roundIdx += 1;
            statusMsg = `✅ Nice shot (${n})! Now clear Round ${roundIdx + 1}!`;
            render();
          }
        } else {
          playSound('retry');
          statusMsg = n < round.answer
            ? `Too low (${n}) — recalculate from the center outward!`
            : `Too high (${n}) — recalculate from the center outward!`;
          svgWrap.classList.remove('wb-wiggle');
          void svgWrap.offsetWidth;
          svgWrap.classList.add('wb-wiggle');
          statusEl.textContent = statusMsg;
        }
      });
      numGrid.appendChild(btn);
    }

    const statusEl = el('div', {
      className: `wb-status${solved ? ' is-good' : ''}`,
      text: statusMsg,
    });

    host.append(header, legend, svgWrap, statusEl, numGrid);
  }

  render();
}
