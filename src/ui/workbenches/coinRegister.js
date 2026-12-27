/* =====================================================================
   Hands-On Workbench 2: Canadian Coin Brass Register (Math)
   Tap realistic Canadian coins ($2, $1, 25¢, 10¢, 5¢) into the dish
   to pay exact change for the order ticket, then pull the lever!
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

function fmt(cents) {
  if (cents < 100) return `${cents}¢`;
  return `$${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, '0')}`;
}

export function mountCoinRegister(host, wb, { onSolved }) {
  const dish = [];
  let solved = false;

  function totalCents() {
    return dish.reduce((sum, c) => sum + c.value, 0);
  }

  function render() {
    host.textContent = '';
    const total = totalCents();
    const exact = total === wb.targetCents;

    const ticket = el('div', {
      className: 'wb-banner',
      text: `🧾 Order: ${wb.orderName} — ${wb.targetLabel}`,
    });

    const trayReadout = el('div', {
      className: `wb-status${exact ? ' is-good' : ''}`,
      text: `In Coin Dish: ${fmt(total)} ${exact ? '— Exact Change!' : total > wb.targetCents ? '(Too much — tap a coin to remove)' : ''}`,
    });

    const dishEl = el('div', { className: 'coin-dish', 'aria-label': 'Placed coins in brass dish' });
    if (dish.length === 0) {
      dishEl.appendChild(el('span', { className: 'dish-empty', text: 'Tap coins below to drop them here' }));
    } else {
      dish.forEach((c, idx) => {
        const coinBtn = el('button', {
          type: 'button',
          className: `coin-chip coin-${c.id}`,
          title: `Remove ${c.label}`,
          text: c.label,
        });
        coinBtn.addEventListener('click', () => {
          if (solved) return;
          playSound('tap');
          dish.splice(idx, 1);
          render();
        });
        dishEl.appendChild(coinBtn);
      });
    }

    const coinPalette = el('div', { className: 'wb-chip-grid', 'aria-label': 'Canadian coins' });
    wb.coins.forEach((c) => {
      const btn = el('button', {
        type: 'button',
        className: `coin-chip coin-${c.id}`,
        text: `+ ${c.label}`,
      });
      btn.addEventListener('click', () => {
        if (solved) return;
        playSound('clink');
        dish.push(c);
        render();
      });
      coinPalette.appendChild(btn);
    });

    const clearBtn = el('button', { type: 'button', className: 'ui-btn ui-btn-sm', text: '↺ Return Coins' });
    clearBtn.addEventListener('click', () => {
      if (solved) return;
      playSound('tap');
      dish.length = 0;
      render();
    });

    const pullBtn = el('button', {
      type: 'button',
      className: `ui-btn ${exact ? 'ui-btn-gold' : 'ui-btn-primary'}`,
      disabled: solved,
      text: '🛎️ Pull Register Lever',
    });
    pullBtn.addEventListener('click', () => {
      if (solved) return;
      if (exact) {
        solved = true;
        playSound('unlock');
        render();
        onSolved?.();
      } else {
        playSound('retry');
        dishEl.classList.remove('wb-wiggle');
        void dishEl.offsetWidth;
        dishEl.classList.add('wb-wiggle');
      }
    });

    host.append(ticket, dishEl, trayReadout, coinPalette, el('div', { className: 'wb-actions' }, [clearBtn, pullBtn]));
  }

  render();
}
