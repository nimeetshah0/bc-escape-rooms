/* =====================================================================
   Mystery Manor Escape — Articulated 3D First-Person Hands
   Attaches sculpted left & right hands (cozy sweater cuffs, palms,
   thumbs, articulated fingers) directly to the camera so players see
   their own hands reaching, pushing paintings/crates, opening cupboards,
   holding collected 3D items, and turning keys in locks!
   Zero shadow-map overhead (old-iPad friendly!).
   ===================================================================== */

import { createToonGradientMap } from './pbrTextures.js';

function addHandOutline(THREE, mesh, inkHullMat, scale = 1.06) {
  const hull = new THREE.Mesh(mesh.geometry, inkHullMat);
  hull.scale.setScalar(scale);
  hull.raycast = () => {};
  mesh.add(hull);
}

function buildHandRig(THREE, isRight, skinMat, cuffMat, sleeveMat, inkHullMat) {
  const side = isRight ? 1 : -1;
  const root = new THREE.Group();
  root.name = isRight ? 'FP_Hand_Right' : 'FP_Hand_Left';

  // Cozy blazer sleeve + rolled ribbed linen cuff
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.068, 0.24, 12), sleeveMat);
  sleeve.rotation.x = Math.PI / 2;
  sleeve.position.set(0, -0.015, 0.16);
  addHandOutline(THREE, sleeve, inkHullMat, 1.055);
  root.add(sleeve);

  const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.053, 0.018, 8, 16), cuffMat);
  cuff.position.set(0, -0.01, 0.045);
  addHandOutline(THREE, cuff, inkHullMat, 1.07);
  root.add(cuff);

  // Palm
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.042, 0.115), skinMat);
  palm.position.set(0, 0, -0.02);
  addHandOutline(THREE, palm, inkHullMat, 1.06);
  root.add(palm);

  // Rounded wrist bridge
  const wrist = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), skinMat);
  wrist.scale.set(1.05, 0.62, 0.9);
  wrist.position.set(0, -0.004, 0.03);
  addHandOutline(THREE, wrist, inkHullMat, 1.06);
  root.add(wrist);

  // Thumb pivot with rounded fingertip cap
  const thumbPivot = new THREE.Group();
  thumbPivot.position.set(-side * 0.05, 0.002, -0.015);
  const thumb = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.064, 8), skinMat);
  thumb.rotation.x = -Math.PI / 2;
  thumb.rotation.z = side * 0.52;
  thumb.position.set(-side * 0.018, 0, -0.025);
  addHandOutline(THREE, thumb, inkHullMat, 1.09);
  const thumbCap = new THREE.Mesh(new THREE.SphereGeometry(0.0125, 8, 7), skinMat);
  thumbCap.position.set(-side * 0.033, 0, -0.053);
  addHandOutline(THREE, thumbCap, inkHullMat, 1.11);
  thumbPivot.add(thumb, thumbCap);
  root.add(thumbPivot);

  // 4 articulated fingers (base + tip joints + rounded sphere fingertip caps!)
  const fingerPivots = [];
  const offsets = [-0.034, -0.011, 0.012, 0.034];
  const lengths = [0.056, 0.068, 0.064, 0.052];
  offsets.forEach((ox, i) => {
    const fBase = new THREE.Group();
    fBase.position.set(ox, 0.008, -0.074);
    const seg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.0105, 0.012, lengths[i] * 0.58, 7), skinMat);
    seg1.rotation.x = Math.PI / 2;
    seg1.position.z = -lengths[i] * 0.28;
    addHandOutline(THREE, seg1, inkHullMat, 1.1);
    const fTip = new THREE.Group();
    fTip.position.set(0, 0, -lengths[i] * 0.56);
    const seg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.010, lengths[i] * 0.48, 7), skinMat);
    seg2.rotation.x = Math.PI / 2;
    seg2.position.z = -lengths[i] * 0.24;
    addHandOutline(THREE, seg2, inkHullMat, 1.1);
    const tipCap = new THREE.Mesh(new THREE.SphereGeometry(0.0088, 7, 6), skinMat);
    tipCap.position.z = -lengths[i] * 0.48;
    addHandOutline(THREE, tipCap, inkHullMat, 1.12);
    fTip.add(seg2, tipCap);
    fBase.add(seg1, fTip);
    root.add(fBase);
    fingerPivots.push({ fBase, fTip });
  });

  // Mount point inside palm for held 3D items (keys, coins, gear, magnifier, etc.)
  const holdSocket = new THREE.Group();
  holdSocket.position.set(-side * 0.015, 0.045, -0.095);
  root.add(holdSocket);

  return { root, thumbPivot, fingerPivots, holdSocket };
}

function buildHeldPropMesh(THREE, kind, toonGrad, inkHullMat) {
  const g = new THREE.Group();
  const goldMat = new THREE.MeshToonMaterial({
    color: 0xfacc15,
    emissive: 0xd97706,
    emissiveIntensity: 0.22,
    gradientMap: toonGrad,
  });
  const tealMat = new THREE.MeshToonMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.35,
    gradientMap: toonGrad,
  });
  const woodMat = new THREE.MeshToonMaterial({ color: 0x92400e, gradientMap: toonGrad });

  if (kind === 'key') {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.011, 8, 14), goldMat);
    ring.position.set(0, 0, 0.02);
    addHandOutline(THREE, ring, inkHullMat, 1.1);
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.016, 0.14), goldMat);
    shaft.position.set(0, 0, -0.07);
    addHandOutline(THREE, shaft, inkHullMat, 1.1);
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.016, 0.018), goldMat);
    tooth.position.set(0.022, 0, -0.12);
    addHandOutline(THREE, tooth, inkHullMat, 1.1);
    g.add(ring, shaft, tooth);
  } else if (kind === 'coin_pouch') {
    const bag = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), woodMat);
    bag.scale.set(1, 0.9, 1);
    addHandOutline(THREE, bag, inkHullMat, 1.07);
    const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.014, 12), goldMat);
    coin.position.set(0.03, 0.05, 0);
    coin.rotation.z = Math.PI / 2;
    addHandOutline(THREE, coin, inkHullMat, 1.09);
    g.add(bag, coin);
  } else if (kind === 'gear') {
    const disc = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.02, 8, 12), goldMat);
    addHandOutline(THREE, disc, inkHullMat, 1.09);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.03, 10), goldMat);
    hub.rotation.x = Math.PI / 2;
    addHandOutline(THREE, hub, inkHullMat, 1.09);
    g.add(disc, hub);
  } else if (kind === 'magnifier') {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.012, 8, 16), goldMat);
    rim.position.set(0, 0.04, -0.02);
    addHandOutline(THREE, rim, inkHullMat, 1.09);
    const lens = new THREE.Mesh(
      new THREE.CircleGeometry(0.055, 16),
      new THREE.MeshToonMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.6, gradientMap: toonGrad, side: THREE.DoubleSide })
    );
    lens.position.copy(rim.position);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.015, 0.11, 8), woodMat);
    handle.position.set(0, -0.06, -0.02);
    addHandOutline(THREE, handle, inkHullMat, 1.09);
    g.add(rim, lens, handle);
  } else if (kind === 'prism') {
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), tealMat);
    addHandOutline(THREE, gem, inkHullMat, 1.09);
    g.add(gem);
  } else {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.14, 10), goldMat);
    bar.rotation.x = Math.PI / 3;
    addHandOutline(THREE, bar, inkHullMat, 1.09);
    g.add(bar);
  }
  return g;
}

export function createFirstPersonHands(THREE, camera, scene) {
  // Ensure camera is part of the scene graph so attached hands render!
  if (scene && !camera.parent) {
    scene.add(camera);
  }

  const root = new THREE.Group();
  root.name = 'FirstPersonHandsRig';
  camera.add(root);

  const toonGrad = createToonGradientMap(THREE);
  const inkHullMat = new THREE.MeshBasicMaterial({ color: 0x11131a, side: THREE.BackSide });
  const skinMat = new THREE.MeshToonMaterial({ color: 0xf1c2a5, gradientMap: toonGrad });
  const cuffMat = new THREE.MeshToonMaterial({ color: 0xfcf6e8, gradientMap: toonGrad });
  const sleeveMat = new THREE.MeshToonMaterial({ color: 0x1d3a6d, gradientMap: toonGrad });
  const brassMat = new THREE.MeshToonMaterial({ color: 0xfacc15, emissive: 0xb45309, emissiveIntensity: 0.16, gradientMap: toonGrad });

  const leftHand = buildHandRig(THREE, false, skinMat, cuffMat, sleeveMat, inkHullMat);
  const rightHand = buildHandRig(THREE, true, skinMat, cuffMat, sleeveMat, inkHullMat);

  // Antique brass cufflinks on each linen cuff
  for (const [rig, side] of [[leftHand, -1], [rightHand, 1]]) {
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.014, 10), brassMat);
    btn.rotation.z = Math.PI / 2;
    btn.position.set(side * 0.056, -0.012, 0.055);
    rig.root.add(btn);
  }

  const restL = { x: -0.23, y: -0.21, z: -0.44, rx: 0.32, ry: 0.28, rz: -0.18 };
  const restR = { x: 0.23, y: -0.21, z: -0.44, rx: 0.32, ry: -0.28, rz: 0.18 };
  root.add(leftHand.root, rightHand.root);

  let visible = false;
  root.visible = false;

  let heldMesh = null;
  let heldItemId = null;

  let action = null; // { kind, t, duration }
  let swayX = 0;
  let swayY = 0;
  let walkPhase = 0;
  let curGripL = 0.25;
  let curGripR = 0.25;

  function applyGrip(rig, g) {
    const clamped = Math.max(0, Math.min(1, g));
    rig.fingerPivots.forEach(({ fBase, fTip }) => {
      fBase.rotation.x = -clamped * 1.15;
      fTip.rotation.x = -clamped * 1.05;
    });
    rig.thumbPivot.rotation.z = (rig === rightHand ? -1 : 1) * clamped * 0.48;
  }

  function clearHeldItem() {
    if (!heldMesh) return;
    rightHand.holdSocket.remove(heldMesh);
    heldMesh.traverse((c) => {
      c.geometry?.dispose?.();
      c.material?.dispose?.();
    });
    heldMesh = null;
    heldItemId = null;
  }

  function setHeldItem(itemSpec) {
    if (!itemSpec?.id) {
      clearHeldItem();
      return;
    }
    if (heldItemId === itemSpec.id) return;
    clearHeldItem();
    heldItemId = itemSpec.id;
    heldMesh = buildHeldPropMesh(THREE, itemSpec.meshKind || 'default', toonGrad, inkHullMat);
    rightHand.holdSocket.add(heldMesh);
  }

  function triggerAction(kind = 'grab') {
    const durations = {
      grab: 0.56,
      pushLeft: 0.68,
      pushRight: 0.68,
      openDoor: 0.62,
      unlockKey: 0.85,
      inspect: 0.72,
    };
    action = { kind, t: 0, duration: durations[kind] || 0.6 };
  }

  function setVisible(flag) {
    visible = Boolean(flag);
    root.visible = visible;
  }

  function update(dt, elapsed, state = {}) {
    if (!visible) return;
    const safeDt = Math.min(Math.max(Number(dt) || 0.016, 0.001), 0.05);
    const speed = Number(state.moveSpeed) || 0;
    const yd = Number(state.yawDelta) || 0;
    const pd = Number(state.pitchDelta) || 0;

    // Smooth camera inertia sway
    swayX += (Math.max(-0.045, Math.min(0.045, yd * 1.8)) - swayX) * Math.min(1, safeDt * 10);
    swayY += (Math.max(-0.045, Math.min(0.045, pd * 1.8)) - swayY) * Math.min(1, safeDt * 10);

    // Natural walking arm swing + calm idle breathing
    walkPhase += safeDt * (speed > 0.15 ? 8.5 : 1.6);
    const walkSwing = Math.min(1, speed / 3.4);
    const bobY = Math.sin(walkPhase) * (0.016 * walkSwing + 0.004);
    const bobZ = Math.cos(walkPhase) * 0.022 * walkSwing;

    let lx = restL.x + swayX;
    let ly = restL.y + swayY + bobY;
    let lz = restL.z + bobZ;
    let lrx = restL.rx;
    let lry = restL.ry;
    let lrz = restL.rz;
    let targetGripL = 0.18;

    let rx = restR.x + swayX;
    let ry = restR.y + swayY - bobY * 0.5;
    let rz = restR.z - bobZ;
    let rrx = restR.rx;
    let rry = restR.ry;
    let rrz = restR.rz;
    let targetGripR = heldMesh ? 0.72 : 0.2;

    if (action) {
      action.t += safeDt;
      const p = Math.min(1, action.t / action.duration);
      const bell = Math.sin(p * Math.PI); // smooth out & back

      if (action.kind === 'grab') {
        rx -= bell * 0.14;
        ry += bell * 0.08;
        rz -= bell * 0.28;
        rrx -= bell * 0.25;
        targetGripR = p < 0.45 ? 0.05 : 0.88;
      } else if (action.kind === 'pushRight' || action.kind === 'pushLeft') {
        const dir = action.kind === 'pushRight' ? 1 : -1;
        lx += dir * bell * 0.18;
        ly += bell * 0.14;
        lz -= bell * 0.26;
        lrx += bell * 0.85;
        targetGripL = 0.04;

        rx += dir * bell * 0.18;
        ry += bell * 0.14;
        rz -= bell * 0.26;
        rrx += bell * 0.85;
        targetGripR = 0.04;
      } else if (action.kind === 'openDoor') {
        rx -= bell * 0.1;
        ry += bell * 0.09;
        rz -= bell * 0.25;
        targetGripR = 0.82;
      } else if (action.kind === 'unlockKey') {
        rx -= bell * 0.16;
        ry += bell * 0.12;
        rz -= bell * 0.30;
        rrz += Math.sin(p * Math.PI * 3) * 0.85;
        targetGripR = 0.9;
      } else if (action.kind === 'inspect') {
        rx -= bell * 0.18;
        ry += bell * 0.18;
        rz -= bell * 0.16;
        rrx -= bell * 0.2;
        targetGripR = 0.82;
      }

      if (p >= 1) action = null;
    }

    const blend = Math.min(1, safeDt * 14);
    leftHand.root.position.x += (lx - leftHand.root.position.x) * blend;
    leftHand.root.position.y += (ly - leftHand.root.position.y) * blend;
    leftHand.root.position.z += (lz - leftHand.root.position.z) * blend;
    leftHand.root.rotation.set(lrx, lry, lrz);

    rightHand.root.position.x += (rx - rightHand.root.position.x) * blend;
    rightHand.root.position.y += (ry - rightHand.root.position.y) * blend;
    rightHand.root.position.z += (rz - rightHand.root.position.z) * blend;
    rightHand.root.rotation.set(rrx, rry, rrz);

    curGripL += (targetGripL - curGripL) * blend;
    curGripR += (targetGripR - curGripR) * blend;
    applyGrip(leftHand, curGripL);
    applyGrip(rightHand, curGripR);
  }

  function dispose() {
    clearHeldItem();
    camera.remove(root);
    root.traverse((c) => {
      c.geometry?.dispose?.();
    });
    skinMat.dispose();
    cuffMat.dispose();
    sleeveMat.dispose();
    brassMat.dispose();
    inkHullMat.dispose();
    toonGrad.dispose();
  }

  return {
    setVisible,
    setHeldItem,
    triggerAction,
    update,
    dispose,
    getHeldItemId: () => heldItemId,
  };
}
