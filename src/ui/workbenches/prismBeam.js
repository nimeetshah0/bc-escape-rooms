/* =====================================================================
   Hands-On Workbench 7: Sunbeam Prism & Color Mixing Table (Science)
   Live SVG ray-tracing grid (5×4): tap mirrors to rotate them ('/' vs '\')
   and tap color filter slots to cycle Red / Yellow / Blue so the sunbeam
   bounces into the crystal sensor at the exact target secondary color!
   ===================================================================== */

import { playSound } from '../../audio/sound.js';
import { tracePrismBeam } from '../../data/puzzleGenerator.js';

const BEAM_HEX = {
  white: '#fef9c3',
  red: '#ef4444',
  yellow: '#facc15',
  blue: '#3b82f6',
  orange: '#f97316',
  green: '#10b981',
  purple: '#a855f7',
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

export function mountPrismBeam(host, wb, { onSolved }) {
  const mirrorAngles = {};
  (wb.mirrors || []).forEach((m) => { mirrorAngles[m.id] = m.initialAngle ?? 0; });
  const slotColors = {};
  (wb.filterSlots || []).forEach((f) => { slotColors[f.id] = null; });
  const colorCycle = [null, 'red', 'yellow', 'blue'];
  let solved = false;

  function render() {
    host.textContent = '';
    const placedFilters = (wb.filterSlots || []).map((f) => ({
      x: f.x,
      y: f.y,
      color: slotColors[f.id],
    }));
    const trace = tracePrismBeam(wb, mirrorAngles, placedFilters);

    const banner = el('div', {
      className: 'wb-banner',
      text: `Target Sensor: ${wb.targetEmoji} ${wb.targetLabel} Beam`,
    });

    // Build 5×4 interactive grid with SVG beam overlay
    const cell = 56;
    const cols = wb.cols || 5;
    const rows = wb.rows || 4;
    const svgW = cols * cell;
    const svgH = rows * cell;

    const beamSvgLines = trace.pathSegments.map((s) => {
      const hex = BEAM_HEX[s.color] || '#fef9c3';
      return `<line x1="${s.x1 * cell + cell / 2}" y1="${s.y1 * cell + cell / 2}" x2="${s.x2 * cell + cell / 2}" y2="${s.y2 * cell + cell / 2}" stroke="${hex}" stroke-width="9" stroke-linecap="round" opacity="0.92" />`;
    }).join('');

    const board = el('div', { className: 'prism-board', style: `width:${svgW}px;height:${svgH}px;` });
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 ${svgW} ${svgH}`);
    svg.setAttribute('class', 'prism-svg');
    svg.innerHTML = beamSvgLines;
    board.appendChild(svg);

    // Sun emitter icon
    const sunEl = el('div', {
      className: 'prism-cell-obj is-sun',
      style: `left:${wb.start.x * cell}px;top:${wb.start.y * cell}px;width:${cell}px;height:${cell}px;`,
      text: '☀️',
    });
    board.appendChild(sunEl);

    // Target crystal sensor icon
    const sensEl = el('div', {
      className: `prism-cell-obj is-sensor${trace.matchedTarget ? ' is-lit' : ''}`,
      style: `left:${wb.sensor.x * cell}px;top:${wb.sensor.y * cell}px;width:${cell}px;height:${cell}px;border-color:${BEAM_HEX[wb.targetColor]};`,
      text: trace.matchedTarget ? '✨' : '🔮',
    });
    board.appendChild(sensEl);

    // Clickable Mirrors
    (wb.mirrors || []).forEach((m) => {
      const ang = mirrorAngles[m.id] & 1;
      const btn = el('button', {
        type: 'button',
        className: 'prism-ctrl-btn is-mirror',
        style: `left:${m.x * cell + 5}px;top:${m.y * cell + 5}px;width:${cell - 10}px;height:${cell - 10}px;`,
        title: 'Tap to rotate mirror',
        'aria-label': `Mirror ${m.id} tilted ${ang === 0 ? 'forward slash' : 'backslash'}`,
        text: ang === 0 ? '╱' : '╲',
      });
      btn.addEventListener('click', () => {
        if (solved) return;
        playSound('click');
        mirrorAngles[m.id] = (mirrorAngles[m.id] + 1) & 1;
        render();
      });
      board.appendChild(btn);
    });

    // Clickable Color Filter Slots
    (wb.filterSlots || []).forEach((f) => {
      const c = slotColors[f.id];
      const bg = c ? BEAM_HEX[c] : 'rgba(255,255,255,0.28)';
      const btn = el('button', {
        type: 'button',
        className: 'prism-ctrl-btn is-filter',
        style: `left:${f.x * cell + 8}px;top:${f.y * cell + 8}px;width:${cell - 16}px;height:${cell - 16}px;background:${bg};`,
        title: 'Tap to swap glass color filter',
        'aria-label': `Color filter slot ${f.id}: ${c || 'empty'}`,
        text: c ? c[0].toUpperCase() : '+',
      });
      btn.addEventListener('click', () => {
        if (solved) return;
        playSound('clink');
        const idx = colorCycle.indexOf(c);
        slotColors[f.id] = colorCycle[(idx + 1) % colorCycle.length];
        render();
      });
      board.appendChild(btn);
    });

    const stageWrap = el('div', { className: 'wb-stage' }, [board]);

    const statusText = trace.matchedTarget
      ? `✨ ${wb.targetEmoji} ${wb.targetLabel} sunbeam locked on sensor!`
      : trace.hitSensor
        ? `Beam hit sensor, but it is ${trace.finalColor} — need ${wb.targetLabel}!`
        : 'Tap the white mirrors (╱/╲) to bounce the sunbeam to 🔮, and tap + slots to add Red/Yellow/Blue filters!';

    const status = el('div', {
      className: `wb-status${trace.matchedTarget ? ' is-good' : ''}`,
      text: statusText,
    });

    const lockBtn = el('button', {
      type: 'button',
      className: `ui-btn ${trace.matchedTarget ? 'ui-btn-gold' : 'ui-btn-primary'}`,
      disabled: solved,
      text: '✨ Activate Crystal Sensor',
    });
    lockBtn.addEventListener('click', () => {
      if (solved) return;
      if (trace.matchedTarget) {
        solved = true;
        playSound('unlock');
        render();
        onSolved?.();
      } else {
        playSound('retry');
        board.classList.remove('wb-wiggle');
        void board.offsetWidth;
        board.classList.add('wb-wiggle');
      }
    });

    host.append(banner, stageWrap, status, el('div', { className: 'wb-actions' }, [lockBtn]));
  }

  render();
}
