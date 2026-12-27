/* =====================================================================
   Mystery Manor Escape — WebGL2 Warm Sunlit Scene Manager
   Honors ?ipadSafe=1 / lowPowerTier, handles webglcontextlost recovery,
   and runs a reusable sparkle burst pool.
   ===================================================================== */

import * as THREE from 'three';
import { getDeviceProfile, createSafePBRMaterial } from '../utils/device.js';

export function createSceneManager(hostEl, { onContextLost, onContextRestored } = {}) {
  const device = getDeviceProfile();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xfff1d6);
  scene.fog = new THREE.FogExp2(0xfff1d6, 0.022);

  const width = hostEl?.clientWidth || window.innerWidth || 1024;
  const height = hostEl?.clientHeight || window.innerHeight || 768;

  const camera = new THREE.PerspectiveCamera(62, width / Math.max(1, height), 0.1, 80);
  camera.rotation.order = 'YXZ';

  const renderer = new THREE.WebGLRenderer({
    antialias: !device.lowPowerTier,
    powerPreference: 'high-performance',
    alpha: false,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, device.maxPixelRatio));
  renderer.setSize(width, height);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = !device.lowPowerTier;
  if (renderer.shadowMap.enabled) {
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }
  hostEl?.appendChild(renderer.domElement);

  // Warm sunlit lighting rig (non-scary golden-hour coziness!)
  const hemiLight = new THREE.HemisphereLight(0xfff7e6, 0xc4956a, 1.35);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff1cf, 1.45);
  sunLight.position.set(4.5, 6.5, 3.8);
  if (renderer.shadowMap.enabled) {
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(device.shadowMapSize || 512, device.shadowMapSize || 512);
    sunLight.shadow.camera.near = 0.5;
    sunLight.shadow.camera.far = 22;
    const d = 8;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0008;
  }
  scene.add(sunLight);

  const fillLight = new THREE.PointLight(0xffd89b, 1.1, 18, 1.4);
  fillLight.position.set(0, 3.4, 0);
  scene.add(fillLight);

  // Gentle floating golden dust motes
  const moteCount = device.lowPowerTier ? 28 : 56;
  const motePositions = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePositions[i * 3] = (Math.random() - 0.5) * 9.5;
    motePositions[i * 3 + 1] = 0.4 + Math.random() * 3.4;
    motePositions[i * 3 + 2] = (Math.random() - 0.5) * 9.5;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    color: 0xffe99a,
    size: 0.08,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  });
  const dustMotes = new THREE.Points(moteGeo, moteMat);
  scene.add(dustMotes);

  // Reusable Sparkle Burst Pool
  const particles = [];
  const burstGeo = new THREE.OctahedronGeometry(0.065, 0);

  function spawnBurst(origin, colorHex = 0xfde047, count = 16) {
    const ox = origin?.x ?? 0;
    const oy = origin?.y ?? 1.2;
    const oz = origin?.z ?? 0;
    const actualCount = device.lowPowerTier ? Math.max(8, Math.round(count * 0.65)) : count;
    for (let i = 0; i < actualCount; i++) {
      const mat = createSafePBRMaterial(THREE, {
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: 0.9,
        roughness: 0.2,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(burstGeo, mat);
      mesh.position.set(ox, oy, oz);
      const a = Math.random() * Math.PI * 2;
      const spd = 1.2 + Math.random() * 2.4;
      const vy = 1.4 + Math.random() * 2.2;
      scene.add(mesh);
      particles.push({
        mesh,
        mat,
        vx: Math.cos(a) * spd,
        vy,
        vz: Math.sin(a) * spd,
        life: 0.85 + Math.random() * 0.35,
        maxLife: 1.0,
      });
    }
  }

  function applyRoomTheme(palette) {
    if (!palette) return;
    const bg = new THREE.Color(palette.skyBg ?? 0xfff1d6);
    scene.background = bg;
    scene.fog.color.copy(bg);
    hemiLight.color.setHex(palette.ambientHex ?? 0xfff5e4);
  }

  function resize() {
    const w = hostEl?.clientWidth || window.innerWidth || 1024;
    const h = hostEl?.clientHeight || window.innerHeight || 768;
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }

  let contextLost = false;
  renderer.domElement.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    contextLost = true;
    onContextLost?.();
  });
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    contextLost = false;
    renderer.shadowMap.needsUpdate = true;
    resize();
    onContextRestored?.();
  });

  function renderFrame(dt, elapsed) {
    if (contextLost) return;
    const safeDt = Math.min(Math.max(Number(dt) || 0.016, 0.001), 0.05);

    // Float motes softly
    dustMotes.rotation.y = elapsed * 0.03;
    dustMotes.position.y = Math.sin(elapsed * 0.6) * 0.14;

    // Update burst particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= safeDt;
      p.vy -= 4.8 * safeDt;
      p.mesh.position.x += p.vx * safeDt;
      p.mesh.position.y += p.vy * safeDt;
      p.mesh.position.z += p.vz * safeDt;
      p.mesh.rotation.x += safeDt * 4;
      p.mesh.rotation.y += safeDt * 5;
      p.mat.opacity = Math.max(0, p.life / p.maxLife);
      if (p.life <= 0) {
        scene.remove(p.mesh);
        p.mat.dispose();
        particles.splice(i, 1);
      }
    }

    renderer.render(scene, camera);
  }

  return {
    scene,
    camera,
    renderer,
    device,
    spawnBurst,
    applyRoomTheme,
    resize,
    isContextLost: () => contextLost,
    renderFrame,
  };
}
