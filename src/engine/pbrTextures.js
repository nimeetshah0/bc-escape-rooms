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
 * Hardwood planks with multi-tone grain, knots, beveled tongue-and-groove
 * seams, bumpMap, and varnished roughnessMap.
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

      // Lengthwise wood grain streaks
      for (let s = 0; s < 18; s++) {
        const sy = y + 3 + rng() * (plankH - 6);
        const dark = rng() < 0.55;
        mctx.fillStyle = dark ? 'rgba(55, 28, 12, 0.14)' : 'rgba(255, 232, 198, 0.09)';
        mctx.fillRect(x, sy, pw, 1 + rng() * 2.2);

        bctx.fillStyle = dark ? 'rgba(130,130,130,0.35)' : 'rgba(240,240,240,0.3)';
        bctx.fillRect(x, sy, pw, 1.2);

        rctx.fillStyle = dark ? 'rgba(160,160,160,0.28)' : 'rgba(72,72,72,0.24)';
        rctx.fillRect(x, sy, pw, 1.6);
      }

      // Subtle wood knot
      if (rng() < 0.45) {
        const kx = x + 36 + rng() * (pw - 72);
        const ky = y + 16 + rng() * (plankH - 32);
        mctx.fillStyle = 'rgba(50, 26, 12, 0.24)';
        mctx.beginPath();
        mctx.ellipse(kx, ky, 12 + rng() * 6, 4 + rng() * 3, 0, 0, Math.PI * 2);
        mctx.fill();
        rctx.fillStyle = 'rgba(185,185,185,0.45)';
        rctx.beginPath();
        rctx.ellipse(kx, ky, 13, 5, 0, 0, Math.PI * 2);
        rctx.fill();
      }

      // Beveled plank seams (dark in map & bump, matte/rough in roughness)
      mctx.fillStyle = 'rgba(38, 20, 8, 0.62)';
      mctx.fillRect(x, y + plankH - 3, pw, 3);
      mctx.fillRect(x, y, 3, plankH);

      bctx.fillStyle = '#323232';
      bctx.fillRect(x, y + plankH - 3, pw, 3);
      bctx.fillRect(x, y, 3, plankH);

      rctx.fillStyle = '#e8e8e8';
      rctx.fillRect(x, y + plankH - 3, pw, 3);
      rctx.fillRect(x, y, 3, plankH);

      // Highlight bevel edge
      mctx.fillStyle = 'rgba(255, 240, 215, 0.18)';
      mctx.fillRect(x + 3, y + 1, pw - 3, 2);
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
 * Venetian plaster wall with baked vertical GI & ceiling/chair-rail AO gradient.
 */
export function createPlasterWallPBR(THREE, wallHex = '#fff5e6') {
  const size = 256;
  const rng = makeRng(2089);

  const mapC = document.createElement('canvas');
  mapC.width = mapC.height = size;
  const mctx = mapC.getContext('2d');

  const bumpC = document.createElement('canvas');
  bumpC.width = bumpC.height = size;
  const bctx = bumpC.getContext('2d');

  mctx.fillStyle = wallHex;
  mctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#b8b8b8';
  bctx.fillRect(0, 0, size, size);

  // Subtle trowel mottling
  for (let i = 0; i < 190; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 12 + rng() * 26;
    const light = rng() > 0.5;
    mctx.fillStyle = light ? 'rgba(255,255,255,0.06)' : 'rgba(90,60,35,0.045)';
    mctx.beginPath();
    mctx.arc(x, y, r, 0, Math.PI * 2);
    mctx.fill();

    bctx.fillStyle = light ? 'rgba(220,220,220,0.12)' : 'rgba(110,110,110,0.12)';
    bctx.beginPath();
    bctx.arc(x, y, r * 0.7, 0, Math.PI * 2);
    bctx.fill();
  }

  // Baked vertical AO & bounce light gradient (darker under crown & above wainscot)
  const aoGrad = mctx.createLinearGradient(0, 0, 0, size);
  aoGrad.addColorStop(0, 'rgba(65, 42, 22, 0.24)');
  aoGrad.addColorStop(0.14, 'rgba(65, 42, 22, 0.05)');
  aoGrad.addColorStop(0.55, 'rgba(255, 248, 232, 0.06)');
  aoGrad.addColorStop(0.88, 'rgba(65, 42, 22, 0.06)');
  aoGrad.addColorStop(1, 'rgba(55, 34, 18, 0.20)');
  mctx.fillStyle = aoGrad;
  mctx.fillRect(0, 0, size, size);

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

  // Two vertical recessed panels per tile
  for (let p = 0; p < 2; p++) {
    const px = p * 128 + 16;
    const py = 24;
    const pw = 96;
    const ph = size - 48;

    // Outer recessed shadow
    mctx.fillStyle = shadeHex(baseHex, -28);
    mctx.fillRect(px, py, pw, ph);
    // Inner raised bevel
    mctx.fillStyle = shadeHex(baseHex, 10);
    mctx.fillRect(px + 10, py + 10, pw - 20, ph - 20);
    // Bottom & right bevel rim highlight
    mctx.fillStyle = 'rgba(255,245,225,0.22)';
    mctx.fillRect(px + 10, py + 10, pw - 20, 4);
    mctx.fillRect(px + 10, py + 10, 4, ph - 20);

    bctx.fillStyle = '#555555';
    bctx.fillRect(px, py, pw, ph);
    bctx.fillStyle = '#d8d8d8';
    bctx.fillRect(px + 10, py + 10, pw - 20, ph - 20);
  }

  // Bottom baseboard shadow AO
  const ao = mctx.createLinearGradient(0, size - 42, 0, size);
  ao.addColorStop(0, 'rgba(0,0,0,0)');
  ao.addColorStop(1, 'rgba(30,15,5,0.34)');
  mctx.fillStyle = ao;
  mctx.fillRect(0, size - 42, size, 42);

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
  mctx.fillStyle = mainHex;
  mctx.fillRect(16, 16, size - 32, size - 32);
  mctx.strokeStyle = 'rgba(255, 248, 220, 0.72)';
  mctx.lineWidth = 4;
  mctx.strokeRect(26, 26, size - 52, size - 52);

  // Subtle geometric center diamond
  mctx.fillStyle = 'rgba(255, 245, 210, 0.22)';
  mctx.beginPath();
  mctx.moveTo(size / 2, 58);
  mctx.lineTo(size - 58, size / 2);
  mctx.lineTo(size / 2, size - 58);
  mctx.lineTo(58, size / 2);
  mctx.closePath();
  mctx.fill();

  // Woven thread crosshatch
  bctx.fillStyle = '#999999';
  bctx.fillRect(0, 0, size, size);
  mctx.fillStyle = 'rgba(0,0,0,0.06)';
  bctx.fillStyle = '#d4d4d4';
  for (let i = 0; i < size; i += 4) {
    mctx.fillRect(0, i, size, 1);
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

  // Soft sunlit clouds
  ctx.fillStyle = 'rgba(255,255,255,0.86)';
  for (const [cx, cy, r] of [[110, 86, 36], [148, 82, 42], [186, 90, 30], [360, 108, 34], [398, 100, 40]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Glowing golden sun disc
  ctx.fillStyle = 'rgba(254, 240, 138, 0.92)';
  ctx.beginPath();
  ctx.arc(415, 72, 34, 0, Math.PI * 2);
  ctx.fill();

  // Distant rolling hills / BC mountains
  ctx.fillStyle = roomId === 'attic' ? '#64748b' : '#4ade80';
  ctx.beginPath();
  ctx.moveTo(0, 300);
  ctx.quadraticCurveTo(130, 195, 256, 265);
  ctx.quadraticCurveTo(385, 170, 512, 275);
  ctx.lineTo(512, 384);
  ctx.lineTo(0, 384);
  ctx.closePath();
  ctx.fill();

  // Foreground lush sunlit trees / garden
  const treeColors = roomId === 'library'
    ? ['#166534', '#15803d', '#22c55e']
    : ['#15803d', '#16a34a', '#4ade80'];
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = treeColors[i % treeColors.length];
    ctx.beginPath();
    ctx.arc(32 + i * 68, 305 + (i % 2) * 16, 46 + (i % 3) * 10, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
