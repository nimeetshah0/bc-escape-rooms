/* =====================================================================
   Hands-On Workbench 1: Tilting Brass Balance Scale (Math)
   Tap (or click) brass weights to move them between the tray and the
   right pan. Live SVG beam tilts smoothly toward the heavier side!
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

export function mountBalanceScale(host, wb, { onSolved }) {
  const onPan = new Set();
  let solved = false;

  function render() {
    host.textContent = '';
    let panWeight = 0;
    onPan.forEach((idx) => { panWeight += wb.weights[idx]; });
    const diff = panWeight - wb.targetG;
    // Tilt left down when diff < 0, right down when diff > 0, level when 0
    const tiltDeg = Math.max(-16, Math.min(16, diff * 0.55));
    const balanced = diff === 0;

    const eqBadge = el('div', { className: 'wb-banner', text: `📋 ${wb.equation}` });

    const svgWrap = el('div', { className: 'wb-stage scale-stage' });
    svgWrap.innerHTML = `
      <svg viewBox="0 0 320 175" class="scale-svg" role="img" aria-label="Balance scale showing ${panWeight} grams on right pan vs target frosting">
        <rect x="148" y="62" width="24" height="96" rx="8" fill="#b45309" />
        <rect x="96" y="150" width="128" height="18" rx="9" fill="#78350f" />
        <g transform="translate(160,64) rotate(${tiltDeg.toFixed(1)})" style="transition: transform 0.28s cubic-bezier(0.22, 1.35, 0.36, 1);">
          <rect x="-118" y="-6" width="236" height="12" rx="6" fill="#d97706" stroke="#78350f" stroke-width="2" />
          <line x1="-102" y1="6" x2="-102" y2="54" stroke="#92400e" stroke-width="3" />
          <line x1="102" y1="6" x2="102" y2="54" stroke="#92400e" stroke-width="3" />
          <path d="M-136 54 Q-102 80 -68 54 Z" fill="#fef3c7" stroke="#b45309" stroke-width="3" />
          <text x="-102" y="45" text-anchor="middle" font-size="22" font-weight="900">🧁</text>
          <text x="-102" y="70" text-anchor="middle" font-size="11" font-weight="800" fill="#78350f">TARGET</text>
          <path d="M68 54 Q102 80 136 54 Z" fill="${balanced ? '#d1fae5' : '#fef3c7'}" stroke="${balanced ? '#059669' : '#b45309'}" stroke-width="3" />
          <text x="102" y="46" text-anchor="middle" font-size="16" font-weight="900" fill="${balanced ? '#065f46' : '#1e293b'}">${panWeight}g</text>
        </g>
        <circle cx="160" cy="64" r="10" fill="#fde047" stroke="#78350f" stroke-width="3" />
      </svg>
    `;

    const statusText = balanced
      ? '✨ Perfectly balanced!'
      : diff < 0
        ? `Right pan is too light (${panWeight}g) — add ${Math.abs(diff) > 10 ? 'more' : 'a bit more'}!`
        : `Right pan is too heavy (${panWeight}g) — take a weight off!`;

    const statusEl = el('div', {
      className: `wb-status${balanced ? ' is-good' : ''}`,
      text: statusText,
    });

    const tray = el('div', { className: 'wb-chip-grid', 'aria-label': 'Brass weights tray' });
    wb.weights.forEach((w, idx) => {
      const placed = onPan.has(idx);
      const btn = el('button', {
        type: 'button',
        className: `weight-chip${placed ? ' is-placed' : ''}`,
        'aria-pressed': String(placed),
        text: `${placed ? '✓ ' : ''}${w}g`,
      });
      btn.addEventListener('click', () => {
        if (solved) return;
        playSound('clink');
        if (placed) onPan.delete(idx);
        else onPan.add(idx);
        render();
      });
      tray.appendChild(btn);
    });

    const clearBtn = el('button', { type: 'button', className: 'ui-btn ui-btn-sm', text: '↺ Empty Pan' });
    clearBtn.addEventListener('click', () => {
      if (solved) return;
      playSound('tap');
      onPan.clear();
      render();
    });

    const checkBtn = el('button', {
      type: 'button',
      className: `ui-btn ${balanced ? 'ui-btn-gold' : 'ui-btn-primary'}`,
      disabled: solved,
      text: '🔒 Lock Balanced Scale',
    });
    checkBtn.addEventListener('click', () => {
      if (solved) return;
      if (balanced) {
        solved = true;
        playSound('unlock');
        render();
        onSolved?.();
      } else {
        playSound('retry');
        statusEl.textContent = diff < 0 ? `Not yet — too light! (${panWeight}g)` : `Not yet — too heavy! (${panWeight}g)`;
        svgWrap.classList.remove('wb-wiggle');
        void svgWrap.offsetWidth;
        svgWrap.classList.add('wb-wiggle');
      }
    });

    const actions = el('div', { className: 'wb-actions' }, [clearBtn, checkBtn]);
    host.append(eqBadge, svgWrap, statusEl, tray, actions);
  }

  render();
}
