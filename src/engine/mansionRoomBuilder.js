/* =====================================================================
   Mystery Manor — Multi-Door Blue Prince 3D Room Builder
   Renders ANY room in the 5×5 shifting mansion with:
   - Real 3D paneled doors on any subset of N / E / S / W walls
   - Dynamic lintel plaques (UNEXPLORED / LOCKED / SEALED / Room Name)
   - Checkered marble thresholds & sunlit recessed windows on closed walls
   - Hand-inked architectural EdgesGeometry outlines
   - Procedural PBR hardwood, baked GI/AO plaster, wainscoting & woven rug
   - Physical 3D pickups, parchment desk notes, pullable brass wall levers,
     and hydrated Blender artifacts + Dartboard / Three-Box Parlor props!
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
  createExteriorVistaTexture,
  createToonGradientMap,
} from './pbrTextures.js';
import { DIRS, OPPOSITE, getNeighborCoord } from '../data/mansionEngine.js';

const ROOM_W = 9.6;
const ROOM_D = 9.6;
const ROOM_H = 4.3;

const GLB_FOR_ROOM = {
  bakery: { url: './models/bakery_artifacts.glb', part: 'BalanceScale', scale: 1.4 },
  market: { url: './models/bakery_artifacts.glb', part: 'CashRegister', scale: 1.45 },
  sawmill: { url: './models/bakery_artifacts.glb', part: 'GearToyBox', scale: 1.45 },
  library: { url: './models/library_artifacts.glb', part: 'EnchantedBookshelf', scale: 1.25 },
  storyroom: { url: './models/library_artifacts.glb', part: 'CipherScrollDesk', scale: 1.4 },
  maproom: { url: './models/library_artifacts.glb', part: 'WoodenGlobe', scale: 1.42 },
  greenhouse: { url: './models/greenhouse_artifacts.glb', part: 'CrystalPrismStand', scale: 1.48 },
  tidepool: { url: './models/greenhouse_artifacts.glb', part: 'ButterflyTerrarium', scale: 1.38 },
  music: { url: './models/greenhouse_artifacts.glb', part: 'RainbowChimeRack', scale: 1.45 },
  otter_cove: { url: './models/greenhouse_artifacts.glb', part: 'ButterflyTerrarium', scale: 1.4 },
  owl_loft: { url: './models/library_artifacts.glb', part: 'CipherScrollDesk', scale: 1.42 },
  toy_vault: { url: './models/greenhouse_artifacts.glb', part: 'RainbowChimeRack', scale: 1.45 },
};

function hydrateGroundedPart(gltf, partName, toonGrad, inkHullMat) {
  if (!gltf?.scene) return null;
  const part = createBoundPart(gltf, partName, null, { castShadow: true, receiveShadow: true });
  if (!part) return null;
  const outlineTargets = [];
  part.traverse((c) => {
    if (!c.isMesh) return;
    c.castShadow = true;
    c.receiveShadow = true;
    const oldMat = Array.isArray(c.material) ? c.material[0] : c.material;
    const toonParams = {
      color: oldMat?.color ? oldMat.color.clone() : new THREE.Color(0xffffff),
      gradientMap: toonGrad,
    };
    if (oldMat?.map) toonParams.map = oldMat.map;
    if (oldMat?.emissive && oldMat?.emissiveIntensity > 0) {
      toonParams.emissive = oldMat.emissive.clone();
      toonParams.emissiveIntensity = Math.min(0.6, oldMat.emissiveIntensity);
    }
    c.material = new THREE.MeshToonMaterial(toonParams);
    c.geometry?.computeBoundingBox?.();
    const bb = c.geometry?.boundingBox;
    if (bb) {
      const sz = new THREE.Vector3();
      bb.getSize(sz);
      const minDim = Math.min(sz.x, sz.y, sz.z);
      if (minDim > 0.03) outlineTargets.push(c);
    }
  });
  for (const c of outlineTargets) {
    const hull = new THREE.Mesh(c.geometry, inkHullMat);
    hull.scale.setScalar(1.045);
    hull.raycast = () => {};
    c.add(hull);
  }
  let src = null;
  gltf.scene.traverse((obj) => {
    if (src) return;
    if (obj.name === partName || stripBlenderSuffix(obj.name) === partName) src = obj;
  });
  const wrap = new THREE.Group();
  if (src) {
    part.quaternion.copy(src.quaternion);
    part.scale.copy(src.scale);
  }
  wrap.add(part);
  wrap.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(wrap);
  if (Number.isFinite(box.min.y)) part.position.y -= box.min.y;
  return wrap;
}

function makeCheckeredTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  for (let y = 0; y < 128; y += 32) {
    for (let x = 0; x < 256; x += 32) {
      ctx.fillStyle = ((x / 32) + (y / 32)) % 2 === 0 ? '#162138' : '#f4ecd8';
      ctx.fillRect(x, y, 32, 32);
    }
  }
  ctx.strokeStyle = '#b8893c';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 250, 122);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeDoorPlaqueTex(topText, subText, bgHex = '#0f2752', accentHex = '#fde68a') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 140;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 140);
  // Crisp comic double-ink border
  ctx.strokeStyle = '#11131a';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 502, 130);
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, 484, 112);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = accentHex;
  ctx.font = 'bold 34px "SF Mono", Menlo, monospace';
  ctx.fillText(topText, 256, 52, 460);
  ctx.fillStyle = '#fffdf7';
  ctx.font = 'bold 28px Georgia, serif';
  ctx.fillText(subText, 256, 98, 460);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeBlueprintWallTex(code, title) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 320;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0f2752';
  ctx.fillRect(0, 0, 512, 320);
  ctx.strokeStyle = 'rgba(186,214,255,0.2)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= 512; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 320); ctx.stroke(); }
  for (let y = 0; y <= 320; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke(); }
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, 464, 272);
  ctx.strokeRect(120, 72, 272, 176);
  ctx.beginPath(); ctx.arc(256, 160, 40, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 26px "SF Mono", Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`BLUEPRINT ${code}`, 42, 58);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText(String(title).toUpperCase(), 470, 282);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makePickupMesh(kind, trackGeo, trackMat, toonGrad, addComicOutline) {
  const g = new THREE.Group();
  const goldMat = trackMat(new THREE.MeshToonMaterial({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.25, gradientMap: toonGrad }));
  const gemMat = trackMat(new THREE.MeshToonMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.42, gradientMap: toonGrad }));
  if (kind === 'key' || kind === 'room46Key') {
    const scale = kind === 'room46Key' ? 1.45 : 1.0;
    const ring = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.1, 0.026, 8, 16)), goldMat);
    ring.position.y = 0.1;
    addComicOutline(ring, 1.08);
    const shaft = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.036, 0.24, 0.036)), goldMat);
    shaft.position.y = -0.08;
    addComicOutline(shaft, 1.08);
    const tooth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.085, 0.04, 0.036)), goldMat);
    tooth.position.set(0.045, -0.16, 0);
    addComicOutline(tooth, 1.08);
    g.add(ring, shaft, tooth);
    g.scale.setScalar(scale);
  } else if (kind === 'gem') {
    const gem = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.15, 0)), gemMat);
    addComicOutline(gem, 1.09);
    g.add(gem);
  } else if (kind === 'coins') {
    for (let i = 0; i < 3; i++) {
      const c = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 0.028, 14)), goldMat);
      c.position.set((i - 1) * 0.06, i * 0.025, 0);
      addComicOutline(c, 1.09);
      g.add(c);
    }
  } else if (kind === 'steps') {
    const apple = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.12, 12, 10)), trackMat(new THREE.MeshToonMaterial({ color: 0xef4444, gradientMap: toonGrad })));
    addComicOutline(apple, 1.07);
    const stem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.08, 6)), trackMat(new THREE.MeshToonMaterial({ color: 0x5c3418, gradientMap: toonGrad })));
    stem.position.y = 0.13;
    g.add(apple, stem);
  } else {
    const rim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.11, 0.022, 8, 16)), goldMat);
    addComicOutline(rim, 1.08);
    const lens = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.095, 16)), gemMat);
    const handle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.19, 8)), trackMat(new THREE.MeshToonMaterial({ color: 0x5c3418, gradientMap: toonGrad })));
    handle.position.set(0.12, -0.12, 0);
    handle.rotation.z = Math.PI / 4;
    addComicOutline(handle, 1.08);
    g.add(rim, lens, handle);
  }
  return g;
}

export function buildMansionRoom(scene, roomInst, dayState, { onShadowsDirty } = {}) {
  const root = new THREE.Group();
  root.name = `MansionRoom_${roomInst.templateId}`;
  scene.add(root);

  const pal = roomInst.palette || {
    wallColor: '#efe7d4', wainscotColor: '#7a5230', floorA: '#9e6f45', floorB: '#855934',
    ceilingColor: '#e6dfd0', trimColor: '#3f2814', rugColor: '#163366', rugBorder: '#d4a24c',
    windowGlow: '#fff3d4', ambientHex: 0xfff3d8, accentHex: 0x163366, skyBg: 0x10203f,
  };
  const halfW = ROOM_W / 2;
  const halfD = ROOM_D / 2;

  const ownedGeos = [];
  const ownedMats = [];
  const ownedTexs = [];
  const trackGeo = (g) => { ownedGeos.push(g); return g; };
  const trackMat = (m) => { ownedMats.push(m); return m; };
  const trackTex = (t) => { ownedTexs.push(t); return t; };

  const toonGrad = trackTex(createToonGradientMap(THREE));
  const inkMat = trackMat(new THREE.LineBasicMaterial({ color: 0x11131a, transparent: true, opacity: 0.92 }));
  const inkHullMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x11131a, side: THREE.BackSide }));
  function addInk(mesh, deg = 28) {
    if (!mesh?.geometry) return;
    const eg = trackGeo(new THREE.EdgesGeometry(mesh.geometry, deg));
    const lines = new THREE.LineSegments(eg, inkMat);
    lines.raycast = () => {};
    mesh.add(lines);
  }
  function addComicOutline(mesh, scale = 1.06) {
    if (!mesh?.geometry) return;
    const hull = new THREE.Mesh(mesh.geometry, inkHullMat);
    hull.scale.setScalar(scale);
    hull.raycast = () => {};
    mesh.add(hull);
  }

  const contactTex = trackTex(createContactShadowTexture(THREE));
  const contactMat = trackMat(new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, opacity: 0.72, depthWrite: false }));
  function addContactShadow(x, z, size = 1.6) {
    const s = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(size, size)), contactMat);
    s.rotation.x = -Math.PI / 2;
    s.position.set(x, 0.008, z);
    root.add(s);
  }

  let disposed = false;

  // --- Floor & Woven Center Rug ---
  const woodPBR = createHardwoodPBR(THREE, pal.floorA, pal.floorB);
  trackTex(woodPBR.map); trackTex(woodPBR.bumpMap); trackTex(woodPBR.roughnessMap);
  const floorMat = trackMat(new THREE.MeshToonMaterial({ map: woodPBR.map, gradientMap: toonGrad }));
  const floor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(ROOM_W, ROOM_D)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  root.add(floor);

  const rugPBR = createWovenRugPBR(THREE, pal.rugColor, pal.rugBorder);
  trackTex(rugPBR.map); trackTex(rugPBR.bumpMap);
  const rug = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(3.4, 0.024, 3.0)),
    trackMat(new THREE.MeshToonMaterial({ map: rugPBR.map, gradientMap: toonGrad }))
  );
  rug.position.set(0, 0.012, 0);
  rug.receiveShadow = true;
  addInk(rug);
  root.add(rug);

  // --- Walls, Wainscoting & Beams ---
  const wallPBR = createPlasterWallPBR(THREE, pal.wallColor);
  trackTex(wallPBR.map); trackTex(wallPBR.bumpMap);
  const wallMat = trackMat(new THREE.MeshToonMaterial({ map: wallPBR.map, gradientMap: toonGrad }));

  const wainPBR = createWainscotPBR(THREE, pal.wainscotColor);
  trackTex(wainPBR.map); trackTex(wainPBR.bumpMap);
  const wainMat = trackMat(new THREE.MeshToonMaterial({ map: wainPBR.map, gradientMap: toonGrad }));

  const isRare = Boolean(roomInst.isRare);
  const trimMat = trackMat(
    new THREE.MeshToonMaterial({
      color: isRare ? 0xd4a24c : pal.trimColor,
      emissive: isRare ? 0x92400e : 0x000000,
      emissiveIntensity: isRare ? 0.16 : 0,
      gradientMap: toonGrad,
    })
  );
  const brassMat = trackMat(new THREE.MeshToonMaterial({ color: 0xfacc15, emissive: 0xb45309, emissiveIntensity: isRare ? 0.28 : 0.16, gradientMap: toonGrad }));
  const marbleTex = trackTex(makeCheckeredTex());
  const marbleMat = trackMat(new THREE.MeshToonMaterial({ map: marbleTex, gradientMap: toonGrad }));
  const vistaTheme = (roomInst.templateId === 'greenhouse' || roomInst.templateId === 'tidepool' || roomInst.templateId === 'cabin')
    ? 'greenhouse'
    : (roomInst.templateId === 'room46' || roomInst.templateId === 'maproom' || roomInst.templateId === 'music')
      ? 'attic'
      : 'bakery';
  const vistaTex = trackTex(createExteriorVistaTexture(THREE, vistaTheme));
  const vistaMat = trackMat(new THREE.MeshBasicMaterial({ map: vistaTex }));
  const rayTex = trackTex(createSunbeamRayTexture(THREE));
  const rayMat = trackMat(new THREE.MeshBasicMaterial({ map: rayTex, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));

  const ceiling = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(ROOM_W, ROOM_D)),
    trackMat(new THREE.MeshToonMaterial({ color: pal.ceilingColor, gradientMap: toonGrad }))
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = ROOM_H;
  root.add(ceiling);

  const beamGeo = trackGeo(new THREE.BoxGeometry(ROOM_W, 0.22, 0.24));
  for (let bz = -3.2; bz <= 3.2; bz += 3.2) {
    const beam = new THREE.Mesh(beamGeo, trimMat);
    beam.position.set(0, ROOM_H - 0.11, bz);
    beam.castShadow = true;
    addInk(beam);
    root.add(beam);
  }

  // Rare Room golden crown molding accents along all 4 walls
  if (isRare) {
    const goldRailGeo = trackGeo(new THREE.BoxGeometry(ROOM_W - 0.2, 0.08, 0.1));
    [
      [0, ROOM_H - 0.08, -halfD + 0.14, 0],
      [0, ROOM_H - 0.08, halfD - 0.14, Math.PI],
      [halfW - 0.14, ROOM_H - 0.08, 0, -Math.PI / 2],
      [-halfW + 0.14, ROOM_H - 0.08, 0, Math.PI / 2],
    ].forEach(([gx, gy, gz, ry]) => {
      const m = new THREE.Mesh(goldRailGeo, brassMat);
      m.position.set(gx, gy, gz);
      m.rotation.y = ry;
      addInk(m);
      root.add(m);
    });
  }

  const interactables = [];
  const colliders = [];
  const pickupMeshes = new Map();
  const secretStates = new Map();
  let leverPivot = null;
  let leverTargetRot = -0.55;
  let mobilePivot = null;
  const butterflies = [];

  const WALL_SPECS = {
    N: { x: 0, z: -halfD, rotY: 0 },
    S: { x: 0, z: halfD, rotY: Math.PI },
    E: { x: halfW, z: 0, rotY: -Math.PI / 2 },
    W: { x: -halfW, z: 0, rotY: Math.PI / 2 },
  };

  let addedSunbeam = false;

  // Build all 4 walls — either real 3D Door or sunlit recessed Window!
  for (const dir of DIRS) {
    const ws = WALL_SPECS[dir];
    const wg = new THREE.Group();
    wg.position.set(ws.x, 0, ws.z);
    wg.rotation.y = ws.rotY;

    const upper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(ROOM_W, ROOM_H, 0.16)), wallMat);
    upper.position.y = ROOM_H / 2;
    upper.receiveShadow = true;
    const lower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(ROOM_W, 1.05, 0.2)), wainMat);
    lower.position.y = 0.525;
    lower.receiveShadow = true;
    const rail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(ROOM_W, 0.09, 0.24)), trimMat);
    rail.position.y = 1.08;
    const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(ROOM_W, 0.12, 0.24)), trimMat);
    base.position.y = 0.06;
    wg.add(upper, lower, rail, base);

    const hasDoor = roomInst.doors?.includes(dir);
    if (hasDoor) {
      // Determine door status plaque dynamically (7-year-old friendly labels!)
      let topText = 'NEW DOOR';
      let subText = 'Pick a Room →';
      let bgHex = '#0f2752';
      let accentHex = '#fde68a';
      let sealed = false;

      if (dayState.inRoom46 && dir === 'S') {
        topText = 'SPIRIT BEAR VAULT';
        subText = 'Back to Vault';
      } else if (roomInst.templateId === 'antechamber' && dir === 'N') {
        topText = '★ ROOM 46 ★';
        subText = dayState.tools?.room46Key ? 'Northern Lights!' : 'Grab Starlight Key';
        bgHex = '#1e1b4b';
      } else {
        const next = getNeighborCoord(roomInst.col, roomInst.row, dir);
        const nb = next ? dayState.grid?.[next.row]?.[next.col] : null;
        if (nb?.templateId === 'antechamber') {
          if (!dayState.vaultUnlocked) {
            sealed = true;
            topText = 'VAULT SEALED';
            subText = 'Pull 1 Red Lever';
            bgHex = '#3f1d1d';
            accentHex = '#fca5a5';
          } else {
            topText = 'VAULT OPEN!';
            subText = 'Spirit Bear Vault';
            bgHex = '#064e3b';
          }
        } else if (roomInst.lockedDoors?.includes(dir)) {
          topText = 'LOCKED DOOR';
          subText = 'Needs 1 Golden Key';
          bgHex = '#581c0c';
        } else if (nb) {
          topText = nb.title.toUpperCase();
          subText = nb.subjectBadge || 'Open Room';
          bgHex = '#1e3a8a';
        }
      }

      // Checkered marble entryway threshold
      const thresh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.1, 1.05)), marbleMat);
      thresh.rotation.x = -Math.PI / 2;
      thresh.position.set(0, 0.014, 0.62);
      thresh.receiveShadow = true;
      wg.add(thresh);

      // Door frame + slab
      const doorSlab = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.5, 2.52, 0.14)),
        trackMat(new THREE.MeshToonMaterial({ color: sealed ? 0x3b4252 : 0x7c4a24, gradientMap: toonGrad }))
      );
      doorSlab.position.set(0, 1.26, 0.14);
      doorSlab.castShadow = true;
      doorSlab.receiveShadow = true;
      addInk(doorSlab);
      wg.add(doorSlab);

      const frameL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 2.66, 0.22)), trimMat);
      frameL.position.set(-0.82, 1.33, 0.14); addInk(frameL);
      const frameR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 2.66, 0.22)), trimMat);
      frameR.position.set(0.82, 1.33, 0.14); addInk(frameR);
      const frameT = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.78, 0.16, 0.24)), trimMat);
      frameT.position.set(0, 2.68, 0.14); addInk(frameT);
      wg.add(frameL, frameR, frameT);

      const knob = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.055, 12, 10)), brassMat);
      knob.position.set(0.54, 1.2, 0.24);
      addComicOutline(knob, 1.12);
      wg.add(knob);

      if (sealed) {
        for (const bx of [-0.42, 0, 0.42]) {
          const bar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 2.48, 8)), brassMat);
          bar.position.set(bx, 1.24, 0.24);
          wg.add(bar);
        }
      }

      // Crisp lintel plaque above door
      const plaqueTex = trackTex(makeDoorPlaqueTex(topText, subText, bgHex, accentHex));
      const plaque = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(1.76, 0.48)),
        trackMat(new THREE.MeshBasicMaterial({ map: plaqueTex }))
      );
      plaque.position.set(0, 3.06, 0.18);
      wg.add(plaque);

      const hitId = `door:${dir}`;
      const hitMesh = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.9, 3.1, 0.7)),
        trackMat(new THREE.MeshBasicMaterial({ visible: false }))
      );
      hitMesh.position.set(0, 1.5, 0.35);
      hitMesh.userData.interactId = hitId;
      wg.add(hitMesh);

      const forward = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), ws.rotY);
      const wp = new THREE.Vector3(ws.x, 1.45, ws.z).addScaledVector(forward, 0.38);
      interactables.push({
        id: hitId,
        kind: 'door',
        dir,
        spec: { id: hitId, title: `${topText} · ${subText}`, dir },
        position: wp,
        lookTarget: wp.clone(),
        hitMesh,
        radius: 2.35,
      });
    } else {
      // Closed wall: recessed sunlit window with exterior vista & god-ray!
      const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.85, 1.72, 0.14)), trimMat);
      frame.position.set(0, 2.45, 0.12);
      addInk(frame);
      const vista = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.54, 1.42)), vistaMat);
      vista.position.set(0, 2.45, 0.2);
      const barH = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.58, 0.06, 0.18)), trimMat);
      barH.position.set(0, 2.45, 0.22);
      const barV = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 1.46, 0.18)), trimMat);
      barV.position.set(0, 2.45, 0.22);
      const sill = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.98, 0.1, 0.28)), trimMat);
      sill.position.set(0, 1.56, 0.2);
      wg.add(frame, vista, barH, barV, sill);

      if (!addedSunbeam) {
        addedSunbeam = true;
        const ray = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.8, 4.2)), rayMat);
        ray.position.set(0.2, 1.5, 1.6);
        ray.rotation.set(-0.55, 0.1, 0);
        wg.add(ray);
      }
    }

    root.add(wg);
  }

  // Framed Cobalt Architectural Blueprint on the NE corner wall
  const bpTex = trackTex(makeBlueprintWallTex(roomInst.code, roomInst.title));
  const bpGroup = new THREE.Group();
  bpGroup.position.set(-2.9, 2.2, -halfD + 0.14);
  const bpFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.42, 0.94, 0.08)), trimMat);
  addInk(bpFrame);
  const bpPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.26, 0.78)), trackMat(new THREE.MeshBasicMaterial({ map: bpTex })));
  bpPlane.position.z = 0.048;
  bpGroup.add(bpFrame, bpPlane);
  root.add(bpGroup);

  // Swaying hanging brass lantern
  const lantern = new THREE.Group();
  lantern.position.set(0, ROOM_H - 0.1, 0);
  const lCord = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.65, 6)), brassMat);
  lCord.position.y = -0.325;
  const lBulb = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.11, 10, 8)),
    trackMat(new THREE.MeshToonMaterial({ color: 0xfff8d6, emissive: 0xfbbf24, emissiveIntensity: 0.9, gradientMap: toonGrad }))
  );
  lBulb.position.y = -0.7;
  addComicOutline(lBulb, 1.09);
  lantern.add(lCord, lBulb);
  root.add(lantern);

  // --- Centerpiece Pedestal / Puzzle / Room 46 Orrery ---
  if (roomInst.templateId === 'room46') {
    mobilePivot = new THREE.Group();
    mobilePivot.position.set(0, 2.3, 0);
    const bar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 2.8, 8)), brassMat);
    bar.rotation.z = Math.PI / 2;
    const sun = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.28, 16, 12)), trackMat(new THREE.MeshToonMaterial({ color: 0xfde047, emissive: 0xf59e0b, emissiveIntensity: 0.55, gradientMap: toonGrad })));
    sun.position.set(-1.35, -0.2, 0);
    addComicOutline(sun, 1.07);
    const moon = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.22, 0)), trackMat(new THREE.MeshToonMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.55, gradientMap: toonGrad })));
    moon.position.set(1.35, -0.15, 0);
    addComicOutline(moon, 1.08);
    mobilePivot.add(bar, sun, moon);
    root.add(mobilePivot);
  } else if (roomInst.puzzle) {
    const px = 0;
    const pz = 0;
    addContactShadow(px, pz, 1.85);
    const ped = new THREE.Group();
    ped.position.set(px, 0, pz);
    const pedCol = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.55, 0.44, 0.88, 16)), trimMat);
    pedCol.position.y = 0.44;
    pedCol.castShadow = true;
    pedCol.receiveShadow = true;
    addInk(pedCol);
    addComicOutline(pedCol, 1.03);
    ped.add(pedCol);

    const mount = new THREE.Group();
    mount.position.y = 0.9;
    ped.add(mount);

    const glbInfo = GLB_FOR_ROOM[roomInst.templateId];
    const placeholder = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.52, 0.52, 0.52)),
      trackMat(new THREE.MeshToonMaterial({ color: pal.accentHex, gradientMap: toonGrad }))
    );
    placeholder.position.y = 0.28;
    addInk(placeholder);
    mount.add(placeholder);

    if (glbInfo) {
      loadGLB(glbInfo.url).then((gltf) => {
        if (disposed || !gltf) return;
        const p = hydrateGroundedPart(gltf, glbInfo.part, toonGrad, inkHullMat);
        if (p) {
          p.scale.setScalar(glbInfo.scale);
          mount.remove(placeholder);
          mount.add(p);
          onShadowsDirty?.();
        }
      });
    } else if (roomInst.templateId === 'billiard') {
      mount.remove(placeholder);
      const board = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.46, 0.46, 0.08, 24)), trackMat(new THREE.MeshToonMaterial({ color: 0x0f2752, gradientMap: toonGrad })));
      board.position.y = 0.55;
      board.rotation.x = Math.PI / 2;
      addComicOutline(board, 1.06);
      const ring = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.32, 0.04, 8, 20)), trackMat(new THREE.MeshToonMaterial({ color: 0xd97706, gradientMap: toonGrad })));
      ring.position.set(0, 0.55, 0.05);
      addComicOutline(ring, 1.08);
      const bull = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 12, 10)), trackMat(new THREE.MeshToonMaterial({ color: 0x2563eb, gradientMap: toonGrad })));
      bull.position.set(0, 0.55, 0.05);
      addComicOutline(bull, 1.08);
      mount.add(board, ring, bull);
    } else if (roomInst.templateId === 'parlor') {
      mount.remove(placeholder);
      [[-0.36, 0x1d4ed8], [0, 0xf8fafc], [0.36, 0x1e293b]].forEach(([bx, hex]) => {
        const box = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.24, 0.28)), trackMat(new THREE.MeshToonMaterial({ color: hex, gradientMap: toonGrad })));
        box.position.set(bx, 0.14, 0);
        addInk(box);
        addComicOutline(box, 1.05);
        mount.add(box);
      });
    }

    const hitMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.4, 1.8, 1.4)), trackMat(new THREE.MeshBasicMaterial({ visible: false })));
    hitMesh.position.y = 0.95;
    hitMesh.userData.interactId = 'puzzle:main';
    ped.add(hitMesh);
    root.add(ped);

    colliders.push({ type: 'circle', x: px, z: pz, r: 0.72 });
    interactables.push({
      id: 'puzzle:main',
      kind: 'puzzle',
      spec: { id: 'puzzle:main', title: roomInst.puzzle.title, emoji: roomInst.puzzle.emoji },
      position: new THREE.Vector3(px, 1.25, pz),
      lookTarget: new THREE.Vector3(px, 1.2, pz),
      hitMesh,
      radius: 2.25,
    });
  }

  // --- Physical 3D Wall Lever (Greenhouse / Utility Breaker Room) ---
  if (roomInst.lever) {
    const lx = 2.6;
    const lz = -halfD + 0.2;
    const lg = new THREE.Group();
    lg.position.set(lx, 1.55, lz);
    const box = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.68, 0.14)), trimMat);
    addInk(box);
    leverPivot = new THREE.Group();
    leverPivot.position.set(0, 0, 0.08);
    const arm = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.56, 8)), brassMat);
    arm.position.y = 0.26;
    const handle = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.08, 12, 10)), trackMat(new THREE.MeshToonMaterial({ color: 0xef4444, gradientMap: toonGrad })));
    handle.position.y = 0.54;
    addComicOutline(handle, 1.09);
    leverPivot.add(arm, handle);
    leverTargetRot = roomInst.lever.pulled ? 0.65 : -0.55;
    leverPivot.rotation.x = leverTargetRot;

    const hitMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 1.15, 0.7)), trackMat(new THREE.MeshBasicMaterial({ visible: false })));
    hitMesh.position.z = 0.2;
    hitMesh.userData.interactId = `lever:${roomInst.lever.id}`;
    lg.add(box, leverPivot, hitMesh);
    root.add(lg);

    interactables.push({
      id: `lever:${roomInst.lever.id}`,
      kind: 'lever',
      leverId: roomInst.lever.id,
      spec: { id: `lever:${roomInst.lever.id}`, title: roomInst.lever.label },
      position: new THREE.Vector3(lx, 1.55, lz + 0.25),
      lookTarget: new THREE.Vector3(lx, 1.55, lz + 0.1),
      hitMesh,
      radius: 2.1,
    });
  }

  // --- Side Desk with Permanent Estate Note ---
  if (roomInst.noteId) {
    const nx = -2.85;
    const nz = 2.65;
    addContactShadow(nx, nz, 1.25);
    const table = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 0.78, 0.65)), trimMat);
    table.position.set(nx, 0.39, nz);
    table.castShadow = true;
    addInk(table);
    const paper = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.42, 0.02, 0.32)),
      trackMat(new THREE.MeshToonMaterial({ color: 0xfef3c7, emissive: 0xd4a24c, emissiveIntensity: 0.14, gradientMap: toonGrad }))
    );
    paper.position.set(nx, 0.79, nz);
    paper.rotation.y = 0.22;
    addInk(paper);
    const hitMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, 1.1, 0.9)), trackMat(new THREE.MeshBasicMaterial({ visible: false })));
    hitMesh.position.set(nx, 0.7, nz);
    hitMesh.userData.interactId = `note:${roomInst.noteId}`;
    root.add(table, paper, hitMesh);

    colliders.push({ type: 'circle', x: nx, z: nz, r: 0.62 });
    interactables.push({
      id: `note:${roomInst.noteId}`,
      kind: 'note',
      noteId: roomInst.noteId,
      spec: { id: `note:${roomInst.noteId}`, title: 'Estate Note' },
      position: new THREE.Vector3(nx, 0.9, nz),
      lookTarget: new THREE.Vector3(nx, 0.82, nz),
      hitMesh,
      radius: 1.95,
    });
  }

  // --- Loose 3D Collectible Pickups (Vault Starlight Key sits front-and-center!) ---
  const uncollected = (roomInst.pickups || []).filter((p) => !p.collected);
  uncollected.forEach((p, idx) => {
    const isCenterVaultKey = roomInst.templateId === 'antechamber' && p.kind === 'room46Key';
    const px = isCenterVaultKey ? 0 : 2.65 - idx * 0.95;
    const pz = isCenterVaultKey ? 0 : 2.45;
    addContactShadow(px, pz, isCenterVaultKey ? 1.4 : 0.95);
    const st = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(isCenterVaultKey ? 0.42 : 0.28, isCenterVaultKey ? 0.48 : 0.32, isCenterVaultKey ? 0.92 : 0.72, 12)),
      isCenterVaultKey ? brassMat : trimMat
    );
    st.position.set(px, isCenterVaultKey ? 0.46 : 0.36, pz);
    st.castShadow = true;
    addInk(st);
    root.add(st);

    const holder = new THREE.Group();
    const baseY = isCenterVaultKey ? 1.24 : 0.96;
    holder.position.set(px, baseY, pz);
    const mesh = makePickupMesh(p.kind, trackGeo, trackMat, toonGrad, addComicOutline);
    holder.add(mesh);

    const hitId = `pickup:${p.id}`;
    const hitMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 1.25, 1.1)), trackMat(new THREE.MeshBasicMaterial({ visible: false })));
    hitMesh.userData.interactId = hitId;
    holder.add(hitMesh);
    root.add(holder);

    pickupMeshes.set(p.id, { holder, mesh, baseY, hitId });
    interactables.push({
      id: hitId,
      kind: 'pickup',
      pickupId: p.id,
      spec: { id: hitId, title: p.label, emoji: p.emoji },
      position: new THREE.Vector3(px, baseY, pz),
      lookTarget: new THREE.Vector3(px, baseY, pz),
      hitMesh,
      radius: 2.05,
    });
  });

  // Living Greenhouse & Tidepool Butterflies
  if (roomInst.templateId === 'greenhouse' || roomInst.templateId === 'tidepool') {
    [0xf472b6, 0x38bdf8, 0xfacc15].forEach((hex, idx) => {
      const bf = new THREE.Group();
      const wm = trackMat(new THREE.MeshToonMaterial({ color: hex, emissive: hex, emissiveIntensity: 0.32, gradientMap: toonGrad, side: THREE.DoubleSide }));
      const wL = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.14, 0.1)), wm); wL.position.x = -0.07;
      const wR = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.14, 0.1)), wm); wR.position.x = 0.07;
      bf.add(wL, wR);
      root.add(bf);
      butterflies.push({ group: bf, wL, wR, phase: idx * 2.1, r: 1.4 + idx * 0.5, h: 1.9 + idx * 0.3 });
    });
  }

  // --- 3D Trophy Shelf in Pacific Welcome Hall (entrance) ---
  if (roomInst.templateId === 'entrance') {
    const trophyCount = Math.min(8, Math.max(0, Number(dayState?.trophyCount) || 0));
    const shelfGroup = new THREE.Group();
    shelfGroup.position.set(2.85, 1.85, -halfD + 0.28);

    const plank = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.15, 0.09, 0.42)), trimMat);
    addInk(plank);
    shelfGroup.add(plank);

    for (const bx of [-0.82, 0.82]) {
      const bracket = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.22, 0.32)), brassMat);
      bracket.position.set(bx, -0.14, -0.04);
      addInk(bracket);
      shelfGroup.add(bracket);
    }

    const trophyColors = [0xfacc15, 0x38bdf8, 0x10b981, 0xf472b6, 0xa855f7, 0xf97316, 0xef4444, 0xfde047];
    for (let i = 0; i < trophyCount; i++) {
      const tx = -0.82 + (i / Math.max(1, 7)) * 1.64;
      const tMat = trackMat(
        new THREE.MeshToonMaterial({
          color: trophyColors[i % trophyColors.length],
          emissive: trophyColors[i % trophyColors.length],
          emissiveIntensity: 0.18,
          gradientMap: toonGrad,
        })
      );
      const tGroup = new THREE.Group();
      tGroup.position.set(tx, 0.045, 0.02);
      const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.05, 0.11)), trimMat);
      base.position.y = 0.025;
      const stem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.02, 0.032, 0.08, 8)), brassMat);
      stem.position.y = 0.08;
      const cup = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.068, 0.038, 0.12, 10)), tMat);
      cup.position.y = 0.17;
      addComicOutline(cup, 1.09);
      tGroup.add(base, stem, cup);
      shelfGroup.add(tGroup);
    }
    root.add(shelfGroup);
  }

  // --- Interactive 3D Secret Props (rug flap, tilted painting, treasure chest) ---
  const secretsList = roomInst.secrets || [];
  const goldStarMat = trackMat(new THREE.MeshToonMaterial({ color: 0xfde047, emissive: 0xf59e0b, emissiveIntensity: 0.6, gradientMap: toonGrad }));
  secretsList.forEach((sec, idx) => {
    const secId = `secret:${sec.id}`;
    const alreadyRevealed = Boolean(sec.revealed);
    const secKind = sec.kind || sec.type;

    if (secKind === 'rug') {
      const rx = 1.38;
      const rz = 1.18;
      const rugSec = new THREE.Group();
      rugSec.position.set(rx, 0.03, rz);

      const starTile = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.022, 6)), goldStarMat);
      starTile.position.set(-0.08, -0.005, -0.08);
      addComicOutline(starTile, 1.06);
      rugSec.add(starTile);

      const flapPivot = new THREE.Group();
      flapPivot.position.set(-0.34, 0.012, -0.34);
      const flap = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.66, 0.028, 0.66)),
        trackMat(new THREE.MeshToonMaterial({ color: pal.rugBorder || 0xd4a24c, gradientMap: toonGrad }))
      );
      flap.position.set(0.33, 0, 0.33);
      addInk(flap);
      flapPivot.add(flap);
      const startOpen = alreadyRevealed ? 1 : 0;
      flapPivot.rotation.z = alreadyRevealed ? 2.45 : 0.34;
      rugSec.add(flapPivot);

      const hitMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.0, 0.65, 1.0)), trackMat(new THREE.MeshBasicMaterial({ visible: false })));
      hitMesh.position.y = 0.25;
      hitMesh.userData.interactId = secId;
      rugSec.add(hitMesh);
      root.add(rugSec);

      secretStates.set(sec.id, { type: 'rug', revealed: alreadyRevealed, progress: startOpen, flapPivot, hitId: secId });
      if (!alreadyRevealed) {
        interactables.push({
          id: secId,
          kind: 'secret',
          secretId: sec.id,
          spec: { id: secId, title: sec.label, emoji: sec.emoji },
          position: new THREE.Vector3(rx, 0.25, rz),
          lookTarget: new THREE.Vector3(rx, 0.12, rz),
          hitMesh,
          radius: 2.05,
        });
      }
    } else if (secKind === 'painting') {
      const px = roomInst.templateId === 'entrance' ? -2.95 : (roomInst.lever ? -2.95 : 2.95);
      const pz = halfD - 0.16;
      const paintGroup = new THREE.Group();
      paintGroup.position.set(px, 2.25, pz);
      paintGroup.rotation.y = Math.PI;

      // Glowing golden cubby tucked behind the painting
      const cubby = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.92, 0.66, 0.08)), trackMat(new THREE.MeshToonMaterial({ color: 0x1e1b4b, gradientMap: toonGrad })));
      addInk(cubby);
      const glow = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.18, 0)), goldStarMat);
      glow.position.z = 0.06;
      addComicOutline(glow, 1.08);
      paintGroup.add(cubby, glow);

      const frameGroup = new THREE.Group();
      frameGroup.position.set(alreadyRevealed ? 0.92 : 0, 0, 0.09);
      frameGroup.rotation.z = alreadyRevealed ? 0 : 0.14;
      const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.06, 0.78, 0.08)), trimMat);
      addInk(frame);
      const canvas = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(0.9, 0.62)),
        trackMat(new THREE.MeshToonMaterial({ color: 0x0ea5e9, gradientMap: toonGrad }))
      );
      canvas.position.z = 0.045;
      const mtn = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.28, 0.32, 3)), trackMat(new THREE.MeshToonMaterial({ color: 0x15803d, gradientMap: toonGrad })));
      mtn.position.set(-0.12, -0.1, 0.055);
      const sun = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.1, 12)), goldStarMat);
      sun.position.set(0.22, 0.14, 0.056);
      frameGroup.add(frame, canvas, mtn, sun);
      paintGroup.add(frameGroup);

      const hitMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.3, 1.1, 0.65)), trackMat(new THREE.MeshBasicMaterial({ visible: false })));
      hitMesh.position.z = 0.25;
      hitMesh.userData.interactId = secId;
      paintGroup.add(hitMesh);
      root.add(paintGroup);

      secretStates.set(sec.id, {
        type: 'painting',
        revealed: alreadyRevealed,
        progress: alreadyRevealed ? 1 : 0,
        frameGroup,
        glow,
        hitId: secId,
      });
      if (!alreadyRevealed) {
        interactables.push({
          id: secId,
          kind: 'secret',
          secretId: sec.id,
          spec: { id: secId, title: sec.label, emoji: sec.emoji },
          position: new THREE.Vector3(px, 2.15, pz - 0.2),
          lookTarget: new THREE.Vector3(px, 2.25, pz - 0.05),
          hitMesh,
          radius: 2.05,
        });
      }
    } else {
      // 'chest' — chunky cel-shaded treasure chest with brass bands in room corner
      const cx = idx % 2 === 0 ? 3.25 : -3.25;
      const cz = -3.05;
      addContactShadow(cx, cz, 1.35);
      const chest = new THREE.Group();
      chest.position.set(cx, 0, cz);
      chest.rotation.y = idx % 2 === 0 ? -0.55 : 0.55;

      const woodMat = trackMat(new THREE.MeshToonMaterial({ color: 0x7c3f18, gradientMap: toonGrad }));
      const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.92, 0.44, 0.58)), woodMat);
      base.position.y = 0.22;
      base.castShadow = true;
      addInk(base);
      addComicOutline(base, 1.04);
      chest.add(base);

      for (const bx of [-0.3, 0.3]) {
        const band = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.46, 0.62)), brassMat);
        band.position.set(bx, 0.23, 0);
        addInk(band);
        chest.add(band);
      }

      const glowOrb = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.16, 0)), goldStarMat);
      glowOrb.position.set(0, 0.52, 0);
      glowOrb.visible = alreadyRevealed;
      addComicOutline(glowOrb, 1.08);
      chest.add(glowOrb);

      const lidPivot = new THREE.Group();
      lidPivot.position.set(0, 0.44, -0.29);
      const lid = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.94, 0.18, 0.6)), woodMat);
      lid.position.set(0, 0.09, 0.29);
      addInk(lid);
      addComicOutline(lid, 1.04);
      const clasp = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.14, 0.08)), brassMat);
      clasp.position.set(0, 0.02, 0.6);
      addInk(clasp);
      lidPivot.add(lid, clasp);
      lidPivot.rotation.x = alreadyRevealed ? -1.55 : 0;
      chest.add(lidPivot);

      const hitMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.25, 1.05, 0.95)), trackMat(new THREE.MeshBasicMaterial({ visible: false })));
      hitMesh.position.y = 0.48;
      hitMesh.userData.interactId = secId;
      chest.add(hitMesh);
      root.add(chest);

      colliders.push({ type: 'circle', x: cx, z: cz, r: 0.68 });
      secretStates.set(sec.id, {
        type: 'chest',
        revealed: alreadyRevealed,
        progress: alreadyRevealed ? 1 : 0,
        lidPivot,
        glowOrb,
        hitId: secId,
      });
      if (!alreadyRevealed) {
        interactables.push({
          id: secId,
          kind: 'secret',
          secretId: sec.id,
          spec: { id: secId, title: sec.label, emoji: sec.emoji },
          position: new THREE.Vector3(cx, 0.65, cz),
          lookTarget: new THREE.Vector3(cx, 0.55, cz),
          hitMesh,
          radius: 2.05,
        });
      }
    }
  });

  function markSecretRevealed(secretId) {
    const st = secretStates.get(secretId);
    if (!st) return;
    st.revealed = true;
    const idx = interactables.findIndex((it) => it.id === st.hitId);
    if (idx !== -1) interactables.splice(idx, 1);
    onShadowsDirty?.();
  }

  function removePickupMesh(pickupId) {
    const rec = pickupMeshes.get(pickupId);
    if (!rec) return;
    if (rec.holder.parent) rec.holder.parent.remove(rec.holder);
    const idx = interactables.findIndex((it) => it.id === rec.hitId);
    if (idx !== -1) interactables.splice(idx, 1);
    pickupMeshes.delete(pickupId);
  }

  function markLeverPulled() {
    leverTargetRot = 0.65;
    onShadowsDirty?.();
  }

  function update(dt, elapsed) {
    const safeDt = Math.min(Math.max(Number(dt) || 0), 0.05);
    lantern.rotation.z = Math.sin(elapsed * 1.1) * 0.04;
    lantern.rotation.x = Math.cos(elapsed * 0.85) * 0.028;
    rayMat.opacity = 0.2 + Math.sin(elapsed * 0.8) * 0.04;

    if (mobilePivot) mobilePivot.rotation.y = elapsed * 0.45;
    if (leverPivot && Math.abs(leverPivot.rotation.x - leverTargetRot) > 0.006) {
      leverPivot.rotation.x += (leverTargetRot - leverPivot.rotation.x) * Math.min(1, safeDt * 6.5);
    }

    for (const b of butterflies) {
      const t = elapsed * 0.8 + b.phase;
      b.group.position.set(Math.cos(t) * b.r, b.h + Math.sin(t * 2.3) * 0.25, Math.sin(t * 2.0) * b.r * 0.55);
      b.group.rotation.y = -t;
      const flap = Math.sin(elapsed * 14 + b.phase) * 0.72;
      b.wL.rotation.y = flap;
      b.wR.rotation.y = -flap;
    }

    for (const rec of pickupMeshes.values()) {
      rec.mesh.rotation.y = elapsed * 2.0;
      rec.holder.position.y = rec.baseY + Math.sin(elapsed * 3.0) * 0.045;
    }

    for (const st of secretStates.values()) {
      if (st.revealed && st.progress < 1) {
        st.progress = Math.min(1, st.progress + safeDt * 3.2);
      }
      if (st.type === 'rug') {
        const rustle = st.revealed ? 0 : Math.sin(elapsed * 3.4) * 0.06;
        st.flapPivot.rotation.z = 0.34 + st.progress * (2.45 - 0.34) + rustle;
      } else if (st.type === 'painting') {
        const wobble = st.revealed ? 0 : Math.sin(elapsed * 2.5) * 0.025;
        st.frameGroup.position.x = st.progress * 0.92;
        st.frameGroup.rotation.z = (1 - st.progress) * 0.14 + wobble;
        if (st.glow) st.glow.rotation.y = elapsed * 2.4;
      } else if (st.type === 'chest') {
        st.lidPivot.rotation.x = -st.progress * 1.55;
        if (st.glowOrb) {
          st.glowOrb.visible = st.progress > 0.15;
          st.glowOrb.rotation.y = elapsed * 2.6;
          st.glowOrb.position.y = 0.52 + Math.sin(elapsed * 3.5) * 0.045;
        }
      }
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
    removePickupMesh,
    markLeverPulled,
    markSecretRevealed,
    getInteractableById: (id) => interactables.find((it) => it.id === id) || null,
    update,
    dispose,
  };
}
