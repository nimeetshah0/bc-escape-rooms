/* =====================================================================
   BC Explorer Lodge — 3D Cel-Shaded Buddy Pet Companion
   Cute, expressive, comic-inked 3D BC wildlife pets that bounce beside
   the player, celebrate with backflips, and point toward hints!
   - 4 Species: bear (Pip), otter (Splash), owl (Hoot), fox (Maple)
   - 6 Accessories: none, explorer, beanie, shades, crown, cape
   - Zero shadows cast (old-iPad friendly, lightweight geometry)
   ===================================================================== */

import { createToonGradientMap } from './pbrTextures.js';

const ROOM_SAFE_BOUND = 3.9;

export function createBuddyCompanion(THREE, scene, { buddyId = 'bear', hatId = 'none' } = {}) {
  const root = new THREE.Group();
  root.name = 'BuddyCompanion';
  scene.add(root);

  const toonGrad = createToonGradientMap(THREE);
  const inkMat = new THREE.MeshBasicMaterial({ color: 0x11131a, side: THREE.BackSide });

  let petGroup = null;
  let ownedGeos = [];
  let ownedMats = [];
  let wingL = null;
  let wingR = null;
  let tailPivot = null;
  let capePivot = null;

  let currentBuddyId = buddyId || 'bear';
  let currentHatId = hatId || 'none';

  let currentX = 1.25;
  let currentZ = 1.65;
  let currentYaw = 0;
  let celebrateTimer = 0;
  let celebrateDuration = 0.95;
  let petTimer = 0;
  let petDuration = 0.65;
  let trickTimer = 0;
  let trickDuration = 1.0;
  let trickLevel = 1;
  let pointTimer = 0;
  let pointTarget = new THREE.Vector3();
  let leadTimer = 0;
  let leadTarget = new THREE.Vector3();

  // Snug invisible hitbox so proximity focus & direct clicks/taps on Buddy work cleanly
  const hitGeo = new THREE.BoxGeometry(0.95, 1.15, 0.95);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const hitMesh = new THREE.Mesh(hitGeo, hitMat);
  hitMesh.position.set(0, 0.52, 0);
  hitMesh.userData.interactId = 'buddy:pet';
  root.add(hitMesh);

  function getInteractable() {
    return {
      id: 'buddy:pet',
      kind: 'buddy',
      spec: { id: 'buddy:pet', title: 'Buddy' },
      position: root.position,
      lookTarget: root.position,
      hitMesh,
      radius: 2.35,
    };
  }

  function trackGeo(g) {
    ownedGeos.push(g);
    return g;
  }

  function trackMat(m) {
    ownedMats.push(m);
    return m;
  }

  function toonMat(color, opts = {}) {
    return trackMat(
      new THREE.MeshToonMaterial({
        color,
        gradientMap: toonGrad,
        ...opts,
      })
    );
  }

  function makePart(geo, mat, outlineScale = 1.07) {
    const g = trackGeo(geo);
    const mesh = new THREE.Mesh(g, mat);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    if (outlineScale > 1.0) {
      const hull = new THREE.Mesh(g, inkMat);
      hull.scale.setScalar(outlineScale);
      hull.castShadow = false;
      hull.receiveShadow = false;
      hull.raycast = () => {};
      mesh.add(hull);
    }
    return mesh;
  }

  function addEyes(parent, y, z, spacing = 0.095, eyeColor = 0x11131a, pupilScale = 1.0) {
    const darkMat = toonMat(eyeColor);
    const shineMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff }));
    for (const side of [-1, 1]) {
      const eye = makePart(new THREE.SphereGeometry(0.036 * pupilScale, 8, 6), darkMat, 1.0);
      eye.position.set(side * spacing, y, z);
      const shine = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.013 * pupilScale, 6, 5)), shineMat);
      shine.position.set(0.011, 0.012, 0.028 * pupilScale);
      eye.add(shine);
      parent.add(eye);
    }
  }

  function disposeCurrentPet() {
    if (petGroup) {
      root.remove(petGroup);
      petGroup = null;
    }
    ownedGeos.forEach((g) => g?.dispose?.());
    ownedMats.forEach((m) => m?.dispose?.());
    ownedGeos = [];
    ownedMats = [];
    wingL = null;
    wingR = null;
    tailPivot = null;
    capePivot = null;
  }

  function buildHat(hatType, headAnchor, bodyAnchor, shadesY = 0.02, shadesZ = 0.215, headTopY = 0.2) {
    if (!hatType || hatType === 'none') return;

    if (hatType === 'explorer') {
      const hat = new THREE.Group();
      hat.position.set(0, headTopY, 0);
      const tanMat = toonMat(0xc4a47c);
      const bandMat = toonMat(0x166534);
      const goldMat = toonMat(0xfacc15, { emissive: 0xb45309, emissiveIntensity: 0.2 });

      const brim = makePart(new THREE.CylinderGeometry(0.28, 0.3, 0.035, 14), tanMat, 1.06);
      const crown = makePart(new THREE.CylinderGeometry(0.145, 0.17, 0.14, 12), tanMat, 1.07);
      crown.position.y = 0.08;
      const band = makePart(new THREE.CylinderGeometry(0.168, 0.173, 0.036, 12), bandMat, 1.04);
      band.position.y = 0.032;
      const badge = makePart(new THREE.SphereGeometry(0.026, 8, 6), goldMat, 1.08);
      badge.position.set(0, 0.05, 0.165);
      hat.add(brim, crown, band, badge);
      headAnchor.add(hat);
    } else if (hatType === 'beanie') {
      const hat = new THREE.Group();
      hat.position.set(0, headTopY - 0.015, -0.01);
      const redMat = toonMat(0xdc2626);
      const whiteMat = toonMat(0xf8fafc);

      const cap = makePart(new THREE.SphereGeometry(0.21, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), redMat, 1.06);
      const cuff = makePart(new THREE.TorusGeometry(0.19, 0.042, 8, 14), whiteMat, 1.06);
      cuff.rotation.x = Math.PI / 2;
      const pom = makePart(new THREE.SphereGeometry(0.062, 10, 8), whiteMat, 1.08);
      pom.position.set(0, 0.22, -0.02);
      hat.add(cap, cuff, pom);
      headAnchor.add(hat);
    } else if (hatType === 'shades') {
      const shades = new THREE.Group();
      shades.position.set(0, shadesY, shadesZ);
      const lensMat = toonMat(0x0f172a, { emissive: 0x38bdf8, emissiveIntensity: 0.18 });
      const glintMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x7dd3fc }));

      for (const side of [-1, 1]) {
        const lens = makePart(new THREE.BoxGeometry(0.11, 0.068, 0.028), lensMat, 1.09);
        lens.position.set(side * 0.088, 0, 0);
        const glint = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.024, 0.042, 0.008)), glintMat);
        glint.position.set(-0.022, 0.004, 0.016);
        glint.rotation.z = 0.35;
        lens.add(glint);
        shades.add(lens);
      }
      const bridge = makePart(new THREE.BoxGeometry(0.085, 0.02, 0.022), lensMat, 1.08);
      shades.add(bridge);
      headAnchor.add(shades);
    } else if (hatType === 'crown') {
      const crown = new THREE.Group();
      crown.position.set(0, headTopY + 0.01, 0);
      const goldMat = toonMat(0xfacc15, { emissive: 0xd97706, emissiveIntensity: 0.28 });
      const base = makePart(new THREE.CylinderGeometry(0.16, 0.14, 0.09, 10), goldMat, 1.07);
      crown.add(base);
      const gemColors = [0xef4444, 0x38bdf8, 0x10b981, 0xec4899, 0xf97316];
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const tip = makePart(new THREE.ConeGeometry(0.042, 0.1, 6), goldMat, 1.08);
        tip.position.set(Math.cos(a) * 0.13, 0.085, Math.sin(a) * 0.13);
        const gem = makePart(new THREE.SphereGeometry(0.022, 6, 5), toonMat(gemColors[i]), 1.05);
        gem.position.set(Math.cos(a) * 0.148, 0.01, Math.sin(a) * 0.148);
        crown.add(tip, gem);
      }
      headAnchor.add(crown);
    } else if (hatType === 'cape') {
      capePivot = new THREE.Group();
      capePivot.position.set(0, 0.42, -0.14);
      const capeMat = toonMat(0x2563eb, { side: THREE.DoubleSide });
      const claspMat = toonMat(0xfacc15, { emissive: 0xd97706, emissiveIntensity: 0.2 });

      const cloth = makePart(new THREE.BoxGeometry(0.32, 0.36, 0.03), capeMat, 1.06);
      cloth.position.set(0, -0.17, -0.05);
      cloth.rotation.x = 0.28;
      const clasp = makePart(new THREE.SphereGeometry(0.036, 8, 6), claspMat, 1.08);
      clasp.position.set(0, 0.01, 0.02);
      capePivot.add(cloth, clasp);
      bodyAnchor.add(capePivot);
    }
  }

  function buildBear(g) {
    const fur = toonMat(0xf5f0e6);
    const bellyMat = toonMat(0xfffaf2);
    const noseMat = toonMat(0x1f2937);
    const earInnerMat = toonMat(0xfbcfe8);

    const body = makePart(new THREE.SphereGeometry(0.24, 12, 10), fur, 1.06);
    body.scale.set(1.0, 1.08, 0.92);
    body.position.set(0, 0.27, 0);
    g.add(body);

    const belly = makePart(new THREE.SphereGeometry(0.16, 10, 8), bellyMat, 1.0);
    belly.scale.set(0.95, 1.05, 0.55);
    belly.position.set(0, 0.25, 0.145);
    g.add(belly);

    const head = new THREE.Group();
    head.position.set(0, 0.57, 0.04);
    const skull = makePart(new THREE.SphereGeometry(0.21, 12, 10), fur, 1.06);
    head.add(skull);

    // Round bear ears
    for (const side of [-1, 1]) {
      const ear = makePart(new THREE.SphereGeometry(0.075, 10, 8), fur, 1.08);
      ear.position.set(side * 0.155, 0.165, -0.01);
      const inner = makePart(new THREE.SphereGeometry(0.042, 8, 6), earInnerMat, 1.0);
      inner.position.set(0, 0, 0.042);
      ear.add(inner);
      head.add(ear);
    }

    const snout = makePart(new THREE.SphereGeometry(0.082, 10, 8), bellyMat, 1.06);
    snout.scale.set(1.15, 0.85, 0.88);
    snout.position.set(0, -0.045, 0.165);
    const nose = makePart(new THREE.SphereGeometry(0.032, 8, 6), noseMat, 1.06);
    nose.position.set(0, -0.02, 0.228);
    head.add(snout, nose);
    addEyes(head, 0.035, 0.18, 0.082);
    g.add(head);

    // Stubby paws & legs
    for (const side of [-1, 1]) {
      const arm = makePart(new THREE.SphereGeometry(0.078, 8, 6), fur, 1.08);
      arm.scale.set(0.85, 1.25, 0.85);
      arm.position.set(side * 0.22, 0.3, 0.05);
      arm.rotation.z = side * 0.4;
      const foot = makePart(new THREE.SphereGeometry(0.08, 8, 6), fur, 1.08);
      foot.scale.set(0.95, 0.65, 1.15);
      foot.position.set(side * 0.11, 0.055, 0.04);
      g.add(arm, foot);
    }

    tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.2, -0.2);
    const puff = makePart(new THREE.SphereGeometry(0.068, 8, 6), fur, 1.08);
    tailPivot.add(puff);
    g.add(tailPivot);

    return { headAnchor: head, shadesY: 0.035, shadesZ: 0.2, headTopY: 0.195 };
  }

  function buildOtter(g) {
    const coat = toonMat(0x7c4d2e);
    const cream = toonMat(0xf3dfc1);
    const noseMat = toonMat(0x1f2937);

    const body = makePart(new THREE.CapsuleGeometry(0.17, 0.22, 6, 10), coat, 1.06);
    body.position.set(0, 0.27, 0);
    g.add(body);

    const chest = makePart(new THREE.SphereGeometry(0.135, 10, 8), cream, 1.0);
    chest.scale.set(0.9, 1.25, 0.52);
    chest.position.set(0, 0.27, 0.125);
    g.add(chest);

    const head = new THREE.Group();
    head.position.set(0, 0.56, 0.04);
    const skull = makePart(new THREE.SphereGeometry(0.195, 12, 10), coat, 1.06);
    skull.scale.set(1.08, 0.94, 0.98);
    head.add(skull);

    // Cream otter cheeks/muzzle
    const muzzle = makePart(new THREE.SphereGeometry(0.125, 10, 8), cream, 1.0);
    muzzle.scale.set(1.22, 0.72, 0.75);
    muzzle.position.set(0, -0.055, 0.13);
    const nose = makePart(new THREE.SphereGeometry(0.032, 8, 6), noseMat, 1.06);
    nose.position.set(0, -0.025, 0.218);
    head.add(muzzle, nose);

    // Tiny round otter ears
    for (const side of [-1, 1]) {
      const ear = makePart(new THREE.SphereGeometry(0.05, 8, 6), coat, 1.09);
      ear.position.set(side * 0.175, 0.11, -0.03);
      head.add(ear);
    }
    addEyes(head, 0.03, 0.175, 0.078);
    g.add(head);

    // Flippers/paws
    for (const side of [-1, 1]) {
      const flipper = makePart(new THREE.SphereGeometry(0.068, 8, 6), coat, 1.08);
      flipper.scale.set(0.75, 1.3, 0.8);
      flipper.position.set(side * 0.19, 0.29, 0.06);
      flipper.rotation.z = side * 0.5;
      const foot = makePart(new THREE.SphereGeometry(0.075, 8, 6), coat, 1.08);
      foot.scale.set(0.95, 0.55, 1.35);
      foot.position.set(side * 0.1, 0.05, 0.05);
      g.add(flipper, foot);
    }

    // Long otter rudder tail
    tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.16, -0.16);
    const tail = makePart(new THREE.ConeGeometry(0.085, 0.34, 8), coat, 1.07);
    tail.rotation.x = -Math.PI / 2 - 0.15;
    tail.position.set(0, -0.02, -0.14);
    tailPivot.add(tail);
    g.add(tailPivot);

    return { headAnchor: head, shadesY: 0.03, shadesZ: 0.195, headTopY: 0.175 };
  }

  function buildOwl(g) {
    const white = toonMat(0xf8fafc);
    const slate = toonMat(0x64748b);
    const beakMat = toonMat(0xf59e0b);
    const goldEyeMat = toonMat(0xfacc15);

    const body = makePart(new THREE.SphereGeometry(0.24, 12, 10), white, 1.06);
    body.scale.set(0.98, 1.18, 0.92);
    body.position.set(0, 0.32, 0);
    g.add(body);

    const head = new THREE.Group();
    head.position.set(0, 0.58, 0.02);
    const skull = makePart(new THREE.SphereGeometry(0.205, 12, 10), white, 1.06);
    head.add(skull);

    // Cute snowy owl ear tufts
    for (const side of [-1, 1]) {
      const tuft = makePart(new THREE.ConeGeometry(0.055, 0.12, 6), slate, 1.08);
      tuft.position.set(side * 0.14, 0.18, -0.02);
      tuft.rotation.z = side * -0.35;
      head.add(tuft);
    }

    // Golden owl eyes + dark pupils
    for (const side of [-1, 1]) {
      const ring = makePart(new THREE.SphereGeometry(0.058, 10, 8), goldEyeMat, 1.07);
      ring.scale.set(1.0, 1.0, 0.65);
      ring.position.set(side * 0.088, 0.03, 0.165);
      head.add(ring);
    }
    addEyes(head, 0.03, 0.192, 0.088, 0x11131a, 0.92);

    const beak = makePart(new THREE.ConeGeometry(0.048, 0.105, 6), beakMat, 1.08);
    beak.rotation.x = Math.PI / 2 + 0.15;
    beak.position.set(0, -0.035, 0.215);
    head.add(beak);
    g.add(head);

    // Flappable wings
    wingL = new THREE.Group();
    wingL.position.set(-0.22, 0.38, 0.0);
    const wlMesh = makePart(new THREE.SphereGeometry(0.11, 8, 6), slate, 1.07);
    wlMesh.scale.set(0.55, 1.45, 0.9);
    wlMesh.position.set(-0.04, -0.08, 0);
    wingL.add(wlMesh);

    wingR = new THREE.Group();
    wingR.position.set(0.22, 0.38, 0.0);
    const wrMesh = makePart(new THREE.SphereGeometry(0.11, 8, 6), slate, 1.07);
    wrMesh.scale.set(0.55, 1.45, 0.9);
    wrMesh.position.set(0.04, -0.08, 0);
    wingR.add(wrMesh);
    g.add(wingL, wingR);

    // Little orange feet
    for (const side of [-1, 1]) {
      const foot = makePart(new THREE.BoxGeometry(0.08, 0.04, 0.11), beakMat, 1.08);
      foot.position.set(side * 0.095, 0.035, 0.04);
      g.add(foot);
    }

    // Short fanned tail
    tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.22, -0.2);
    const tail = makePart(new THREE.BoxGeometry(0.18, 0.04, 0.16), slate, 1.08);
    tail.rotation.x = 0.38;
    tailPivot.add(tail);
    g.add(tailPivot);

    return { headAnchor: head, shadesY: 0.03, shadesZ: 0.215, headTopY: 0.195 };
  }

  function buildFox(g) {
    const orange = toonMat(0xea580c);
    const cream = toonMat(0xfff7ed);
    const dark = toonMat(0x431407);

    const body = makePart(new THREE.SphereGeometry(0.2, 12, 10), orange, 1.06);
    body.scale.set(0.95, 1.05, 1.15);
    body.position.set(0, 0.26, 0);
    g.add(body);

    const chest = makePart(new THREE.SphereGeometry(0.13, 10, 8), cream, 1.0);
    chest.scale.set(0.9, 1.1, 0.6);
    chest.position.set(0, 0.27, 0.16);
    g.add(chest);

    const head = new THREE.Group();
    head.position.set(0, 0.54, 0.06);
    const skull = makePart(new THREE.SphereGeometry(0.195, 12, 10), orange, 1.06);
    skull.scale.set(1.1, 0.94, 1.0);
    head.add(skull);

    // Cream cheeks
    for (const side of [-1, 1]) {
      const cheek = makePart(new THREE.SphereGeometry(0.088, 8, 6), cream, 1.0);
      cheek.scale.set(1.1, 0.72, 0.75);
      cheek.position.set(side * 0.105, -0.05, 0.11);
      head.add(cheek);
    }

    // Pointy fox ears with dark tips
    for (const side of [-1, 1]) {
      const ear = makePart(new THREE.ConeGeometry(0.072, 0.17, 6), orange, 1.08);
      ear.position.set(side * 0.14, 0.195, -0.01);
      ear.rotation.z = side * -0.22;
      const tip = makePart(new THREE.ConeGeometry(0.036, 0.075, 6), dark, 1.06);
      tip.position.set(0, 0.06, 0);
      ear.add(tip);
      head.add(ear);
    }

    const snout = makePart(new THREE.ConeGeometry(0.072, 0.16, 8), cream, 1.06);
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, -0.045, 0.185);
    const nose = makePart(new THREE.SphereGeometry(0.028, 8, 6), dark, 1.06);
    nose.position.set(0, -0.04, 0.258);
    head.add(snout, nose);
    addEyes(head, 0.03, 0.172, 0.082);
    g.add(head);

    // Dark fox paws
    for (const side of [-1, 1]) {
      const leg = makePart(new THREE.CylinderGeometry(0.048, 0.042, 0.16, 8), dark, 1.08);
      leg.position.set(side * 0.1, 0.08, 0.05);
      g.add(leg);
    }

    // Bushy fox tail with cream tip
    tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.22, -0.2);
    const tail = makePart(new THREE.SphereGeometry(0.115, 10, 8), orange, 1.07);
    tail.scale.set(0.82, 0.85, 1.75);
    tail.position.set(0, 0.04, -0.14);
    tail.rotation.x = 0.28;
    const tip = makePart(new THREE.SphereGeometry(0.078, 8, 6), cream, 1.07);
    tip.scale.set(0.85, 0.85, 1.25);
    tip.position.set(0, 0.09, -0.31);
    tailPivot.add(tail, tip);
    g.add(tailPivot);

    return { headAnchor: head, shadesY: 0.03, shadesZ: 0.195, headTopY: 0.18 };
  }

  function rebuild() {
    disposeCurrentPet();
    petGroup = new THREE.Group();

    let anchors;
    if (currentBuddyId === 'otter') anchors = buildOtter(petGroup);
    else if (currentBuddyId === 'owl') anchors = buildOwl(petGroup);
    else if (currentBuddyId === 'fox') anchors = buildFox(petGroup);
    else anchors = buildBear(petGroup);

    buildHat(currentHatId, anchors.headAnchor, petGroup, anchors.shadesY, anchors.shadesZ, anchors.headTopY);
    root.add(petGroup);
  }

  function setAppearance(newBuddyId, newHatId) {
    const nextB = newBuddyId || 'bear';
    const nextH = newHatId || 'none';
    if (nextB === currentBuddyId && nextH === currentHatId && petGroup) return;
    currentBuddyId = nextB;
    currentHatId = nextH;
    rebuild();
  }

  function clampBound(v) {
    return Math.max(-ROOM_SAFE_BOUND, Math.min(ROOM_SAFE_BOUND, v));
  }

  function resetForRoom(spawnPos) {
    const sx = spawnPos?.x ?? 0;
    const sz = spawnPos?.z ?? 2.4;
    currentX = clampBound(sx + 1.25);
    currentZ = clampBound(sz - 1.15);
    root.position.set(currentX, 0, currentZ);
    celebrateTimer = 0;
    petTimer = 0;
    trickTimer = 0;
    pointTimer = 0;
    leadTimer = 0;
    if (petGroup) {
      petGroup.position.set(0, 0, 0);
      petGroup.rotation.set(0, 0, 0);
      petGroup.scale.set(1, 1, 1);
    }
  }

  function celebrate() {
    celebrateTimer = celebrateDuration;
  }

  function pet() {
    petTimer = petDuration;
  }

  function doTrick(level = 1) {
    trickLevel = Math.max(1, Math.round(Number(level) || 1));
    trickTimer = trickDuration;
  }

  function leadTo(targetPos) {
    if (!targetPos) return;
    leadTarget.set(targetPos.x ?? 0, targetPos.y ?? 0.5, targetPos.z ?? 0);
    leadTimer = 5.0;
  }

  function pointTo(targetPos) {
    if (!targetPos) return;
    pointTarget.set(targetPos.x ?? 0, targetPos.y ?? 0.5, targetPos.z ?? 0);
    pointTimer = 1.65;
  }

  function shortestAngleDiff(from, to) {
    let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return diff;
  }

  function update(dt, elapsed, playerPos, playerYaw = 0, hintTargetPos = null) {
    if (!petGroup) return;
    const safeDt = Math.min(Math.max(Number(dt) || 0.016, 0.001), 0.05);

    const px = playerPos?.x ?? 0;
    const pz = playerPos?.z ?? 2.4;

    // Follow comfortably beside and slightly ahead of the player so it stays visible
    // without ever clipping camera near plane (0.05) or room walls (±3.9).
    const fwdX = -Math.sin(playerYaw);
    const fwdZ = -Math.cos(playerYaw);
    const rightX = Math.cos(playerYaw);
    const rightZ = -Math.sin(playerYaw);

    const distToPlayer = Math.hypot(currentX - px, currentZ - pz);
    let desiredX = px + rightX * 1.15 + fwdX * 1.55;
    let desiredZ = pz + rightZ * 1.15 + fwdZ * 1.55;

    if (leadTimer > 0) {
      leadTimer = Math.max(0, leadTimer - safeDt);
      const ldx = currentX - leadTarget.x;
      const ldz = currentZ - leadTarget.z;
      const ld = Math.hypot(ldx, ldz) || 1;
      desiredX = leadTarget.x + (ldx / ld) * 0.65;
      desiredZ = leadTarget.z + (ldz / ld) * 0.65;
    } else if (pointTimer > 0) {
      pointTimer = Math.max(0, pointTimer - safeDt);
      const dx = pointTarget.x - px;
      const dz = pointTarget.z - pz;
      const d = Math.hypot(dx, dz) || 1;
      desiredX = px + (dx / d) * Math.min(2.1, Math.max(1.2, d - 0.8));
      desiredZ = pz + (dz / d) * Math.min(2.1, Math.max(1.2, d - 0.8));
    } else if (distToPlayer < 1.85) {
      // Hold still so Buddy never backs away when you walk up to pet them!
      desiredX = currentX;
      desiredZ = currentZ;
    }

    desiredX = clampBound(desiredX);
    desiredZ = clampBound(desiredZ);

    const followLerp = Math.min(1, safeDt * (leadTimer > 0 ? 4.8 : 3.8));
    const prevX = currentX;
    const prevZ = currentZ;
    currentX = clampBound(currentX + (desiredX - currentX) * followLerp);
    currentZ = clampBound(currentZ + (desiredZ - currentZ) * followLerp);

    const moveSpeed = Math.hypot(currentX - prevX, currentZ - prevZ) / safeDt;

    // Turn smoothly toward active lead/hint/point target, or affectionately toward player
    let targetYaw = Math.atan2(px - currentX, pz - currentZ);
    if (leadTimer > 0) {
      targetYaw = Math.atan2(leadTarget.x - currentX, leadTarget.z - currentZ);
    } else if (pointTimer > 0) {
      targetYaw = Math.atan2(pointTarget.x - currentX, pointTarget.z - currentZ);
    } else if (distToPlayer >= 1.85 && hintTargetPos) {
      targetYaw = Math.atan2((hintTargetPos.x ?? 0) - currentX, (hintTargetPos.z ?? 0) - currentZ);
    } else if (moveSpeed > 0.35) {
      targetYaw = Math.atan2(currentX - prevX, currentZ - prevZ);
    }
    currentYaw += shortestAngleDiff(currentYaw, targetYaw) * Math.min(1, safeDt * 5.2);

    root.position.set(currentX, 0, currentZ);
    root.rotation.y = currentYaw;

    // Reset dynamic rotations before applying active animation
    petGroup.rotation.y = 0;
    petGroup.rotation.z = 0;

    // Trick animation (Lv 1: 720° spin, Lv 2: disco hop dance, Lv 3+: high backflip + spin!)
    if (trickTimer > 0) {
      trickTimer = Math.max(0, trickTimer - safeDt);
      const t = 1 - trickTimer / trickDuration;
      if (trickLevel === 1) {
        petGroup.position.y = Math.sin(t * Math.PI) * 0.55;
        petGroup.rotation.x = 0;
        petGroup.rotation.y = t * Math.PI * 4;
        petGroup.scale.set(1, 1 + Math.sin(t * Math.PI) * 0.08, 1);
      } else if (trickLevel === 2) {
        petGroup.position.y = Math.abs(Math.sin(t * Math.PI * 4)) * 0.38;
        petGroup.rotation.x = 0;
        petGroup.rotation.z = Math.sin(t * Math.PI * 6) * 0.28;
        const sq = 1 + Math.sin(t * Math.PI * 8) * 0.12;
        petGroup.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
      } else {
        petGroup.position.y = Math.sin(t * Math.PI) * 1.05;
        petGroup.rotation.x = -t * Math.PI * 2;
        petGroup.rotation.y = t * Math.PI * 2;
        const sq = 1 + Math.sin(t * Math.PI * 2) * 0.12;
        petGroup.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
      }
    } else if (celebrateTimer > 0) {
      // Celebratory 3D backflip + jump!
      celebrateTimer = Math.max(0, celebrateTimer - safeDt);
      const t = 1 - celebrateTimer / celebrateDuration; // 0 -> 1
      const jumpY = Math.sin(t * Math.PI) * 0.92;
      petGroup.position.y = jumpY;
      petGroup.rotation.x = -t * Math.PI * 2;
      const squash = 1 + Math.sin(t * Math.PI * 2) * 0.1;
      petGroup.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
    } else if (petTimer > 0) {
      // Happy petting squash-and-stretch wiggle + joyful bounce!
      petTimer = Math.max(0, petTimer - safeDt);
      const t = 1 - petTimer / petDuration;
      petGroup.position.y = Math.abs(Math.sin(t * Math.PI * 2)) * 0.26;
      petGroup.rotation.x = 0;
      petGroup.rotation.z = Math.sin(t * Math.PI * 6) * 0.16 * (1 - t);
      const sq = 1 + Math.sin(t * Math.PI * 4) * 0.14;
      petGroup.scale.set(sq, 1 / Math.sqrt(sq), sq);
    } else {
      const bobSpeed = moveSpeed > 0.25 ? 11.5 : 4.2;
      const bobAmp = moveSpeed > 0.25 ? 0.12 : 0.045;
      const bounce = Math.abs(Math.sin(elapsed * bobSpeed)) * bobAmp;
      const excitedHop = (pointTimer > 0 || leadTimer > 0) ? Math.abs(Math.sin(elapsed * 8.5)) * 0.09 : 0;
      petGroup.position.y = bounce + excitedHop;
      petGroup.rotation.x = moveSpeed > 0.25 ? 0.08 : 0;
      const breath = 1 + Math.sin(elapsed * 3.8) * 0.025;
      petGroup.scale.set(1, breath, 1);
    }

    // Alive tail wag, owl wing flap & cape flutter
    const fast = celebrateTimer > 0 || petTimer > 0 || trickTimer > 0;
    if (tailPivot) {
      tailPivot.rotation.y = Math.sin(elapsed * (fast ? 20 : 6.2)) * (fast ? 0.52 : 0.38);
    }
    if (wingL && wingR) {
      const flapAmp = fast ? 0.95 : moveSpeed > 0.25 ? 0.52 : 0.16;
      const flap = Math.sin(elapsed * (fast ? 22 : 8.5)) * flapAmp;
      wingL.rotation.z = flap;
      wingR.rotation.z = -flap;
    }
    if (capePivot) {
      capePivot.rotation.x = Math.min(0.85, 0.12 + moveSpeed * 0.16 + Math.sin(elapsed * 7.2) * 0.08);
    }
  }

  function dispose() {
    disposeCurrentPet();
    hitGeo.dispose();
    hitMat.dispose();
    if (root.parent) root.parent.remove(root);
    toonGrad?.dispose?.();
    inkMat?.dispose?.();
  }

  rebuild();
  resetForRoom({ x: 0, z: 2.4 });

  return {
    group: root,
    getInteractable,
    setAppearance,
    resetForRoom,
    celebrate,
    pet,
    doTrick,
    leadTo,
    pointTo,
    update,
    dispose,
  };
}
