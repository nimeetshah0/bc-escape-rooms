/* =====================================================================
   Hands-On Workbench 6:
   - mode === 'compass': Visual 3×3 Interactive BC Trail Map + Compass Rose D-Pad
     (Tap North/South/East/West to walk 🐻 Bear around water & cliffs!)
   - mode === 'word':    Concentric Brass Word Spinner Scroll (ELA)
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

function mountInteractiveCompassMap(host, wb, { onSolved }) {
  const cols = wb.cols || 3;
  const rows = wb.rows || 3;
  const obsMap = new Map((wb.obstacles || []).map((o) => [`${o.x},${o.y}`, o]));
  let bearX = wb.start.x;
  let bearY = wb.start.y;
  const visited = new Set([`${bearX},${bearY}`]);
  let solved = false;
  let statusMsg = 'Tap an arrow below to move 🐻 Bear!';

  function tryMove(dir, dx, dy) {
    if (solved) return;
    const nx = bearX + dx;
    const ny = bearY + dy;
    if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) {
      playSound('retry');
      statusMsg = `Edge of BC map! Can't go ${dir} — try another arrow.`;
      render(true);
      return;
    }
    const obs = obsMap.get(`${nx},${ny}`);
    if (obs) {
      playSound('retry');
      statusMsg = `${obs.emoji} ${obs.label} blocks the way! Go around it.`;
      render(true);
      return;
    }
    bearX = nx;
    bearY = ny;
    visited.add(`${bearX},${bearY}`);
    if (bearX === wb.goal.x && bearY === wb.goal.y) {
      solved = true;
      statusMsg = `✨ ${wb.why}`;
      playSound('unlock');
      render(false);
      onSolved?.();
      return;
    }
    playSound('slide');
    statusMsg = `Moved ${dir}! Keep going toward ${wb.goal.emoji} ${wb.goal.label}!`;
    render(false);
  }

  function resetBear() {
    if (solved) return;
    playSound('tap');
    bearX = wb.start.x;
    bearY = wb.start.y;
    visited.clear();
    visited.add(`${bearX},${bearY}`);
    statusMsg = 'Back at start! Tap an arrow to try again.';
    render(false);
  }

  function render(wiggle = false) {
    host.textContent = '';

    const goalBanner = el('div', { className: 'wb-banner', text: wb.ruleLabel });

    const grid = el('div', { className: 'compass-map-grid', role: 'grid', 'aria-label': 'BC Explorer 3x3 Trail Map' });
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const key = `${x},${y}`;
        const isBear = bearX === x && bearY === y;
        const isGoal = wb.goal.x === x && wb.goal.y === y;
        const isStart = wb.start.x === x && wb.start.y === y;
        const obs = obsMap.get(key);
        const isVisited = visited.has(key) && !isBear;

        let icon = '';
        let lbl = '';
        if (isBear) {
          icon = isGoal ? '🎉' : '🐻';
          lbl = isGoal ? wb.goal.label : 'Bear';
        } else if (isGoal) {
          icon = wb.goal.emoji;
          lbl = wb.goal.label;
        } else if (obs) {
          icon = obs.emoji;
          lbl = obs.label;
        } else if (isStart) {
          icon = wb.start.emoji;
          lbl = wb.start.label;
        } else if (isVisited) {
          icon = '🐾';
        }

        const cls = [
          'compass-tile',
          isBear ? 'is-bear' : '',
          isGoal ? 'is-goal' : '',
          obs ? 'is-obstacle' : '',
          isVisited ? 'is-visited' : '',
        ].filter(Boolean).join(' ');

        grid.appendChild(el('div', { className: cls }, [
          el('span', { className: 'compass-tile-icon', text: icon }),
          lbl ? el('span', { className: 'compass-tile-lbl', text: lbl }) : null,
        ]));
      }
    }

    const mapWrap = el('div', { className: 'compass-map-wrap' }, [
      el('div', { className: 'compass-edge-lbl is-n', text: '▲ N · NORTH' }),
      el('div', { className: 'compass-mid-row' }, [
        el('div', { className: 'compass-edge-lbl is-w', text: 'W' }),
        grid,
        el('div', { className: 'compass-edge-lbl is-e', text: 'E' }),
      ]),
      el('div', { className: 'compass-edge-lbl is-s', text: '▼ S · SOUTH' }),
    ]);

    if (wiggle) {
      mapWrap.classList.add('wb-wiggle');
    }

    const mkDirBtn = (label, dir, dx, dy) => {
      const b = el('button', { type: 'button', className: 'compass-dir-btn', disabled: solved, text: label });
      b.addEventListener('click', () => tryMove(dir, dx, dy));
      return b;
    };

    const resetBtn = el('button', { type: 'button', className: 'compass-dir-btn is-reset', disabled: solved, text: '↺ Reset' });
    resetBtn.addEventListener('click', resetBear);

    const dpad = el('div', { className: 'compass-dpad', 'aria-label': 'Compass direction arrows' }, [
      el('div', { className: 'compass-dpad-row is-center' }, [mkDirBtn('⬆️ North', 'North', 0, -1)]),
      el('div', { className: 'compass-dpad-row' }, [
        mkDirBtn('⬅️ West', 'West', -1, 0),
        resetBtn,
        mkDirBtn('➡️ East', 'East', 1, 0),
      ]),
      el('div', { className: 'compass-dpad-row is-center' }, [mkDirBtn('⬇️ South', 'South', 0, 1)]),
    ]);

    const status = el('div', { className: `wb-status${solved ? ' is-good' : ''}`, text: statusMsg });

    host.append(goalBanner, mapWrap, dpad, status);
  }

  render(false);
}

function mountWordSpinner(host, wb, { onSolved }) {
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
      text: wb.rings.map((r, i) => r.options[indices[i]]).join(' · '),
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
      text: 'Spin each brass ring to spell the secret word.',
    });

    const checkBtn = el('button', {
      type: 'button',
      className: `ui-btn ${aligned() ? 'ui-btn-gold' : 'ui-btn-primary'}`,
      disabled: solved,
      text: '🔓 Check Word',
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
        status.textContent = 'Almost! Sound out the riddle and spin again!';
        ringRows.classList.remove('wb-wiggle');
        void ringRows.offsetWidth;
        ringRows.classList.add('wb-wiggle');
      }
    });

    host.append(rule, readout, ringRows, status, el('div', { className: 'wb-actions' }, [checkBtn]));
  }

  render();
}

export function mountCipherWheel(host, wb, ctx) {
  if (wb.mode === 'compass' && wb.start && wb.goal) {
    mountInteractiveCompassMap(host, wb, ctx);
  } else {
    mountWordSpinner(host, wb, ctx);
  }
}
