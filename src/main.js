/* =====================================================================
   Mystery Manor Escape — Main Application Entry & Orchestrator
   Hands-On 3D Environmental Escape Rooms × BC Grade 2 & 3 Curriculum
   ===================================================================== */

import * as THREE from 'three';
import { ESCAPE_ROOMS, getRoomById } from './data/rooms.js';
import { getRoomStory } from './data/stories.js';
import {
  createDayFloorplan,
  getDraftChoices,
  draftRoomOnFloorplan,
  markFloorplanRoomEscaped,
  isRoom46Escaped,
} from './data/manorBlueprint.js';
import { generateRoomRun, computeNextHint } from './data/puzzleGenerator.js';
import * as gameState from './state/gameState.js';
import { playSound, stopSpeaking, installAudioUnlock } from './audio/sound.js';
import { createSceneManager } from './engine/sceneManager.js';
import { buildEscapeRoom } from './engine/roomBuilder.js';
import { createFpController } from './engine/fpController.js';
import { createFirstPersonHands } from './engine/firstPersonHands.js';
import { initRoomHub } from './ui/roomHub.js';
import { initStoryIntro } from './ui/storyIntro.js';
import { initDraftingOverlay } from './ui/draftingOverlay.js';
import { initHud } from './ui/hud.js';
import { initTouchControls } from './ui/touchControls.js';
import { initPuzzleInspector } from './ui/puzzleInspector.js';
import { initParentCorner } from './ui/parentCorner.js';

function bootstrap() {
  installAudioUnlock();
  const canvasHost = document.getElementById('canvas-host');
  const hudRoot = document.getElementById('hud-root');
  const reticleRoot = document.getElementById('reticle-root');
  const reticleDot = document.getElementById('reticle-dot');
  const inspectPromptRoot = document.getElementById('inspect-prompt-root');
  const touchControlsRoot = document.getElementById('touch-controls-root');
  const inspectorRoot = document.getElementById('puzzle-inspector-root');
  const storyIntroRoot = document.getElementById('story-intro-root');
  const draftingRoot = document.getElementById('drafting-root');
  const hubRoot = document.getElementById('room-hub-root');
  const victoryRoot = document.getElementById('victory-root');
  const recoveryRoot = document.getElementById('webgl-recovery-root');
  const journalDialog = document.getElementById('clue-journal-dialog');
  const journalBody = document.getElementById('clue-journal-body');
  const parentDialog = document.getElementById('parent-dialog');
  const confirmResetDialog = document.getElementById('confirm-reset-dialog');

  let recoveryTimer = null;
  function showRecovery(showBtn = false) {
    if (!recoveryRoot) return;
    recoveryRoot.textContent = '';
    const card = document.createElement('div');
    card.className = 'victory-card';
    const h = document.createElement('h2');
    h.style.margin = '0';
    h.textContent = '✨ Restoring Escape Room…';
    const p = document.createElement('p');
    p.style.cssText = 'margin:0;color:var(--ink-muted);font-weight:700;';
    p.textContent = showBtn ? 'Your saved badges and clues are safe. Tap to reload.' : 'Refreshing graphics memory…';
    card.append(h, p);
    if (showBtn) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ui-btn ui-btn-primary';
      b.textContent = 'Resume Escape Room';
      b.addEventListener('click', () => {
        const u = new URL(window.location.href);
        u.searchParams.set('ipadSafe', '1');
        window.location.href = u.toString();
      });
      card.appendChild(b);
    }
    recoveryRoot.appendChild(card);
    recoveryRoot.hidden = false;
  }

  const sceneManager = createSceneManager(canvasHost, {
    onContextLost() {
      gameState.persist();
      showRecovery(false);
      recoveryTimer = window.setTimeout(() => {
        if (sceneManager.isContextLost()) showRecovery(true);
      }, 4000);
    },
    onContextRestored() {
      if (recoveryTimer) window.clearTimeout(recoveryTimer);
      if (recoveryRoot) recoveryRoot.hidden = true;
    },
  });

  if (sceneManager.device.isIOSSafari) {
    document.documentElement.classList.add('is-ios-safari');
  }

  // Runtime room state
  let currentRoomDef = null;
  let currentStory = null;
  let currentRun = null;
  let currentRoomObj = null;
  let solvedIds = new Set();
  let inventory = [];
  let selectedItemId = null;
  let activatedProps = new Set();
  let revealedMaps = new Set();
  let insertedByWb = new Map();
  let discoveredClues = [];
  let roomStartMs = 0;
  let escaping = false;
  let lastPromptId = '';

  let floorplan = createDayFloorplan(gameState.getState().dayNumber || 1);
  let hub;
  let drafting;
  let storyIntro;
  let hud;
  let touch;
  let inspector;
  let parent;

  const hands = createFirstPersonHands(THREE, sceneManager.camera, sceneManager.scene);

  function syncHeldHand() {
    if (selectedItemId && currentRun?.items?.[selectedItemId]) {
      hands.setHeldItem(currentRun.items[selectedItemId]);
    } else {
      hands.setHeldItem(null);
    }
  }

  const controller = createFpController({
    camera: sceneManager.camera,
    domElement: sceneManager.renderer.domElement,
    onInteract: handleInteract,
  });

  function addClue(clue) {
    if (!clue?.id) return false;
    if (discoveredClues.some((c) => c.id === clue.id)) return false;
    discoveredClues.push(clue);
    return true;
  }

  function addItemToInventory(itemId) {
    if (!itemId || inventory.includes(itemId)) return false;
    inventory.push(itemId);
    selectedItemId = itemId;
    syncHeldHand();
    const spec = currentRun?.items?.[itemId];
    playSound(spec?.isMasterKey ? 'key' : 'pickup');
    if (spec?.isMasterKey && currentStory?.beats?.masterKey) {
      hud?.showToast(currentStory.beats.masterKey);
    } else {
      hud?.showToast(`🎒 Holding ${spec?.emoji || '✨'} ${spec?.name || itemId}!`);
    }
    hud?.render();
    return true;
  }

  function openJournal() {
    if (!journalDialog || !journalBody) return;
    journalBody.textContent = '';
    const head = document.createElement('div');
    head.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;';
    const title = document.createElement('h2');
    title.id = 'clue-journal-title';
    title.style.margin = '0';
    title.textContent = `📓 Clue Journal (${discoveredClues.length})`;
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'ui-btn ui-btn-sm';
    closeBtn.textContent = '✕ Close';
    closeBtn.addEventListener('click', () => journalDialog.close());
    head.append(title, closeBtn);
    journalBody.appendChild(head);

    if (currentStory) {
      const sCard = document.createElement('div');
      sCard.className = 'story-goal';
      sCard.style.marginBottom = '12px';
      sCard.textContent = `${currentStory.characterEmoji} ${currentStory.characterName}: ${currentStory.goalSummary}`;
      journalBody.appendChild(sCard);
    }

    if (discoveredClues.length === 0) {
      const empty = document.createElement('p');
      empty.style.cssText = 'margin:0;color:var(--ink-muted);font-weight:700;';
      empty.textContent = 'Explore the room! Slide paintings, push crates, read clocks, and check chalkboards to save clues here.';
      journalBody.appendChild(empty);
    } else {
      const list = document.createElement('div');
      list.style.cssText = 'display:grid;gap:8px;';
      discoveredClues.forEach((c) => {
        const row = document.createElement('div');
        row.className = 'clue-mini-pill';
        row.style.cssText = 'padding:12px 14px;font-size:0.94rem;';
        row.textContent = `${c.emoji} ${c.label}: ${c.value}`;
        list.appendChild(row);
      });
      journalBody.appendChild(list);
    }
    journalDialog.showModal();
    updateControlsActive();
  }

  function updateControlsActive() {
    const blocked =
      !currentRoomDef ||
      !hubRoot.hidden ||
      drafting?.isOpen() ||
      storyIntro?.isOpen() ||
      !victoryRoot.hidden ||
      inspector?.isOpen() ||
      journalDialog?.open ||
      parentDialog?.open ||
      confirmResetDialog?.open ||
      escaping;
    controller.setInputEnabled(!blocked);
    touch?.setVisible(!blocked);
    hands.setVisible(!blocked);
    if (reticleRoot) reticleRoot.hidden = blocked;
    if (blocked) renderInspectPrompt(null);
  }

  function renderInspectPrompt(target) {
    if (!inspectPromptRoot) return;
    const hasKey = currentRun ? inventory.includes(currentRun.masterKeyId) : false;
    const tid = target
      ? `${target.id}:${solvedIds.has(target.id) ? '1' : '0'}:${activatedProps.has(target.id) ? 'A' : '0'}:${hasKey ? 'K' : ''}`
      : '';
    if (tid === lastPromptId) return;
    lastPromptId = tid;
    inspectPromptRoot.textContent = '';
    if (!target || !currentRoomDef) {
      inspectPromptRoot.hidden = true;
      reticleDot?.classList.remove('is-focus');
      return;
    }
    reticleDot?.classList.add('is-focus');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ui-btn inspect-cta';
    if (target.kind === 'door') {
      btn.textContent = hasKey
        ? `[ UNLOCK ]  ${currentRoomDef.keyName.toUpperCase()}`
        : `[ LOCKED ]  ${currentRoomDef.keyName.toUpperCase()}`;
    } else if (target.kind === 'item') {
      btn.textContent = `[ TAKE ]  ${target.spec.title.toUpperCase()}`;
    } else if (target.kind === 'prop') {
      const p = target.propSpec;
      if (p.type === 'painting' && activatedProps.has(p.id)) {
        btn.textContent = `[ READ ]  BEHIND PAINTING`;
      } else if (p.type === 'crate' && activatedProps.has(p.id)) {
        btn.textContent = `[ READ ]  FLOOR TILE #${p.floorNumber}`;
      } else if (p.type === 'wallMap' && revealedMaps.has(p.id)) {
        btn.textContent = `[ READ ]  SECRET MAP TRAIL`;
      } else if (p.type === 'cupboard' && activatedProps.has(p.id)) {
        btn.textContent = `[ OPEN ]  ${p.label.toUpperCase()}`;
      } else if (p.type === 'rug' && activatedProps.has(p.id)) {
        btn.textContent = `[ LIFTED ]  ${p.label.toUpperCase()}`;
      } else {
        btn.textContent = `[ ${p.type === 'rug' ? 'LIFT' : p.type === 'crate' ? 'PUSH' : p.type === 'painting' ? 'SLIDE' : 'INSPECT'} ]  ${p.label.toUpperCase()}`;
      }
    } else if (solvedIds.has(target.id)) {
      btn.textContent = `[ SOLVED ]  ${target.spec.title.toUpperCase()}`;
    } else {
      btn.textContent = `[ USE ]  ${target.spec.title.toUpperCase()}`;
    }
    btn.addEventListener('click', () => handleInteract(target));
    inspectPromptRoot.appendChild(btn);
    inspectPromptRoot.hidden = false;
  }

  function handleInteract(target) {
    if (!target || !currentRoomDef || !currentRun || escaping) return;

    // 1. Escape Door
    if (target.kind === 'door') {
      if (!inventory.includes(currentRun.masterKeyId)) {
        playSound('retry');
        hud?.showToast(`🔒 Find the ${currentRoomDef.keyName} to unlock the door!`);
        return;
      }
      triggerEscapeSequence();
      return;
    }

    // 2. Physical collectible item sitting in 3D space
    if (target.kind === 'item') {
      hands.triggerAction('grab');
      currentRoomObj?.collectItemMesh(target.itemId);
      sceneManager.spawnBurst(target.position, 0xfde047, 16);
      addItemToInventory(target.itemId);
      lastPromptId = '';
      return;
    }

    // 3. Movable/inspectable environmental prop
    if (target.kind === 'prop') {
      const p = target.propSpec;
      if (p.type === 'rug') {
        if (!activatedProps.has(p.id)) {
          activatedProps.add(p.id);
          hands.triggerAction('grab');
          playSound('slide');
          const spawned = currentRoomObj?.activateProp(p.id) || [];
          const beat = currentStory?.beats?.rug;
          hud?.showToast(beat || (spawned.length > 0 ? '🧶 You lifted the rug corner — something glints underneath!' : '🧶 You lifted the rug corner!'));
        } else {
          playSound('tap');
          hud?.showToast('🧶 Nothing else under this rug corner.');
        }
        lastPromptId = '';
        return;
      }
      if (p.type === 'crate') {
        if (!activatedProps.has(p.id)) {
          activatedProps.add(p.id);
          hands.triggerAction('pushLeft');
          playSound('slide');
          currentRoomObj?.activateProp(p.id);
          if (p.clue) addClue(p.clue);
          hud?.showToast(currentStory?.beats?.crate || `📦 You pushed the ${p.label} aside! Check underneath!`);
          hud?.render();
        } else {
          controller.enterInspect(target);
          inspector.openClueView(p, { mapRevealed: false });
          updateControlsActive();
        }
        lastPromptId = '';
        return;
      }
      if (p.type === 'painting') {
        if (!activatedProps.has(p.id)) {
          activatedProps.add(p.id);
          hands.triggerAction('pushRight');
          playSound('slide');
          currentRoomObj?.activateProp(p.id);
          if (currentStory?.beats?.painting) hud?.showToast(currentStory.beats.painting);
        }
        if (p.clue) addClue(p.clue);
        hud?.render();
        controller.enterInspect(target);
        inspector.openClueView(p, {});
        updateControlsActive();
        lastPromptId = '';
        return;
      }
      if (p.type === 'cupboard') {
        if (!activatedProps.has(p.id)) {
          if (p.requiresItemId && !inventory.includes(p.requiresItemId)) {
            const reqSpec = currentRun.items[p.requiresItemId];
            playSound('retry');
            hud?.showToast(`🔒 Locked! You need the ${reqSpec?.emoji || '🔑'} ${reqSpec?.name || p.requiresItemId}.`);
            return;
          }
          activatedProps.add(p.id);
          hands.triggerAction(p.requiresItemId ? 'unlockKey' : 'openDoor');
          playSound(p.requiresItemId ? 'keyTurn' : 'creak');
          currentRoomObj?.activateProp(p.id);
          hud?.showToast(currentStory?.beats?.cupboard || `🗄️ Opened the ${p.label}! Grab what's on the shelf!`);
        } else {
          playSound('tap');
          hud?.showToast(`🗄️ The ${p.label} is open.`);
        }
        lastPromptId = '';
        return;
      }
      if (p.type === 'clock' || p.type === 'chalkboard') {
        activatedProps.add(p.id);
        playSound('inspect');
        if (p.clue) addClue(p.clue);
        hud?.render();
        controller.enterInspect(target);
        inspector.openClueView(p, {});
        updateControlsActive();
        return;
      }
      if (p.type === 'wallMap') {
        activatedProps.add(p.id);
        playSound('inspect');
        controller.enterInspect(target);
        inspector.openClueView(p, {
          mapRevealed: revealedMaps.has(p.id),
          hasMagnifier: !p.requiresItemId || inventory.includes(p.requiresItemId),
        });
        updateControlsActive();
        return;
      }
    }

    // 4. Blender Artifact -> Hands-On Workbench
    if (solvedIds.has(target.id)) {
      playSound('tap');
      hud?.showToast(`✅ You already completed the ${target.spec.title}!`);
      return;
    }
    const wb = currentRun.workbenches[target.id];
    if (!wb) return;
    playSound('inspect');
    controller.enterInspect(target);
    const ins = insertedByWb.get(wb.id) || [];
    const safeClues = discoveredClues.filter((c) => typeof c.safeSlot === 'number');
    inspector.openWorkbench(target.spec, wb, {
      inventory: [...inventory],
      insertedItems: ins,
      items: currentRun.items,
      clues: safeClues.length > 0 ? safeClues : discoveredClues,
    });
    updateControlsActive();
  }

  function triggerEscapeSequence() {
    escaping = true;
    if (currentRun?.items?.[currentRun.masterKeyId]) {
      hands.setHeldItem(currentRun.items[currentRun.masterKeyId]);
    }
    hands.setVisible(true);
    hands.triggerAction('unlockKey');
    playSound('keyTurn');
    currentRoomObj?.openEscapeDoor();
    const dp = currentRoomDef.doorPos;
    sceneManager.spawnBurst({ x: dp.x, y: 1.5, z: dp.z + 0.5 }, 0xfde047, 28);
    sceneManager.spawnBurst({ x: dp.x, y: 1.8, z: dp.z + 0.5 }, 0xec4899, 20);
    sceneManager.spawnBurst({ x: dp.x, y: 1.8, z: dp.z + 0.5 }, 0x38bdf8, 20);

    const timeSec = Math.max(1, Math.round(((performance.now() - roomStartMs) / 1000) * 10) / 10);
    markFloorplanRoomEscaped(floorplan, currentRoomDef.id);
    const res = gameState.recordRoomEscaped(currentRoomDef.id, {
      timeSec,
      trophyId: currentRoomDef.trophyId,
    });

    window.setTimeout(() => {
      playSound('doorOpen');
    }, 280);

    window.setTimeout(() => {
      playSound('escape');
      showVictory(timeSec, res);
    }, 1250);
  }

  function showVictory(timeSec, res) {
    if (!victoryRoot || !currentRoomDef) return;
    victoryRoot.textContent = '';
    const card = document.createElement('div');
    card.className = 'victory-card';

    const icon = document.createElement('div');
    icon.style.fontSize = '3.4rem';
    icon.textContent = currentStory?.characterEmoji || currentRoomDef.trophyEmoji;

    const title = document.createElement('h2');
    title.style.margin = '0';
    title.textContent = currentStory?.victoryTitle || `🎉 Escaped ${currentRoomDef.shortTitle}!`;

    const epilogue = document.createElement('p');
    epilogue.style.cssText = 'margin:0;color:var(--ink);font-weight:700;line-height:1.45;';
    epilogue.textContent = currentStory?.victoryBody || '';

    const sub = document.createElement('p');
    sub.style.cssText = 'margin:0;color:var(--ink-muted);font-weight:800;font-size:0.88rem;';
    sub.textContent = `Time: ${timeSec}s${res?.isNewBest ? ' (NEW BEST!)' : ''} · ${currentRoomDef.trophyLabel} earned!`;

    const finished46 = isRoom46Escaped(floorplan);
    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'ui-btn ui-btn-gold';
    nextBtn.textContent = finished46
      ? `🌅 Begin Day ${floorplan.dayNumber + 1}`
      : '🗺 Draft Next Wing Blueprint →';
    nextBtn.addEventListener('click', () => {
      victoryRoot.hidden = true;
      if (finished46) {
        const nextDay = gameState.advanceDay();
        floorplan = createDayFloorplan(nextDay);
      }
      drafting?.openDrafting(floorplan, getDraftChoices(floorplan));
      updateControlsActive();
    });

    const replayBtn = document.createElement('button');
    replayBtn.type = 'button';
    replayBtn.className = 'ui-btn ui-btn-primary';
    replayBtn.textContent = '🔄 Replay Fresh Puzzles';
    replayBtn.addEventListener('click', () => {
      victoryRoot.hidden = true;
      enterRoom(currentRoomDef.id);
    });

    const hubBtn = document.createElement('button');
    hubBtn.type = 'button';
    hubBtn.className = 'ui-btn';
    hubBtn.textContent = '🏠 Back to Rooms';
    hubBtn.addEventListener('click', () => {
      victoryRoot.hidden = true;
      openHub();
    });

    card.append(icon, title, epilogue, sub, nextBtn, replayBtn, hubBtn);
    victoryRoot.appendChild(card);
    victoryRoot.hidden = false;
    updateControlsActive();
  }

  function enterRoom(roomId, seed = null) {
    stopSpeaking();
    escaping = false;
    if (victoryRoot) victoryRoot.hidden = true;
    inspector?.close();
    hud?.clearToasts();

    if (currentRoomObj) {
      currentRoomObj.dispose();
      currentRoomObj = null;
    }

    currentRoomDef = getRoomById(roomId);
    currentStory = getRoomStory(currentRoomDef.id);
    draftRoomOnFloorplan(floorplan, currentRoomDef.id);
    const s = gameState.getState();
    currentRun = generateRoomRun(currentRoomDef.id, s.gradeMode, seed);
    solvedIds = new Set();
    inventory = [];
    selectedItemId = null;
    hands.setHeldItem(null);
    activatedProps = new Set();
    revealedMaps = new Set();
    insertedByWb = new Map();
    discoveredClues = [];

    sceneManager.applyRoomTheme(currentRoomDef.palette);
    currentRoomObj = buildEscapeRoom(sceneManager.scene, currentRoomDef, currentRun, {
      onShadowsDirty: () => sceneManager.requestShadowUpdate(),
    });
    sceneManager.requestShadowUpdate();
    controller.setRoomData({
      spawn: currentRoomDef.spawn,
      bounds: currentRoomObj.bounds,
      colliders: currentRoomObj.colliders,
      interactables: currentRoomObj.interactables,
    });
    roomStartMs = performance.now();
    lastPromptId = '';

    hub?.hide();
    hud?.setRoom(currentRoomDef, currentRun, () => ({
      inventory,
      solvedIds,
      discoveredClues,
      selectedItemId,
    }));
    storyIntro?.show(currentRoomDef, currentStory);
    updateControlsActive();
  }

  function openHub() {
    stopSpeaking();
    escaping = false;
    inspector?.close();
    drafting?.close();
    storyIntro?.hide();
    hud?.clearToasts();
    controller.exitInspect();
    hud?.hide();
    hub?.show();
    updateControlsActive();
  }

  function guideToNextClue() {
    if (!currentRoomObj || !currentRun) return;
    const hint = computeNextHint(currentRun, {
      inventory,
      solvedIds,
      activatedProps,
      revealedMaps,
    });
    const target = currentRoomObj.getInteractableById(hint.targetId);
    if (target) controller.faceTarget(target);
    hud?.showToast(hint.message);
  }

  storyIntro = initStoryIntro(storyIntroRoot, {
    onStart() {
      hud?.showToast(`${currentStory?.characterEmoji || '✨'} ${currentStory?.characterName || 'Friend'}: Use your hands to search the room!`);
      updateControlsActive();
    },
  });

  drafting = initDraftingOverlay(draftingRoot, {
    onDraftRoom(roomId) {
      enterRoom(roomId);
    },
    onNewDay() {
      const nextDay = gameState.advanceDay();
      floorplan = createDayFloorplan(nextDay);
      drafting.openDrafting(floorplan, getDraftChoices(floorplan));
      updateControlsActive();
    },
    onClose() {
      if (!currentRoomDef) hub?.show();
      updateControlsActive();
    },
  });

  hub = initRoomHub(hubRoot, {
    onEnterRoom: (id) => enterRoom(id),
    onOpenDrafting() {
      drafting.openDrafting(floorplan, getDraftChoices(floorplan));
      updateControlsActive();
    },
    onOpenParent: () => parent.open(),
  });

  hud = initHud(hudRoot, {
    onOpenHub: openHub,
    onOpenFloorplan() {
      drafting.openFloorplan(floorplan);
      updateControlsActive();
    },
    onGuideNext: guideToNextClue,
    onOpenJournal: openJournal,
    onSelectItem(itemId) {
      selectedItemId = itemId;
      syncHeldHand();
      if (itemId) hands.triggerAction('inspect');
      hud?.render();
    },
    onToggleNarration() {
      const next = !gameState.getState().narrationMuted;
      gameState.setOption('narrationMuted', next);
      if (next) stopSpeaking();
      else playSound('tap');
    },
    onToggleSound() {
      const next = !gameState.getState().muted;
      gameState.setOption('muted', next);
      if (next) stopSpeaking();
      else playSound('tap');
    },
    onOpenParent: () => parent.open(),
  });

  touch = initTouchControls(touchControlsRoot, {
    onMove(nx, ny) {
      controller.setStickVector(nx, ny);
    },
    onTurnLeft() {
      controller.turnBy(Math.PI / 5);
    },
    onTurnRight() {
      controller.turnBy(-Math.PI / 5);
    },
  });

  inspector = initPuzzleInspector(inspectorRoot, {
    onInsertItem(wbId, itemId) {
      const arr = insertedByWb.get(wbId) || [];
      if (!arr.includes(itemId)) arr.push(itemId);
      insertedByWb.set(wbId, arr);
      if (selectedItemId === itemId) selectedItemId = null;
      hud?.render();
    },
    onUseMagnifier(propSpec) {
      revealedMaps.add(propSpec.id);
      hands.triggerAction('inspect');
      currentRoomObj?.revealWallMap(propSpec.id);
      if (propSpec.clue) addClue(propSpec.clue);
      if (currentStory?.beats?.map) hud?.showToast(currentStory.beats.map);
      hud?.render();
    },
    onSolved(art, wb) {
      const wasFirst = solvedIds.size === 0;
      solvedIds.add(art.id);
      currentRoomObj?.markArtifactSolved(art.id);
      gameState.recordClueSolved({
        subject: wb.subject || art.subject,
        topicId: `${currentRoomDef.id}_${wb.type}`,
        prompt: `${wb.title}:${wb.id}`,
      });
      sceneManager.spawnBurst({ x: art.x, y: 1.45, z: art.z }, 0xfde047, 22);
      controller.exitInspect();
      if (wb.rewardItemId) {
        addItemToInventory(wb.rewardItemId);
      } else if (wasFirst && currentStory?.beats?.firstSolve) {
        hud?.showToast(currentStory.beats.firstSolve);
      }
      hud?.render();
      lastPromptId = '';
      updateControlsActive();
    },
    onClose() {
      controller.exitInspect();
      updateControlsActive();
    },
  });

  parent = initParentCorner(parentDialog, confirmResetDialog, {
    onChange() {
      hub?.render();
      hud?.render();
    },
  });

  [journalDialog, parentDialog, confirmResetDialog].forEach((d) => {
    d?.addEventListener('close', () => updateControlsActive());
  });

  // Live sunlit Room 1 preview behind Hub
  const previewRoom = getRoomById('bakery');
  const previewRun = generateRoomRun('bakery', 2, 1001);
  sceneManager.applyRoomTheme(previewRoom.palette);
  currentRoomObj = buildEscapeRoom(sceneManager.scene, previewRoom, previewRun, {
    onShadowsDirty: () => sceneManager.requestShadowUpdate(),
  });
  sceneManager.requestShadowUpdate();
  controller.setRoomData({
    spawn: previewRoom.spawn,
    bounds: currentRoomObj.bounds,
    colliders: currentRoomObj.colliders,
    interactables: currentRoomObj.interactables,
  });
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
    if (hubRoot.hidden && !drafting?.isOpen() && !storyIntro?.isOpen() && victoryRoot.hidden && !inspector.isOpen() && !escaping) {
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
    enterRoom,
    skipStoryIntro() {
      storyIntro?.hide();
      updateControlsActive();
    },
    openDrafting() {
      hub?.hide();
      drafting?.openDrafting(floorplan, getDraftChoices(floorplan));
      updateControlsActive();
    },
    openFloorplan() {
      drafting?.openFloorplan(floorplan);
      updateControlsActive();
    },
    getFloorplan: () => floorplan,
    openHub,
    getCurrentRoom: () => currentRoomDef,
    getStory: () => currentStory,
    getRun: () => currentRun,
    getInventory: () => [...inventory],
    getDiscoveredClues: () => [...discoveredClues],
    getActivatedProps: () => [...activatedProps],
    getSolvedCount: () => solvedIds.size,
    interactById(id) {
      const target = currentRoomObj?.getInteractableById(id);
      if (target) {
        controller.faceTarget(target);
        handleInteract(target);
        return true;
      }
      return false;
    },
  };
}

requestAnimationFrame(bootstrap);
