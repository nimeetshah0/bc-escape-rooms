/* =====================================================================
   BC Explorer Lodge — Buddy, Sticker, Rare Room & Theme Workshop Modal
   Comic-styled 4-tab shop & album sized cleanly for 1024×768 viewports.
   ===================================================================== */

import { getState, unlockAndEquip, getBuddyTrickName } from '../state/gameState.js';
import {
  BUDDIES,
  BUDDY_HATS,
  HALL_THEMES,
  RARE_ROOMS,
  STICKERS,
} from '../data/metaCatalog.js';
import { playSound, speakText } from '../audio/sound.js';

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

const TABS = [
  { id: 'buddy', label: '🐾 Buddy & Hats' },
  { id: 'stickers', label: '⭐ Stickers' },
  { id: 'rare', label: '🗺️ Rare Rooms' },
  { id: 'theme', label: '🏕️ Hall Themes' },
];

function getItemLabel(item) {
  return item?.name || item?.title || item?.label || item?.id || 'Item';
}

function getItemEmoji(item, fallback = '⭐') {
  return item?.emoji || item?.icon || fallback;
}

function getItemDesc(item) {
  return item?.desc || item?.description || item?.hook || item?.tagline || '';
}

function getItemCost(item) {
  const raw = Number(item?.cost ?? item?.price ?? 0);
  return Number.isFinite(raw) && raw > 0 ? Math.round(raw) : 0;
}

function getStickerFact(sticker) {
  return sticker?.fact || sticker?.bcFact || sticker?.description || `${getItemLabel(sticker)} is a special BC treasure!`;
}

export function initWorkshopOverlay(hostEl, { onChanged, onClose } = {}) {
  let active = false;
  let currentTab = 'buddy';
  let selectedStickerFact = '';
  let statusMessage = '';

  function close() {
    if (!active) return;
    active = false;
    statusMessage = '';
    if (hostEl) {
      hostEl.textContent = '';
      hostEl.hidden = true;
    }
    onClose?.();
  }

  function handlePurchase(category, item, isUnlocked, isEquipped) {
    if (isEquipped) return;
    const state = getState();
    const stars = Number(state.mapleStars || 0);
    const cost = isUnlocked ? 0 : getItemCost(item);

    if (!isUnlocked && stars < cost) {
      playSound('retry');
      statusMessage = `Need ${cost - stars} more ⭐ Maple Stars for ${getItemLabel(item)}!`;
      render();
      return;
    }

    const res = unlockAndEquip(category, item.id, cost);
    if (res === false || (res && typeof res === 'object' && res.ok === false)) {
      playSound('retry');
      statusMessage = `Could not unlock ${getItemLabel(item)} right now.`;
      render();
      return;
    }

    playSound(isUnlocked ? 'tap' : 'draft');
    const name = getItemLabel(item);
    if (category === 'rare_room') {
      statusMessage = `✨ ${name} added to your drafting deck forever!`;
    } else {
      statusMessage = isUnlocked ? `✓ Equipped ${name}!` : `🎉 Unlocked & equipped ${name}!`;
    }
    onChanged?.(category, item.id);
    render();
  }

  function renderItemCard({ category, item, unlockedList, activeId, fallbackEmoji }) {
    const state = getState();
    const stars = Number(state.mapleStars || 0);
    const isUnlocked = Array.isArray(unlockedList) && unlockedList.includes(item.id);
    const isEquipped = category !== 'rare_room' && activeId === item.id;
    const cost = getItemCost(item);
    const canAfford = stars >= cost;

    const previewStyle = [];
    if (category === 'theme') {
      const accent = item.accent || item.colors?.accent || item.swatch || null;
      const bg = item.bg || item.wall || item.colors?.wall || null;
      if (accent && bg) {
        previewStyle.push(`background: linear-gradient(135deg, ${bg}, ${accent})`);
      } else if (accent) {
        previewStyle.push(`background: ${accent}`);
      }
    }

    let ctaLabel = `Unlock ⭐ ${cost}`;
    let ctaClass = 'ui-btn ui-btn-sm ui-btn-gold';
    if (category === 'rare_room' && isUnlocked) {
      ctaLabel = '✓ In Deck!';
      ctaClass = 'ui-btn ui-btn-sm workshop-btn-equipped';
    } else if (isEquipped) {
      ctaLabel = '✓ Equipped';
      ctaClass = 'ui-btn ui-btn-sm workshop-btn-equipped';
    } else if (isUnlocked) {
      ctaLabel = 'Equip';
      ctaClass = 'ui-btn ui-btn-sm ui-btn-primary';
    } else if (!canAfford) {
      ctaClass = 'ui-btn ui-btn-sm workshop-btn-locked';
    }

    const ctaBtn = el('button', {
      type: 'button',
      className: ctaClass,
      text: ctaLabel,
      disabled: isEquipped || (category === 'rare_room' && isUnlocked),
    });
    ctaBtn.addEventListener('click', () => handlePurchase(category, item, isUnlocked, isEquipped));

    const swatchEl = category === 'theme'
      ? el('div', {
        className: 'workshop-theme-swatch',
        style: previewStyle.join(';') || undefined,
        'aria-hidden': 'true',
      })
      : null;

    return el('div', {
      className: `workshop-item-card${isEquipped ? ' is-equipped' : ''}${isUnlocked ? ' is-unlocked' : ''}${category === 'rare_room' ? ' is-rare' : ''}`,
    }, [
      el('div', { className: 'workshop-item-top' }, [
        el('span', { className: 'workshop-item-emoji', text: getItemEmoji(item, fallbackEmoji) }),
        swatchEl,
        category === 'rare_room'
          ? el('span', { className: 'bp-rare-badge', text: '✨ RARE!' })
          : isEquipped
            ? el('span', { className: 'workshop-equipped-pill', text: 'ACTIVE' })
            : null,
      ]),
      el('div', { className: 'workshop-item-name', text: getItemLabel(item) }),
      getItemDesc(item) ? el('div', { className: 'workshop-item-desc', text: getItemDesc(item) }) : null,
      el('div', { className: 'workshop-item-actions' }, [ctaBtn]),
    ]);
  }

  function renderBuddyTab(state) {
    const buddyList = Array.isArray(BUDDIES) ? BUDDIES : Object.values(BUDDIES || {});
    const hatList = Array.isArray(BUDDY_HATS) ? BUDDY_HATS : Object.values(BUDDY_HATS || {});
    const lv = Math.max(1, Number(state.buddyBondLevel) || 1);
    const xp = Math.max(0, Number(state.buddyBondXp) || 0);
    const xpInLv = xp % 3;
    const hearts = '💛'.repeat(xpInLv) + '🤍'.repeat(3 - xpInLv);
    const treats = Math.max(0, Number(state.buddyTreats) || 0);

    const bondCard = el('div', { className: 'workshop-bond-card' }, [
      el('span', { text: `💛 Bond Level ${lv} (${hearts})` }),
      el('span', { text: `✨ Trick: ${getBuddyTrickName(lv)}` }),
      el('span', { text: `🍓 ${treats} Berry Treats` }),
    ]);

    const buddiesGrid = el('div', { className: 'workshop-grid is-buddies' },
      buddyList.map((b) => renderItemCard({
        category: 'buddy',
        item: b,
        unlockedList: state.unlockedBuddies || [],
        activeId: state.activeBuddy,
        fallbackEmoji: '🐻',
      })),
    );

    const hatsGrid = el('div', { className: 'workshop-grid is-hats' },
      hatList.map((h) => renderItemCard({
        category: 'hat',
        item: h,
        unlockedList: state.unlockedHats || [],
        activeId: state.activeHat,
        fallbackEmoji: '🎩',
      })),
    );

    return el('div', { className: 'workshop-sections' }, [
      bondCard,
      el('div', { className: 'workshop-section-title', text: '🐾 Choose Your BC Buddy' }),
      buddiesGrid,
      el('div', { className: 'workshop-section-title', text: '🎩 Pick a Silly Hat' }),
      hatsGrid,
    ]);
  }

  function renderStickersTab(state) {
    const list = Array.isArray(STICKERS) ? STICKERS.slice(0, 16) : [];
    const ownedSet = new Set(Array.isArray(state.collectedStickers) ? state.collectedStickers : []);
    const ownedCount = list.filter((s) => ownedSet.has(s.id)).length;

    const headStrip = el('div', { className: 'workshop-sticker-head' }, [
      el('span', { className: 'workshop-section-title', text: `⭐ BC Sticker Album (${ownedCount} / ${list.length || 16})` }),
      el('span', { className: 'workshop-sticker-tip', text: 'Tap any found sticker to hear a fun BC fact!' }),
    ]);

    const factBar = selectedStickerFact
      ? el('div', { className: 'workshop-fact-bar', role: 'status', text: `🗣️ ${selectedStickerFact}` })
      : null;

    const grid = el('div', { className: 'sticker-grid' });
    for (let i = 0; i < Math.max(16, list.length); i++) {
      const sticker = list[i];
      if (!sticker) {
        grid.appendChild(el('div', { className: 'sticker-card is-locked' }, [
          el('div', { className: 'sticker-emoji', text: '?' }),
          el('div', { className: 'sticker-name', text: 'Find hidden secrets in rooms!' }),
        ]));
        continue;
      }

      const isOwned = ownedSet.has(sticker.id);
      if (isOwned) {
        const card = el('button', { type: 'button', className: 'sticker-card' }, [
          el('div', { className: 'sticker-emoji', text: getItemEmoji(sticker, '⭐') }),
          el('div', { className: 'sticker-name', text: getItemLabel(sticker) }),
          el('div', { className: 'sticker-tap-hint', text: '🔊 Tap for fact' }),
        ]);
        card.addEventListener('click', () => {
          const fact = getStickerFact(sticker);
          selectedStickerFact = `${getItemLabel(sticker)}: ${fact}`;
          playSound('tap');
          speakText(`${getItemLabel(sticker)}. ${fact}`);
          render();
        });
        grid.appendChild(card);
      } else {
        grid.appendChild(el('div', { className: 'sticker-card is-locked', 'aria-label': 'Locked sticker' }, [
          el('div', { className: 'sticker-emoji', text: '?' }),
          el('div', { className: 'sticker-name', text: 'Find hidden secrets in rooms!' }),
        ]));
      }
    }

    return el('div', { className: 'workshop-sections' }, [headStrip, factBar, grid].filter(Boolean));
  }

  function renderRareTab(state) {
    const rooms = Array.isArray(RARE_ROOMS) ? RARE_ROOMS : Object.values(RARE_ROOMS || {});
    const grid = el('div', { className: 'workshop-grid is-rare' },
      rooms.map((r) => renderItemCard({
        category: 'rare_room',
        item: r,
        unlockedList: state.unlockedRareRooms || [],
        activeId: null,
        fallbackEmoji: '✨',
      })),
    );

    return el('div', { className: 'workshop-sections' }, [
      el('div', { className: 'workshop-section-title', text: '🗺️ Permanent Rare Rooms (Added to Your Drafting Deck!)' }),
      grid,
    ]);
  }

  function renderThemeTab(state) {
    const themes = Array.isArray(HALL_THEMES) ? HALL_THEMES : Object.values(HALL_THEMES || {});
    const grid = el('div', { className: 'workshop-grid is-themes' },
      themes.map((t) => renderItemCard({
        category: 'theme',
        item: t,
        unlockedList: state.unlockedThemes || [],
        activeId: state.activeTheme,
        fallbackEmoji: '🏕️',
      })),
    );

    return el('div', { className: 'workshop-sections' }, [
      el('div', { className: 'workshop-section-title', text: '🏕️ Decorate Your Lodge Halls' }),
      grid,
    ]);
  }

  function render() {
    if (!hostEl || !active) return;
    const state = getState();
    const stars = Number(state.mapleStars || 0);
    const ownedStickers = Array.isArray(state.collectedStickers) ? state.collectedStickers.length : 0;

    hostEl.textContent = '';

    const closeBtn = el('button', { type: 'button', className: 'ui-btn ui-btn-sm', text: '✕ Close' });
    closeBtn.addEventListener('click', () => {
      playSound('tap');
      close();
    });

    const header = el('div', { className: 'workshop-head' }, [
      el('div', {}, [
        el('div', { className: 'bp-eyebrow', text: 'BC EXPLORER LODGE' }),
        el('h2', { className: 'workshop-title', text: '🐾 Buddy & Sticker Workshop' }),
      ]),
      el('div', { className: 'workshop-head-right' }, [
        el('div', { className: 'workshop-stars-pill', text: `⭐ ${stars} Maple Stars` }),
        closeBtn,
      ]),
    ]);

    const tabBar = el('div', { className: 'workshop-tabs', role: 'tablist', 'aria-label': 'Workshop sections' },
      TABS.map((t) => {
        const label = t.id === 'stickers' ? `${t.label} (${ownedStickers}/16)` : t.label;
        const btn = el('button', {
          type: 'button',
          role: 'tab',
          'aria-selected': String(currentTab === t.id),
          className: `workshop-tab${currentTab === t.id ? ' is-active' : ''}`,
          text: label,
        });
        btn.addEventListener('click', () => {
          playSound('tap');
          currentTab = t.id;
          statusMessage = '';
          render();
        });
        return btn;
      }),
    );

    const statusBar = statusMessage
      ? el('div', { className: 'workshop-status-bar', role: 'status', text: statusMessage })
      : null;

    let tabContent;
    if (currentTab === 'stickers') tabContent = renderStickersTab(state);
    else if (currentTab === 'rare') tabContent = renderRareTab(state);
    else if (currentTab === 'theme') tabContent = renderThemeTab(state);
    else tabContent = renderBuddyTab(state);

    const body = el('div', { className: 'workshop-body' }, [statusBar, tabContent].filter(Boolean));
    const shell = el('div', {
      className: 'workshop-shell',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': 'Buddy and Sticker Workshop',
    }, [header, tabBar, body]);

    shell.addEventListener('click', (e) => e.stopPropagation());
    hostEl.appendChild(shell);
    hostEl.onclick = () => {
      playSound('tap');
      close();
    };
    hostEl.hidden = false;
  }

  function open(tab = 'buddy') {
    if (!hostEl) return;
    currentTab = TABS.some((t) => t.id === tab) ? tab : 'buddy';
    statusMessage = '';
    selectedStickerFact = '';
    active = true;
    render();
  }

  return {
    open,
    close,
    isOpen: () => active,
  };
}
