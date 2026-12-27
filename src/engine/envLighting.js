/* =====================================================================
   Mystery Manor Escape — Spatially Matched Studio IBL Reflections
   Generates a prefiltered PMREM environment map matching the room's
   bright sunlit windows, bounced wood floor, and warm ceiling lanterns so
   brass, enamel, wood, and glass gleam like ray-traced reflections —
   with a guaranteed 100% pure CubeTexture fallback for older iPads!
   ===================================================================== */

function makeFaceCanvas(topHex, botHex, highlightWindow = false) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, topHex);
  grad.addColorStop(1, botHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  if (highlightWindow) {
    ctx.fillStyle = '#fffde0';
    ctx.fillRect(28, 22, 72, 68);
  }
  return c;
}

export function createSunlitEnvironment(THREE, renderer, palette = {}) {
  const skyHex = palette.windowGlow || '#fff4c2';
  const wallHex = palette.wallColor || '#fff5e6';
  const floorHex = palette.floorA || '#c99363';

  // Primary path: lightweight PMREMGenerator studio matching the room geometry
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader?.();

    const envScene = new THREE.Scene();
    const disposables = [];
    const track = (obj) => { disposables.push(obj); return obj; };

    const wallMat = track(new THREE.MeshBasicMaterial({ color: wallHex, side: THREE.BackSide }));
    const box = new THREE.Mesh(track(new THREE.BoxGeometry(14, 7, 14)), wallMat);
    box.position.y = 3.5;
    envScene.add(box);

    // Warm sunlit bounce floor
    const floorMat = track(new THREE.MeshBasicMaterial({ color: floorHex }));
    const floor = new THREE.Mesh(track(new THREE.PlaneGeometry(14, 14)), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.01;
    envScene.add(floor);

    // Bright window light panels matching our East/West/South windows
    const winMat = track(new THREE.MeshBasicMaterial({ color: 0xfff8dc }));
    for (const [x, y, z, ry] of [
      [-6.8, 3.2, 0, Math.PI / 2],
      [6.8, 3.2, 0, -Math.PI / 2],
      [0, 3.2, 6.8, Math.PI],
    ]) {
      const panel = new THREE.Mesh(track(new THREE.PlaneGeometry(4.2, 3.4)), winMat);
      panel.position.set(x, y, z);
      panel.rotation.y = ry;
      envScene.add(panel);
    }

    // Soft sky ceiling strip + warm lantern orbs
    const ceilPanel = new THREE.Mesh(
      track(new THREE.PlaneGeometry(8, 8)),
      track(new THREE.MeshBasicMaterial({ color: skyHex, side: THREE.DoubleSide }))
    );
    ceilPanel.rotation.x = Math.PI / 2;
    ceilPanel.position.y = 6.8;
    envScene.add(ceilPanel);

    const orbGeo = track(new THREE.SphereGeometry(0.6, 10, 8));
    const orbMat = track(new THREE.MeshBasicMaterial({ color: 0xffd580 }));
    for (const ox of [-2.8, 2.8]) {
      const orb = new THREE.Mesh(orbGeo, orbMat);
      orb.position.set(ox, 4.4, 0.5);
      envScene.add(orb);
    }

    const rt = pmrem.fromScene(envScene, 0.04);
    disposables.forEach((d) => d?.dispose?.());
    pmrem.dispose();

    return {
      envMap: rt.texture,
      dispose() {
        rt.dispose();
      },
    };
  } catch (err) {
    console.warn('[envLighting] PMREM fallback to CubeTexture:', err?.message || err);
  }

  // Guaranteed fallback for older mobile WebGL drivers
  const faces = [
    makeFaceCanvas(wallHex, floorHex, true),
    makeFaceCanvas(wallHex, floorHex, true),
    makeFaceCanvas(skyHex, wallHex, false),
    makeFaceCanvas(floorHex, '#7a4d2c', false),
    makeFaceCanvas(wallHex, floorHex, true),
    makeFaceCanvas(wallHex, floorHex, false),
  ];
  const cubeTex = new THREE.CubeTexture(faces);
  cubeTex.colorSpace = THREE.SRGBColorSpace;
  cubeTex.needsUpdate = true;

  return {
    envMap: cubeTex,
    dispose() {
      cubeTex.dispose();
    },
  };
}
