/* =====================================================================
   Mystery Manor Escape — Sunlit 3D Room, Environmental Props & Hydrator
   Builds warm wood floors, paneled walls, sunlit windows, swinging Escape
   Door (arch torus cleaned up!), Blender artifacts WITHOUT giant neon
   billboards, and 7 tactile animated environmental props:
     - Sliding wall painting (reveals recessed mural clue behind it!)
     - Peelable rug corner (reveals hidden 3D collectible underneath!)
     - Slideable wooden crate/planter (updates collider, reveals tile/item!)
     - Hinged double-door cupboard (swings open, reveals shelf items!)
     - Working 3D analog wall clock (live hands = safe dial #1!)
     - Dynamic 3D chalkboard (crisp live equations/rules!)
     - BC Explorer Wall Map (invisible-ink trail lights up with magnifier!)
   ===================================================================== */

import * as THREE from 'three';
import { createSafePBRMaterial } from '../utils/device.js';
import { loadGLB, createBoundPart, stripBlenderSuffix } from '../assets/modelLoader.js';

function hydrateGroundedPart(gltf, partName, { hideDoorArch = false } = {}) {
  if (!gltf?.scene) return null;
  const part = createBoundPart(gltf, partName, null, { castShadow: false, receiveShadow: false });
  if (!part) return null;

  if (hideDoorArch) {
    part.traverse((child) => {
      if (!child.isMesh) return;
      const n = String(child.name || '').toLowerCase();
      if (n.includes('arch_trim') || n.includes('torus')) {
        child.visible = false;
      }
    });
  }

  let sourceNode = null;
  gltf.scene.traverse((obj) => {
    if (sourceNode) return;
    if (obj.name === partName || stripBlenderSuffix(obj.name) === partName) {
      sourceNode = obj;
    }
  });

  const wrap = new THREE.Group();
  wrap.name = `Grounded_${partName}`;
  if (sourceNode) {
    part.quaternion.copy(sourceNode.quaternion);
    part.scale.copy(sourceNode.scale);
  }
  wrap.add(part);
  wrap.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(wrap);
  if (Number.isFinite(box.min.y)) {
    part.position.y -= box.min.y;
  }
  return wrap;
}

function makeWoodFloorTexture(colorA, colorB) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = colorA;
  ctx.fillRect(0, 0, 512, 512);
  const plankH = 64;
  for (let y = 0; y < 512; y += plankH) {
    ctx.fillStyle = (y / plankH) % 2 === 0 ? colorA : colorB;
    ctx.fillRect(0, y, 512, plankH - 3);
    ctx.fillStyle = 'rgba(55, 30, 15, 0.22)';
    ctx.fillRect(0, y + plankH - 3, 512, 3);
    const offset = ((y / plankH) % 2) * 128;
    for (let x = offset; x < 512; x += 256) {
      ctx.fillRect(x, y, 3, plankH);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function makeTextPlaqueTexture(lines = [], opts = {}) {
  const c = document.createElement('canvas');
  c.width = opts.width || 512;
  c.height = opts.height || 340;
  const ctx = c.getContext('2d');
  ctx.fillStyle = opts.bg || '#1e3a2f';
  ctx.fillRect(0, 0, c.width, c.height);
  if (opts.border) {
    ctx.strokeStyle = opts.border;
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, c.width - 20, c.height - 20);
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const count = Math.max(1, lines.length);
  lines.forEach((line, idx) => {
    const y = ((idx + 1) / (count + 1)) * c.height;
    ctx.fillStyle = idx === 0 ? (opts.titleColor || '#fde047') : (opts.textColor || '#fef9c3');
    ctx.font = idx === 0
      ? 'bold 40px "Nunito", "Quicksand", system-ui, sans-serif'
      : 'bold 31px "Nunito", "Quicksand", system-ui, sans-serif';
    ctx.fillText(String(line), c.width / 2, y, c.width - 44);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePaintingArtTexture(accentHex = '#0d9488') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 360;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 360);
  grad.addColorStop(0, '#bae6fd');
  grad.addColorStop(0.65, '#fef3c7');
  grad.addColorStop(1, '#86efac');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 360);
  // Warm sun
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(385, 92, 46, 0, Math.PI * 2);
  ctx.fill();
  // Cozy hills
  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.moveTo(0, 290);
  ctx.quadraticCurveTo(140, 175, 290, 270);
  ctx.quadraticCurveTo(420, 185, 512, 265);
  ctx.lineTo(512, 360);
  ctx.lineTo(0, 360);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#15803d';
  ctx.fillRect(0, 292, 512, 68);
  // Subtle brass corner hint
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('←  ↔  →', 256, 332);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeClockFaceTexture(hour = 3) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fffdf7';
  ctx.beginPath();
  ctx.arc(256, 256, 240, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#92400e';
  ctx.stroke();

  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 44px "Nunito", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let n = 1; n <= 12; n++) {
    const ang = ((n - 3) * Math.PI) / 6;
    ctx.fillText(String(n), 256 + Math.cos(ang) * 184, 256 + Math.sin(ang) * 184);
  }
  // Hour hand
  const hAng = ((hour % 12) - 3) * (Math.PI / 6);
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 16;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(256, 256);
  ctx.lineTo(256 + Math.cos(hAng) * 116, 256 + Math.sin(hAng) * 116);
  ctx.stroke();
  // Minute hand at 12
  ctx.strokeStyle = '#0f766e';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(256, 256);
  ctx.lineTo(256, 98);
  ctx.stroke();
  // Brass center cap
  ctx.fillStyle = '#d97706';
  ctx.beginPath();
  ctx.arc(256, 256, 16, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeFloorTileTexture(num = 5) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, 236, 236);
  ctx.fillStyle = '#92400e';
  ctx.font = 'bold 132px "Nunito", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(num), 128, 134);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawWallMapCanvas(canvas, routeText, mapDigit, revealed) {
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f5e6c8';
  ctx.fillRect(0, 0, 512, 340);
  ctx.strokeStyle = '#8b5e34';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 492, 320);

  // Stylized BC coast & ocean
  ctx.fillStyle = '#93c5fd';
  ctx.fillRect(20, 20, 140, 300);
  ctx.fillStyle = '#86efac';
  ctx.beginPath();
  ctx.moveTo(150, 20);
  ctx.lineTo(492, 20);
  ctx.lineTo(492, 320);
  ctx.lineTo(140, 320);
  ctx.quadraticCurveTo(185, 220, 135, 140);
  ctx.closePath();
  ctx.fill();

  // Simple mountains
  ctx.fillStyle = '#78716c';
  for (const [mx, my] of [[310, 140], [360, 195], [405, 120]]) {
    ctx.beginPath();
    ctx.moveTo(mx - 26, my + 24);
    ctx.lineTo(mx, my - 22);
    ctx.lineTo(mx + 26, my + 24);
    ctx.closePath();
    ctx.fill();
  }

  // Compass rose
  ctx.fillStyle = '#78350f';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', 88, 62);
  ctx.fillText('S', 88, 122);
  ctx.fillText('W', 58, 92);
  ctx.fillText('E', 118, 92);
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(88, 92, 22, 0, Math.PI * 2);
  ctx.stroke();

  if (revealed) {
    ctx.fillStyle = 'rgba(124, 58, 237, 0.92)';
    ctx.fillRect(42, 222, 428, 86);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 5;
    ctx.strokeRect(42, 222, 428, 86);
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 24px "Nunito", system-ui, sans-serif';
    ctx.fillText(`✨ ${routeText || 'Follow the compass!'}`, 256, 252, 408);
    if (mapDigit != null) {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 28px "Nunito", system-ui, sans-serif';
      ctx.fillText(`SECRET DIGIT = ${mapDigit}`, 256, 286);
    }
  } else {
    ctx.fillStyle = 'rgba(120, 53, 15, 0.65)';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('Faint invisible ink... use 🔍', 295, 290);
  }
}

function makeMiniItemMesh(kind, trackGeo, trackMat) {
  const g = new THREE.Group();
  const goldMat = trackMat(createSafePBRMaterial(THREE, {
    color: 0xfacc15,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.45,
    metalness: 0.72,
    roughness: 0.25,
  }));
  const tealMat = trackMat(createSafePBRMaterial(THREE, {
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.55,
    metalness: 0.3,
    roughness: 0.2,
  }));
  if (kind === 'coin_pouch') {
    const pouch = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.14, 12, 10)), trackMat(createSafePBRMaterial(THREE, { color: 0xb45309, roughness: 0.7 })));
    pouch.scale.set(1, 0.9, 1);
    const coin = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 12)), goldMat);
    coin.position.set(0.08, 0.12, 0);
    coin.rotation.z = Math.PI / 2;
    g.add(pouch, coin);
  } else if (kind === 'key') {
    const ring = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.09, 0.025, 8, 16)), goldMat);
    ring.position.y = 0.09;
    const shaft = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.035, 0.22, 0.035)), goldMat);
    shaft.position.y = -0.08;
    const tooth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.04, 0.035)), goldMat);
    tooth.position.set(0.04, -0.15, 0);
    g.add(ring, shaft, tooth);
  } else if (kind === 'gear') {
    const disc = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.12, 0.045, 8, 14)), goldMat);
    const hub = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 12)), goldMat);
    hub.rotation.x = Math.PI / 2;
    g.add(disc, hub);
  } else if (kind === 'magnifier') {
    const rim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.1, 0.022, 8, 16)), goldMat);
    const glass = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.09, 16)), tealMat);
    const handle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.18, 8)), trackMat(createSafePBRMaterial(THREE, { color: 0x78350f, roughness: 0.65 })));
    handle.position.set(0.11, -0.11, 0);
    handle.rotation.z = Math.PI / 4;
    g.add(rim, glass, handle);
  } else {
    const gem = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.14, 0)), tealMat);
    const ring = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.18, 0.018, 6, 14)), goldMat);
    g.add(gem, ring);
  }
  return g;
}

export function buildEscapeRoom(scene, roomDef, roomRun) {
  const root = new THREE.Group();
  root.name = `EscapeRoom_${roomDef.id}`;
  scene.add(root);

  const pal = roomDef.palette;
  const W = roomDef.width;
  const D = roomDef.depth;
  const H = roomDef.height;
  const halfW = W / 2;
  const halfD = D / 2;

  const ownedGeos = [];
  const ownedMats = [];
  const ownedTexs = [];
  const trackGeo = (g) => { ownedGeos.push(g); return g; };
  const trackMat = (m) => { ownedMats.push(m); return m; };
  const trackTex = (t) => { ownedTexs.push(t); return t; };

  let disposed = false;

  // --- Floor ---
  const floorTex = trackTex(makeWoodFloorTexture(pal.floorA, pal.floorB));
  const floorMat = trackMat(createSafePBRMaterial(THREE, {
    map: floorTex,
    roughness: 0.72,
    metalness: 0.04,
  }));
  const floor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(W, D)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  root.add(floor);

  // --- Paneled Walls & Wainscoting ---
  const wallMat = trackMat(createSafePBRMaterial(THREE, { color: pal.wallColor, roughness: 0.86 }));
  const wainscotMat = trackMat(createSafePBRMaterial(THREE, { color: pal.wainscotColor, roughness: 0.68 }));
  const trimMat = trackMat(createSafePBRMaterial(THREE, { color: pal.trimColor, roughness: 0.58 }));
  const ceilingMat = trackMat(createSafePBRMaterial(THREE, { color: pal.ceilingColor, roughness: 0.92 }));
  const windowGlowMat = trackMat(createSafePBRMaterial(THREE, {
    color: pal.windowGlow,
    emissive: pal.windowGlow,
    emissiveIntensity: 0.85,
    roughness: 0.2,
  }));

  function addWall(w, x, z, rotY) {
    const wg = new THREE.Group();
    wg.position.set(x, 0, z);
    wg.rotation.y = rotY;
    const upper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, H, 0.16)), wallMat);
    upper.position.y = H / 2;
    upper.receiveShadow = true;
    const lower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 1.08, 0.2)), wainscotMat);
    lower.position.y = 0.54;
    lower.receiveShadow = true;
    const rail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 0.09, 0.24)), trimMat);
    rail.position.y = 1.1;
    const crown = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 0.14, 0.26)), trimMat);
    crown.position.y = H - 0.07;
    wg.add(upper, lower, rail, crown);
    root.add(wg);
  }
  addWall(W, 0, -halfD, 0);
  addWall(W, 0, halfD, Math.PI);
  addWall(D, -halfW, 0, Math.PI / 2);
  addWall(D, halfW, 0, -Math.PI / 2);

  // Ceiling & warm timber beams
  const ceiling = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(W, D)), ceilingMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = H;
  root.add(ceiling);

  const beamGeo = trackGeo(new THREE.BoxGeometry(W, 0.22, 0.26));
  for (let bz = -halfD + 1.8; bz <= halfD - 1.5; bz += 2.6) {
    const beam = new THREE.Mesh(beamGeo, trimMat);
    beam.position.set(0, H - 0.11, bz);
    root.add(beam);
  }

  // Tall sunlit windows on back wall corners / south wall
  function addWindow(x, z, rotY) {
    const wg = new THREE.Group();
    wg.position.set(x, 2.55, z);
    wg.rotation.y = rotY;
    const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 1.65, 0.12)), trimMat);
    const glass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.48, 1.38, 0.14)), windowGlowMat);
    const barH = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.52, 0.07, 0.17)), trimMat);
    const barV = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.07, 1.42, 0.17)), trimMat);
    wg.add(frame, glass, barH, barV);
    root.add(wg);
  }
  addWindow(0, halfD - 0.11, Math.PI);
  addWindow(-halfW + 0.11, -2.5, Math.PI / 2);
  addWindow(halfW - 0.11, -2.5, -Math.PI / 2);

  // Glowing golden portal behind the Escape Door
  const portalMat = trackMat(createSafePBRMaterial(THREE, {
    color: 0xfff3b0,
    emissive: 0xfde047,
    emissiveIntensity: 1.2,
    roughness: 0.15,
  }));
  const portal = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.52, 2.75)), portalMat);
  portal.position.set(roomDef.doorPos.x, 1.38, -halfD + 0.12);
  root.add(portal);

  // Escape Door (clean paneled wood door with brass handle & keyhole plate)
  const doorPivot = new THREE.Group();
  doorPivot.position.set(roomDef.doorPos.x - 0.76, 0, roomDef.doorPos.z + 0.14);
  root.add(doorPivot);

  const doorWoodMat = trackMat(createSafePBRMaterial(THREE, { color: 0x7c4a26, roughness: 0.62, metalness: 0.05 }));
  const doorPanelMat = trackMat(createSafePBRMaterial(THREE, { color: 0x5c3418, roughness: 0.68 }));
  const doorBrassMat = trackMat(createSafePBRMaterial(THREE, { color: 0xd9a441, metalness: 0.78, roughness: 0.25 }));

  const doorSlab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.52, 2.52, 0.12)), doorWoodMat);
  doorSlab.position.set(0.76, 1.26, 0);
  const panelTopL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.52, 0.88, 0.04)), doorPanelMat);
  panelTopL.position.set(0.42, 1.82, 0.07);
  const panelTopR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.52, 0.88, 0.04)), doorPanelMat);
  panelTopR.position.set(1.1, 1.82, 0.07);
  const panelBotL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.52, 0.92, 0.04)), doorPanelMat);
  panelBotL.position.set(0.42, 0.68, 0.07);
  const panelBotR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.52, 0.92, 0.04)), doorPanelMat);
  panelBotR.position.set(1.1, 0.68, 0.07);
  const doorPlate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 0.28, 0.03)), doorBrassMat);
  doorPlate.position.set(1.28, 1.18, 0.075);
  const doorKnob = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.055, 14, 12)), doorBrassMat);
  doorKnob.position.set(1.28, 1.24, 0.11);
  doorPivot.add(doorSlab, panelTopL, panelTopR, panelBotL, panelBotR, doorPlate, doorKnob);

  // Subtle brass frame around door
  const frameL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 2.68, 0.2)), trimMat);
  frameL.position.set(roomDef.doorPos.x - 0.83, 1.34, roomDef.doorPos.z + 0.14);
  const frameR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 2.68, 0.2)), trimMat);
  frameR.position.set(roomDef.doorPos.x + 0.83, 1.34, roomDef.doorPos.z + 0.14);
  const frameT = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.8, 0.16, 0.22)), trimMat);
  frameT.position.set(roomDef.doorPos.x, 2.7, roomDef.doorPos.z + 0.14);
  root.add(frameL, frameR, frameT);

  // Small brass gem sockets arching cleanly above the door frame
  const doorGemMats = [];
  const totalWb = roomDef.artifacts.length;
  const gemGeo = trackGeo(new THREE.OctahedronGeometry(0.085, 0));
  for (let i = 0; i < totalWb; i++) {
    const spread = Math.min(1.5, 0.42 * (totalWb - 1));
    const t = totalWb === 1 ? 0 : (i / (totalWb - 1)) * 2 - 1;
    const gMat = trackMat(createSafePBRMaterial(THREE, {
      color: 0x64748b,
      emissive: 0x334155,
      emissiveIntensity: 0.15,
      roughness: 0.25,
      metalness: 0.4,
    }));
    const gm = new THREE.Mesh(gemGeo, gMat);
    gm.position.set(roomDef.doorPos.x + t * spread * 0.65, 2.98, roomDef.doorPos.z + 0.22);
    root.add(gm);
    doorGemMats.push({ mesh: gm, mat: gMat, solved: false });
  }

  const doorHitMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.85, 3.05, 0.5)),
    trackMat(new THREE.MeshBasicMaterial({ visible: false }))
  );
  doorHitMesh.position.set(roomDef.doorPos.x, 1.5, roomDef.doorPos.z + 0.25);
  doorHitMesh.userData.interactId = '__escape_door__';
  root.add(doorHitMesh);

  // Hanging lanterns
  const lanternGroups = [
    { x: -2.4, z: 0.2, y: H - 0.85 },
    { x: 2.4, z: 0.2, y: H - 0.85 },
  ].map((lm) => {
    const lg = new THREE.Group();
    lg.position.set(lm.x, lm.y, lm.z);
    const cord = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.48, 6)), trimMat);
    cord.position.y = 0.56;
    lg.add(cord);
    root.add(lg);
    return lg;
  });

  const interactables = [];
  const colliders = [];
  const artifactEntries = new Map();
  const propControllers = new Map();
  const looseItemEntries = new Map();

  const haloGeo = trackGeo(new THREE.RingGeometry(0.45, 0.60, 24));
  haloGeo.rotateX(-Math.PI / 2);

  // Helper to spawn a visible floating collectible item in 3D space
  function spawnLooseItem(itemId, worldPos) {
    if (looseItemEntries.has(itemId)) return;
    const itemSpec = roomRun?.items?.[itemId];
    if (!itemSpec) return;
    const holder = new THREE.Group();
    holder.position.set(worldPos.x, worldPos.y, worldPos.z);
    const mesh = makeMiniItemMesh(itemSpec.meshKind, trackGeo, trackMat);
    holder.add(mesh);

    const glow = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(0.18, 0.28, 16)),
      trackMat(new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide, transparent: true, opacity: 0.78 }))
    );
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = -0.18;
    holder.add(glow);

    const hitId = `item:${itemId}`;
    const hitMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.85, 0.9, 0.85)),
      trackMat(new THREE.MeshBasicMaterial({ visible: false }))
    );
    hitMesh.userData.interactId = hitId;
    holder.add(hitMesh);

    root.add(holder);
    looseItemEntries.set(itemId, { holder, mesh, baseY: worldPos.y, hitId });
    interactables.push({
      id: hitId,
      kind: 'item',
      itemId,
      spec: { id: hitId, title: itemSpec.name, emoji: itemSpec.emoji, actionLabel: `Pick up ${itemSpec.name}` },
      position: new THREE.Vector3(worldPos.x, worldPos.y, worldPos.z),
      lookTarget: new THREE.Vector3(worldPos.x, worldPos.y, worldPos.z),
      hitMesh,
      radius: 2.8,
    });
  }

  function collectItemMesh(itemId) {
    const rec = looseItemEntries.get(itemId);
    if (!rec) return;
    if (rec.holder.parent) rec.holder.parent.remove(rec.holder);
    const idx = interactables.findIndex((it) => it.id === rec.hitId);
    if (idx !== -1) interactables.splice(idx, 1);
    looseItemEntries.delete(itemId);
  }

  // --- Interactive Artifacts on Pedestals (No giant neon floating text!) ---
  roomDef.artifacts.forEach((art, idx) => {
    const holder = new THREE.Group();
    holder.position.set(art.x, 0, art.z);
    holder.rotation.y = art.rotY || 0;
    root.add(holder);

    const tableFallback = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.54, 0.44, 0.86, 16)),
      trimMat
    );
    tableFallback.position.y = 0.43;
    holder.add(tableFallback);

    const artMount = new THREE.Group();
    artMount.position.set(0, 0.88 + (art.yOffset || 0), 0);
    artMount.scale.setScalar(art.scale || 1.35);
    holder.add(artMount);

    const phMat = trackMat(createSafePBRMaterial(THREE, {
      color: pal.accentHex,
      emissive: pal.accentHex,
      emissiveIntensity: 0.3,
      roughness: 0.35,
    }));
    const placeholder = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.4, 0.4, 0.4)), phMat);
    placeholder.position.y = 0.24;
    artMount.add(placeholder);

    // Subtle pulsing warm brass floor ring
    const haloMat = trackMat(createSafePBRMaterial(THREE, {
      color: 0xfde047,
      emissive: 0xd97706,
      emissiveIntensity: 0.55,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    }));
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.position.set(0, 0.03, 0);
    holder.add(halo);

    const hitMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.18, 1.85, 1.18)),
      trackMat(new THREE.MeshBasicMaterial({ visible: false }))
    );
    hitMesh.position.set(0, 1.05, 0);
    hitMesh.userData.interactId = art.id;
    holder.add(hitMesh);

    const record = {
      id: art.id,
      index: idx,
      spec: art,
      holder,
      artMount,
      tableFallback,
      placeholder,
      halo,
      haloMat,
      solved: false,
    };
    artifactEntries.set(art.id, record);
    interactables.push({
      id: art.id,
      kind: 'artifact',
      spec: { ...art, actionLabel: `Use ${art.title}` },
      position: new THREE.Vector3(art.x, 1.25, art.z),
      lookTarget: new THREE.Vector3(art.x, 1.25, art.z),
      hitMesh,
      radius: 2.35,
    });
    colliders.push({ type: 'circle', x: art.x, z: art.z, r: 0.72 });

    loadGLB(art.glbUrl).then((gltf) => {
      if (disposed || !gltf) return;
      const part = hydrateGroundedPart(gltf, art.partName);
      if (!part) return;
      artMount.remove(placeholder);
      artMount.add(part);
    });
  });

  // --- Environmental Props from roomRun ---
  const props = roomRun?.props || [];
  const anchors = roomDef.propAnchors || {};

  for (const prop of props) {
    const anchor = anchors[prop.id];
    if (!anchor) continue;

    if (prop.type === 'rug') {
      const rg = new THREE.Group();
      rg.position.set(anchor.x, 0.015, anchor.z);
      rg.rotation.y = anchor.rotY || 0;
      const rugW = 3.2;
      const rugD = 2.6;
      const baseBorder = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(rugW, 0.02, rugD)),
        trackMat(createSafePBRMaterial(THREE, { color: pal.rugBorder, roughness: 0.9 }))
      );
      const baseInner = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(rugW - 0.28, 0.024, rugD - 0.28)),
        trackMat(createSafePBRMaterial(THREE, { color: pal.rugColor, roughness: 0.92 }))
      );
      // Peelable front-right corner flap pivot
      const flapPivot = new THREE.Group();
      flapPivot.position.set(rugW * 0.28, 0.022, rugD * 0.22);
      const flap = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.95, 0.022, 0.85)),
        trackMat(createSafePBRMaterial(THREE, { color: pal.rugBorder, roughness: 0.88 }))
      );
      flap.position.set(0.18, 0.01, 0.16);
      flapPivot.add(flap);

      const hitMesh = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(rugW, 0.45, rugD)),
        trackMat(new THREE.MeshBasicMaterial({ visible: false }))
      );
      hitMesh.position.set(0, 0.18, 0);
      hitMesh.userData.interactId = prop.id;
      rg.add(baseBorder, baseInner, flapPivot, hitMesh);
      root.add(rg);

      interactables.push({
        id: prop.id,
        kind: 'prop',
        propSpec: prop,
        spec: { id: prop.id, title: prop.label, emoji: prop.emoji, actionLabel: prop.actionLabel },
        position: new THREE.Vector3(anchor.x + 0.9, 0.25, anchor.z + 0.6),
        lookTarget: new THREE.Vector3(anchor.x + 0.9, 0.18, anchor.z + 0.6),
        hitMesh,
        radius: 3.1,
      });

      propControllers.set(prop.id, {
        type: 'rug',
        activated: false,
        targetRot: 0,
        flapPivot,
        spawnPos: new THREE.Vector3(anchor.x + 1.05, 0.34, anchor.z + 0.72),
        prop,
      });
    } else if (prop.type === 'painting') {
      const pg = new THREE.Group();
      pg.position.set(anchor.x, anchor.y, anchor.z);
      pg.rotation.y = anchor.rotY || 0;

      // Recessed mural clue behind the painting
      const muralTex = trackTex(makeTextPlaqueTexture(prop.wallText || ['SECRET CLUE'], {
        bg: '#fef9c3',
        border: '#d97706',
        titleColor: '#92400e',
        textColor: '#1e293b',
      }));
      const mural = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(1.42, 0.96)),
        trackMat(createSafePBRMaterial(THREE, { map: muralTex, roughness: 0.75 }))
      );
      mural.position.z = 0.04;

      // Sliding framed painting sitting in front
      const frameGroup = new THREE.Group();
      frameGroup.position.z = 0.1;
      const frame = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.56, 1.12, 0.08)),
        trimMat
      );
      const artTex = trackTex(makePaintingArtTexture(pal.accentCss));
      const canvas = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(1.36, 0.92)),
        trackMat(createSafePBRMaterial(THREE, { map: artTex, roughness: 0.55 }))
      );
      canvas.position.z = 0.045;
      frameGroup.add(frame, canvas);

      const hitMesh = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.8, 1.35, 0.45)),
        trackMat(new THREE.MeshBasicMaterial({ visible: false }))
      );
      hitMesh.position.z = 0.12;
      hitMesh.userData.interactId = prop.id;
      pg.add(mural, frameGroup, hitMesh);
      root.add(pg);

      const forward = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), anchor.rotY || 0);
      const wp = new THREE.Vector3(anchor.x, anchor.y, anchor.z).addScaledVector(forward, 0.25);

      interactables.push({
        id: prop.id,
        kind: 'prop',
        propSpec: prop,
        spec: { id: prop.id, title: prop.label, emoji: prop.emoji, actionLabel: prop.actionLabel },
        position: wp,
        lookTarget: wp.clone(),
        hitMesh,
        radius: 3.1,
      });

      propControllers.set(prop.id, {
        type: 'painting',
        activated: false,
        targetX: 0,
        frameGroup,
        prop,
      });
    } else if (prop.type === 'clock') {
      const cg = new THREE.Group();
      cg.position.set(anchor.x, anchor.y, anchor.z);
      cg.rotation.y = anchor.rotY || 0;
      const bezel = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.56, 0.56, 0.12, 24)),
        trimMat
      );
      bezel.rotation.x = Math.PI / 2;
      const faceTex = trackTex(makeClockFaceTexture(prop.clockHour || 3));
      const face = new THREE.Mesh(
        trackGeo(new THREE.CircleGeometry(0.49, 24)),
        trackMat(createSafePBRMaterial(THREE, { map: faceTex, roughness: 0.45 }))
      );
      face.position.z = 0.068;
      const hitMesh = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.3, 1.3, 0.45)),
        trackMat(new THREE.MeshBasicMaterial({ visible: false }))
      );
      hitMesh.position.z = 0.1;
      hitMesh.userData.interactId = prop.id;
      cg.add(bezel, face, hitMesh);
      root.add(cg);

      const wp = new THREE.Vector3(anchor.x, anchor.y, anchor.z + 0.18);
      interactables.push({
        id: prop.id,
        kind: 'prop',
        propSpec: prop,
        spec: { id: prop.id, title: prop.label, emoji: prop.emoji, actionLabel: prop.actionLabel },
        position: wp,
        lookTarget: wp.clone(),
        hitMesh,
        radius: 3.2,
      });
      propControllers.set(prop.id, { type: 'clock', activated: false, prop });
    } else if (prop.type === 'chalkboard') {
      const bg = new THREE.Group();
      bg.position.set(anchor.x, anchor.y, anchor.z);
      bg.rotation.y = anchor.rotY || 0;
      const boardFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.9, 1.25, 0.1)), trimMat);
      const boardTex = trackTex(makeTextPlaqueTexture(prop.lines || ['BOARD'], {
        bg: '#1c3b2f',
        border: '#f59e0b',
        titleColor: '#fde047',
        textColor: '#ecfdf5',
      }));
      const slate = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(1.72, 1.08)),
        trackMat(createSafePBRMaterial(THREE, { map: boardTex, roughness: 0.85 }))
      );
      slate.position.z = 0.056;
      const hitMesh = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(2.05, 1.4, 0.45)),
        trackMat(new THREE.MeshBasicMaterial({ visible: false }))
      );
      hitMesh.position.z = 0.1;
      hitMesh.userData.interactId = prop.id;
      bg.add(boardFrame, slate, hitMesh);
      root.add(bg);

      const forward = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), anchor.rotY || 0);
      const wp = new THREE.Vector3(anchor.x, anchor.y, anchor.z).addScaledVector(forward, 0.25);
      interactables.push({
        id: prop.id,
        kind: 'prop',
        propSpec: prop,
        spec: { id: prop.id, title: prop.label, emoji: prop.emoji, actionLabel: prop.actionLabel },
        position: wp,
        lookTarget: wp.clone(),
        hitMesh,
        radius: 3.2,
      });
      propControllers.set(prop.id, { type: 'chalkboard', activated: false, prop });
    } else if (prop.type === 'wallMap') {
      const mg = new THREE.Group();
      mg.position.set(anchor.x, anchor.y, anchor.z);
      mg.rotation.y = anchor.rotY || 0;
      const mapFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.64, 1.14, 0.09)), trimMat);
      const mapCanvas = document.createElement('canvas');
      mapCanvas.width = 512;
      mapCanvas.height = 340;
      drawWallMapCanvas(mapCanvas, prop.mapRoute, prop.mapDigit, false);
      const mapTex = trackTex(new THREE.CanvasTexture(mapCanvas));
      mapTex.colorSpace = THREE.SRGBColorSpace;
      const mapPlane = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(1.46, 0.96)),
        trackMat(createSafePBRMaterial(THREE, { map: mapTex, roughness: 0.72 }))
      );
      mapPlane.position.z = 0.052;
      const hitMesh = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.8, 1.3, 0.45)),
        trackMat(new THREE.MeshBasicMaterial({ visible: false }))
      );
      hitMesh.position.z = 0.12;
      hitMesh.userData.interactId = prop.id;
      mg.add(mapFrame, mapPlane, hitMesh);
      root.add(mg);

      const wp = new THREE.Vector3(anchor.x, anchor.y, anchor.z + 0.25);
      interactables.push({
        id: prop.id,
        kind: 'prop',
        propSpec: prop,
        spec: { id: prop.id, title: prop.label, emoji: prop.emoji, actionLabel: prop.actionLabel },
        position: wp,
        lookTarget: wp.clone(),
        hitMesh,
        radius: 3.1,
      });
      propControllers.set(prop.id, { type: 'wallMap', activated: false, mapCanvas, mapTex, prop });
    } else if (prop.type === 'crate') {
      const cg = new THREE.Group();
      cg.position.set(anchor.x, 0, anchor.z);
      cg.rotation.y = anchor.rotY || 0;

      // Painted floor clue tile sitting underneath crate!
      const tileTex = trackTex(makeFloorTileTexture(prop.floorNumber ?? 5));
      const floorTile = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(0.76, 0.76)),
        trackMat(createSafePBRMaterial(THREE, { map: tileTex, roughness: 0.5 }))
      );
      floorTile.rotation.x = -Math.PI / 2;
      floorTile.position.set(0, 0.018, 0);
      cg.add(floorTile);

      const crateMesh = new THREE.Group();
      const box = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.84, 0.82, 0.84)),
        trackMat(createSafePBRMaterial(THREE, { color: 0xb47b44, roughness: 0.76 }))
      );
      box.position.y = 0.41;
      const bandTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.88, 0.1, 0.88)), trimMat);
      bandTop.position.y = 0.74;
      const bandBot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.88, 0.1, 0.88)), trimMat);
      bandBot.position.y = 0.1;
      crateMesh.add(box, bandTop, bandBot);
      cg.add(crateMesh);

      const hitMesh = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.15, 1.15, 1.15)),
        trackMat(new THREE.MeshBasicMaterial({ visible: false }))
      );
      hitMesh.position.y = 0.55;
      hitMesh.userData.interactId = prop.id;
      crateMesh.add(hitMesh);

      root.add(cg);

      const collider = { type: 'circle', x: anchor.x, z: anchor.z, r: 0.58 };
      colliders.push(collider);

      interactables.push({
        id: prop.id,
        kind: 'prop',
        propSpec: prop,
        spec: { id: prop.id, title: prop.label, emoji: prop.emoji, actionLabel: prop.actionLabel },
        position: new THREE.Vector3(anchor.x, 0.55, anchor.z),
        lookTarget: new THREE.Vector3(anchor.x, 0.55, anchor.z),
        hitMesh,
        radius: 2.7,
      });

      propControllers.set(prop.id, {
        type: 'crate',
        activated: false,
        targetX: 0,
        crateMesh,
        collider,
        basePos: new THREE.Vector3(anchor.x, 0, anchor.z),
        rotY: anchor.rotY || 0,
        prop,
      });
    } else if (prop.type === 'cupboard') {
      const cb = new THREE.Group();
      cb.position.set(anchor.x, 0, anchor.z);
      cb.rotation.y = anchor.rotY || 0;

      const bodyMat = trackMat(createSafePBRMaterial(THREE, { color: 0x8b5a34, roughness: 0.68 }));
      const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.42, 1.9, 0.12)), bodyMat);
      back.position.set(0, 0.95, -0.26);
      const sideL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 1.9, 0.64)), bodyMat);
      sideL.position.set(-0.65, 0.95, 0);
      const sideR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 1.9, 0.64)), bodyMat);
      sideR.position.set(0.65, 0.95, 0);
      const top = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.46, 0.12, 0.68)), trimMat);
      top.position.set(0, 1.9, 0);
      const shelf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.24, 0.08, 0.56)), trimMat);
      shelf.position.set(0, 1.05, 0);
      const bottom = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.42, 0.12, 0.66)), trimMat);
      bottom.position.set(0, 0.06, 0);

      // Hinged double doors
      const doorL = new THREE.Group();
      doorL.position.set(-0.6, 0.98, 0.3);
      const panelL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.58, 1.66, 0.06)), wainscotMat);
      panelL.position.x = 0.29;
      const knobL = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.04, 10, 8)), trackMat(createSafePBRMaterial(THREE, { color: 0xfacc15, metalness: 0.8, roughness: 0.2 })));
      knobL.position.set(0.5, 0, 0.06);
      doorL.add(panelL, knobL);

      const doorR = new THREE.Group();
      doorR.position.set(0.6, 0.98, 0.3);
      const panelR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.58, 1.66, 0.06)), wainscotMat);
      panelR.position.x = -0.29;
      const knobR = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.04, 10, 8)), trackMat(createSafePBRMaterial(THREE, { color: 0xfacc15, metalness: 0.8, roughness: 0.2 })));
      knobR.position.set(-0.5, 0, 0.06);
      doorR.add(panelR, knobR);

      const hitMesh = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.55, 2.0, 0.85)),
        trackMat(new THREE.MeshBasicMaterial({ visible: false }))
      );
      hitMesh.position.set(0, 1.0, 0.12);
      hitMesh.userData.interactId = prop.id;
      cb.add(back, sideL, sideR, top, shelf, bottom, doorL, doorR, hitMesh);
      root.add(cb);

      colliders.push({ type: 'circle', x: anchor.x, z: anchor.z, r: 0.82 });
      const forward = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), anchor.rotY || 0);
      const wp = new THREE.Vector3(anchor.x, 1.25, anchor.z).addScaledVector(forward, 0.35);

      interactables.push({
        id: prop.id,
        kind: 'prop',
        propSpec: prop,
        spec: { id: prop.id, title: prop.label, emoji: prop.emoji, actionLabel: prop.actionLabel },
        position: wp,
        lookTarget: wp.clone(),
        hitMesh,
        radius: 2.8,
      });

      propControllers.set(prop.id, {
        type: 'cupboard',
        activated: false,
        targetRot: 0,
        doorL,
        doorR,
        itemBaseWorld: new THREE.Vector3(anchor.x, 1.32, anchor.z).addScaledVector(forward, 0.16),
        rightVec: new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), anchor.rotY || 0),
        prop,
      });
    }
  }

  // Add Escape Door as interactable
  interactables.push({
    id: '__escape_door__',
    kind: 'door',
    spec: {
      id: '__escape_door__',
      title: `Escape Door (${roomDef.keyName})`,
      emoji: '🚪',
      actionLabel: `Unlock ${roomDef.keyName}`,
    },
    position: new THREE.Vector3(roomDef.doorPos.x, 1.5, roomDef.doorPos.z + 0.35),
    lookTarget: new THREE.Vector3(roomDef.doorPos.x, 1.5, roomDef.doorPos.z),
    hitMesh: doorHitMesh,
    radius: 2.85,
  });

  // Hydrate shared Blender core props (PedestalTable & WarmLantern)
  loadGLB('./models/escape_core.glb').then((gltf) => {
    if (disposed || !gltf) return;
    for (const rec of artifactEntries.values()) {
      const tablePart = hydrateGroundedPart(gltf, 'PedestalTable');
      if (tablePart) {
        rec.holder.remove(rec.tableFallback);
        rec.holder.add(tablePart);
      }
    }
    for (const lg of lanternGroups) {
      const lPart = hydrateGroundedPart(gltf, 'WarmLantern');
      if (lPart) {
        lPart.scale.setScalar(1.05);
        lg.add(lPart);
      }
    }
  });

  let doorTargetRot = 0;

  function activateProp(propId) {
    const ctrl = propControllers.get(propId);
    if (!ctrl || ctrl.activated) return [];
    ctrl.activated = true;
    const spawned = [];

    if (ctrl.type === 'rug') {
      ctrl.targetRot = -2.2;
      if (ctrl.prop.revealsItemId) {
        spawnLooseItem(ctrl.prop.revealsItemId, ctrl.spawnPos);
        spawned.push(ctrl.prop.revealsItemId);
      }
    } else if (ctrl.type === 'painting') {
      ctrl.targetX = 1.25;
    } else if (ctrl.type === 'crate') {
      ctrl.targetX = -1.25;
      // Slide crate collider with the mesh so player can inspect floor tile underneath!
      const shift = new THREE.Vector3(-1.25, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), ctrl.rotY);
      ctrl.collider.x = ctrl.basePos.x + shift.x;
      ctrl.collider.z = ctrl.basePos.z + shift.z;
      if (ctrl.prop.revealsItemId) {
        spawnLooseItem(ctrl.prop.revealsItemId, new THREE.Vector3(ctrl.basePos.x, 0.36, ctrl.basePos.z));
        spawned.push(ctrl.prop.revealsItemId);
      }
    } else if (ctrl.type === 'cupboard') {
      ctrl.targetRot = 1.65;
      const list = ctrl.prop.revealsItemIds || (ctrl.prop.revealsItemId ? [ctrl.prop.revealsItemId] : []);
      list.forEach((iid, i) => {
        const offset = list.length === 1 ? 0 : (i === 0 ? -0.26 : 0.26);
        const pos = ctrl.itemBaseWorld.clone().addScaledVector(ctrl.rightVec, offset);
        spawnLooseItem(iid, pos);
        spawned.push(iid);
      });
    }
    return spawned;
  }

  function revealWallMap(propId) {
    const ctrl = propControllers.get(propId);
    if (!ctrl || ctrl.type !== 'wallMap') return;
    ctrl.activated = true;
    drawWallMapCanvas(ctrl.mapCanvas, ctrl.prop.mapRoute, ctrl.prop.mapDigit, true);
    ctrl.mapTex.needsUpdate = true;
  }

  function markArtifactSolved(id) {
    const rec = artifactEntries.get(id);
    if (!rec) return;
    rec.solved = true;
    rec.haloMat.color.setHex(0x10b981);
    rec.haloMat.emissive.setHex(0x34d399);
    rec.haloMat.opacity = 0.55;
    const gm = doorGemMats[rec.index];
    if (gm) {
      gm.solved = true;
      gm.mat.color.setHex(0xfde047);
      gm.mat.emissive.setHex(0xf59e0b);
      gm.mat.emissiveIntensity = 1.2;
    }
  }

  function openEscapeDoor() {
    doorTargetRot = -1.78;
  }

  function getInteractableById(id) {
    return interactables.find((it) => it.id === id) || null;
  }

  function update(dt, elapsed) {
    const safeDt = Math.min(Math.max(Number(dt) || 0), 0.1);
    if (Math.abs(doorPivot.rotation.y - doorTargetRot) > 0.004) {
      doorPivot.rotation.y += (doorTargetRot - doorPivot.rotation.y) * Math.min(1, safeDt * 3.2);
    }

    for (const rec of artifactEntries.values()) {
      if (!rec.solved) {
        rec.halo.scale.setScalar(1 + Math.sin(elapsed * 3.2 + rec.index) * 0.06);
      }
    }
    for (const gm of doorGemMats) {
      if (gm.solved) gm.mesh.rotation.y = elapsed * 2.2;
    }
    for (const ctrl of propControllers.values()) {
      if (ctrl.type === 'rug') {
        ctrl.flapPivot.rotation.x += (ctrl.targetRot - ctrl.flapPivot.rotation.x) * Math.min(1, safeDt * 5.0);
      } else if (ctrl.type === 'painting') {
        ctrl.frameGroup.position.x += (ctrl.targetX - ctrl.frameGroup.position.x) * Math.min(1, safeDt * 4.5);
      } else if (ctrl.type === 'crate') {
        ctrl.crateMesh.position.x += (ctrl.targetX - ctrl.crateMesh.position.x) * Math.min(1, safeDt * 4.2);
      } else if (ctrl.type === 'cupboard') {
        ctrl.doorL.rotation.y += (-ctrl.targetRot - ctrl.doorL.rotation.y) * Math.min(1, safeDt * 4.2);
        ctrl.doorR.rotation.y += (ctrl.targetRot - ctrl.doorR.rotation.y) * Math.min(1, safeDt * 4.2);
      }
    }
    for (const item of looseItemEntries.values()) {
      item.mesh.rotation.y = elapsed * 2.1;
      item.holder.position.y = item.baseY + Math.sin(elapsed * 3.2) * 0.05;
    }
  }

  function dispose() {
    disposed = true;
    if (root.parent) root.parent.remove(root);
    ownedGeos.forEach((g) => g?.dispose?.());
    ownedMats.forEach((m) => m?.dispose?.());
    ownedTexs.forEach((t) => t?.dispose?.());
  }

  return {
    group: root,
    bounds: { halfW: halfW - 0.55, halfD: halfD - 0.55 },
    interactables,
    colliders,
    activateProp,
    revealWallMap,
    collectItemMesh,
    markArtifactSolved,
    openEscapeDoor,
    getInteractableById,
    update,
    dispose,
  };
}
