/* =====================================================================
   Iconic Blue Prince Workbench: Manor Commissary Shop (Canadian Coins)
   Spend earned coins on Keys, Gems, Cupcakes (+10 Steps), or Tools!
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

export function mountCommissaryShop(host, wb, { onBuyItem, getCoins }) {
  let msg = 'Spend coins carefully — every purchase helps you reach the Antechamber!';

  function render() {
    host.textContent = '';
    const coins = typeof getCoins === 'function' ? getCoins() : 0;

    const wallet = el('div', {
      className: 'wb-banner',
      text: `🪙 Your Wallet: ${coins}¢  ($${(coins / 100).toFixed(2)})`,
    });

    const grid = el('div', { className: 'shop-grid' });
    (wb.items || []).forEach((item) => {
      const canAfford = coins >= item.cost;
      const btn = el('button', {
        type: 'button',
        className: `shop-item-btn${canAfford ? '' : ' is-cant-afford'}`,
        disabled: !canAfford,
      }, [
        el('span', { className: 'shop-item-emoji', text: item.emoji }),
        el('span', { className: 'shop-item-name', text: item.label }),
        el('span', { className: 'shop-item-cost', text: `${item.cost}¢` }),
      ]);
      btn.addEventListener('click', () => {
        const res = onBuyItem?.(item.id);
        if (res?.ok) {
          playSound('clink');
          const after = typeof getCoins === 'function' ? getCoins() : coins - item.cost;
          msg = `Bought ${item.emoji} ${item.label}! Change left: ${coins}¢ − ${item.cost}¢ = ${after}¢.`;
        } else {
          playSound('retry');
          msg = res?.reason || 'Not enough coins!';
        }
        render();
      });
      grid.appendChild(btn);
    });

    const status = el('div', { className: 'wb-status', text: msg });
    host.append(wallet, grid, status);
  }

  render();
}
