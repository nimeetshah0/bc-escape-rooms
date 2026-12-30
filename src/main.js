/* =====================================================================
   Mystery Manor — Authentic Blue Prince-Style Main Application Loop
   - Live 5×5 shifting mansion (Entrance Hall → Antechamber → Room 46)
   - Open any 3D door to draft 1 of 3 rotated blueprints behind it
   - Steps, Keys, Gems, Coins, Permanent Detective Notebook, Antechamber
     Levers, Dartboard Math, Three-Box Parlor & Manor Commissary!
   ===================================================================== */

import * as THREE from 'three';
import {
  ESTATE_NOTES,
  createDayState,
  getCurrentRoom,
  inspectDoor,
  unlockDoor,
  getDoorDraftOptions,
  draftAndEnterRoom,
  moveThroughDoor,
  collectRoomPickup,
  revealRoomSecret,
  applyPuzzleReward,
  pullAntechamberLever,
  buyCommissaryItem,
} from './data/mansionEngine.js';
import { BUDDIES, HALL_THEMES, pickUnownedSticker } from './data/metaCatalog.js';
import * as gameState from './state/gameState.js';
import {
  playSound,
  playComboSound,
  playSecretSound,
  playBuddyCheer,
  speakText,
  stopSpeaking,
  installAudioUnlock,
} from './audio/sound.js';
import { createSceneManager } from './engine/sceneManager.js';
import { buildMansionRoom } from './engine/mansionRoomBuilder.js';
import { createFpController } from './engine/fpController.js';
import { createFirstPersonHands } from './engine/firstPersonHands.js';
import { createBuddyCompanion } from './engine/buddyCompanion.js';
import { initRoomHub } from './ui/roomHub.js';
import { initDraftingOverlay } from './ui/draftingOverlay.js';
import { initWorkshopOverlay } from './ui/workshopOverlay.js';
import { initHud, showBuddyBubble } from './ui/hud.js';
import { initTouchControls } from './ui/touchControls.js';
import { initPuzzleInspector } from './ui/puzzleInspector.js';
import { initParentCorner } from './ui/parentCorner.js';

const ENTRY_SPAWN = {
  S: { x: 0, z: 3.3, yaw: 0 },
  N: { x: 0, z: -3.3, yaw: Math.PI },
  E: { x: 3.3, z: 0, yaw: Math.PI / 2 },
  W: { x: -3.3, z: 0, yaw: -Math.PI / 2 },
};

const OPPOSITE = { N: 'S', E: 'W', S: 'N', W: 'E' };

function bootstrap() {
  installAudioUnlock();
  const canvasHost = document.getElementById('canvas-host');
  const hudRoot = document.getElementById('hud-root');
  const reticleRoot = document.getElementById('reticle-root');
  const reticleDot = document.getElementById('reticle-dot');
  const inspectPromptRoot = document.getElementById('inspect-prompt-root');
  const touchControlsRoot = document.getElementById('touch-controls-root');
  const inspectorRoot = document.getElementById('puzzle-inspector-root');
  const draftingRoot = document.getElementById('drafting-root');
  const workshopRoot = document.getElementById('workshop-root');
  const hubRoot = document.getElementById('room-hub-root');
  const victoryRoot = document.getElementById('victory-root');
  const journalDialog = document.getElementById('clue-journal-dialog');
  const journalBody = document.getElementById('clue-journal-body');
  const parentDialog = document.getElementById('parent-dialog');
  const confirmResetDialog = document.getElementById('confirm-reset-dialog');

  const sceneManager = createSceneManager(canvasHost);
  if (sceneManager.device.isIOSSafari) {
    document.documentElement.classList.add('is-ios-safari');
  }

  const hands = createFirstPersonHands(THREE, sceneManager.camera, sceneManager.scene);
  const initialState = gameState.getState();
  const buddy = createBuddyCompanion(THREE, sceneManager.scene, {
    buddyId: initialState.activeBuddy || 'bear',
    hatId: initialState.activeHat || 'none',
  });

  function getActiveBuddyMeta() {
    const id = gameState.getState().activeBuddy || 'bear';
    return BUDDIES[id] || BUDDIES.bear;
  }

  let dayState = createDayState(initialState.dayNumber || 1, initialState, initialState.gradeMode);
  let currentRoomObj = null;
  let lastPromptId = '';
  let pettedThisRoom = false;

  let hub;
  let drafting;
  let workshop;
  let hud;
  let touch;
  let inspector;
  let parent;

  const controller = createFpController({
    camera: sceneManager.camera,
    domElement: sceneManager.renderer.domElement,
    onInteract: handleInteract,
  });

  function updateControlsActive() {
    const blocked =
      !hubRoot.hidden ||
      drafting?.isOpen() ||
      workshop?.isOpen() ||
      !victoryRoot.hidden ||
      inspector?.isOpen() ||
      journalDialog?.open ||
      parentDialog?.open ||
      confirmResetDialog?.open;
    controller.setInputEnabled(!blocked);
    touch?.setVisible(!blocked);
    hands.setVisible(!blocked);
    if (reticleRoot) reticleRoot.hidden = blocked;
    if (blocked) renderInspectPrompt(null);
  }

  function loadCurrentRoom3D(spawnDir = 'S') {
    const room = getCurrentRoom(dayState);
    if (!room) return;
    if (currentRoomObj) {
      currentRoomObj.dispose();
      currentRoomObj = null;
    }
    sceneManager.applyRoomTheme(room.palette || { skyBg: 0x10203f, ambientHex: 0xfff3d8 });
    currentRoomObj = buildMansionRoom(sceneManager.scene, room, dayState, {
      onShadowsDirty: () => sceneManager.requestShadowUpdate(),
    });
    sceneManager.requestShadowUpdate();
    const spawn = ENTRY_SPAWN[spawnDir] || ENTRY_SPAWN.S;
    pettedThisRoom = false;
    currentRoomObj.interactables.push(buddy.getInteractable());
    controller.setRoomData({
      spawn,
      bounds: currentRoomObj.bounds,
      colliders: currentRoomObj.colliders,
      interactables: currentRoomObj.interactables,
    });
    buddy.resetForRoom(spawn);
    lastPromptId = '';
    hud?.bind(() => dayState);
    hands.setHeldItem(dayState.tools.room46Key ? { id: 'room46Key', meshKind: 'key' } : dayState.tools.magnifier ? { id: 'magnifier', meshKind: 'magnifier' } : null);

    if (room.templateId === 'room46') {
      showRoom46Celebration();
    } else if (dayState.steps <= 0) {
      showDayEnded();
    } else if (hubRoot.hidden && room.secrets?.some((sec) => !sec.revealed)) {
      const bm = getActiveBuddyMeta();
      showBuddyBubble('Sniff sniff! Something shiny is hiding in this room!', bm.emoji);
    }
    updateControlsActive();
  }

  function celebrateBuddyLevelUp(res) {
    sceneManager.spawnConfetti(buddy.group.position, 28);
    sceneManager.triggerShake(0.06, 0.22);
    playSecretSound();
    const sticker = pickUnownedSticker(gameState.getState().collectedStickers);
    if (sticker?.id) gameState.collectSticker(sticker.id);
    hud?.showToast(`💛 Bond Lv ${res.level}! Unlocked ${res.trickName} +${res.bonusStars} ⭐${sticker ? ` & ${sticker.emoji} ${sticker.name} sticker!` : '!'}`);
  }

  function doPetBuddy() {
    const bm = getActiveBuddyMeta();
    hands.triggerAction('grab');
    buddy.pet();
    sceneManager.spawnHearts(buddy.group.position, 10);
    playBuddyCheer();
    hud?.showComicPop('AWW! 💛', 'rose');
    if (!pettedThisRoom) {
      pettedThisRoom = true;
      const bond = gameState.grantBuddyBond(1);
      if (bond.leveledUp) {
        celebrateBuddyLevelUp(bond);
        showBuddyBubble(`${bm.cheer} Bond Level ${bond.level}!`, bm.emoji);
      } else {
        showBuddyBubble(`Hehe! That tickles! (${bond.xpInLevel}/${bond.xpPerLevel} 💛)`, bm.emoji);
      }
    } else {
      showBuddyBubble('Hehe! That tickles! 💛', bm.emoji);
    }
    hud?.render();
    lastPromptId = '';
  }

  function doSniffSecret() {
    const cur = getCurrentRoom(dayState);
    const bm = getActiveBuddyMeta();
    let target = null;
    let label = 'next door';
    const unfoundSec = cur?.secrets?.find((sec) => !sec.revealed);
    if (unfoundSec) {
      target = currentRoomObj?.getInteractableById(`secret:${unfoundSec.id}`);
      label = unfoundSec.label || 'hidden secret';
    } else if (cur?.lever?.unlocked && !cur.lever.pulled) {
      target = currentRoomObj?.getInteractableById(`lever:${cur.lever.id}`);
      label = cur.lever.label || 'Red Lever';
    } else if (cur?.puzzle && !cur.puzzleSolved) {
      target = currentRoomObj?.getInteractableById('puzzle:main');
      label = cur.puzzle.title || 'puzzle';
    } else {
      target = currentRoomObj?.getInteractableById('door:N') || currentRoomObj?.interactables?.find((x) => x.kind === 'door');
      label = 'next door';
    }
    if (target) {
      buddy.leadTo(target.position);
      controller.faceTarget(target);
      playBuddyCheer();
      showBuddyBubble(`SNIFF SNIFF! Follow me to the ${label}!`, bm.emoji);
    } else {
      showBuddyBubble('Everything looks sparkling clean in here!', bm.emoji);
    }
  }

  function doFeedBuddy() {
    const bm = getActiveBuddyMeta();
    const res = gameState.feedBuddyTreat();
    if (!res.ok) {
      playSound('retry');
      showBuddyBubble('Solve a BC puzzle to earn a 🍓 Berry Treat!', bm.emoji);
      return;
    }
    hands.triggerAction('grab');
    buddy.doTrick(res.level);
    sceneManager.spawnHearts(buddy.group.position, 14);
    playBuddyCheer();
    if (res.leveledUp) {
      hud?.showComicPop(`BOND LV ${res.level}!`, 'gold');
      celebrateBuddyLevelUp(res);
      showBuddyBubble(`${bm.cheer} New trick: ${res.trickName}!`, bm.emoji);
    } else {
      hud?.showComicPop('YUM! 🍓', 'gold');
      showBuddyBubble(`Yum! Watch my ${res.trickName}! (${res.xpInLevel}/${res.xpPerLevel} 💛)`, bm.emoji);
    }
    hud?.render();
    lastPromptId = '';
  }

  function renderInspectPrompt(target) {
    if (!inspectPromptRoot) return;
    const treats = Number(gameState.getState().buddyTreats || 0);
    const tid = target
      ? (target.kind === 'buddy' ? `buddy:${treats}` : `${target.id}:${dayState.steps}`)
      : '';
    if (tid === lastPromptId) return;
    lastPromptId = tid;
    inspectPromptRoot.textContent = '';
    if (!target) {
      inspectPromptRoot.hidden = true;
      reticleDot?.classList.remove('is-focus');
      return;
    }
    reticleDot?.classList.add('is-focus');

    if (target.kind === 'buddy') {
      const row = document.createElement('div');
      row.className = 'buddy-action-row';
      const mkBtn = (text, fn) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'ui-btn inspect-cta';
        b.textContent = text;
        b.addEventListener('click', fn);
        return b;
      };
      row.append(
        mkBtn('💛 PET', doPetBuddy),
        mkBtn('🔎 SNIFF', doSniffSecret),
        mkBtn(`🍓 TREAT (${treats})`, doFeedBuddy),
      );
      inspectPromptRoot.appendChild(row);
      inspectPromptRoot.hidden = false;
      return;
    }

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ui-btn inspect-cta';
    if (target.kind === 'door') {
      const info = inspectDoor(dayState, target.dir);
      btn.textContent = info.status === 'draft'
        ? `[ PICK ROOM ]`
        : info.status === 'locked'
          ? `[ UNLOCK DOOR 🔑 ]`
          : info.status === 'antechamber_sealed'
            ? `[ VAULT SEALED ⚡ ]`
            : info.status === 'room46_ready'
              ? `[ ★ ENTER ROOM 46 ★ ]`
              : info.neighbor?.templateId === 'antechamber'
                ? `[ ENTER VAULT 🐻 ]`
                : `[ ENTER ] ${info.neighbor?.title?.toUpperCase() || 'ROOM'}`;
    } else if (target.kind === 'pickup') {
      btn.textContent = `[ PICK UP ] ${target.spec.title.toUpperCase()}`;
    } else if (target.kind === 'secret') {
      btn.textContent = `[ CHECK SECRET 🔎 ] ${target.spec.title.toUpperCase()}`;
    } else if (target.kind === 'note') {
      btn.textContent = `[ READ NOTE ]`;
    } else if (target.kind === 'lever') {
      btn.textContent = `[ PULL RED LEVER ⚡ ]`;
    } else if (target.kind === 'puzzle') {
      const cur = getCurrentRoom(dayState);
      btn.textContent = cur?.puzzleSolved
        ? `[ SOLVED ✓ ] ${target.spec.title.toUpperCase()}`
        : `[ PLAY PUZZLE ] ${target.spec.title.toUpperCase()}`;
    }
    btn.addEventListener('click', () => handleInteract(target));
    inspectPromptRoot.appendChild(btn);
    inspectPromptRoot.hidden = false;
  }

  function handleInteract(target) {
    if (!target) return;
    if (target.kind === 'buddy') {
      doPetBuddy();
      return;
    }
    const cur = getCurrentRoom(dayState);

    if (target.kind === 'door') {
      const info = inspectDoor(dayState, target.dir);
      if (info.status === 'antechamber_sealed' || info.status === 'blocked') {
        playSound('retry');
        hud?.showToast(`🔒 ${info.reason}`);
        return;
      }
      if (info.status === 'locked') {
        if (dayState.keys < 1) {
          playSound('retry');
          hud?.showToast('🔑 Locked door! Solve a BC room puzzle to earn a Golden Key.');
          return;
        }
        hands.triggerAction('unlockKey');
        playSound('keyTurn');
        hud?.showComicPop('CLICK!', 'sky');
        unlockDoor(dayState, target.dir);
        hud?.render();
        // Immediately proceed to drafting or entering!
        const after = inspectDoor(dayState, target.dir);
        if (after.status === 'draft') {
          drafting.openDoorDraft(dayState, target.dir, getDoorDraftOptions(dayState, target.dir), after.targetCoord);
          updateControlsActive();
        } else {
          moveThroughDoor(dayState, target.dir);
          loadCurrentRoom3D(OPPOSITE[target.dir]);
        }
        return;
      }
      if (info.status === 'draft') {
        hands.triggerAction('openDoor');
        playSound('inspect');
        drafting.openDoorDraft(dayState, target.dir, getDoorDraftOptions(dayState, target.dir), info.targetCoord);
        updateControlsActive();
        return;
      }
      if (info.status === 'open' || info.status === 'room46_ready') {
        hands.triggerAction('openDoor');
        playSound('doorOpen');
        hud?.showComicPop('CREAK!', 'gold');
        moveThroughDoor(dayState, target.dir);
        loadCurrentRoom3D(OPPOSITE[target.dir]);
        return;
      }
    }

    if (target.kind === 'pickup') {
      hands.triggerAction('grab');
      const got = collectRoomPickup(dayState, cur, target.pickupId);
      if (got) {
        currentRoomObj?.removePickupMesh(target.pickupId);
        sceneManager.spawnBurst(target.position, 0xfde047, 14);
        playSound(got.kind === 'room46Key' ? 'key' : 'pickup');
        hud?.showComicPop('SNATCH!', 'gold');
        hud?.showToast(`${got.emoji} Collected ${got.label}!`);
        hud?.render();
        if (got.kind === 'room46Key') {
          hands.setHeldItem({ id: 'room46Key', meshKind: 'key' });
          inspector.openDiscoveryView({
            tag: '👑 FINAL KEY FOUND!',
            emoji: '👑',
            title: 'You Found the Starlight Key!',
            story: 'You lifted the glowing Starlight Key right off the Spirit Bear Vault pedestal! The Northern Lights Observatory is just on the other side of the North Archway.',
            whatItDoes: 'Unlocks the golden ★ Room 46 ★ door straight ahead of you!',
            nextStep: 'Close this card and open the North Archway to win Day ' + dayState.dayNumber + '!',
            closeLabel: '✓ Open Room 46! →',
          });
          updateControlsActive();
        } else if (got.kind === 'key' && cur?.templateId === 'entrance') {
          inspector.openDiscoveryView({
            tag: '🔑 ITEM FOUND!',
            emoji: '🔑',
            title: 'You Found a Golden Key!',
            story: 'Ranger Maple left a spare Golden Key on the Welcome Hall stand for your first adventure!',
            whatItDoes: 'Golden Keys unlock any 🔒 Locked Door on the upper floors automatically when you tap the door.',
            nextStep: 'Next: Walk to any door (North, East, or West) and tap [ PICK ROOM ]!',
          });
          updateControlsActive();
        } else if (got.kind === 'steps') {
          hud?.showToast(`${got.emoji} Crunch! +${got.amount || 5} Steps added — lets you open more doors today!`);
        } else if (got.toolId === 'magnifier') {
          hands.setHeldItem({ id: 'magnifier', meshKind: 'magnifier' });
        }
        lastPromptId = '';
      }
      return;
    }

    if (target.kind === 'secret') {
      hands.triggerAction('grab');
      const res = revealRoomSecret(dayState, cur, target.secretId, gameState.getState().collectedStickers);
      if (res) {
        currentRoomObj?.markSecretRevealed?.(target.secretId);
        buddy.celebrate();
        sceneManager.spawnConfetti(target.position, 22);
        sceneManager.triggerShake(0.05, 0.2);
        playSecretSound();
        hud?.showComicPop('SECRET!', 'gold');
        if (res.starsEarned > 0) gameState.addMapleStars(res.starsEarned);
        if (res.sticker?.id) gameState.collectSticker(res.sticker.id);
        gameState.recordDailyQuestEvent('secret_2', 1);
        const bm = getActiveBuddyMeta();
        showBuddyBubble(`${bm.cheer} Found a secret!`, bm.emoji);

        const dp = gameState.getDailyProgress();
        const secretQuestLine = dp.secret_2 <= 2
          ? `🎯 Daily Quest: ${Math.min(2, dp.secret_2)}/2 Hidden Secrets found today!`
          : '🧭 Keep exploring! Open doors north to reach the Spirit Bear Vault.';

        if (res.sticker) {
          inspector.openDiscoveryView({
            tag: '✨ HIDDEN SECRET FOUND!',
            emoji: res.sticker.emoji,
            title: `Found ${res.sticker.name} Sticker!`,
            story: `Look what was hiding in the ${res.secret.label}! BC Fun Fact: ${res.sticker.fact}`,
            whatItDoes: `Saved forever in your ⭐ Sticker Album (+${res.starsEarned} Maple Stars)! Every sticker also adds a trophy to your Welcome Hall shelf.`,
            nextStep: secretQuestLine,
            actionLabel: '⭐ Open Sticker Album',
            onAction: () => { workshop.open('stickers'); updateControlsActive(); },
          });
        } else if (res.secret.rewardKind === 'key') {
          inspector.openDiscoveryView({
            tag: '✨ HIDDEN SECRET FOUND!',
            emoji: '🔑',
            title: 'Found a Hidden Golden Key!',
            story: `Ranger Maple tucked a spare key in the ${res.secret.label} for sharp-eyed explorers!`,
            whatItDoes: `🔑 Golden Keys unlock any 🔒 Locked Door on the upper floors (+${res.starsEarned} ⭐ Maple Stars for 🐾 Shop!).`,
            nextStep: secretQuestLine,
          });
        } else if (res.secret.rewardKind === 'steps') {
          inspector.openDiscoveryView({
            tag: '✨ HIDDEN SECRET FOUND!',
            emoji: '🥾',
            title: 'Found a Trail Snack Stash (+3 Steps)!',
            story: `You spotted a cozy snack stash hidden in the ${res.secret.label}!`,
            whatItDoes: `🥾 Steps let you walk through more doorways today (1 Step per door), plus +${res.starsEarned} ⭐ Maple Stars for 🐾 Shop!`,
            nextStep: secretQuestLine,
          });
        } else {
          inspector.openDiscoveryView({
            tag: '✨ HIDDEN SECRET FOUND!',
            emoji: '⭐',
            title: `Found +${res.starsEarned} Maple Stars!`,
            story: `You checked the ${res.secret.label} and uncovered sparkling Maple Stars hidden by Ranger Maple!`,
            whatItDoes: '⭐ Spend Maple Stars in the 🐾 Shop (top-left) to buy hats for your buddy, unlock Sea Otter / Snowy Owl / Red Fox buddies, decorate your Welcome Hall, or add Rare Rooms!',
            nextStep: secretQuestLine,
            actionLabel: '🐾 Open Buddy Shop',
            onAction: () => { workshop.open('buddy'); updateControlsActive(); },
          });
        }

        hud?.render();
        lastPromptId = '';
        updateControlsActive();
      }
      return;
    }

    if (target.kind === 'note') {
      const note = ESTATE_NOTES[target.noteId];
      if (!note) return;
      hands.triggerAction('inspect');
      playSound('inspect');
      gameState.recordPermanentNote(note);
      hud?.render();
      inspector.openNoteView(note);
      updateControlsActive();
      return;
    }

    if (target.kind === 'lever') {
      if (!cur?.lever?.unlocked) {
        playSound('retry');
        hud?.showToast(`🔒 Lever jammed! Solve the ${cur?.puzzle?.title || 'room puzzle'} first to free it.`);
        return;
      }
      if (cur.lever.pulled) {
        playSound('tap');
        hud?.showToast('✅ You already pulled this Red Vault Lever!');
        return;
      }
      hands.triggerAction('grab');
      playSound('doorOpen');
      playBuddyCheer();
      buddy.celebrate();
      sceneManager.spawnConfetti(target.position, 28);
      sceneManager.triggerShake(0.09, 0.3);
      hud?.showComicPop('KA-CHUNK!', 'rose');
      pullAntechamberLever(dayState, target.leverId);
      gameState.recordDailyQuestEvent('lever_or_vault', 1);
      gameState.addMapleStars(5);
      currentRoomObj?.markLeverPulled();
      const bm = getActiveBuddyMeta();
      showBuddyBubble('WHOA! The Spirit Bear Vault gate is wide open!', bm.emoji);
      inspector.openDiscoveryView({
        tag: '⚡ MAJOR STORY MOMENT!',
        emoji: '🔓',
        title: 'Spirit Bear Vault Unsealed!',
        story: 'KA-CHUNK! Pulling the Red Lever echoed through BC Explorer Lodge — the heavy stone gate at the top center just swung wide open!',
        whatItDoes: '🔓 Every doorway into the 🐻 Spirit Bear Vault (top center of your 🗺 MAP) is now unlocked, plus you earned +5 ⭐ Maple Stars!',
        nextStep: 'Open your 🗺 MAP or build rooms up to the Spirit Bear Vault to grab the 👑 Starlight Key for Room 46!',
        actionLabel: '🗺 Open Lodge Map',
        onAction: () => { drafting.openMap(dayState); updateControlsActive(); },
      });
      hud?.render();
      updateControlsActive();
      return;
    }

    if (target.kind === 'puzzle' && cur?.puzzle) {
      if (cur.puzzleSolved && cur.puzzle.type !== 'commissaryShop') {
        playSound('tap');
        hud?.showToast(`✅ Already solved ${cur.puzzle.title}!`);
        return;
      }
      playSound('inspect');
      controller.enterInspect(target);
      inspector.openWorkbench(
        { id: cur.templateId, title: cur.puzzle.title, emoji: cur.puzzle.emoji },
        cur.puzzle,
        {
          inventory: [],
          insertedItems: [],
          getCoins: () => dayState.coins,
          onBuyItem(itemId) {
            const res = buyCommissaryItem(dayState, itemId, cur);
            hud?.render();
            return res;
          },
        }
      );
      updateControlsActive();
    }
  }

  function openNotebook() {
    if (!journalDialog || !journalBody) return;
    const notes = gameState.getState().permanentNotes || [];
    journalBody.textContent = '';
    const head = document.createElement('div');
    head.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;';
    const title = document.createElement('h2');
    title.id = 'clue-journal-title';
    title.style.cssText = 'margin:0;font-family:var(--font-serif);';
    title.textContent = `📓 Permanent Estate Notebook (${notes.length})`;
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'ui-btn ui-btn-sm';
    closeBtn.textContent = '✕ Close';
    closeBtn.addEventListener('click', () => journalDialog.close());
    head.append(title, closeBtn);
    journalBody.appendChild(head);

    if (notes.length === 0) {
      const p = document.createElement('p');
      p.style.cssText = 'margin:0;color:var(--ink-muted);font-weight:700;';
      p.textContent = 'Read parchment notes on desks inside the manor — every mystery note is saved here permanently across Days!';
      journalBody.appendChild(p);
    } else {
      const list = document.createElement('div');
      list.style.cssText = 'display:grid;gap:10px;';
      notes.forEach((n) => {
        const card = document.createElement('div');
        card.className = 'mural-card';
        card.style.cssText = 'text-align:left;padding:12px;';
        const h = document.createElement('div');
        h.className = 'mural-title';
        h.textContent = `📜 ${n.title} — ${n.author}`;
        const b = document.createElement('div');
        b.style.cssText = 'font-size:0.9rem;font-family:var(--font-serif);margin-top:4px;';
        b.textContent = n.body;
        card.append(h, b);
        list.appendChild(card);
      });
      journalBody.appendChild(list);
    }
    journalDialog.showModal();
    updateControlsActive();
  }

  function showDayEnded() {
    victoryRoot.textContent = '';
    const card = document.createElement('div');
    card.className = 'victory-card';
    card.innerHTML = `
      <div style="font-size:3rem;">🌙</div>
      <h2 style="margin:0;font-family:var(--font-serif);">Time for Campfire Rest!</h2>
      <p style="margin:0;font-family:var(--font-serif);color:var(--ink-muted);">You used all your Steps for Day ${dayState.dayNumber}. Good news — all your BC Field Notes and learned puzzles are saved forever!</p>
    `;
    const btnRow = document.createElement('div');
    btnRow.style.cssText = 'display:flex;gap:8px;justify-content:center;flex-wrap:wrap;';
    const readBtn = document.createElement('button');
    readBtn.type = 'button';
    readBtn.className = 'ui-btn';
    readBtn.textContent = '🗣️ Read Aloud';
    readBtn.addEventListener('click', () => speakText(`Time for campfire rest! You used all your steps for Day ${dayState.dayNumber}. All your BC Field Notes are saved forever!`));
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ui-btn ui-btn-gold';
    btn.textContent = `🌅 Start Day ${dayState.dayNumber + 1}`;
    btn.addEventListener('click', () => {
      stopSpeaking();
      victoryRoot.hidden = true;
      startNewDay();
    });
    btnRow.append(readBtn, btn);
    card.appendChild(btnRow);
    victoryRoot.appendChild(card);
    victoryRoot.hidden = false;
    updateControlsActive();
  }

  function showRoom46Celebration() {
    playSound('escape');
    buddy.celebrate();
    sceneManager.spawnConfetti({ x: 0, y: 2.0, z: 0 }, 36);
    sceneManager.triggerShake(0.09, 0.3);
    const reward = gameState.recordRoom46Reached();
    gameState.addMapleStars(15);
    gameState.recordDailyQuestEvent('lever_or_vault', 1);
    const bonusSticker = pickUnownedSticker(gameState.getState().collectedStickers);
    if (bonusSticker?.id) gameState.collectSticker(bonusSticker.id);
    gameState.recordPermanentNote(ESTATE_NOTES.note_victory46);
    victoryRoot.textContent = '';
    const card = document.createElement('div');
    card.className = 'victory-card';
    card.innerHTML = `
      <div style="font-size:3.2rem;">🌌</div>
      <h2 style="margin:0;font-family:var(--font-serif);">Welcome to Room 46!</h2>
      <p style="margin:0;font-family:var(--font-serif);color:var(--ink);">Hooray! You found the Northern Lights Observatory on Day ${dayState.dayNumber}! Earned <strong>+15 ⭐ Maple Stars</strong>${bonusSticker ? ` and a rare <strong>${bonusSticker.emoji} ${bonusSticker.name}</strong> sticker` : ''}! Every future Day starts with <strong>+${reward.permanentKeysBonus} Golden Key</strong> &amp; <strong>+${reward.permanentStepsBonus} Steps</strong>.</p>
    `;
    const btnRow = document.createElement('div');
    btnRow.style.cssText = 'display:flex;gap:8px;justify-content:center;flex-wrap:wrap;';
    const readBtn = document.createElement('button');
    readBtn.type = 'button';
    readBtn.className = 'ui-btn';
    readBtn.textContent = '🗣️ Read Aloud';
    readBtn.addEventListener('click', () => speakText(`Hooray! Welcome to Room 46, the Northern Lights Observatory! You earned permanent extra keys and steps for every new day!`));
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ui-btn ui-btn-gold';
    btn.textContent = `🌅 Play Day ${dayState.dayNumber + 1}`;
    btn.addEventListener('click', () => {
      stopSpeaking();
      victoryRoot.hidden = true;
      startNewDay();
    });
    btnRow.append(readBtn, btn);
    card.appendChild(btnRow);
    victoryRoot.appendChild(card);
    victoryRoot.hidden = false;
    updateControlsActive();
  }

  function startNewDay() {
    const nextDay = gameState.advanceDay();
    const s = gameState.getState();
    dayState = createDayState(nextDay, s, s.gradeMode);
    hud?.clearToasts();
    hub?.hide();
    loadCurrentRoom3D('S');
    hud?.showToast(`🌅 Day ${nextDay} starts! Open a door to pick your first BC room.`);
  }

  function enterFreshEstate() {
    const s = gameState.getState();
    dayState = createDayState(s.dayNumber || 1, s, s.gradeMode);
    hud?.clearToasts();
    hub?.hide();
    loadCurrentRoom3D('S');
    hud?.showToast(`🏕️ Welcome to BC Explorer Lodge! Tap any door to pick a BC room.`);
  }

  function openHub() {
    stopSpeaking();
    inspector?.close();
    drafting?.close();
    workshop?.close();
    hud?.clearToasts();
    hud?.hide();
    hub?.show();
    updateControlsActive();
  }

  function guideNext() {
    const cur = getCurrentRoom(dayState);
    if (!cur) return;
    if (cur.pickups?.some((p) => !p.collected)) {
      const p = cur.pickups.find((x) => !x.collected);
      const t = currentRoomObj?.getInteractableById(`pickup:${p.id}`);
      if (t) { controller.faceTarget(t); hud?.showToast(`👀 Grab ${p.emoji} ${p.label} nearby!`); return; }
    }
    if (cur.lever?.unlocked && !cur.lever.pulled) {
      const t = currentRoomObj?.getInteractableById(`lever:${cur.lever.id}`);
      if (t) { controller.faceTarget(t); hud?.showToast(`⚡ Pull the ${cur.lever.label}!`); return; }
    }
    if (cur.puzzle && !cur.puzzleSolved) {
      const t = currentRoomObj?.getInteractableById('puzzle:main');
      if (t) { controller.faceTarget(t); hud?.showToast(`✨ Try the ${cur.puzzle.title}!`); return; }
    }
    const doorN = currentRoomObj?.getInteractableById('door:N');
    const doorAny = currentRoomObj?.interactables?.find((x) => x.kind === 'door');
    const nextDoor = doorN || doorAny;
    if (nextDoor) {
      controller.faceTarget(nextDoor);
      hud?.showToast(dayState.vaultUnlocked
        ? '🔓 Vault is OPEN! Head toward the 🐻 Spirit Bear Vault at the top!'
        : '🧭 Open this door to build closer to the 🐻 Vault & find 1 Red Lever!');
    }
  }

  drafting = initDraftingOverlay(draftingRoot, {
    onSelectDraft(dir, templateId) {
      const entered = draftAndEnterRoom(dayState, dir, templateId);
      if (entered) {
        loadCurrentRoom3D(OPPOSITE[dir]);
        hud?.showComicPop('BUILT!', 'sky');
        if (templateId === 'cabin') hud?.showToast('🏕️ Cozy Cabin rest! +8 Steps restored!');
      }
      updateControlsActive();
    },
    onCallDay: startNewDay,
    onClose: updateControlsActive,
  });

  workshop = initWorkshopOverlay(workshopRoot, {
    onChanged(category) {
      const s = gameState.getState();
      if (category === 'buddy' || category === 'hat') {
        buddy.setAppearance(s.activeBuddy || 'bear', s.activeHat || 'none');
        buddy.celebrate();
        playBuddyCheer();
      }
      if (category === 'theme') {
        const themeObj = HALL_THEMES[s.activeTheme] || HALL_THEMES.cedar;
        const ent = dayState.grid?.[3]?.[1];
        if (ent && themeObj?.palette) {
          ent.palette = { ...themeObj.palette };
        }
        const cur = getCurrentRoom(dayState);
        if (cur?.templateId === 'entrance') {
          loadCurrentRoom3D('S');
        }
      }
      if (category === 'rare_room') {
        dayState.unlockedRareRooms = [...(s.unlockedRareRooms || [])];
      }
      hub?.render();
      hud?.render();
    },
    onClose: updateControlsActive,
  });

  hub = initRoomHub(hubRoot, {
    onStartDay: enterFreshEstate,
    onOpenParent: () => parent.open(),
    onOpenWorkshop() { workshop.open('buddy'); updateControlsActive(); },
  });

  hud = initHud(hudRoot, {
    onOpenHub: openHub,
    onOpenMap() { drafting.openMap(dayState); updateControlsActive(); },
    onOpenWorkshop() { workshop.open('buddy'); updateControlsActive(); },
    onClaimDailyChest() {
      const res = gameState.claimDailyChest();
      if (res.ok) {
        buddy.celebrate();
        sceneManager.spawnConfetti({ x: 0, y: 1.6, z: 0 }, 30);
        playSecretSound();
        hud?.showComicPop('GIFT!', 'rose');
        hud?.showToast(`🎁 Daily Gift opened! +${res.starsAwarded} ⭐ Maple Stars!`);
        const bm = getActiveBuddyMeta();
        showBuddyBubble(`Yay! We earned ${res.starsAwarded} bonus Maple Stars!`, bm.emoji);
      } else {
        hud?.showToast(res.reason);
      }
      hud?.render();
    },
    onOpenNotes: openNotebook,
    onGuideNext: guideNext,
    onToggleNarration() {
      const next = !gameState.getState().narrationMuted;
      gameState.setOption('narrationMuted', next);
      if (next) stopSpeaking();
      else playSound('tap');
    },
    onOpenParent: () => parent.open(),
  });

  touch = initTouchControls(touchControlsRoot, {
    onMove: (nx, ny) => controller.setStickVector(nx, ny),
    onTurnLeft: () => controller.turnBy(Math.PI / 5),
    onTurnRight: () => controller.turnBy(-Math.PI / 5),
  });

  inspector = initPuzzleInspector(inspectorRoot, {
    onSolved(_art, wb, opts = {}) {
      const cur = getCurrentRoom(dayState);
      const res = applyPuzzleReward(dayState, cur, {
        usedHint: Boolean(opts.usedHint),
        ownedStickers: gameState.getState().collectedStickers,
      });
      const msg = typeof res === 'string' ? res : res?.message;
      const starsEarned = typeof res === 'object' ? (res?.starsEarned || 0) : 0;
      const comboStreak = typeof res === 'object' ? (res?.comboStreak || 1) : 1;
      const bonusSticker = typeof res === 'object' ? res?.bonusSticker : null;

      gameState.recordClueSolved({
        subject: wb.subject || 'math',
        topicId: wb.topicId || `${cur?.templateId}_${wb.type}`,
        prompt: `${wb.title}:${cur?.seed}`,
      });
      if (starsEarned > 0) gameState.addMapleStars(starsEarned);
      gameState.addBuddyTreats(1);
      gameState.recordBestCombo(comboStreak);
      if (bonusSticker?.id) gameState.collectSticker(bonusSticker.id);
      gameState.recordDailyQuestEvent('solve_2', 1);

      buddy.celebrate();
      playComboSound(comboStreak);
      sceneManager.spawnConfetti({ x: 0, y: 1.5, z: 0 }, 28);
      sceneManager.triggerShake(0.06, 0.22);
      hud?.showComicPop(comboStreak >= 2 ? `×${comboStreak} COMBO!` : 'SOLVED!', 'gold');
      const bm = getActiveBuddyMeta();
      showBuddyBubble(`${bm.cheer}${starsEarned ? ` +${starsEarned} ⭐` : ''} +1 🍓!`, bm.emoji);

      hud?.render();
      lastPromptId = '';

      const rewards = [];
      if (msg) rewards.push(msg);
      if (starsEarned > 0) rewards.push(`⭐ +${starsEarned} Maple Stars — spend in 🐾 Shop on hats, buddies & rare rooms!`);
      rewards.push('🍓 +1 Berry Treat — walk up to your buddy to feed them & unlock tricks!');
      if (bonusSticker) rewards.push(`${bonusSticker.emoji} Bonus Sticker: ${bonusSticker.name} — saved in your ⭐ Sticker Album!`);

      const nextStep = cur?.lever?.unlocked && !cur.lever.pulled
        ? '⚡ NEXT: Turn to the Red Lever on the wall right in this room and pull it to open the Spirit Bear Vault!'
        : dayState.vaultUnlocked
          ? '🔓 Vault is OPEN! Head to the 🐻 Spirit Bear Vault at the top center!'
          : '🧭 NEXT: Pick a door to keep building BC rooms toward the Spirit Bear Vault!';

      return { rewards, nextStep };
    },
    onClose() {
      controller.exitInspect();
      updateControlsActive();
    },
  });

  parent = initParentCorner(parentDialog, confirmResetDialog, {
    onChange() { hub?.render(); hud?.render(); },
  });

  [journalDialog, parentDialog, confirmResetDialog].forEach((d) => {
    d?.addEventListener('close', () => updateControlsActive());
  });

  // Live 3D Entrance Hall preview behind the Title screen
  loadCurrentRoom3D('S');
  hud.hide();
  hub.show();
  updateControlsActive();

  window.addEventListener('resize', () => sceneManager.resize());

  let lastTime = null;
  let elapsed = 0;
  function animate(now) {
    requestAnimationFrame(animate);
    const dt = lastTime === null ? 0.016 : Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    elapsed += dt;
    const ctrl = controller.update(dt);
    hands.update(dt, elapsed, ctrl);
    const curRoom = getCurrentRoom(dayState);
    let hintPos = null;
    if (curRoom?.secrets?.some((sec) => !sec.revealed)) {
      const s0 = curRoom.secrets.find((sec) => !sec.revealed);
      hintPos = currentRoomObj?.getInteractableById(`secret:${s0.id}`)?.position || null;
    } else if (curRoom?.puzzle && !curRoom.puzzleSolved) {
      hintPos = currentRoomObj?.getInteractableById('puzzle:main')?.position || null;
    }
    buddy.update(dt, elapsed, sceneManager.camera.position, sceneManager.camera.rotation.y, hintPos);
    currentRoomObj?.update(dt, elapsed);
    if (hubRoot.hidden && !drafting?.isOpen() && victoryRoot.hidden && !inspector.isOpen()) {
      renderInspectPrompt(ctrl.focusTarget);
    }
    sceneManager.renderFrame(dt, elapsed);
  }
  requestAnimationFrame(animate);

  window.EscapeApp = {
    sceneManager,
    controller,
    hands,
    buddy,
    state: gameState,
    startDay: enterFreshEstate,
    getDayState: () => dayState,
    getCurrentRoom: () => getCurrentRoom(dayState),
    openMap() { drafting.openMap(dayState); updateControlsActive(); },
    openWorkshop(tab = 'buddy') { workshop.open(tab); updateControlsActive(); },
    openHub,
    interactById(id) {
      const target = currentRoomObj?.getInteractableById(id);
      if (target) { controller.faceTarget(target); handleInteract(target); return true; }
      return false;
    },
  };
}

requestAnimationFrame(bootstrap);
