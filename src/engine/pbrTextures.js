/* =====================================================================
   Mystery Manor Escape — Procedural PBR Textures & Baked GI/AO Engine
   Zero external downloads; compact 256/512px textures (<12MB VRAM total)
   so older iPad GPUs stay silky-smooth with crisp material realism!
   ===================================================================== */

function hexToRgb(hex) {
  const clean = String(hex || '#ffffff').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((ch) => ch + ch).join('') : clean;
  const n = parseInt(full, 16) || 0xffffff;
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function shadeHex(hex, delta) {
  const { r, g, b } = hexToRgb(hex);
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  return `rgb(${clamp(r + delta)}, ${clamp(g + delta)}, ${clamp(b + delta)})`;
}

function makeRng(seed) {
  let a = (seed >>> 0) || 42;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Crisp 4-band comic cel-shading gradient DataTexture for MeshToonMaterial.
 * Uses NearestFilter + generateMipmaps = false for sharp graphic-novel shadow bands.
 */
export function createToonGradientMap(THREE) {
  const steps = [92, 152, 218, 255];
  const data = new Uint8Array(steps.length * 4);
  for (let i = 0; i < steps.length; i++) {
    const v = steps[i];
    data[i * 4] = v;
    data[i * 4 + 1] = v;
    data[i * 4 + 2] = v;
    data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, steps.length, 1, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Comic-inked hardwood planks with crisp #161922 seams and stylized hand-drawn grain lines.
 */
export function createHardwoodPBR(THREE, colorA = '#b98354', colorB = '#9f6b3e') {
  const size = 512;
  const rng = makeRng(1047);

  const mapC = document.createElement('canvas');
  mapC.width = mapC.height = size;
  const mctx = mapC.getContext('2d');

  const bumpC = document.createElement('canvas');
  bumpC.width = bumpC.height = size;
  const bctx = bumpC.getContext('2d');

  const roughC = document.createElement('canvas');
  roughC.width = roughC.height = size;
  const rctx = roughC.getContext('2d');

  const plankH = 64;
  for (let row = 0; row < size / plankH; row++) {
    const y = row * plankH;
    const baseHex = row % 2 === 0 ? colorA : colorB;
    const stagger = (row % 3) * 168;

    for (let x = -stagger; x < size; x += 256) {
      const pw = 256;
      const toneShift = (rng() - 0.5) * 26;
      mctx.fillStyle = shadeHex(baseHex, toneShift);
      mctx.fillRect(x, y, pw, plankH);

      // Base roughness: varnished wood center (~0.38-0.55)
      const baseR = Math.round(96 + rng() * 38);
      rctx.fillStyle = `rgb(${baseR},${baseR},${baseR})`;
      rctx.fillRect(x, y, pw, plankH);

      // Base bump: raised plank face
      bctx.fillStyle = '#cfcfcf';
      bctx.fillRect(x, y, pw, plankH);

      // Stylized comic-ink wood grain lines
      mctx.strokeStyle = 'rgba(22, 25, 34, 0.24)';
      mctx.lineWidth = 1.6;
      for (let s = 0; s < 5; s++) {
        const sy = y + 8 + rng() * (plankH - 16);
        const startX = x + 10 + rng() * 45;
        const len = 60 + rng() * 140;
        mctx.beginPath();
        mctx.moveTo(startX, sy);
        mctx.quadraticCurveTo(startX + len * 0.5, sy + (rng() - 0.5) * 7, startX + len, sy + (rng() - 0.5) * 3);
        mctx.stroke();
      }

      // Stylized comic wood knot
      if (rng() < 0.42) {
        const kx = x + 42 + rng() * (pw - 84);
        const ky = y + 18 + rng() * (plankH - 36);
        mctx.strokeStyle = 'rgba(22, 25, 34, 0.34)';
        mctx.lineWidth = 1.8;
        mctx.beginPath();
        mctx.ellipse(kx, ky, 12 + rng() * 5, 4.5 + rng() * 2, 0, 0, Math.PI * 2);
        mctx.stroke();
      }

      // Crisp jet comic-ink plank seams
      mctx.fillStyle = '#161922';
      mctx.fillRect(x, y + plankH - 3.5, pw, 3.5);
      mctx.fillRect(x, y, 3.5, plankH);

      bctx.fillStyle = '#323232';
      bctx.fillRect(x, y + plankH - 3, pw, 3);
      bctx.fillRect(x, y, 3, plankH);

      rctx.fillStyle = '#e8e8e8';
      rctx.fillRect(x, y + plankH - 3, pw, 3);
      rctx.fillRect(x, y, 3, plankH);

      // Clean bright graphic highlight edge
      mctx.fillStyle = 'rgba(255, 248, 224, 0.34)';
      mctx.fillRect(x + 4, y + 1.5, pw - 4, 2.5);
    }
  }

  const map = new THREE.CanvasTexture(mapC);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 3);

  const bumpMap = new THREE.CanvasTexture(bumpC);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 3);

  const roughnessMap = new THREE.CanvasTexture(roughC);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(3, 3);

  return { map, bumpMap, roughnessMap };
}

/**
 * Clean graphic-novel wall with crisp Ben-Day halftone dot shadow bands & subtle ink panel lines.
 */
export function createPlasterWallPBR(THREE, wallHex = '#fff5e6') {
  const size = 256;

  const mapC = document.createElement('canvas');
  mapC.width = mapC.height = size;
  const mctx = mapC.getContext('2d');

  const bumpC = document.createElement('canvas');
  bumpC.width = bumpC.height = size;
  const bctx = bumpC.getContext('2d');

  mctx.fillStyle = wallHex;
  mctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#c0c0c0';
  bctx.fillRect(0, 0, size, size);

  // Subtle vertical Ligne Claire architectural panel ink lines
  mctx.strokeStyle = 'rgba(22, 25, 34, 0.18)';
  mctx.lineWidth = 2;
  for (const x of [0, 128]) {
    mctx.beginPath();
    mctx.moveTo(x + 1, 0);
    mctx.lineTo(x + 1, size);
    mctx.stroke();
  }

  // Crisp Ben-Day halftone dot shadow band along ceiling crown (top)
  mctx.fillStyle = 'rgba(28, 38, 68, 0.17)';
  for (let row = 0; row < 5; row++) {
    const y = 8 + row * 12;
    const r = 4.2 - row * 0.65;
    const offset = (row % 2) * 6;
    for (let x = -6; x < size + 12; x += 12) {
      mctx.beginPath();
      mctx.arc(x + offset, y, Math.max(0.8, r), 0, Math.PI * 2);
      mctx.fill();
    }
  }

  // Crisp Ben-Day halftone dot shadow band above wainscoting (bottom)
  for (let row = 0; row < 4; row++) {
    const y = size - 8 - row * 12;
    const r = 3.8 - row * 0.72;
    const offset = (row % 2) * 6;
    for (let x = -6; x < size + 12; x += 12) {
      mctx.beginPath();
      mctx.arc(x + offset, y, Math.max(0.8, r), 0, Math.PI * 2);
      mctx.fill();
    }
  }

  // Subtle graphic hatching along top shadow edge
  mctx.strokeStyle = 'rgba(22, 25, 34, 0.14)';
  mctx.lineWidth = 1.5;
  for (let x = 0; x < size; x += 16) {
    mctx.beginPath();
    mctx.moveTo(x, 0);
    mctx.lineTo(x + 10, 14);
    mctx.stroke();
  }

  const map = new THREE.CanvasTexture(mapC);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.repeat.set(2, 1);

  const bumpMap = new THREE.CanvasTexture(bumpC);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  bumpMap.repeat.set(2, 1);

  return { map, bumpMap };
}

/**
 * Recessed architectural wood wainscoting panels with bevel highlights & AO.
 */
export function createWainscotPBR(THREE, baseHex = '#d4a373') {
  const size = 256;
  const mapC = document.createElement('canvas');
  mapC.width = mapC.height = size;
  const mctx = mapC.getContext('2d');

  const bumpC = document.createElement('canvas');
  bumpC.width = bumpC.height = size;
  const bctx = bumpC.getContext('2d');

  mctx.fillStyle = baseHex;
  mctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#cfcfcf';
  bctx.fillRect(0, 0, size, size);

  // Two vertical recessed comic-inked panels per tile with diagonal sheen strokes
  for (let p = 0; p < 2; p++) {
    const px = p * 128 + 16;
    const py = 24;
    const pw = 96;
    const ph = size - 48;

    // Outer recessed shadow
    mctx.fillStyle = shadeHex(baseHex, -28);
    mctx.fillRect(px, py, pw, ph);
    // Inner raised panel face
    mctx.fillStyle = shadeHex(baseHex, 12);
    mctx.fillRect(px + 10, py + 10, pw - 20, ph - 20);
    // Diagonal comic gloss sheen strokes (//)
    mctx.strokeStyle = 'rgba(255, 248, 224, 0.36)';
    mctx.lineWidth = 4;
    mctx.beginPath();
    mctx.moveTo(px + 22, py + 62);
    mctx.lineTo(px + 50, py + 24);
    mctx.moveTo(px + 34, py + 76);
    mctx.lineTo(px + 68, py + 32);
    mctx.stroke();

    // Bold black ink borders
    mctx.strokeStyle = '#161922';
    mctx.lineWidth = 4;
    mctx.strokeRect(px, py, pw, ph);
    mctx.lineWidth = 3;
    mctx.strokeRect(px + 10, py + 10, pw - 20, ph - 20);

    bctx.fillStyle = '#555555';
    bctx.fillRect(px, py, pw, ph);
    bctx.fillStyle = '#d8d8d8';
    bctx.fillRect(px + 10, py + 10, pw - 20, ph - 20);
  }

  // Bottom baseboard ink stripe & shadow
  mctx.fillStyle = '#161922';
  mctx.fillRect(0, size - 8, size, 8);
  mctx.fillStyle = 'rgba(22, 25, 34, 0.25)';
  mctx.fillRect(0, size - 24, size, 16);

  const map = new THREE.CanvasTexture(mapC);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(4, 1);

  const bumpMap = new THREE.CanvasTexture(bumpC);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(4, 1);

  return { map, bumpMap };
}

/**
 * Woven patterned rug with ornate double border & subtle fabric weave bump.
 */
export function createWovenRugPBR(THREE, mainHex = '#0f766e', borderHex = '#f59e0b') {
  const size = 256;
  const mapC = document.createElement('canvas');
  mapC.width = mapC.height = size;
  const mctx = mapC.getContext('2d');

  const bumpC = document.createElement('canvas');
  bumpC.width = bumpC.height = size;
  const bctx = bumpC.getContext('2d');

  mctx.fillStyle = borderHex;
  mctx.fillRect(0, 0, size, size);
  mctx.strokeStyle = '#11131a';
  mctx.lineWidth = 6;
  mctx.strokeRect(3, 3, size - 6, size - 6);
  mctx.fillStyle = mainHex;
  mctx.fillRect(18, 18, size - 36, size - 36);
  mctx.strokeRect(18, 18, size - 36, size - 36);
  mctx.strokeStyle = '#fff8e0';
  mctx.lineWidth = 4;
  mctx.strokeRect(28, 28, size - 56, size - 56);

  // Punchy comic-inked geometric center diamond
  mctx.fillStyle = 'rgba(255, 245, 210, 0.32)';
  mctx.strokeStyle = '#11131a';
  mctx.lineWidth = 4;
  mctx.beginPath();
  mctx.moveTo(size / 2, 54);
  mctx.lineTo(size - 54, size / 2);
  mctx.lineTo(size / 2, size - 54);
  mctx.lineTo(54, size / 2);
  mctx.closePath();
  mctx.fill();
  mctx.stroke();

  // Stylized graphic weave dashes
  bctx.fillStyle = '#999999';
  bctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#d4d4d4';
  for (let i = 0; i < size; i += 6) {
    bctx.fillRect(0, i, size, 1.5);
    bctx.fillRect(i, 0, 1.5, size);
  }

  const map = new THREE.CanvasTexture(mapC);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(bumpC);
  return { map, bumpMap };
}

/**
 * Radial soft Gaussian contact AO shadow placed flush beneath furniture.
 */
export function createContactShadowTexture(THREE) {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
  grad.addColorStop(0, 'rgba(28, 16, 8, 0.62)');
  grad.addColorStop(0.5, 'rgba(28, 16, 8, 0.28)');
  grad.addColorStop(0.85, 'rgba(28, 16, 8, 0.06)');
  grad.addColorStop(1, 'rgba(28, 16, 8, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Volumetric god-ray sunlight shaft texture (soft additive beam fade).
 */
export function createSunbeamRayTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const vGrad = ctx.createLinearGradient(0, 0, 0, 256);
  vGrad.addColorStop(0, 'rgba(255, 245, 200, 0.62)');
  vGrad.addColorStop(0.45, 'rgba(255, 236, 170, 0.24)');
  vGrad.addColorStop(1, 'rgba(255, 230, 150, 0.0)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, 256, 256);

  // Soft horizontal feathering so beam edges never look sharp
  ctx.globalCompositeOperation = 'destination-in';
  const hGrad = ctx.createLinearGradient(0, 0, 256, 0);
  hGrad.addColorStop(0, 'rgba(255,255,255,0)');
  hGrad.addColorStop(0.25, 'rgba(255,255,255,1)');
  hGrad.addColorStop(0.75, 'rgba(255,255,255,1)');
  hGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Warm 4-pane window sunlight decal cast diagonally across wood floorboards.
 */
export function createWindowPatchTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);
  ctx.fillStyle = 'rgba(255, 246, 200, 0.44)';
  const gap = 14;
  const pw = (256 - gap * 3) / 2;
  ctx.fillRect(gap, gap, pw, pw);
  ctx.fillRect(gap * 2 + pw, gap, pw, pw);
  ctx.fillRect(gap, gap * 2 + pw, pw, pw);
  ctx.fillRect(gap * 2 + pw, gap * 2 + pw, pw, pw);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Bright sunlit exterior panorama visible through recessed glass windows.
 */
export function createExteriorVistaTexture(THREE, roomId = 'bakery') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 384;
  const ctx = c.getContext('2d');

  // Sky gradient tuned per room theme
  const sky = ctx.createLinearGradient(0, 0, 0, 270);
  if (roomId === 'attic') {
    sky.addColorStop(0, '#60a5fa');
    sky.addColorStop(0.65, '#bae6fd');
    sky.addColorStop(1, '#fef3c7');
  } else if (roomId === 'greenhouse') {
    sky.addColorStop(0, '#38bdf8');
    sky.addColorStop(0.7, '#bbf7d0');
    sky.addColorStop(1, '#fef9c3');
  } else {
    sky.addColorStop(0, '#38bdf8');
    sky.addColorStop(0.6, '#bae6fd');
    sky.addColorStop(1, '#fff3c4');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 512, 384);

  // Inked Tintin-style fluffy comic clouds
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#11131a';
  ctx.lineWidth = 3.5;
  for (const [cx, cy, r] of [[110, 86, 36], [148, 82, 42], [186, 90, 30], [360, 108, 34], [398, 100, 40]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  // Fill interiors again so overlapping strokes vanish cleanly
  for (const [cx, cy, r] of [[110, 86, 34], [148, 82, 40], [186, 90, 28], [360, 108, 32], [398, 100, 38]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Golden comic sun with inked starburst rays
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 4;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(415 + Math.cos(a) * 38, 72 + Math.sin(a) * 38);
    ctx.lineTo(415 + Math.cos(a) * 58, 72 + Math.sin(a) * 58);
    ctx.stroke();
  }
  ctx.fillStyle = '#fde047';
  ctx.strokeStyle = '#11131a';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(415, 72, 32, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Distant rolling hills / BC mountains with crisp ink line
  ctx.fillStyle = roomId === 'attic' ? '#64748b' : '#22c55e';
  ctx.strokeStyle = '#11131a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-4, 300);
  ctx.quadraticCurveTo(130, 195, 256, 265);
  ctx.quadraticCurveTo(385, 170, 516, 275);
  ctx.lineTo(516, 390);
  ctx.lineTo(-4, 390);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Foreground lush inked trees / garden
  const treeColors = roomId === 'library'
    ? ['#166534', '#15803d', '#22c55e']
    : ['#15803d', '#16a34a', '#4ade80'];
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = treeColors[i % treeColors.length];
    ctx.strokeStyle = '#11131a';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(32 + i * 68, 305 + (i % 2) * 16, 46 + (i % 3) * 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
