/* =====================================================================
   Hands-On Workbench 5: Sliding Shelf Rail (ELA Books / Science Cycles)
   Tap two tiles to swap them — or use ◀ / ▶ arrow buttons — to arrange
   books or specimen jars along the brass shelf rail into exact sequence!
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

export function mountSlidingShelf(host, wb, { onSolved }) {
  const items = [...wb.items];
  let selectedIdx = null;
  let solved = false;

  function isCorrect() {
    return items.every((it, idx) => it.id === wb.targetOrder[idx]);
  }

  function swap(i, j) {
    if (i < 0 || j < 0 || i >= items.length || j >= items.length || i === j) return;
    playSound('slide');
    [items[i], items[j]] = [items[j], items[i]];
    selectedIdx = null;
    render();
  }

  function render() {
    host.textContent = '';
    const rule = el('div', { className: 'wb-banner', text: `📌 ${wb.ruleLabel}` });

    const rail = el('div', { className: 'shelf-rail', 'aria-label': 'Sliding shelf order' });
    items.forEach((it, idx) => {
      const isSel = selectedIdx === idx;
      const rightSpot = it.id === wb.targetOrder[idx];

      const card = el('div', {
        className: `shelf-tile${isSel ? ' is-selected' : ''}${solved && rightSpot ? ' is-good' : ''}`,
      });
      const mainBtn = el('button', {
        type: 'button',
        className: 'shelf-tile-main',
        'aria-pressed': String(isSel),
      }, [
        el('span', { className: 'shelf-pos', text: String(idx + 1) }),
        el('span', { className: 'shelf-emoji', text: it.emoji }),
        el('div', { className: 'shelf-text' }, [
          el('div', { className: 'shelf-label', text: it.label }),
          el('div', { className: 'shelf-sub', text: it.sub || '' }),
        ]),
      ]);
      mainBtn.addEventListener('click', () => {
        if (solved) return;
        if (selectedIdx === null) {
          playSound('tap');
          selectedIdx = idx;
          render();
        } else if (selectedIdx === idx) {
          playSound('tap');
          selectedIdx = null;
          render();
        } else {
          swap(selectedIdx, idx);
        }
      });

      const moveUp = el('button', {
        type: 'button',
        className: 'shelf-arrow',
        disabled: idx === 0 || solved,
        'aria-label': `Move ${it.label} up`,
        text: '▲',
      });
      moveUp.addEventListener('click', () => swap(idx, idx - 1));

      const moveDown = el('button', {
        type: 'button',
        className: 'shelf-arrow',
        disabled: idx === items.length - 1 || solved,
        'aria-label': `Move ${it.label} down`,
        text: '▼',
      });
      moveDown.addEventListener('click', () => swap(idx, idx + 1));

      card.append(mainBtn, el('div', { className: 'shelf-arrows' }, [moveUp, moveDown]));
      rail.appendChild(card);
    });

    const checkBtn = el('button', {
      type: 'button',
      className: `ui-btn ${isCorrect() ? 'ui-btn-gold' : 'ui-btn-primary'}`,
      disabled: solved,
      text: '🔒 Test Latch',
    });
    const status = el('div', {
      className: 'wb-status',
      text: selectedIdx !== null ? 'Now tap a second tile to swap places!' : 'Use ▲/▼ arrows or tap two tiles to swap them.',
    });

    checkBtn.addEventListener('click', () => {
      if (solved) return;
      if (isCorrect()) {
        solved = true;
        playSound('unlock');
        render();
        onSolved?.();
      } else {
        playSound('retry');
        status.textContent = 'Not quite right yet — check the rule and try swapping again!';
        rail.classList.remove('wb-wiggle');
        void rail.offsetWidth;
        rail.classList.add('wb-wiggle');
      }
    });

    host.append(rule, rail, status, el('div', { className: 'wb-actions' }, [checkBtn]));
  }

  render();
}
