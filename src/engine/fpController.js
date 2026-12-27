/* =====================================================================
   Mystery Manor Escape — 3D First-Person Exploration Controller
   Zero Pointer Lock (works natively on iPadOS Safari + Desktop!):
   - Left thumbstick OR WASD / Arrow keys to walk
   - Drag anywhere on canvas to look around
   - Tap/click glowing artifacts, movable props, or loose items
   - Smooth inspect-camera zoom right up to the object while interacting
   ===================================================================== */

import * as THREE from 'three';
import { playSound } from '../audio/sound.js';

const EYE_HEIGHT = 1.48;
const WALK_SPEED = 3.7;
const PLAYER_RADIUS = 0.42;

export function createFpController({ camera, domElement, onInteract } = {}) {
  const pos = new THREE.Vector3(0, EYE_HEIGHT, 3.4);
  let yaw = 0;
  let pitch = -0.04;
  let stickX = 0;
  let stickY = 0;
  let inputEnabled = false;
  let inspectMode = false;

  const inspectCamPos = new THREE.Vector3();
  const inspectLookAt = new THREE.Vector3();
  let returnYaw = 0;
  let returnPitch = 0;
  let curLookAt = new THREE.Vector3();

  let bounds = { halfW: 4.6, halfD: 4.6 };
  let colliders = [];
  let interactables = [];

  const keys = new Set();
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();

  let dragPointerId = null;
  let lastDragX = 0;
  let lastDragY = 0;
  let dragMovedDist = 0;
  let bobPhase = 0;
  let bobAmp = 0;
  let prevYaw = 0;
  let prevPitch = -0.04;
  let velX = 0;
  let velZ = 0;
  let stepAccum = 0;
  const reducedMotion = typeof window !== 'undefined'
    && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);

  function setRoomData({ spawn, bounds: b, colliders: c, interactables: it }) {
    if (spawn) {
      pos.set(spawn.x || 0, EYE_HEIGHT, spawn.z || 3.4);
      yaw = spawn.yaw || 0;
      pitch = -0.04;
    }
    if (b) bounds = b;
    colliders = Array.isArray(c) ? c : [];
    interactables = Array.isArray(it) ? it : [];
    inspectMode = false;
    camera.position.copy(pos);
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
  }

  function resolveRoomCollisions(x, z) {
    let rx = Math.max(-bounds.halfW, Math.min(bounds.halfW, x));
    let rz = Math.max(-bounds.halfD, Math.min(bounds.halfD, z));
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < colliders.length; i++) {
        const c = colliders[i];
        if (c.type === 'circle') {
          const dx = rx - c.x;
          const dz = rz - c.z;
          const minDist = c.r + PLAYER_RADIUS;
          const dSq = dx * dx + dz * dz;
          if (dSq < minDist * minDist) {
            const d = Math.sqrt(dSq) || 0.0001;
            rx += (dx / d) * (minDist - d);
            rz += (dz / d) * (minDist - d);
          }
        }
      }
      rx = Math.max(-bounds.halfW, Math.min(bounds.halfW, rx));
      rz = Math.max(-bounds.halfD, Math.min(bounds.halfD, rz));
    }
    return { x: rx, z: rz };
  }

  function onKeyDown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) {
      keys.add(e.code);
    }
  }
  function onKeyUp(e) {
    keys.delete(e.code);
  }

  function onPointerDown(e) {
    if (!inputEnabled || inspectMode) return;
    if (dragPointerId !== null) return;
    dragPointerId = e.pointerId;
    lastDragX = e.clientX;
    lastDragY = e.clientY;
    dragMovedDist = 0;
  }

  function onPointerMove(e) {
    if (e.pointerId !== dragPointerId || !inputEnabled || inspectMode) return;
    const dx = e.clientX - lastDragX;
    const dy = e.clientY - lastDragY;
    lastDragX = e.clientX;
    lastDragY = e.clientY;
    dragMovedDist += Math.hypot(dx, dy);
    yaw -= dx * 0.0052;
    pitch = Math.max(-0.82, Math.min(0.82, pitch - dy * 0.0044));
  }

  function onPointerUp(e) {
    if (e.pointerId !== dragPointerId) return;
    dragPointerId = null;
    if (!inputEnabled || inspectMode) return;
    if (dragMovedDist < 12 && domElement) {
      const rect = domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hitMeshes = interactables.map((it) => it.hitMesh).filter(Boolean);
      const hits = raycaster.intersectObjects(hitMeshes, false);
      if (hits.length > 0) {
        const hitId = hits[0].object.userData?.interactId;
        const target = interactables.find((it) => it.id === hitId);
        if (target) onInteract?.(target);
      }
    }
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  domElement?.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);

  function setStickVector(x, y) {
    const mag = Math.hypot(x, y);
    if (mag < 0.08) {
      stickX = 0;
      stickY = 0;
      return;
    }
    const clamped = Math.min(1, mag);
    stickX = (x / mag) * clamped;
    stickY = (y / mag) * clamped;
  }

  function turnBy(rad) {
    if (inspectMode) return;
    yaw += Number(rad) || 0;
  }

  function enterInspect(target) {
    if (!target?.position) return;
    returnYaw = yaw;
    returnPitch = pitch;
    inspectMode = true;
    const tp = target.lookTarget || target.position;
    const dir = new THREE.Vector3(pos.x - tp.x, 0, pos.z - tp.z);
    if (dir.lengthSq() < 0.01) dir.set(0, 0, 1);
    dir.normalize();
    const right = new THREE.Vector3(-dir.z, 0, dir.x);
    const dist = target.kind === 'prop' ? 2.15 : 1.95;
    inspectCamPos.set(
      Math.max(-bounds.halfW, Math.min(bounds.halfW, tp.x + dir.x * dist + right.x * 0.4)),
      Math.max(1.15, Math.min(2.6, tp.y + 0.25)),
      Math.max(-bounds.halfD, Math.min(bounds.halfD, tp.z + dir.z * dist + right.z * 0.4))
    );
    inspectLookAt.set(tp.x + right.x * 0.34, tp.y, tp.z + right.z * 0.34);
    curLookAt.copy(inspectLookAt);
  }

  function exitInspect() {
    if (!inspectMode) return;
    inspectMode = false;
    yaw = returnYaw;
    pitch = returnPitch;
  }

  function faceTarget(target) {
    if (!target?.position) return;
    const dx = target.position.x - pos.x;
    const dz = target.position.z - pos.z;
    yaw = Math.atan2(-dx, -dz);
    const dy = target.position.y - pos.y;
    const flatDist = Math.max(0.5, Math.hypot(dx, dz));
    pitch = Math.max(-0.65, Math.min(0.45, Math.atan2(dy, flatDist)));
  }

  function findFocusTarget() {
    let best = null;
    let bestScore = Infinity;
    const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    for (let i = 0; i < interactables.length; i++) {
      const it = interactables[i];
      const dx = it.position.x - pos.x;
      const dz = it.position.z - pos.z;
      const dist = Math.hypot(dx, dz);
      const maxRange = (it.radius || 2.5) + 1.4;
      if (dist > maxRange) continue;
      const dot = (dx * forward.x + dz * forward.z) / Math.max(0.01, dist);
      if (dot < 0.3 && dist > 1.7) continue;
      // Prioritize loose collectible items when right next to them!
      const itemBonus = it.kind === 'item' ? -0.65 : 0;
      const score = dist - dot * 1.15 + itemBonus;
      if (score < bestScore) {
        bestScore = score;
        best = it;
      }
    }
    return best;
  }

  function update(dt) {
    const safeDt = Math.min(Math.max(Number(dt) || 0.016, 0.001), 0.05);
    const yawDelta = yaw - prevYaw;
    const pitchDelta = pitch - prevPitch;
    prevYaw = yaw;
    prevPitch = pitch;

    if (inspectMode) {
      camera.position.lerp(inspectCamPos, Math.min(1, safeDt * 6.5));
      curLookAt.lerp(inspectLookAt, Math.min(1, safeDt * 7.5));
      camera.lookAt(curLookAt);
      velX *= 0.8;
      velZ *= 0.8;
      return { focusTarget: null, pos: pos.clone(), yaw, moveSpeed: 0, yawDelta: 0, pitchDelta: 0, inspectMode: true };
    }

    let targetVx = 0;
    let targetVz = 0;
    if (inputEnabled) {
      let ix = stickX;
      let iz = stickY;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) iz -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) iz += 1;

      const mag = Math.hypot(ix, iz);
      if (mag > 0.05) {
        const nx = ix / Math.max(1, mag);
        const nz = iz / Math.max(1, mag);
        const sinY = Math.sin(yaw);
        const cosY = Math.cos(yaw);
        targetVx = (-sinY * -nz + cosY * nx) * WALK_SPEED;
        targetVz = (-cosY * -nz - sinY * nx) * WALK_SPEED;
      }
    }

    const accel = Math.min(1, safeDt * 11);
    velX += (targetVx - velX) * accel;
    velZ += (targetVz - velZ) * accel;
    const moveSpeed = Math.hypot(velX, velZ);

    if (moveSpeed > 0.05) {
      const safe = resolveRoomCollisions(pos.x + velX * safeDt, pos.z + velZ * safeDt);
      pos.x = safe.x;
      pos.z = safe.z;
      bobPhase += safeDt * (6.2 + moveSpeed * 1.15);
      bobAmp += (Math.min(1, moveSpeed / WALK_SPEED) - bobAmp) * Math.min(1, safeDt * 9);
      stepAccum += moveSpeed * safeDt;
      if (stepAccum >= 1.55) {
        stepAccum = 0;
        playSound('step');
      }
    } else {
      bobAmp *= Math.max(0, 1 - safeDt * 10);
      stepAccum = 0.9;
    }

    const bobY = reducedMotion ? 0 : Math.sin(bobPhase) * 0.022 * bobAmp;
    const bobRoll = reducedMotion ? 0 : Math.cos(bobPhase * 0.5) * 0.008 * bobAmp;
    camera.position.lerp(pos, Math.min(1, safeDt * 12));
    camera.position.y = EYE_HEIGHT + bobY;
    camera.rotation.set(pitch, yaw, bobRoll, 'YXZ');
    return {
      focusTarget: findFocusTarget(),
      pos: pos.clone(),
      yaw,
      moveSpeed,
      yawDelta,
      pitchDelta,
      inspectMode: false,
    };
  }

  function dispose() {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    domElement?.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerUp);
  }

  return {
    setRoomData,
    setStickVector,
    turnBy,
    enterInspect,
    exitInspect,
    faceTarget,
    setInputEnabled(flag) {
      inputEnabled = Boolean(flag);
      if (!inputEnabled) {
        keys.clear();
        stickX = 0;
        stickY = 0;
      }
    },
    isInspecting: () => inspectMode,
    getPlayerPos: () => pos.clone(),
    update,
    dispose,
  };
}
