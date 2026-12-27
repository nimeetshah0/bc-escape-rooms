/* =====================================================================
   Mystery Manor Escape — Hyperrealistic Living 3D Room Builder
   - Procedural PBR hardwood (map/bump/roughness), Venetian plaster walls
     with baked GI/AO, recessed wood wainscoting & woven rugs
   - Real-time shadows on ALL Blender artifacts & furniture + dirty-flag
     shadow refresh callback for silky-smooth old-iPad performance
   - Recessed sunlit windows with exterior vista panoramas, glossy glass,
     angled volumetric god-rays & sunlit 4-pane floor patches
   - Grounded radial contact AO shadows beneath furniture & pedestals
   - Living room animations: swaying brass lanterns, swinging clock
     pendulum + ticking second hand, bakery steam wisps, library
     fireflies, fluttering 3D butterflies & attic brass mobile!
   ===================================================================== */

import * as THREE from 'three';
import { createSafePBRMaterial } from '../utils/device.js';
import { loadGLB, createBoundPart, stripBlenderSuffix } from '../assets/modelLoader.js';
import {
  createHardwoodPBR,
  createPlasterWallPBR,
  createWainscotPBR,
  createWovenRugPBR,
  createContactShadowTexture,
  createSunbeamRayTexture,
  createWindowPatchTexture,
  createExteriorVistaTexture,
} from './pbrTextures.js';

function stepSpring(spring, target, stiffness, damping, dt) {
  const force = (target - spring.val) * stiffness;
  spring.vel = (spring.vel + force * dt) * Math.max(0, 1 - damping * dt);
  spring.val += spring.vel * dt;
  return spring.val;
}

function createSoftSteamTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255, 253, 246, 0.72)');
  grad.addColorStop(0.45, 'rgba(255, 250, 238, 0.32)');
  grad.addColorStop(1, 'rgba(255, 250, 238, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCheckeredMarbleTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  const sq = 32;
  for (let y = 0; y < 128; y += sq) {
    for (let x = 0; x < 256; x += sq) {
      const dark = ((x / sq) + (y / sq)) % 2 === 0;
      ctx.fillStyle = dark ? '#1a2335' : '#f2ead7';
      ctx.fillRect(x, y, sq, sq);
    }
  }
  ctx.strokeStyle = '#b8893c';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 250, 122);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWallBlueprintTexture(roomCode = 'W-01', title = 'MYSTERY MANOR') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 360;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0f2752';
  ctx.fillRect(0, 0, 512, 360);
  // Crisp white drafting grid
  ctx.strokeStyle = 'rgba(186, 214, 255, 0.22)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= 512; x += 32) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 360); ctx.stroke();
  }
  for (let y = 0; y <= 360; y += 32) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke();
  }
  // White architectural floorplan lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, 464, 312);
  ctx.strokeRect(112, 84, 288, 196);
  ctx.beginPath(); ctx.moveTo(256, 84); ctx.lineTo(256, 280); ctx.stroke();
  ctx.beginPath(); ctx.arc(256, 182, 44, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 28px "SF Mono", Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`BLUEPRINT ${roomCode}`, 42, 62);
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.textAlign = 'right';
  ctx.fillText(String(title).toUpperCase(), 470, 318);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function hydrateGroundedPart(gltf, partName) {
  if (!gltf?.scene) return null;
  const part = createBoundPart(gltf, partName, null, { castShadow: true, receiveShadow: true });
  if (!part) return null;

  // Boost IBL reflection response on brass, enamel, wood & glass materials
  part.traverse((child) => {
    if (!child.isMesh) return;
    child.castShadow = true;
    child.receiveShadow = true;
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    mats.forEach((m) => {
      if (m && 'envMapIntensity' in m) m.envMapIntensity = 1.18;
    });
  });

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
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(385, 92, 46, 0, Math.PI * 2);
  ctx.fill();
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
  ctx.fillStyle = 'rgba(255,255,255,0.68)';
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
  const hAng = ((hour % 12) - 3) * (Math.PI / 6);
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 16;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(256, 256);
  ctx.lineTo(256 + Math.cos(hAng) * 116, 256 + Math.sin(hAng) * 116);
  ctx.stroke();
  ctx.strokeStyle = '#0f766e';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(256, 256);
  ctx.lineTo(256, 98);
  ctx.stroke();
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

  ctx.fillStyle = '#78716c';
  for (const [mx, my] of [[310, 140], [360, 195], [405, 120]]) {
    ctx.beginPath();
    ctx.moveTo(mx - 26, my + 24);
    ctx.lineTo(mx, my - 22);
    ctx.lineTo(mx + 26, my + 24);
    ctx.closePath();
    ctx.fill();
  }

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
    metalness: 0.85,
    roughness: 0.2,
    envMapIntensity: 1.4,
  }));
  const tealMat = trackMat(createSafePBRMaterial(THREE, {
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.55,
    metalness: 0.35,
    roughness: 0.16,
    envMapIntensity: 1.4,
  }));
  if (kind === 'coin_pouch') {
    const pouch = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.14, 12, 10)), trackMat(createSafePBRMaterial(THREE, { color: 0xb45309, roughness: 0.7 })));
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

export function buildEscapeRoom(scene, roomDef, roomRun, { onShadowsDirty } = {}) {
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

  // Signature Blue Prince hand-inked architectural edge material (single shared material!)
  const inkLineMat = trackMat(new THREE.LineBasicMaterial({
    color: 0x181f2e,
    transparent: true,
    opacity: 0.42,
  }));
  function addInkEdges(mesh, thresholdDeg = 28) {
    if (!mesh?.geometry) return;
    const eg = trackGeo(new THREE.EdgesGeometry(mesh.geometry, thresholdDeg));
    const lines = new THREE.LineSegments(eg, inkLineMat);
    lines.raycast = () => {};
    mesh.add(lines);
  }

  let disposed = false;

  // --- Shared Contact AO Shadow Decal ---
  const contactTex = trackTex(createContactShadowTexture(THREE));
  const contactMat = trackMat(new THREE.MeshBasicMaterial({
    map: contactTex,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  }));
  function addContactShadow(x, z, scale = 1.6) {
    const s = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(scale, scale)), contactMat);
    s.rotation.x = -Math.PI / 2;
    s.position.set(x, 0.008, z);
    root.add(s);
    return s;
  }

  // --- Procedural PBR Hardwood Floor ---
  const woodPBR = createHardwoodPBR(THREE, pal.floorA, pal.floorB);
  trackTex(woodPBR.map);
  trackTex(woodPBR.bumpMap);
  trackTex(woodPBR.roughnessMap);
  const floorMat = trackMat(createSafePBRMaterial(THREE, {
    map: woodPBR.map,
    bumpMap: woodPBR.bumpMap,
    bumpScale: 0.025,
    roughnessMap: woodPBR.roughnessMap,
    roughness: 0.65,
    metalness: 0.08,
    envMapIntensity: 0.85,
  }));
  const floor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(W, D)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  root.add(floor);

  // --- Procedural PBR Plaster Walls & Recessed Wainscoting ---
  const wallPBR = createPlasterWallPBR(THREE, pal.wallColor);
  trackTex(wallPBR.map);
  trackTex(wallPBR.bumpMap);
  const wallMat = trackMat(createSafePBRMaterial(THREE, {
    map: wallPBR.map,
    bumpMap: wallPBR.bumpMap,
    bumpScale: 0.015,
    roughness: 0.88,
  }));

  const wainscotPBR = createWainscotPBR(THREE, pal.wainscotColor);
  trackTex(wainscotPBR.map);
  trackTex(wainscotPBR.bumpMap);
  const wainscotMat = trackMat(createSafePBRMaterial(THREE, {
    map: wainscotPBR.map,
    bumpMap: wainscotPBR.bumpMap,
    bumpScale: 0.022,
    roughness: 0.62,
    envMapIntensity: 0.65,
  }));

  const trimMat = trackMat(createSafePBRMaterial(THREE, { color: pal.trimColor, roughness: 0.54, envMapIntensity: 0.72 }));
  const brassMat = trackMat(createSafePBRMaterial(THREE, { color: 0xd9a441, metalness: 0.84, roughness: 0.22, envMapIntensity: 1.35 }));
  const ceilingMat = trackMat(createSafePBRMaterial(THREE, { color: pal.ceilingColor, roughness: 0.92 }));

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
    const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 0.14, 0.25)), trimMat);
    base.position.y = 0.07;
    base.receiveShadow = true;
    const rail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 0.09, 0.26)), trimMat);
    rail.position.y = 1.1;
    rail.castShadow = true;
    rail.receiveShadow = true;
    const crown = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 0.15, 0.28)), trimMat);
    crown.position.y = H - 0.075;
    crown.receiveShadow = true;
    wg.add(upper, lower, base, rail, crown);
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
  ceiling.receiveShadow = true;
  root.add(ceiling);

  const beamGeo = trackGeo(new THREE.BoxGeometry(W, 0.24, 0.28));
  for (let bz = -halfD + 1.8; bz <= halfD - 1.5; bz += 2.6) {
    const beam = new THREE.Mesh(beamGeo, trimMat);
    beam.position.set(0, H - 0.12, bz);
    beam.castShadow = true;
    beam.receiveShadow = true;
    addInkEdges(beam);
    root.add(beam);
  }

  // Classic Blue Prince checkered marble entryway threshold before Escape Door
  const marbleTex = trackTex(createCheckeredMarbleTexture());
  const marbleMat = trackMat(createSafePBRMaterial(THREE, {
    map: marbleTex,
    roughness: 0.34,
    metalness: 0.08,
    envMapIntensity: 1.05,
  }));
  const threshold = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.3, 1.15)), marbleMat);
  threshold.rotation.x = -Math.PI / 2;
  threshold.position.set(roomDef.doorPos.x, 0.014, roomDef.doorPos.z + 0.72);
  threshold.receiveShadow = true;
  root.add(threshold);

  // Framed cobalt-blue Architectural Blueprint wall plate on East wall
  const bpTex = trackTex(createWallBlueprintTexture(
    roomDef.id === 'bakery' ? 'W-01' : roomDef.id === 'library' ? 'B-02' : roomDef.id === 'greenhouse' ? 'G-03' : 'RM-46',
    roomDef.shortTitle
  ));
  const bpGroup = new THREE.Group();
  bpGroup.position.set(halfW - 0.12, 2.35, 2.2);
  bpGroup.rotation.y = -Math.PI / 2;
  const bpFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.48, 1.06, 0.08)), trimMat);
  addInkEdges(bpFrame);
  const bpArt = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1.32, 0.92)),
    trackMat(new THREE.MeshBasicMaterial({ map: bpTex }))
  );
  bpArt.position.z = 0.046;
  bpGroup.add(bpFrame, bpArt);
  root.add(bpGroup);

  // --- Recessed Sunlit Windows + Exterior Vista + Volumetric God-Rays + Floor Patches ---
  const vistaTex = trackTex(createExteriorVistaTexture(THREE, roomDef.id));
  const vistaMat = trackMat(new THREE.MeshBasicMaterial({ map: vistaTex }));
  const glassMat = trackMat(createSafePBRMaterial(THREE, {
    color: 0xffffff,
    roughness: 0.08,
    metalness: 0.18,
    transparent: true,
    opacity: 0.22,
    envMapIntensity: 1.5,
  }));
  const rayTex = trackTex(createSunbeamRayTexture(THREE));
  const rayMat = trackMat(new THREE.MeshBasicMaterial({
    map: rayTex,
    transparent: true,
    opacity: 0.26,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  }));
  const patchTex = trackTex(createWindowPatchTexture(THREE));
  const patchMat = trackMat(new THREE.MeshBasicMaterial({
    map: patchTex,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }));

  const sunbeamMeshes = [];

  function addWindow(x, z, rotY, addGodRay = false) {
    const wg = new THREE.Group();
    wg.position.set(x, 2.55, z);
    wg.rotation.y = rotY;
    const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.88, 1.78, 0.14)), trimMat);
    frame.castShadow = true;
    const vista = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.56, 1.46)), vistaMat);
    vista.position.z = 0.075;
    const glass = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.56, 1.46)), glassMat);
    glass.position.z = 0.09;
    const barH = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.62, 0.07, 0.18)), trimMat);
    const barV = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.07, 1.52, 0.18)), trimMat);
    const sill = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.02, 0.1, 0.3)), trimMat);
    sill.position.set(0, -0.9, 0.1);
    sill.castShadow = true;
    wg.add(frame, vista, glass, barH, barV, sill);
    root.add(wg);

    if (addGodRay) {
      // Soft angled volumetric god-ray plane streaming into the room
      const ray = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.9, 4.6)), rayMat);
      ray.position.set(1.55, -0.95, 1.55);
      ray.rotation.set(0.55, 0.42, -0.52);
      wg.add(ray);
      sunbeamMeshes.push(ray);

      // Sunlit 4-pane window highlight lying across the wood floor
      const patch = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.2, 2.4)), patchMat);
      patch.rotation.x = -Math.PI / 2;
      patch.position.set(x + 2.2, 0.012, z + 0.6);
      root.add(patch);
    }
  }
  addWindow(0, halfD - 0.12, Math.PI, false);
  addWindow(-halfW + 0.12, -2.5, Math.PI / 2, true);
  addWindow(halfW - 0.12, -2.5, -Math.PI / 2, false);

  // Glowing golden portal behind the Escape Door
  const portalMat = trackMat(createSafePBRMaterial(THREE, {
    color: 0xfff3b0,
    emissive: 0xfde047,
    emissiveIntensity: 1.35,
    roughness: 0.15,
  }));
  const portal = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.52, 2.75)), portalMat);
  portal.position.set(roomDef.doorPos.x, 1.38, -halfD + 0.12);
  root.add(portal);

  // Escape Door (clean paneled wood door with brass handle & keyhole plate)
  const doorPivot = new THREE.Group();
  doorPivot.position.set(roomDef.doorPos.x - 0.76, 0, roomDef.doorPos.z + 0.14);
  root.add(doorPivot);

  const doorWoodMat = trackMat(createSafePBRMaterial(THREE, { color: 0x7c4a26, roughness: 0.56, metalness: 0.05, envMapIntensity: 0.75 }));
  const doorPanelMat = trackMat(createSafePBRMaterial(THREE, { color: 0x5c3418, roughness: 0.64 }));

  const doorSlab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.52, 2.52, 0.12)), doorWoodMat);
  doorSlab.position.set(0.76, 1.26, 0);
  doorSlab.castShadow = true;
  doorSlab.receiveShadow = true;
  addInkEdges(doorSlab);
  const panelTopL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.52, 0.88, 0.04)), doorPanelMat);
  panelTopL.position.set(0.42, 1.82, 0.07);
  addInkEdges(panelTopL);
  const panelTopR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.52, 0.88, 0.04)), doorPanelMat);
  panelTopR.position.set(1.1, 1.82, 0.07);
  addInkEdges(panelTopR);
  const panelBotL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.52, 0.92, 0.04)), doorPanelMat);
  panelBotL.position.set(0.42, 0.68, 0.07);
  addInkEdges(panelBotL);
  const panelBotR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.52, 0.92, 0.04)), doorPanelMat);
  panelBotR.position.set(1.1, 0.68, 0.07);
  addInkEdges(panelBotR);
  const doorPlate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 0.28, 0.03)), brassMat);
  doorPlate.position.set(1.28, 1.18, 0.075);
  const doorKnob = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.055, 14, 12)), brassMat);
  doorKnob.position.set(1.28, 1.24, 0.11);
  doorPivot.add(doorSlab, panelTopL, panelTopR, panelBotL, panelBotR, doorPlate, doorKnob);

  // Clean wooden door frame
  const frameL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 2.68, 0.22)), trimMat);
  frameL.position.set(roomDef.doorPos.x - 0.83, 1.34, roomDef.doorPos.z + 0.14);
  frameL.castShadow = true;
  const frameR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 2.68, 0.22)), trimMat);
  frameR.position.set(roomDef.doorPos.x + 0.83, 1.34, roomDef.doorPos.z + 0.14);
  frameR.castShadow = true;
  const frameT = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.82, 0.16, 0.24)), trimMat);
  frameT.position.set(roomDef.doorPos.x, 2.7, roomDef.doorPos.z + 0.14);
  frameT.castShadow = true;
  root.add(frameL, frameR, frameT);

  // Brass gem sockets arching cleanly above the door frame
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
      roughness: 0.2,
      metalness: 0.55,
      envMapIntensity: 1.3,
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

  // Swaying Hanging Brass Lanterns
  const lanternBulbMat = trackMat(createSafePBRMaterial(THREE, {
    color: 0xfff8d6,
    emissive: 0xfbbf24,
    emissiveIntensity: 1.35,
    roughness: 0.2,
  }));
  const lanternGroups = [
    { x: -2.4, z: 0.2, y: H - 0.1 },
    { x: 2.4, z: 0.2, y: H - 0.1 },
  ].map((lm) => {
    const lg = new THREE.Group();
    lg.position.set(lm.x, lm.y, lm.z);
    const cord = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.62, 6)), brassMat);
    cord.position.y = -0.31;
    const bulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.09, 10, 8)), lanternBulbMat);
    bulb.position.y = -0.68;
    lg.add(cord, bulb);
    root.add(lg);
    return lg;
  });

  const interactables = [];
  const colliders = [];
  const artifactEntries = new Map();
  const propControllers = new Map();
  const looseItemEntries = new Map();
  const animClockHands = [];
  const animPendulums = [];

  const haloGeo = trackGeo(new THREE.RingGeometry(0.45, 0.60, 24));
  haloGeo.rotateX(-Math.PI / 2);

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

  // --- Interactive Artifacts on Pedestals ---
  roomDef.artifacts.forEach((art, idx) => {
    const holder = new THREE.Group();
    holder.position.set(art.x, 0, art.z);
    holder.rotation.y = art.rotY || 0;
    root.add(holder);

    addContactShadow(art.x, art.z, 1.75);

    const tableFallback = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.54, 0.44, 0.86, 16)),
      trimMat
    );
    tableFallback.position.y = 0.43;
    tableFallback.castShadow = true;
    tableFallback.receiveShadow = true;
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
    placeholder.castShadow = true;
    artMount.add(placeholder);

    const haloMat = trackMat(createSafePBRMaterial(THREE, {
      color: 0xfde047,
      emissive: 0xd97706,
      emissiveIntensity: 0.55,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.52,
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

    artifactEntries.set(art.id, {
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
    });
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
      onShadowsDirty?.();
    });
  });

  // --- Environmental Props from roomRun ---
  const props = roomRun?.props || [];
  const anchors = roomDef.propAnchors || {};
  const rugPBR = createWovenRugPBR(THREE, pal.rugColor, pal.rugBorder);
  trackTex(rugPBR.map);
  trackTex(rugPBR.bumpMap);
  const rugMat = trackMat(createSafePBRMaterial(THREE, {
    map: rugPBR.map,
    bumpMap: rugPBR.bumpMap,
    bumpScale: 0.02,
    roughness: 0.92,
  }));

  for (const prop of props) {
    const anchor = anchors[prop.id];
    if (!anchor) continue;

    if (prop.type === 'rug') {
      const rg = new THREE.Group();
      rg.position.set(anchor.x, 0.015, anchor.z);
      rg.rotation.y = anchor.rotY || 0;
      const rugW = 3.2;
      const rugD = 2.6;
      const baseRug = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(rugW, 0.024, rugD)),
        rugMat
      );
      baseRug.receiveShadow = true;

      const flapPivot = new THREE.Group();
      flapPivot.position.set(rugW * 0.28, 0.022, rugD * 0.22);
      const flap = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.95, 0.022, 0.85)),
        trackMat(createSafePBRMaterial(THREE, { color: pal.rugBorder, roughness: 0.9 }))
      );
      flap.position.set(0.18, 0.01, 0.16);
      flap.castShadow = true;
      flap.receiveShadow = true;
      flapPivot.add(flap);

      const hitMesh = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(rugW, 0.45, rugD)),
        trackMat(new THREE.MeshBasicMaterial({ visible: false }))
      );
      hitMesh.position.set(0, 0.18, 0);
      hitMesh.userData.interactId = prop.id;
      rg.add(baseRug, flapPivot, hitMesh);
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
      mural.receiveShadow = true;

      const frameGroup = new THREE.Group();
      frameGroup.position.z = 0.1;
      const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.56, 1.12, 0.08)), trimMat);
      frame.castShadow = true;
      frame.receiveShadow = true;
      addInkEdges(frame);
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
      const bezel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.56, 0.56, 0.12, 24)), trimMat);
      bezel.rotation.x = Math.PI / 2;
      bezel.castShadow = true;
      const faceTex = trackTex(makeClockFaceTexture(prop.clockHour || 3));
      const face = new THREE.Mesh(
        trackGeo(new THREE.CircleGeometry(0.49, 24)),
        trackMat(createSafePBRMaterial(THREE, { map: faceTex, roughness: 0.42 }))
      );
      face.position.z = 0.068;

      // Live ticking brass second hand
      const secPivot = new THREE.Group();
      secPivot.position.z = 0.075;
      const secHand = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.016, 0.36, 0.01)),
        trackMat(createSafePBRMaterial(THREE, { color: 0xdc2626, roughness: 0.35 }))
      );
      secHand.position.y = 0.15;
      secPivot.add(secHand);
      animClockHands.push(secPivot);

      // Swinging 3D brass pendulum beneath the clock bezel
      const pendPivot = new THREE.Group();
      pendPivot.position.set(0, -0.52, 0.05);
      const pendRod = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.55, 6)), brassMat);
      pendRod.position.y = -0.275;
      const pendBob = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 16)), brassMat);
      pendBob.rotation.x = Math.PI / 2;
      pendBob.position.y = -0.56;
      pendPivot.add(pendRod, pendBob);
      animPendulums.push(pendPivot);

      const hitMesh = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.3, 1.5, 0.45)),
        trackMat(new THREE.MeshBasicMaterial({ visible: false }))
      );
      hitMesh.position.set(0, -0.1, 0.1);
      hitMesh.userData.interactId = prop.id;
      cg.add(bezel, face, secPivot, pendPivot, hitMesh);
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
      boardFrame.castShadow = true;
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
      slate.receiveShadow = true;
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
      mapFrame.castShadow = true;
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

      const tileTex = trackTex(makeFloorTileTexture(prop.floorNumber ?? 5));
      const floorTile = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(0.76, 0.76)),
        trackMat(createSafePBRMaterial(THREE, { map: tileTex, roughness: 0.5 }))
      );
      floorTile.rotation.x = -Math.PI / 2;
      floorTile.position.set(0, 0.018, 0);
      floorTile.receiveShadow = true;
      cg.add(floorTile);

      const crateMesh = new THREE.Group();
      const ao = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.35, 1.35)), contactMat);
      ao.rotation.x = -Math.PI / 2;
      ao.position.y = 0.009;
      const box = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.84, 0.82, 0.84)),
        trackMat(createSafePBRMaterial(THREE, { color: 0xb47b44, roughness: 0.74 }))
      );
      box.position.y = 0.41;
      box.castShadow = true;
      box.receiveShadow = true;
      addInkEdges(box);
      const bandTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.88, 0.1, 0.88)), trimMat);
      bandTop.position.y = 0.74;
      bandTop.castShadow = true;
      const bandBot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.88, 0.1, 0.88)), trimMat);
      bandBot.position.y = 0.1;
      crateMesh.add(ao, box, bandTop, bandBot);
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
      addContactShadow(anchor.x, anchor.z, 2.05);

      const bodyMat = trackMat(createSafePBRMaterial(THREE, { color: 0x8b5a34, roughness: 0.64 }));
      const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.42, 1.9, 0.12)), bodyMat);
      back.position.set(0, 0.95, -0.26);
      back.castShadow = true;
      back.receiveShadow = true;
      const sideL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 1.9, 0.64)), bodyMat);
      sideL.position.set(-0.65, 0.95, 0);
      sideL.castShadow = true;
      sideL.receiveShadow = true;
      const sideR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 1.9, 0.64)), bodyMat);
      sideR.position.set(0.65, 0.95, 0);
      sideR.castShadow = true;
      sideR.receiveShadow = true;
      const top = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.46, 0.12, 0.68)), trimMat);
      top.position.set(0, 1.9, 0);
      top.castShadow = true;
      addInkEdges(top);
      const shelf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.24, 0.08, 0.56)), trimMat);
      shelf.position.set(0, 1.05, 0);
      shelf.receiveShadow = true;
      const bottom = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.42, 0.12, 0.66)), trimMat);
      bottom.position.set(0, 0.06, 0);

      const doorL = new THREE.Group();
      doorL.position.set(-0.6, 0.98, 0.3);
      const panelL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.58, 1.66, 0.06)), wainscotMat);
      panelL.position.x = 0.29;
      panelL.castShadow = true;
      panelL.receiveShadow = true;
      addInkEdges(panelL);
      const knobL = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.04, 10, 8)), brassMat);
      knobL.position.set(0.5, 0, 0.06);
      doorL.add(panelL, knobL);

      const doorR = new THREE.Group();
      doorR.position.set(0.6, 0.98, 0.3);
      const panelR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.58, 1.66, 0.06)), wainscotMat);
      panelR.position.x = -0.29;
      panelR.castShadow = true;
      panelR.receiveShadow = true;
      addInkEdges(panelR);
      const knobR = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.04, 10, 8)), brassMat);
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

  // --- Room-Specific Living Decor & Ambient Motion ---
  const steamWisps = [];
  const butterflies = [];
  const swayingPlants = [];
  let mobilePivot = null;

  if (roomDef.id === 'bakery') {
    // Corner wooden spice barrel + glass pastry cloche + rising warm steam wisps
    const barrel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.28, 0.72, 14)), trimMat);
    barrel.position.set(-4.35, 0.36, -4.15);
    barrel.castShadow = true;
    barrel.receiveShadow = true;
    root.add(barrel);
    addContactShadow(-4.35, -4.15, 1.1);

    const cloche = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.24, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2)), glassMat);
    cloche.position.set(-4.35, 0.72, -4.15);
    root.add(cloche);

    const wispTex = trackTex(createSoftSteamTexture());
    for (let i = 0; i < 6; i++) {
      const mat = trackMat(new THREE.SpriteMaterial({
        map: wispTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }));
      const sp = new THREE.Sprite(mat);
      sp.position.set(-4.35, 0.9, -4.15);
      sp.scale.set(0.32, 0.32, 1);
      root.add(sp);
      steamWisps.push({ mesh: sp, mat, phase: i * 0.65, baseX: -4.35, baseZ: -4.15 });
    }
  } else if (roomDef.id === 'library') {
    // Warm brass reading floor lamp in corner
    const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 1.85, 8)), brassMat);
    pole.position.set(-4.45, 0.92, -4.25);
    pole.castShadow = true;
    const base = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.26, 0.06, 14)), brassMat);
    base.position.set(-4.45, 0.03, -4.25);
    const shade = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.32, 0.38, 16, 1, true)), trackMat(createSafePBRMaterial(THREE, { color: 0xfef3c7, emissive: 0xf59e0b, emissiveIntensity: 0.45, side: THREE.DoubleSide })));
    shade.position.set(-4.45, 1.88, -4.25);
    root.add(pole, base, shade);
    addContactShadow(-4.45, -4.25, 0.95);
  } else if (roomDef.id === 'greenhouse') {
    // Swaying corner potted fern + 3 animated fluttering 3D butterflies!
    const pot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.26, 0.2, 0.36, 12)), trackMat(createSafePBRMaterial(THREE, { color: 0xc26a3c, roughness: 0.8 })));
    pot.position.set(-4.35, 0.18, -4.15);
    pot.castShadow = true;
    root.add(pot);
    addContactShadow(-4.35, -4.15, 0.95);
    const fernGroup = new THREE.Group();
    fernGroup.position.set(-4.35, 0.36, -4.15);
    const leafMat = trackMat(createSafePBRMaterial(THREE, { color: 0x16a34a, roughness: 0.58, side: THREE.DoubleSide }));
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const leaf = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.2, 0.55)), leafMat);
      leaf.position.set(Math.cos(ang) * 0.18, 0.22, Math.sin(ang) * 0.18);
      leaf.rotation.set(-0.55, ang, 0);
      fernGroup.add(leaf);
    }
    root.add(fernGroup);
    swayingPlants.push(fernGroup);

    const bfColors = [0xf472b6, 0x38bdf8, 0xfacc15];
    bfColors.forEach((hex, idx) => {
      const bf = new THREE.Group();
      const wm = trackMat(createSafePBRMaterial(THREE, { color: hex, emissive: hex, emissiveIntensity: 0.35, side: THREE.DoubleSide, roughness: 0.4 }));
      const wingL = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.14, 0.1)), wm);
      wingL.position.x = -0.07;
      const wingR = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.14, 0.1)), wm);
      wingR.position.x = 0.07;
      bf.add(wingL, wingR);
      root.add(bf);
      butterflies.push({ group: bf, wingL, wingR, phase: idx * 2.1, radius: 1.4 + idx * 0.65, height: 1.85 + idx * 0.35 });
    });
  } else if (roomDef.id === 'attic') {
    // Slowly spinning golden celestial brass mobile hanging from ceiling center
    mobilePivot = new THREE.Group();
    mobilePivot.position.set(0, H - 0.55, 0.15);
    const bar1 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 2.2, 8)), brassMat);
    bar1.rotation.z = Math.PI / 2;
    const sunOrb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 14, 12)), trackMat(createSafePBRMaterial(THREE, { color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.6, metalness: 0.8, roughness: 0.2 })));
    sunOrb.position.set(-1.1, -0.22, 0);
    const moonOrb = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.14, 0)), trackMat(createSafePBRMaterial(THREE, { color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.55, metalness: 0.5, roughness: 0.2 })));
    moonOrb.position.set(1.1, -0.18, 0);
    mobilePivot.add(bar1, sunOrb, moonOrb);
    root.add(mobilePivot);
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
        lPart.scale.setScalar(1.0);
        lPart.position.y = -0.82;
        lg.add(lPart);
      }
    }
    onShadowsDirty?.();
  });

  let doorTargetRot = 0;
  let doorUnlockDelay = 0;
  const doorSpring = { val: 0, vel: 0 };
  const knobSpring = { val: 0, vel: 0 };
  let knobTargetRot = 0;
  let lastTickSec = -1;
  const tickSpring = { val: 0, vel: 0 };
  let tickTargetAngle = 0;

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
    onShadowsDirty?.();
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
    knobTargetRot = 0.85;
    doorUnlockDelay = 0.28;
    doorTargetRot = -1.78;
    onShadowsDirty?.();
  }

  function getInteractableById(id) {
    return interactables.find((it) => it.id === id) || null;
  }

  function update(dt, elapsed) {
    const safeDt = Math.min(Math.max(Number(dt) || 0), 0.05);
    let movedShadowCaster = false;

    // Two-stage Escape Door unlock: brass knob twists -> weighted spring door swing!
    if (doorUnlockDelay > 0) {
      doorUnlockDelay = Math.max(0, doorUnlockDelay - safeDt);
      stepSpring(knobSpring, knobTargetRot, 85, 11, safeDt);
      doorKnob.position.y = 1.24 - Math.sin(knobSpring.val) * 0.025;
      doorPlate.rotation.z = knobSpring.val * 0.3;
    } else if (Math.abs(doorSpring.val - doorTargetRot) > 0.002 || Math.abs(doorSpring.vel) > 0.01) {
      doorPivot.rotation.y = stepSpring(doorSpring, doorTargetRot, 26, 7.2, safeDt);
      movedShadowCaster = true;
    }

    for (const rec of artifactEntries.values()) {
      if (!rec.solved) {
        rec.halo.scale.setScalar(1 + Math.sin(elapsed * 3.2 + rec.index) * 0.06);
      }
    }
    for (const gm of doorGemMats) {
      if (gm.solved) gm.mesh.rotation.y = elapsed * 2.2;
    }

    // Living lantern sway
    lanternGroups.forEach((lg, idx) => {
      lg.rotation.z = Math.sin(elapsed * 1.1 + idx * 1.7) * 0.04;
      lg.rotation.x = Math.cos(elapsed * 0.85 + idx * 1.3) * 0.028;
    });

    // Mechanical escapement 1Hz clock tick with tiny spring bounce + pendulum
    const secNow = Math.floor(elapsed);
    if (secNow !== lastTickSec) {
      lastTickSec = secNow;
      tickTargetAngle = -(secNow / 60) * Math.PI * 2;
      tickSpring.vel -= 1.25;
    }
    const tickAng = stepSpring(tickSpring, tickTargetAngle, 140, 14, safeDt);
    animClockHands.forEach((h) => { h.rotation.z = tickAng; });
    animPendulums.forEach((p) => { p.rotation.z = Math.sin(elapsed * 3.14159) * 0.24; });

    // Shimmer volumetric god-rays gently
    rayMat.opacity = 0.22 + Math.sin(elapsed * 0.8) * 0.04;

    // Soft feathered bakery steam puffs (fade smoothly 0 -> 0.34 -> 0)
    steamWisps.forEach((w) => {
      const life = ((elapsed * 0.48 + w.phase) % 2.6) / 2.6;
      w.mesh.position.y = 0.86 + life * 1.55;
      w.mesh.position.x = w.baseX + Math.sin(elapsed * 1.5 + w.phase) * (0.06 + life * 0.14);
      const sc = 0.24 + life * 0.48;
      w.mesh.scale.set(sc, sc, 1);
      w.mat.opacity = Math.sin(life * Math.PI) * 0.34;
    });

    // Breeze-gust swaying fern
    const gust = 0.5 + 0.5 * Math.sin(elapsed * 0.65);
    swayingPlants.forEach((p) => {
      p.rotation.z = Math.sin(elapsed * 1.7) * (0.03 + gust * 0.045);
      p.rotation.x = Math.cos(elapsed * 1.2) * (0.015 + gust * 0.02);
    });

    // Organic butterflies: velocity-aligned heading, banking & glide pauses
    butterflies.forEach((b) => {
      const t = elapsed * 0.8 + b.phase;
      const x = Math.cos(t) * b.radius;
      const z = Math.sin(t * 2.0) * (b.radius * 0.55);
      const y = b.height + Math.sin(t * 2.3) * 0.28;
      const vx = -Math.sin(t) * b.radius;
      const vz = Math.cos(t * 2.0) * b.radius * 1.1;
      b.group.position.set(x, y, z);
      b.group.rotation.y = Math.atan2(vx, vz);
      b.group.rotation.z = Math.sin(t * 1.8) * 0.26;
      const gliding = Math.sin(elapsed * 1.9 + b.phase) > 0.65;
      const flap = gliding ? 0.18 : Math.sin(elapsed * 15 + b.phase) * 0.78;
      b.wingL.rotation.y = flap;
      b.wingR.rotation.y = -flap;
    });

    if (mobilePivot) {
      mobilePivot.rotation.y = elapsed * 0.45;
    }

    // Physics-damped springs on movable escape props
    for (const ctrl of propControllers.values()) {
      if (!ctrl.spring) ctrl.spring = { val: 0, vel: 0 };
      if (!ctrl.springB) ctrl.springB = { val: 0, vel: 0 };
      if (ctrl.type === 'rug') {
        if (Math.abs(ctrl.spring.val - ctrl.targetRot) > 0.004 || Math.abs(ctrl.spring.vel) > 0.01) {
          ctrl.flapPivot.rotation.x = stepSpring(ctrl.spring, ctrl.targetRot, 44, 9.5, safeDt);
          movedShadowCaster = true;
        }
      } else if (ctrl.type === 'painting') {
        if (Math.abs(ctrl.spring.val - ctrl.targetX) > 0.004 || Math.abs(ctrl.spring.vel) > 0.01) {
          ctrl.frameGroup.position.x = stepSpring(ctrl.spring, ctrl.targetX, 38, 8.8, safeDt);
          movedShadowCaster = true;
        }
      } else if (ctrl.type === 'crate') {
        if (Math.abs(ctrl.spring.val - ctrl.targetX) > 0.004 || Math.abs(ctrl.spring.vel) > 0.01) {
          const prevVal = ctrl.spring.val;
          const nextVal = stepSpring(ctrl.spring, ctrl.targetX, 32, 8.4, safeDt);
          ctrl.crateMesh.position.x = nextVal;
          // Physical rocking tilt proportional to slide velocity!
          ctrl.crateMesh.rotation.z = Math.max(-0.08, Math.min(0.08, ((nextVal - prevVal) / Math.max(0.008, safeDt)) * -0.04));
          movedShadowCaster = true;
        } else {
          ctrl.crateMesh.rotation.z *= 0.85;
        }
      } else if (ctrl.type === 'cupboard') {
        if (Math.abs(ctrl.spring.val - ctrl.targetRot) > 0.004 || Math.abs(ctrl.springB.val - ctrl.targetRot) > 0.004 || Math.abs(ctrl.spring.vel) > 0.01) {
          ctrl.doorL.rotation.y = -stepSpring(ctrl.spring, ctrl.targetRot, 34, 8.2, safeDt);
          ctrl.doorR.rotation.y = stepSpring(ctrl.springB, ctrl.targetRot, 26, 7.6, safeDt);
          movedShadowCaster = true;
        }
      }
    }

    if (movedShadowCaster) {
      onShadowsDirty?.();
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
