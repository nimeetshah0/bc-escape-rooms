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
  applyPuzzleReward,
  pullAntechamberLever,
  buyCommissaryItem,
} from './data/mansionEngine.js';
import * as gameState from './state/gameState.js';
import { playSound, speakText, stopSpeaking, installAudioUnlock } from './audio/sound.js';
import { createSceneManager } from './engine/sceneManager.js';
import { buildMansionRoom } from './engine/mansionRoomBuilder.js';
import { createFpController } from './engine/fpController.js';
import { createFirstPersonHands } from './engine/firstPersonHands.js';
import { initRoomHub } from './ui/roomHub.js';
import { initDraftingOverlay } from './ui/draftingOverlay.js';
import { initHud } from './ui/hud.js';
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

  let dayState = createDayState(gameState.getState().dayNumber || 1, gameState.getState(), gameState.getState().gradeMode);
  let currentRoomObj = null;
  let lastPromptId = '';

  let hub;
  let drafting;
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
    controller.setRoomData({
      spawn,
      bounds: currentRoomObj.bounds,
      colliders: currentRoomObj.colliders,
      interactables: currentRoomObj.interactables,
    });
    lastPromptId = '';
    hud?.bind(() => dayState);
    hands.setHeldItem(dayState.tools.room46Key ? { id: 'room46Key', meshKind: 'key' } : dayState.tools.magnifier ? { id: 'magnifier', meshKind: 'magnifier' } : null);

    if (room.templateId === 'room46') {
      showRoom46Celebration();
    } else if (dayState.steps <= 0) {
      showDayEnded();
    }
    updateControlsActive();
  }

  function renderInspectPrompt(target) {
    if (!inspectPromptRoot) return;
    const tid = target ? `${target.id}:${dayState.steps}` : '';
    if (tid === lastPromptId) return;
    lastPromptId = tid;
    inspectPromptRoot.textContent = '';
    if (!target) {
      inspectPromptRoot.hidden = true;
      reticleDot?.classList.remove('is-focus');
      return;
    }
    reticleDot?.classList.add('is-focus');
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
        } else if (got.toolId === 'magnifier') {
          hands.setHeldItem({ id: 'magnifier', meshKind: 'magnifier' });
        }
        lastPromptId = '';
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
      hud?.showComicPop('KA-CHUNK!', 'rose');
      pullAntechamberLever(dayState, target.leverId);
      currentRoomObj?.markLeverPulled();
      hud?.showToast('🔓 SPIRIT BEAR VAULT UNLOCKED! Head to the top center room!');
      hud?.render();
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
    const reward = gameState.recordRoom46Reached();
    gameState.recordPermanentNote(ESTATE_NOTES.note_victory46);
    victoryRoot.textContent = '';
    const card = document.createElement('div');
    card.className = 'victory-card';
    card.innerHTML = `
      <div style="font-size:3.2rem;">🌌</div>
      <h2 style="margin:0;font-family:var(--font-serif);">Welcome to Room 46!</h2>
      <p style="margin:0;font-family:var(--font-serif);color:var(--ink);">Hooray! You explored BC Explorer Lodge and found the Northern Lights Observatory on Day ${dayState.dayNumber}! From now on, every Day starts with <strong>+${reward.permanentKeysBonus} Golden Key</strong> and <strong>+${reward.permanentStepsBonus} extra Steps</strong>.</p>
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

  hub = initRoomHub(hubRoot, {
    onStartDay: enterFreshEstate,
    onOpenParent: () => parent.open(),
  });

  hud = initHud(hudRoot, {
    onOpenHub: openHub,
    onOpenMap() { drafting.openMap(dayState); updateControlsActive(); },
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
    onSolved(_art, wb) {
      const cur = getCurrentRoom(dayState);
      const rewardMsg = applyPuzzleReward(dayState, cur);
      gameState.recordClueSolved({
        subject: wb.subject || 'math',
        topicId: wb.topicId || `${cur?.templateId}_${wb.type}`,
        prompt: `${wb.title}:${cur?.seed}`,
      });
      sceneManager.spawnBurst({ x: 0, y: 1.4, z: 0 }, 0xfde047, 22);
      hud?.showComicPop('SOLVED!', 'gold');
      controller.exitInspect();
      hud?.render();
      if (rewardMsg) hud?.showToast(rewardMsg);
      lastPromptId = '';
      updateControlsActive();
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
    state: gameState,
    startDay: enterFreshEstate,
    getDayState: () => dayState,
    getCurrentRoom: () => getCurrentRoom(dayState),
    openMap() { drafting.openMap(dayState); updateControlsActive(); },
    openHub,
    interactById(id) {
      const target = currentRoomObj?.getInteractableById(id);
      if (target) { controller.faceTarget(target); handleInteract(target); return true; }
      return false;
    },
  };
}

requestAnimationFrame(bootstrap);
