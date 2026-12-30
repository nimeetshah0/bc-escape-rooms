/* =====================================================================
   BC Explorer Lodge — Kid-Friendly Comic HUD & Mission Banner
   Top Left:   DAY N · STEPS N · 🔑 N · 🔒 VAULT / 🔓 VAULT OPEN!
   Top Right:  🗺 MAP · 📓 N · 💡 Guide · 🗣️ · ☕
   Top Center: Clear 1-line next-step Mission Banner for a 7-year-old
   Bottom:     Current Room + Starlight Key indicator
   ===================================================================== */

import { getState, getLocalDateKey, getDailyProgress } from '../state/gameState.js';
import { getDailyQuests } from '../data/metaCatalog.js';
import { getCurrentRoom, getKidMissionText } from '../data/mansionEngine.js';
import { playSound } from '../audio/sound.js';

let _bubbleTimer = null;

export function showBuddyBubble(text, buddyEmoji = '🐻') {
  if (!text || typeof document === 'undefined') return;
  let existing = document.getElementById('buddy-speech-bubble');
  if (existing) existing.remove();
  if (_bubbleTimer) {
    window.clearTimeout(_bubbleTimer);
    _bubbleTimer = null;
  }
  const bubble = el('div', {
    id: 'buddy-speech-bubble',
    className: 'buddy-speech-bubble',
    role: 'status',
    'aria-live': 'polite',
  }, [
    el('span', { className: 'buddy-bubble-emoji', text: buddyEmoji || '🐻' }),
    el('span', { className: 'buddy-bubble-text', text }),
  ]);
  document.body.appendChild(bubble);
  _bubbleTimer = window.setTimeout(() => {
    bubble.remove();
    _bubbleTimer = null;
  }, 3400);
}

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

export function initHud(hostEl, callbacks = {}) {
  let getDayState = () => null;
  let questPopoverOpen = false;

  function clearToasts() {
    const stack = document.getElementById('toast-stack');
    if (stack) stack.textContent = '';
  }

  function showToast(text) {
    const stack = document.getElementById('toast-stack');
    if (!stack || !text) return;
    while (stack.children.length >= 2) stack.firstElementChild?.remove();
    const t = el('div', { className: 'toast', text });
    stack.appendChild(t);
    window.setTimeout(() => t.remove(), 3600);
  }

  function showComicPop(word, tone = 'gold') {
    if (!word) return;
    let layer = document.getElementById('comic-pop-layer');
    if (!layer) {
      layer = el('div', { id: 'comic-pop-layer', 'aria-hidden': 'true' });
      document.body.appendChild(layer);
    }
    const pop = el('div', { className: `comic-sfx-pop is-${tone}`, text: word });
    const tilt = Math.round((Math.random() - 0.5) * 16);
    pop.style.setProperty('--pop-tilt', `${tilt}deg`);
    layer.appendChild(pop);
    window.setTimeout(() => pop.remove(), 950);
  }

  function render() {
    if (!hostEl) return;
    const state = getState();
    const ds = getDayState();
    if (!ds) return;
    const cur = getCurrentRoom(ds);

    hostEl.textContent = '';

    const estateBtn = el('button', { type: 'button', className: 'ui-btn ui-btn-sm', text: '⌂' });
    estateBtn.setAttribute('aria-label', 'Return to Title');
    estateBtn.addEventListener('click', () => { playSound('tap'); callbacks.onOpenHub?.(); });

    const vaultOpen = Boolean(ds.vaultUnlocked);
    const stars = Number(state.mapleStars || 0);
    const comboStreak = Number(ds.comboStreak || 0);
    const resChips = [
      el('span', { className: 'res-chip is-day', text: `DAY ${ds.dayNumber}` }),
      el('span', { className: `res-chip is-steps${ds.steps <= 6 ? ' is-low' : ''}`, text: `STEPS ${ds.steps}` }),
      el('span', { className: 'res-chip', text: `🔑 ${ds.keys}` }),
      el('span', { className: 'res-chip is-stars', text: `⭐ ${stars}` }),
      comboStreak >= 2 ? el('span', { className: 'res-chip is-combo', text: `🔥 ×${comboStreak}` }) : null,
      el('span', {
        className: `res-chip ${vaultOpen ? 'is-vault-open' : 'is-vault-locked'}`,
        text: vaultOpen ? '🔓 VAULT OPEN!' : '🔒 VAULT',
      }),
    ].filter(Boolean);
    const resStrip = el('div', { className: 'hud-pill res-strip' }, resChips);

    const todayKey = getLocalDateKey();
    const quests = (typeof getDailyQuests === 'function' ? getDailyQuests(todayKey) : []) || [];
    const progress = (typeof getDailyProgress === 'function' ? getDailyProgress() : null) || {};
    const questItems = quests.slice(0, 3).map((q) => {
      const target = Math.max(1, Number(q.target ?? q.goal ?? 1));
      const rawVal = Number(progress?.[q.id] ?? progress?.counts?.[q.id] ?? progress?.[q.metric] ?? progress?.counts?.[q.metric] ?? 0);
      const count = Math.min(target, Math.max(0, rawVal));
      const done = Boolean(progress?.completed?.[q.id] || count >= target);
      return {
        id: q.id,
        label: q.label || q.title || q.text || 'Daily Quest',
        count: done ? target : count,
        target,
        done,
      };
    });
    const doneCount = questItems.filter((q) => q.done).length;
    const allDone = questItems.length > 0 && doneCount >= questItems.length;
    const chestClaimed = Boolean(progress?.chestClaimed);

    const shopBtn = el('button', { type: 'button', className: 'ui-btn ui-btn-sm', text: '🐾 Shop' });
    shopBtn.setAttribute('aria-label', 'Open Buddy and Sticker Workshop');
    shopBtn.addEventListener('click', () => { playSound('tap'); callbacks.onOpenWorkshop?.(); });

    const questBtn = el('button', {
      type: 'button',
      className: `ui-btn ui-btn-sm${allDone && !chestClaimed ? ' ui-btn-gold' : ''}`,
      text: `🎯 ${doneCount}/3`,
    });
    questBtn.setAttribute('aria-label', `Daily Quests (${doneCount} of 3 complete)`);
    questBtn.setAttribute('aria-expanded', String(questPopoverOpen));
    questBtn.addEventListener('click', () => {
      playSound('tap');
      questPopoverOpen = !questPopoverOpen;
      render();
    });

    const mapBtn = el('button', { type: 'button', className: 'ui-btn ui-btn-sm', text: '🗺 MAP' });
    mapBtn.addEventListener('click', () => { playSound('tap'); callbacks.onOpenMap?.(); });

    const noteCount = (state.permanentNotes || []).length;
    const notesBtn = el('button', { type: 'button', className: 'ui-btn ui-btn-sm', text: `📓 ${noteCount}` });
    notesBtn.setAttribute('aria-label', `BC Field Notes (${noteCount})`);
    notesBtn.addEventListener('click', () => { playSound('tap'); callbacks.onOpenNotes?.(); });

    const guideBtn = el('button', { type: 'button', className: 'ui-btn ui-btn-sm', text: '💡 Guide' });
    guideBtn.addEventListener('click', () => { playSound('tap'); callbacks.onGuideNext?.(); });

    const voiceMuted = Boolean(state.narrationMuted);
    const voiceBtn = el('button', { type: 'button', className: 'ui-btn ui-btn-sm', text: voiceMuted ? '🔇' : '🗣️' });
    voiceBtn.setAttribute('aria-label', voiceMuted ? 'Turn voice on' : 'Mute voice');
    voiceBtn.addEventListener('click', () => { callbacks.onToggleNarration?.(); render(); });

    const parentBtn = el('button', { type: 'button', className: 'ui-btn ui-btn-sm', text: '☕' });
    parentBtn.setAttribute('aria-label', 'Grown-Ups Corner');
    parentBtn.addEventListener('click', () => { playSound('tap'); callbacks.onOpenParent?.(); });

    const topRow = el('div', { className: 'hud-row' }, [
      el('div', { className: 'hud-group' }, [estateBtn, resStrip]),
      el('div', { className: 'hud-group' }, [shopBtn, questBtn, mapBtn, notesBtn, guideBtn, voiceBtn, parentBtn]),
    ]);

    let questPopover = null;
    if (questPopoverOpen) {
      const closePopBtn = el('button', { type: 'button', className: 'ui-btn ui-btn-sm', text: '✕' });
      closePopBtn.setAttribute('aria-label', 'Close Daily Quests');
      closePopBtn.addEventListener('click', () => {
        playSound('tap');
        questPopoverOpen = false;
        render();
      });

      const listEl = el('div', { className: 'dq-list' }, questItems.map((q) =>
        el('div', { className: `dq-item${q.done ? ' is-done' : ''}` }, [
          el('span', { className: 'dq-item-label', text: `${q.done ? '✅' : '⬜'} ${q.label}` }),
          el('span', { className: 'dq-item-prog', text: `${q.count}/${q.target}` }),
        ]),
      ));

      let giftEl = null;
      if (allDone && !chestClaimed) {
        const giftBtn = el('button', {
          type: 'button',
          className: 'ui-btn ui-btn-gold dq-gift-btn',
          text: '🎁 OPEN DAILY GIFT!',
        });
        giftBtn.addEventListener('click', () => {
          playSound('draft');
          questPopoverOpen = false;
          callbacks.onClaimDailyChest?.();
          render();
        });
        giftEl = giftBtn;
      } else if (chestClaimed) {
        giftEl = el('div', { className: 'dq-claimed-pill', text: '🎁 Daily Gift Claimed Today!' });
      }

      questPopover = el('div', { className: 'daily-quest-popover', role: 'dialog', 'aria-label': 'Daily Quests' }, [
        el('div', { className: 'dq-head' }, [
          el('span', { text: `🎯 Daily Quests (${doneCount}/3)` }),
          closePopBtn,
        ]),
        listEl,
        giftEl,
      ].filter(Boolean));
    }

    const missionText = getKidMissionText(ds);
    const missionBar = missionText
      ? el('div', { className: 'hud-mission-bar', role: 'status', text: missionText })
      : null;

    const topStack = el('div', { className: 'hud-top-stack' }, [topRow, missionBar].filter(Boolean));

    const tools = [];
    tools.push(el('span', { className: 'satchel-room', text: `${cur?.emoji || '🏕️'} ${(cur?.title || 'Pacific Welcome Hall').toUpperCase()}` }));
    if (ds.tools?.room46Key) tools.push(el('span', { className: 'satchel-tool is-gold', text: '👑 Starlight Key' }));
    else if (vaultOpen) tools.push(el('span', { className: 'satchel-tool is-ok', text: '🔓 Vault Unlocked' }));

    const bottomWrap = el('div', { className: 'hud-bottom' }, [
      el('div', { className: 'inventory-bar', 'aria-label': 'Current BC Lodge room' }, tools),
    ]);

    hostEl.append(...[topStack, questPopover, bottomWrap].filter(Boolean));
  }

  function bind(dayStateGetter) {
    getDayState = dayStateGetter;
    render();
    if (hostEl) hostEl.hidden = false;
  }

  function hide() {
    if (hostEl) hostEl.hidden = true;
  }

  return { bind, render, hide, showToast, clearToasts, showComicPop };
}
