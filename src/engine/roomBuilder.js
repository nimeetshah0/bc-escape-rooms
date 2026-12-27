/* =====================================================================
   Mystery Manor Escape — Sunlit 3D Room Architecture & Blender Hydrator
   Builds warm wood/tile floors, paneled walls, sunlit arched windows,
   ceiling beams, cozy rugs, hanging lanterns, the swinging Escape Door,
   and hydrates every Blender artifact onto its PedestalTable!
   ===================================================================== */

import * as THREE from 'three';
import { createSafePBRMaterial } from '../utils/device.js';
import { loadGLB, createBoundPart, stripBlenderSuffix } from '../assets/modelLoader.js';

/**
 * Hydrate a Blender glTF object preserving its parent node's Z-up -> Y-up
 * rotation quaternion (so multi-material meshes never lie flat!), and ground
 * its bounding box cleanly at y = 0.
 */
function hydrateGroundedPart(gltf, partName) {
  if (!gltf?.scene) return null;
  const part = createBoundPart(gltf, partName, null, { castShadow: false, receiveShadow: false });
  if (!part) return null;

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

function makeWallLabelSprite(text, bgHex = '#7c3aed') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 112;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 112);
  const pad = 10;
  const w = 512 - pad * 2;
  const h = 112 - pad * 2;
  const r = h / 2;
  ctx.beginPath();
  ctx.moveTo(pad + r, pad);
  ctx.lineTo(pad + w - r, pad);
  ctx.arc(pad + w - r, pad + r, r, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(pad + r, pad + h);
  ctx.arc(pad + r, pad + r, r, Math.PI / 2, -Math.PI / 2);
  ctx.closePath();
  ctx.fillStyle = bgHex;
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#fde047';
  ctx.stroke();
  ctx.font = 'bold 31px "Nunito", "Quicksand", system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, 256, 58);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.65, 0.36, 1);
  return { sprite, tex, mat };
}

export function buildEscapeRoom(scene, roomDef) {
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

  // --- Floor & Cozy Center Rug ---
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

  // Rug border + inner rug
  const rugBorder = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(W * 0.48, 0.024, D * 0.46)),
    trackMat(createSafePBRMaterial(THREE, { color: pal.rugBorder, roughness: 0.9 }))
  );
  rugBorder.position.set(0, 0.012, 0.2);
  rugBorder.receiveShadow = true;
  const rugInner = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(W * 0.44, 0.028, D * 0.42)),
    trackMat(createSafePBRMaterial(THREE, { color: pal.rugColor, roughness: 0.92 }))
  );
  rugInner.position.set(0, 0.014, 0.2);
  rugInner.receiveShadow = true;
  root.add(rugBorder, rugInner);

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

  // Tall sunlit windows on East & West walls
  function addWindow(x, z, rotY) {
    const wg = new THREE.Group();
    wg.position.set(x, 2.35, z);
    wg.rotation.y = rotY;
    const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.9, 2.0, 0.12)), trimMat);
    const glass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.62, 1.72, 0.14)), windowGlowMat);
    const barH = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.68, 0.08, 0.17)), trimMat);
    const barV = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 1.78, 0.17)), trimMat);
    wg.add(frame, glass, barH, barV);
    root.add(wg);
  }
  addWindow(-halfW + 0.11, -0.2, Math.PI / 2);
  addWindow(halfW - 0.11, -0.2, -Math.PI / 2);
  addWindow(0, halfD - 0.11, Math.PI);

  // Warm glowing golden portal behind the Escape Door (revealed as door swings open!)
  const portalMat = trackMat(createSafePBRMaterial(THREE, {
    color: 0xfff3b0,
    emissive: 0xfde047,
    emissiveIntensity: 1.25,
    roughness: 0.15,
  }));
  const portal = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.6, 2.8)), portalMat);
  portal.position.set(roomDef.doorPos.x, 1.4, -halfD + 0.1);
  root.add(portal);

  // --- Escape Door (Blender escape_core.glb + hinged pivot + Gem Sockets!) ---
  const doorPivot = new THREE.Group();
  doorPivot.position.set(roomDef.doorPos.x - 0.78, 0, roomDef.doorPos.z + 0.12);
  root.add(doorPivot);

  const doorFallback = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.56, 2.55, 0.16)),
    trimMat
  );
  doorFallback.position.set(0.78, 1.28, 0);
  doorPivot.add(doorFallback);

  // Gem sockets arching over the Escape Door (one per clue!)
  const doorGemMats = [];
  const totalClues = roomDef.artifacts.length;
  const gemGeo = trackGeo(new THREE.OctahedronGeometry(0.11, 0));
  for (let i = 0; i < totalClues; i++) {
    const t = totalClues === 1 ? 0.5 : i / (totalClues - 1);
    const ang = Math.PI * (0.14 + 0.72 * t);
    const gMat = trackMat(createSafePBRMaterial(THREE, {
      color: 0x64748b,
      emissive: 0x334155,
      emissiveIntensity: 0.15,
      roughness: 0.25,
      metalness: 0.35,
    }));
    const gm = new THREE.Mesh(gemGeo, gMat);
    gm.position.set(
      roomDef.doorPos.x - Math.cos(ang) * 1.15,
      2.35 + Math.sin(ang) * 0.92,
      roomDef.doorPos.z + 0.22
    );
    root.add(gm);
    doorGemMats.push({ mesh: gm, mat: gMat, solved: false });
  }

  const doorSign = makeWallLabelSprite(`🚪 ${roomDef.keyName}`, '#b45309');
  doorSign.sprite.position.set(roomDef.doorPos.x, 3.68, roomDef.doorPos.z + 0.28);
  root.add(doorSign.sprite);

  // Door raycast target proxy
  const doorHitMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.85, 3.1, 0.45)),
    trackMat(new THREE.MeshBasicMaterial({ visible: false }))
  );
  doorHitMesh.position.set(roomDef.doorPos.x, 1.55, roomDef.doorPos.z + 0.22);
  doorHitMesh.userData.interactId = '__escape_door__';
  root.add(doorHitMesh);

  // Warm Hanging Lanterns (hydrated from escape_core.glb)
  const lanternMounts = [
    { x: -2.4, z: 0.2, y: H - 0.85 },
    { x: 2.4, z: 0.2, y: H - 0.85 },
  ];
  const lanternGroups = lanternMounts.map((lm) => {
    const lg = new THREE.Group();
    lg.position.set(lm.x, lm.y, lm.z);
    const cord = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.48, 6)), trimMat);
    cord.position.y = 0.56;
    lg.add(cord);
    root.add(lg);
    return lg;
  });

  // --- Interactive Artifacts + Pedestal Tables ---
  const interactables = [];
  const colliders = [];
  const artifactEntries = new Map();
  const haloGeo = trackGeo(new THREE.RingGeometry(0.45, 0.62, 24));
  haloGeo.rotateX(-Math.PI / 2);

  roomDef.artifacts.forEach((art, idx) => {
    const holder = new THREE.Group();
    holder.position.set(art.x, 0, art.z);
    holder.rotation.y = art.rotY || 0;
    root.add(holder);

    // Pedestal fallback (replaced smoothly when escape_core.glb hydrates)
    const tableFallback = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.54, 0.44, 0.86, 16)),
      trimMat
    );
    tableFallback.position.y = 0.43;
    holder.add(tableFallback);

    // Artifact mount sitting flush on top of 0.88m PedestalTable
    const artMount = new THREE.Group();
    artMount.position.set(0, 0.88 + (art.yOffset || 0), 0);
    artMount.scale.setScalar(art.scale || 1.35);
    holder.add(artMount);

    // Instant stylized placeholder gem box while Blender GLB hydrates
    const phMat = trackMat(createSafePBRMaterial(THREE, {
      color: pal.accentHex,
      emissive: pal.accentHex,
      emissiveIntensity: 0.35,
      roughness: 0.35,
    }));
    const placeholder = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.42, 0.42)), phMat);
    placeholder.position.y = 0.25;
    artMount.add(placeholder);

    // Glowing indicator halo above pedestal
    const haloMat = trackMat(createSafePBRMaterial(THREE, {
      color: 0xfde047,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.9,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    }));
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.position.set(0, 0.04, 0);
    holder.add(halo);

    // Floating cozy nameplate above artifact
    const label = makeWallLabelSprite(`${art.emoji} ${art.title}`, pal.accentCss || '#0d9488');
    label.sprite.position.set(0, 2.08, 0);
    holder.add(label.sprite);

    // Generous invisible tap/raycast hitbox for iPad ease!
    const hitMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.18, 1.85, 1.18)),
      trackMat(new THREE.MeshBasicMaterial({ visible: false }))
    );
    hitMesh.position.set(0, 1.05, 0);
    hitMesh.userData.interactId = art.id;
    holder.add(hitMesh);

    const record = {
      id: art.id,
      kind: 'artifact',
      index: idx,
      spec: art,
      holder,
      artMount,
      tableFallback,
      placeholder,
      halo,
      haloMat,
      label,
      hitMesh,
      solved: false,
      worldPos: new THREE.Vector3(art.x, 1.25, art.z),
    };
    artifactEntries.set(art.id, record);
    interactables.push({
      id: art.id,
      kind: 'artifact',
      spec: art,
      position: new THREE.Vector3(art.x, 1.25, art.z),
      lookTarget: new THREE.Vector3(art.x, 1.32, art.z),
      hitMesh,
      radius: 2.3,
    });
    colliders.push({ type: 'circle', x: art.x, z: art.z, r: 0.72 });

    // Hydrate artifact mesh asynchronously from its Blender GLB pack
    loadGLB(art.glbUrl).then((gltf) => {
      if (disposed || !gltf) return;
      const part = hydrateGroundedPart(gltf, art.partName);
      if (!part) return;
      artMount.remove(placeholder);
      artMount.add(part);
    });
  });

  // Add Escape Door as interactable
  interactables.push({
    id: '__escape_door__',
    kind: 'door',
    spec: {
      id: '__escape_door__',
      title: `Escape Door (${roomDef.keyName})`,
      emoji: '🚪',
    },
    position: new THREE.Vector3(roomDef.doorPos.x, 1.5, roomDef.doorPos.z + 0.3),
    lookTarget: new THREE.Vector3(roomDef.doorPos.x, 1.55, roomDef.doorPos.z),
    hitMesh: doorHitMesh,
    radius: 2.8,
  });

  // Hydrate shared Blender core props (EscapeDoor, PedestalTable, WarmLantern)
  loadGLB('./models/escape_core.glb').then((gltf) => {
    if (disposed || !gltf) return;
    const doorPart = hydrateGroundedPart(gltf, 'EscapeDoor');
    if (doorPart) {
      doorPivot.remove(doorFallback);
      doorPart.position.set(0.78, 0, 0);
      doorPivot.add(doorPart);
    }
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

  function markArtifactSolved(id) {
    const rec = artifactEntries.get(id);
    if (!rec) return;
    rec.solved = true;
    rec.haloMat.color.setHex(0x10b981);
    rec.haloMat.emissive.setHex(0x34d399);
    rec.haloMat.opacity = 0.65;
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

  function update(dt, elapsed) {
    const safeDt = Math.min(Math.max(Number(dt) || 0, 0), 0.1);
    // Smooth Escape Door swing open
    if (Math.abs(doorPivot.rotation.y - doorTargetRot) > 0.004) {
      doorPivot.rotation.y += (doorTargetRot - doorPivot.rotation.y) * Math.min(1, safeDt * 3.2);
    }
    // Gentle hover on unsolved halos & floating labels
    for (const rec of artifactEntries.values()) {
      const bob = Math.sin(elapsed * 2.4 + rec.index * 1.1) * 0.04;
      rec.label.sprite.position.y = 2.08 + bob;
      if (!rec.solved) {
        rec.halo.scale.setScalar(1 + Math.sin(elapsed * 3.5 + rec.index) * 0.07);
      }
    }
    doorSign.sprite.position.y = 3.68 + Math.sin(elapsed * 2.0) * 0.04;
    for (const gm of doorGemMats) {
      if (gm.solved) gm.mesh.rotation.y = elapsed * 2.2;
    }
  }

  function dispose() {
    disposed = true;
    if (root.parent) root.parent.remove(root);
    doorSign.tex.dispose();
    doorSign.mat.dispose();
    for (const rec of artifactEntries.values()) {
      rec.label.tex.dispose();
      rec.label.mat.dispose();
    }
    ownedGeos.forEach((g) => g?.dispose?.());
    ownedMats.forEach((m) => m?.dispose?.());
    ownedTexs.forEach((t) => t?.dispose?.());
  }

  return {
    group: root,
    bounds: { halfW: halfW - 0.55, halfD: halfD - 0.55 },
    interactables,
    colliders,
    markArtifactSolved,
    openEscapeDoor,
    update,
    dispose,
  };
}
