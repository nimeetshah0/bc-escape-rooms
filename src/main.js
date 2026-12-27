/* =====================================================================
   Mystery Manor Escape — Main Application Entry & Orchestrator
   3D First-Person Cozy Escape Rooms × BC Grade 2 & Grade 3 Curriculum
   ===================================================================== */

import { ESCAPE_ROOMS, getRoomById } from './data/rooms.js';
import { getRandomQuest } from './data/curriculum.js';
import * as gameState from './state/gameState.js';
import { playSound, stopSpeaking, installAudioUnlock } from './audio/sound.js';
import { createSceneManager } from './engine/sceneManager.js';
import { buildEscapeRoom } from './engine/roomBuilder.js';
import { createFpController } from './engine/fpController.js';
import { initRoomHub } from './ui/roomHub.js';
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
  const hubRoot = document.getElementById('room-hub-root');
  const victoryRoot = document.getElementById('victory-root');
  const recoveryRoot = document.getElementById('webgl-recovery-root');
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
  let currentRoomObj = null;
  let solvedIds = new Set();
  let roomQuests = new Map();
  let roomStartMs = 0;
  let escaping = false;
  let lastPromptId = '';

  let hub;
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
      !currentRoomDef ||
      !hubRoot.hidden ||
      !victoryRoot.hidden ||
      inspector?.isOpen() ||
      parentDialog?.open ||
      confirmResetDialog?.open ||
      escaping;
    controller.setInputEnabled(!blocked);
    touch?.setVisible(!blocked);
    if (reticleRoot) reticleRoot.hidden = blocked;
    if (blocked) renderInspectPrompt(null);
  }

  function renderInspectPrompt(target) {
    if (!inspectPromptRoot) return;
    const tid = target ? `${target.id}:${solvedIds.has(target.id) ? '1' : '0'}:${solvedIds.size >= (currentRoomDef?.artifacts.length || 99) ? 'K' : ''}` : '';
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
      const keyReady = solvedIds.size >= currentRoomDef.artifacts.length;
      btn.textContent = keyReady
        ? `🗝️ Unlock ${currentRoomDef.keyName}!`
        : `🚪 Door Locked (${solvedIds.size}/${currentRoomDef.artifacts.length} Clues)`;
    } else if (solvedIds.has(target.id)) {
      btn.textContent = `✅ ${target.spec.title} (Solved!)`;
    } else {
      btn.textContent = `🔍 Inspect ${target.spec.emoji} ${target.spec.title}`;
    }
    btn.addEventListener('click', () => handleInteract(target));
    inspectPromptRoot.appendChild(btn);
    inspectPromptRoot.hidden = false;
  }

  function handleInteract(target) {
    if (!target || !currentRoomDef || escaping) return;
    if (target.kind === 'door') {
      const total = currentRoomDef.artifacts.length;
      if (solvedIds.size < total) {
        playSound('retry');
        hud?.showToast(`🔒 Solve ${total - solvedIds.size} more clue${total - solvedIds.size === 1 ? '' : 's'} to unlock the ${currentRoomDef.keyName}!`);
        return;
      }
      triggerEscapeSequence();
      return;
    }
    if (solvedIds.has(target.id)) {
      playSound('tap');
      hud?.showToast(`✅ You already unlocked the ${target.spec.title}!`);
      return;
    }
    const q = roomQuests.get(target.id);
    if (!q) return;
    playSound('inspect');
    controller.enterInspect(target);
    inspector.open(target.spec, q);
    updateControlsActive();
  }

  function triggerEscapeSequence() {
    escaping = true;
    updateControlsActive();
    playSound('doorOpen');
    currentRoomObj?.openEscapeDoor();
    const dp = currentRoomDef.doorPos;
    sceneManager.spawnBurst({ x: dp.x, y: 1.5, z: dp.z + 0.5 }, 0xfde047, 28);
    sceneManager.spawnBurst({ x: dp.x, y: 1.8, z: dp.z + 0.5 }, 0xec4899, 20);
    sceneManager.spawnBurst({ x: dp.x, y: 1.8, z: dp.z + 0.5 }, 0x38bdf8, 20);

    const timeSec = Math.max(1, Math.round(((performance.now() - roomStartMs) / 1000) * 10) / 10);
    const res = gameState.recordRoomEscaped(currentRoomDef.id, {
      timeSec,
      trophyId: currentRoomDef.trophyId,
    });

    window.setTimeout(() => {
      playSound('escape');
      showVictory(timeSec, res);
    }, 1050);
  }

  function showVictory(timeSec, res) {
    if (!victoryRoot || !currentRoomDef) return;
    victoryRoot.textContent = '';
    const card = document.createElement('div');
    card.className = 'victory-card';

    const icon = document.createElement('div');
    icon.style.fontSize = '3.4rem';
    icon.textContent = currentRoomDef.trophyEmoji;

    const title = document.createElement('h2');
    title.style.margin = '0';
    title.textContent = `🎉 Escaped ${currentRoomDef.shortTitle}!`;

    const sub = document.createElement('p');
    sub.style.cssText = 'margin:0;color:var(--ink-muted);font-weight:800;';
    sub.textContent = `Time: ${timeSec}s${res?.isNewBest ? ' (NEW BEST!)' : ''} · ${currentRoomDef.trophyLabel} earned!`;

    const nextIdx = (ESCAPE_ROOMS.findIndex((r) => r.id === currentRoomDef.id) + 1) % ESCAPE_ROOMS.length;
    const nextRoom = ESCAPE_ROOMS[nextIdx];

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'ui-btn ui-btn-gold';
    nextBtn.textContent = `▶ Next: ${nextRoom.emoji} ${nextRoom.shortTitle}`;
    nextBtn.addEventListener('click', () => {
      victoryRoot.hidden = true;
      enterRoom(nextRoom.id);
    });

    const replayBtn = document.createElement('button');
    replayBtn.type = 'button';
    replayBtn.className = 'ui-btn ui-btn-primary';
    replayBtn.textContent = '🔄 Replay Fresh Clues';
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

    card.append(icon, title, sub, nextBtn, replayBtn, hubBtn);
    victoryRoot.appendChild(card);
    victoryRoot.hidden = false;
    updateControlsActive();
  }

  function enterRoom(roomId) {
    stopSpeaking();
    escaping = false;
    if (victoryRoot) victoryRoot.hidden = true;
    inspector?.close();

    if (currentRoomObj) {
      currentRoomObj.dispose();
      currentRoomObj = null;
    }

    currentRoomDef = getRoomById(roomId);
    solvedIds = new Set();
    roomQuests = new Map();
    const s = gameState.getState();
    const picked = new Set(gameState.getSeenPrompts());

    for (const art of currentRoomDef.artifacts) {
      const q = getRandomQuest(art.subject, s.gradeMode, null, s.topicStats, [...picked]);
      if (q?.prompt) picked.add(q.prompt);
      roomQuests.set(art.id, q);
    }

    sceneManager.applyRoomTheme(currentRoomDef.palette);
    currentRoomObj = buildEscapeRoom(sceneManager.scene, currentRoomDef);
    controller.setRoomData({
      spawn: currentRoomDef.spawn,
      bounds: currentRoomObj.bounds,
      colliders: currentRoomObj.colliders,
      interactables: currentRoomObj.interactables,
    });
    roomStartMs = performance.now();
    lastPromptId = '';

    hub?.hide();
    hud?.setRoom(currentRoomDef, solvedIds);
    hud?.showToast(`${currentRoomDef.emoji} Find all ${currentRoomDef.artifacts.length} clues to earn the ${currentRoomDef.keyName}!`);
    updateControlsActive();
  }

  function openHub() {
    stopSpeaking();
    escaping = false;
    inspector?.close();
    controller.exitInspect();
    hud?.hide();
    hub?.show();
    updateControlsActive();
  }

  function guideToNextClue() {
    if (!currentRoomObj || !currentRoomDef) return;
    const nextArt = currentRoomObj.interactables.find((it) => it.kind === 'artifact' && !solvedIds.has(it.id));
    if (nextArt) {
      controller.faceTarget(nextArt);
      hud?.showToast(`🧭 Look ahead: ${nextArt.spec.emoji} ${nextArt.spec.title}`);
    } else {
      const door = currentRoomObj.interactables.find((it) => it.kind === 'door');
      if (door) {
        controller.faceTarget(door);
        hud?.showToast(`🚪 Head to the glowing Escape Door!`);
      }
    }
  }

  hub = initRoomHub(hubRoot, {
    onEnterRoom: enterRoom,
    onOpenParent: () => parent.open(),
  });

  hud = initHud(hudRoot, {
    onOpenHub: openHub,
    onGuideNext: guideToNextClue,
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
    onSolved(art, quest) {
      solvedIds.add(art.id);
      currentRoomObj?.markArtifactSolved(art.id);
      gameState.recordClueSolved({
        subject: art.subject,
        topicId: quest?.topicId || null,
        prompt: quest?.prompt || null,
      });
      sceneManager.spawnBurst({ x: art.x, y: 1.45, z: art.z }, 0xfde047, 18);
      controller.exitInspect();
      hud?.render();
      lastPromptId = '';

      if (solvedIds.size >= currentRoomDef.artifacts.length) {
        playSound('key');
        hud?.showToast(`🗝️ ${currentRoomDef.keyName} Unlocked! Head to the glowing Escape Door!`);
      } else {
        hud?.showToast(`💎 Clue Gem ${solvedIds.size}/${currentRoomDef.artifacts.length} collected!`);
      }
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

  [parentDialog, confirmResetDialog].forEach((d) => {
    d?.addEventListener('close', () => updateControlsActive());
  });

  // Start inside Room 1 background gently behind Hub so canvas is warm & alive!
  const previewRoom = getRoomById('bakery');
  sceneManager.applyRoomTheme(previewRoom.palette);
  currentRoomObj = buildEscapeRoom(sceneManager.scene, previewRoom);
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
    currentRoomObj?.update(dt, elapsed);
    if (hubRoot.hidden && victoryRoot.hidden && !inspector.isOpen() && !escaping) {
      renderInspectPrompt(ctrl.focusTarget);
    }
    sceneManager.renderFrame(dt, elapsed);
  }
  requestAnimationFrame(animate);

  window.EscapeApp = {
    sceneManager,
    controller,
    state: gameState,
    enterRoom,
    openHub,
    getCurrentRoom: () => currentRoomDef,
    getSolvedCount: () => solvedIds.size,
  };
}

requestAnimationFrame(bootstrap);
