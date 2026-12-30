/* =====================================================================
   Mystery Manor Escape — Comic Book Cel-Shaded WebGL2 Scene Manager
   - Spatially matched studio IBL reflections (PMREM + CubeTexture fallback)
   - Real-time shadows on ALL devices (1024 PCF on old iPad, 2048 PCFSoft on desktop)
   - Smart dirty-flag shadow caching on lowPowerTier (0ms shadow cost when idle!)
   - Clean graphic-novel lighting (no floating untextured square dust sprites)
   ===================================================================== */

import * as THREE from 'three';
import { getDeviceProfile } from '../utils/device.js';
import { createSunlitEnvironment } from './envLighting.js';
import { createToonGradientMap } from './pbrTextures.js';

export function createSceneManager(hostEl, { onContextLost, onContextRestored } = {}) {
  const device = getDeviceProfile();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xfff1d6);
  scene.fog = new THREE.FogExp2(0xfff1d6, 0.012);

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
  renderer.toneMappingExposure = 1.02;

  // Enable real-time shadows on ALL devices (with dirty-flag caching on old iPads!)
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = device.lowPowerTier ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  if (device.lowPowerTier) {
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
  }
  hostEl?.appendChild(renderer.domElement);

  // Graphic-novel warm-sun vs. cool Prussian-blue shadow contrast!
  const hemiLight = new THREE.HemisphereLight(0xfff7e6, 0x2c426b, 0.96);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xffe8b0, 2.25);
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

  // Cool slate-blue opposite bounce for clean cel-shaded step separation
  const bounceLight = new THREE.DirectionalLight(0x8fa8d4, 0.42);
  bounceLight.position.set(5.2, 3.2, -3.5);
  scene.add(bounceLight);

  // Warm organic lantern point light (gentle flame flicker in renderFrame)
  const fillLight = new THREE.PointLight(0xffd08a, 1.35, 16, 1.4);
  fillLight.position.set(0, 3.35, 0.2);
  scene.add(fillLight);

  // Reusable Comic Sparkle Burst & Tumbling Confetti Pools
  const burstToonGrad = createToonGradientMap(THREE);
  const particles = [];
  const burstGeo = new THREE.OctahedronGeometry(0.075, 0);
  const confetti = [];
  const confettiGeo = new THREE.PlaneGeometry(0.11, 0.068);
  const CONFETTI_COLORS = [0xfacc15, 0x38bdf8, 0x10b981, 0xec4899, 0xf97316];

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
  let shakeIntensity = 0;
  let shakeDuration = 0;
  let shakeRemaining = 0;

  function triggerShake(intensity = 0.06, duration = 0.24) {
    if (prefersReducedMotion) return;
    shakeIntensity = Math.max(0, Number(intensity) || 0.06);
    shakeDuration = Math.max(0.05, Number(duration) || 0.24);
    shakeRemaining = shakeDuration;
  }

  function spawnConfetti(origin, count = 26) {
    const ox = origin?.x ?? 0;
    const oy = origin?.y ?? 1.4;
    const oz = origin?.z ?? 0;
    const actualCount = device.lowPowerTier ? Math.max(10, Math.round(count * 0.55)) : count;
    for (let i = 0; i < actualCount; i++) {
      const hex = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
      const mat = new THREE.MeshBasicMaterial({
        color: hex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(confettiGeo, mat);
      mesh.position.set(ox, oy, oz);
      const a = Math.random() * Math.PI * 2;
      const spd = 1.0 + Math.random() * 2.6;
      const vy = 2.0 + Math.random() * 2.8;
      scene.add(mesh);
      confetti.push({
        mesh,
        mat,
        vx: Math.cos(a) * spd,
        vy,
        vz: Math.sin(a) * spd,
        rx: (Math.random() - 0.5) * 10,
        ry: (Math.random() - 0.5) * 10,
        rz: (Math.random() - 0.5) * 10,
        flutterPhase: Math.random() * Math.PI * 2,
        life: 1.45 + Math.random() * 0.65,
        maxLife: 1.8,
      });
    }
  }

  function spawnBurst(origin, colorHex = 0xfde047, count = 16) {
    const ox = origin?.x ?? 0;
    const oy = origin?.y ?? 1.2;
    const oz = origin?.z ?? 0;
    const actualCount = device.lowPowerTier ? Math.max(8, Math.round(count * 0.65)) : count;
    for (let i = 0; i < actualCount; i++) {
      const mat = new THREE.MeshToonMaterial({
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: 0.65,
        gradientMap: burstToonGrad,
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
    fillLight.intensity = 1.35 * (1.0 + Math.sin(elapsed * 5.2) * 0.04 + Math.sin(elapsed * 8.7) * 0.02);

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

    // Update tumbling comic confetti
    for (let i = confetti.length - 1; i >= 0; i--) {
      const c = confetti[i];
      c.life -= safeDt;
      c.vy -= 3.2 * safeDt;
      c.vx *= Math.max(0, 1 - safeDt * 0.8);
      c.vz *= Math.max(0, 1 - safeDt * 0.8);
      c.mesh.position.x += (c.vx + Math.sin(elapsed * 5 + c.flutterPhase) * 0.35) * safeDt;
      c.mesh.position.y += c.vy * safeDt;
      c.mesh.position.z += c.vz * safeDt;
      c.mesh.rotation.x += c.rx * safeDt;
      c.mesh.rotation.y += c.ry * safeDt;
      c.mesh.rotation.z += c.rz * safeDt;
      c.mat.opacity = Math.max(0, Math.min(1, c.life / 0.55));
      if (c.life <= 0) {
        scene.remove(c.mesh);
        c.mat.dispose();
        confetti.splice(i, 1);
      }
    }

    // Apply smooth damped camera micro-shake without drifting player position
    let sx = 0;
    let sy = 0;
    if (shakeRemaining > 0) {
      shakeRemaining = Math.max(0, shakeRemaining - safeDt);
      const decay = shakeRemaining / Math.max(0.001, shakeDuration);
      const amp = shakeIntensity * decay;
      sx = (Math.random() - 0.5) * 2 * amp;
      sy = (Math.random() - 0.5) * 2 * amp;
      camera.position.x += sx;
      camera.position.y += sy;
    }

    renderer.render(scene, camera);

    if (sx !== 0 || sy !== 0) {
      camera.position.x -= sx;
      camera.position.y -= sy;
    }
  }

  function spawnHearts(origin, count = 10) {
    const ox = origin?.x ?? 0;
    const oy = (origin?.y ?? 0) + 0.95;
    const oz = origin?.z ?? 0;
    const palette = [0xf43f5e, 0xfb7185, 0xf472b6, 0xfde047];
    const actualCount = device.lowPowerTier ? Math.max(6, Math.round(count * 0.7)) : count;
    for (let i = 0; i < actualCount; i++) {
      const colorHex = palette[i % palette.length];
      const mat = new THREE.MeshToonMaterial({
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: 0.75,
        gradientMap: burstToonGrad,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(burstGeo, mat);
      mesh.position.set(ox + (Math.random() - 0.5) * 0.45, oy, oz + (Math.random() - 0.5) * 0.45);
      const a = Math.random() * Math.PI * 2;
      const spd = 0.25 + Math.random() * 0.55;
      const vy = 0.9 + Math.random() * 0.8;
      scene.add(mesh);
      particles.push({
        mesh,
        mat,
        vx: Math.cos(a) * spd,
        vy,
        vz: Math.sin(a) * spd,
        life: 0.95 + Math.random() * 0.35,
        maxLife: 1.15,
      });
    }
  }

  return {
    scene,
    camera,
    renderer,
    device,
    spawnBurst,
    spawnConfetti,
    spawnHearts,
    triggerShake,
    applyRoomTheme,
    requestShadowUpdate,
    resize,
    isContextLost: () => contextLost,
    renderFrame,
  };
}
