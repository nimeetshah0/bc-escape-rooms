/* =====================================================================
   Mystery Manor Escape — Hyperrealistic Sunlit WebGL2 Scene Manager
   - Spatially matched studio IBL reflections (PMREM + CubeTexture fallback)
   - Real-time shadows on ALL devices (1024 PCF on old iPad, 2048 PCFSoft on desktop)
   - Smart dirty-flag shadow caching on lowPowerTier (0ms shadow cost when idle!)
   - Warm organic lantern flicker, drifting golden dust motes & sparkle bursts
   ===================================================================== */

import * as THREE from 'three';
import { getDeviceProfile, createSafePBRMaterial } from '../utils/device.js';
import { createSunlitEnvironment } from './envLighting.js';

export function createSceneManager(hostEl, { onContextLost, onContextRestored } = {}) {
  const device = getDeviceProfile();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xfff1d6);
  scene.fog = new THREE.FogExp2(0xfff1d6, 0.016);

  const width = hostEl?.clientWidth || window.innerWidth || 1024;
  const height = hostEl?.clientHeight || window.innerHeight || 768;

  const camera = new THREE.PerspectiveCamera(62, width / Math.max(1, height), 0.05, 80);
  camera.rotation.order = 'YXZ';
  scene.add(camera);

  const renderer = new THREE.WebGLRenderer({
    antialias: !device.lowPowerTier,
    powerPreference: 'high-performance',
    alpha: false,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, device.maxPixelRatio));
  renderer.setSize(width, height);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;

  // Enable real-time shadows on ALL devices (with dirty-flag caching on old iPads!)
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = device.lowPowerTier ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  if (device.lowPowerTier) {
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
  }
  hostEl?.appendChild(renderer.domElement);

  // Blue Prince warm-sun vs. cool Prussian-blue shadow contrast!
  const hemiLight = new THREE.HemisphereLight(0xfff3d8, 0x2c426b, 0.92);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xffe8b0, 2.35);
  sunLight.position.set(-5.6, 6.6, 2.8);
  sunLight.castShadow = true;
  const shadowSize = device.lowPowerTier ? 1024 : 2048;
  sunLight.shadow.mapSize.set(shadowSize, shadowSize);
  sunLight.shadow.camera.near = 0.5;
  sunLight.shadow.camera.far = 20;
  const d = 6.8;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.0004;
  sunLight.shadow.normalBias = 0.035;
  scene.add(sunLight);

  // Cool slate-blue opposite bounce to deepen painterly shadow separation
  const bounceLight = new THREE.DirectionalLight(0x8fa8d4, 0.38);
  bounceLight.position.set(5.2, 3.2, -3.5);
  scene.add(bounceLight);

  // Warm organic lantern point light (gentle flame flicker in renderFrame)
  const fillLight = new THREE.PointLight(0xffd08a, 1.45, 16, 1.4);
  fillLight.position.set(0, 3.35, 0.2);
  scene.add(fillLight);

  // Drifting golden sunlit dust motes
  const moteCount = device.lowPowerTier ? 38 : 74;
  const motePositions = new Float32Array(moteCount * 3);
  const moteSpeeds = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    motePositions[i * 3] = (Math.random() - 0.5) * 9.6;
    motePositions[i * 3 + 1] = 0.35 + Math.random() * 3.5;
    motePositions[i * 3 + 2] = (Math.random() - 0.5) * 9.6;
    moteSpeeds[i] = 0.04 + Math.random() * 0.08;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    color: 0xffe99a,
    size: device.lowPowerTier ? 0.065 : 0.075,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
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

  let envHandle = null;

  function requestShadowUpdate() {
    renderer.shadowMap.needsUpdate = true;
  }

  function applyRoomTheme(palette) {
    if (!palette) return;
    const bg = new THREE.Color(palette.skyBg ?? 0xfff1d6);
    scene.background = bg;
    scene.fog.color.copy(bg);
    hemiLight.color.setHex(palette.ambientHex ?? 0xfff5e4);

    if (envHandle) {
      envHandle.dispose();
      envHandle = null;
    }
    envHandle = createSunlitEnvironment(THREE, renderer, palette);
    scene.environment = envHandle.envMap;
    if ('environmentIntensity' in scene) {
      scene.environmentIntensity = device.lowPowerTier ? 0.8 : 0.95;
    }
    requestShadowUpdate();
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
    requestShadowUpdate();
    resize();
    onContextRestored?.();
  });

  function renderFrame(dt, elapsed) {
    if (contextLost) return;
    const safeDt = Math.min(Math.max(Number(dt) || 0.016, 0.001), 0.05);

    // Subtle organic lantern glow pulse
    fillLight.intensity = 1.45 * (1.0 + Math.sin(elapsed * 5.2) * 0.045 + Math.sin(elapsed * 8.7) * 0.025);

    // Gently float sunlit dust motes upward & sway
    const attr = moteGeo.getAttribute('position');
    for (let i = 0; i < moteCount; i++) {
      let y = attr.getY(i) + moteSpeeds[i] * safeDt;
      if (y > 4.0) y = 0.3;
      attr.setY(i, y);
    }
    attr.needsUpdate = true;
    dustMotes.rotation.y = elapsed * 0.022;
    moteMat.opacity = 0.62 + Math.sin(elapsed * 1.4) * 0.1;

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
    requestShadowUpdate,
    resize,
    isContextLost: () => contextLost,
    renderFrame,
  };
}
