/* =====================================================================
   BC Explorer Lodge — Kid-Friendly Comic Title Screen
   Invites 7- & 8-year-olds directly into the 3×4 shifting BC lodge!
   ===================================================================== */

import { getState, setOption, getLocalDateKey } from '../state/gameState.js';
import { BUDDIES, getDailyEvent } from '../data/metaCatalog.js';
import { playSound, speakText, stopSpeaking } from '../audio/sound.js';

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

const STORY_BLURB = 'Every day the rooms of BC Explorer Lodge shift around! Open doors to pick BC Math, Reading, Science, Social & Music rooms, flip 1 Red Lever to open the Spirit Bear Vault, and discover Room 46: The Northern Lights Observatory!';

export function initRoomHub(hostEl, { onStartDay, onOpenParent, onOpenWorkshop } = {}) {
  function render() {
    if (!hostEl) return;
    hostEl.textContent = '';
    const s = getState();
    const dayNum = s.dayNumber || 1;
    const todayKey = getLocalDateKey();
    const dailyEvent = getDailyEvent(todayKey);
    const buddyList = Array.isArray(BUDDIES) ? BUDDIES : Object.values(BUDDIES || {});
    const activeBuddyObj = buddyList.find((b) => b.id === s.activeBuddy) || buddyList[0] || null;
    const buddyEmoji = activeBuddyObj?.emoji || activeBuddyObj?.icon || '🐻';
    const buddyName = activeBuddyObj?.name || activeBuddyObj?.title || 'Spirit Bear';
    const stars = Number(s.mapleStars || 0);
    const stickerCount = Array.isArray(s.collectedStickers) ? s.collectedStickers.length : 0;

    const g2Btn = el('button', {
      type: 'button',
      className: `ui-btn ui-btn-sm${s.gradeMode === 2 ? ' ui-btn-primary' : ''}`,
      text: 'Grade 2 (Age 7)',
    });
    g2Btn.addEventListener('click', () => { playSound('tap'); setOption('gradeMode', 2); render(); });

    const g3Btn = el('button', {
      type: 'button',
      className: `ui-btn ui-btn-sm${s.gradeMode === 3 ? ' ui-btn-primary' : ''}`,
      text: 'Grade 3 (Age 8)',
    });
    g3Btn.addEventListener('click', () => { playSound('tap'); setOption('gradeMode', 3); render(); });

    const parentBtn = el('button', { type: 'button', className: 'ui-btn ui-btn-sm', text: '☕ Grown-Ups' });
    parentBtn.addEventListener('click', () => { playSound('tap'); onOpenParent?.(); });

    const topRow = el('div', { className: 'hub-head' }, [
      el('div', {}, [
        el('div', { className: 'bp-eyebrow', text: `BC EXPLORER LODGE  ·  DAY ${dayNum}` }),
        el('h1', { className: 'hub-title', text: 'The Secret of Room 46' }),
      ]),
      el('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;align-items:center;' }, [g2Btn, g3Btn, parentBtn]),
    ]);

    const readBtn = el('button', {
      type: 'button',
      className: 'ui-btn ui-btn-sm',
      text: '🗣️ Read Aloud',
    });
    readBtn.addEventListener('click', () => {
      playSound('tap');
      speakText(`BC Explorer Lodge: The Secret of Room 46. ${STORY_BLURB}`);
    });

    const letter = el('div', { className: 'mural-card', style: 'text-align:left;display:grid;gap:8px;' }, [
      el('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;' }, [
        el('div', { className: 'mural-title', text: "🐻 RANGER MAPLE'S ADVENTURE NOTE" }),
        readBtn,
      ]),
      el('p', { className: 'story-body', style: 'margin:0;', text: STORY_BLURB }),
    ]);

    const eventBanner = dailyEvent
      ? el('div', { className: 'hub-event-banner' }, [
        el('div', { className: 'hub-event-left' }, [
          el('span', { className: 'hub-event-emoji', text: dailyEvent.emoji || dailyEvent.icon || '✨' }),
          el('div', {}, [
            el('div', { className: 'hub-event-title', text: `Today's Event: ${dailyEvent.title || dailyEvent.name || 'BC Bonus Day'}` }),
            el('div', { className: 'hub-event-desc', text: dailyEvent.desc || dailyEvent.description || dailyEvent.bonusText || '' }),
          ]),
        ]),
      ])
      : null;

    const metaStrip = el('div', { className: 'hub-meta-strip' }, [
      el('span', { className: 'hub-meta-chip', text: `${buddyEmoji} ${buddyName}` }),
      el('span', { className: 'hub-meta-chip is-stars', text: `⭐ ${stars} Maple Stars` }),
      el('span', { className: 'hub-meta-chip', text: `Stickers ${stickerCount}/16` }),
    ]);

    const steps = el('div', { className: 'hub-pillars' }, [
      el('div', { className: 'hub-pillar-chip', text: '1. Open Doors & Pick BC Rooms' }),
      el('div', { className: 'hub-pillar-chip', text: '2. Play Hands-On Puzzles' }),
      el('div', { className: 'hub-pillar-chip', text: '3. Pull 1 Lever → Find Room 46!' }),
    ]);

    const shopBtn = el('button', {
      type: 'button',
      className: 'ui-btn ui-btn-primary hub-shop-btn',
      text: '🐾 Buddy & Sticker Shop',
    });
    shopBtn.addEventListener('click', () => {
      playSound('tap');
      onOpenWorkshop?.();
    });

    const startBtn = el('button', {
      type: 'button',
      className: 'ui-btn ui-btn-gold draft-hero-btn',
      text: `✦ START DAY ${dayNum} ADVENTURE →`,
    });
    startBtn.addEventListener('click', () => {
      stopSpeaking();
      playSound('draft');
      hide();
      onStartDay?.();
    });

    const ctaRow = el('div', { className: 'hub-cta-row' }, [startBtn, shopBtn]);

    const foot = el('div', { className: 'hub-foot' }, [
      el('span', { text: `ROOM 46 FOUND: ${s.room46Wins || 0}  ·  FIELD NOTES: ${(s.permanentNotes || []).length}  ·  BC PUZZLES: ${s.totalSolved}` }),
      el('span', { text: '100% BC GRADE 2–3 CURRICULUM' }),
    ]);

    hostEl.appendChild(el('div', { className: 'hub-card', style: 'max-width:740px;' }, [topRow, eventBanner, metaStrip, letter, steps, ctaRow, foot].filter(Boolean)));
  }

  function show() {
    render();
    if (hostEl) hostEl.hidden = false;
  }

  function hide() {
    if (hostEl) hostEl.hidden = true;
  }

  return { show, hide, render };
}
