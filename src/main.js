import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';

import './style.css';
import { PRESETS, createSkyDome, createOcean } from './shaders.js';
import { createBicycle } from './bicycle.js';
import { createPelican } from './pelican.js';
import { createCoastalWorld } from './world.js';
import { CoastalAudio } from './audio.js';
import { setupUI } from './ui.js';

// === Renderer & Scene ===
const container = document.getElementById('canvas-wrap');
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  preserveDrawingBuffer: true,
  powerPreference: 'high-performance'
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = PRESETS.sunny.exposure;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const fog = new THREE.FogExp2(PRESETS.sunny.fogColor, PRESETS.sunny.fogDensity);
scene.fog = fog;

// PMREM Environment reflections for chrome, brass, goggles & water
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.65;

const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.12, 950);
camera.position.set(62, 5.2, 16);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.minDistance = 1.6;
controls.maxDistance = 58;
controls.maxPolarAngle = Math.PI * 0.49;

// === Post-processing Pipeline ===
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  PRESETS.sunny.bloomStrength,
  0.48,
  0.86
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

// === Lighting ===
const hemiLight = new THREE.HemisphereLight(PRESETS.sunny.hemiSky, PRESETS.sunny.hemiGround, PRESETS.sunny.hemiIntensity);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(PRESETS.sunny.sunColor, PRESETS.sunny.sunIntensity);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 2;
sunLight.shadow.camera.far = 110;
const sc = 22;
sunLight.shadow.camera.left = -sc;
sunLight.shadow.camera.right = sc;
sunLight.shadow.camera.top = sc;
sunLight.shadow.camera.bottom = -sc;
sunLight.shadow.bias = -0.0005;
sunLight.shadow.normalBias = 0.03;
scene.add(sunLight);
scene.add(sunLight.target);

// === Custom GLSL Sky Dome & Gerstner Ocean ===
const sky = createSkyDome();
scene.add(sky.mesh);
const ocean = createOcean();
scene.add(ocean.mesh);

// === Load Local Art Textures (instant return, auto-uploads on load) ===
const texLoader = new THREE.TextureLoader();
const loadTex = (url) => {
  const t = texLoader.load(url);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

const crestTexture = loadTex('./images/pelican-crest.png');
const posterTexture = loadTex('./images/boardwalk-poster.jpg');

// === Build World, Bicycle & Articulated Pelican ===
const world = createCoastalWorld({ crestTexture, posterTexture });
scene.add(world.root);

const heroGroup = new THREE.Group();
heroGroup.name = 'PelicanBicycleHero';
scene.add(heroGroup);

const bicycle = createBicycle(crestTexture);
const pelican = createPelican();
heroGroup.add(bicycle.root);
heroGroup.add(pelican.root);

// === Procedural Web Audio ===
const audio = new CoastalAudio();

// === Atmosphere Preset Lerping ===
let targetPreset = PRESETS.sunny;
let curBloom = PRESETS.sunny.bloomStrength;
let curLampFactor = PRESETS.sunny.lampFactor;
const tmpCol = new THREE.Color();

function applyPresetImmediate(preset) {
  targetPreset = preset;
  sky.uniforms.uZenith.value.setHex(preset.skyZenith);
  sky.uniforms.uHorizon.value.setHex(preset.skyHorizon);
  sky.uniforms.uNadir.value.setHex(preset.skyNadir);
  sky.uniforms.uSunDir.value.copy(preset.sunDir);
  sky.uniforms.uSunColor.value.setHex(preset.sunColor);
  sky.uniforms.uSunGlow.value = preset.sunGlow;
  sky.uniforms.uCloudTint.value.setHex(preset.cloudTint);
  sky.uniforms.uCloudShadow.value.setHex(preset.cloudShadow);
  sky.uniforms.uCloudDensity.value = preset.cloudDensity;
  sky.uniforms.uStars.value = preset.starVisibility;
  sky.uniforms.uMoon.value = preset.moonVisibility;

  ocean.uniforms.uShallowColor.value.setHex(preset.waterShallow);
  ocean.uniforms.uDeepColor.value.setHex(preset.waterDeep);
  ocean.uniforms.uFoamColor.value.setHex(preset.waterFoam);
  ocean.uniforms.uSunDir.value.copy(preset.sunDir);
  ocean.uniforms.uSunColor.value.setHex(preset.waterSpecColor);
  ocean.uniforms.uSkyHorizon.value.setHex(preset.skyHorizon);
  ocean.uniforms.uSkyZenith.value.setHex(preset.skyZenith);
  ocean.uniforms.uBiolum.value = preset.biolum;

  hemiLight.color.setHex(preset.hemiSky);
  hemiLight.groundColor.setHex(preset.hemiGround);
  hemiLight.intensity = preset.hemiIntensity;
  sunLight.color.setHex(preset.sunColor);
  sunLight.intensity = preset.sunIntensity;
  fog.color.setHex(preset.fogColor);
  fog.density = preset.fogDensity;
  renderer.toneMappingExposure = preset.exposure;
  curBloom = preset.bloomStrength;
  curLampFactor = preset.lampFactor;
  bloomPass.strength = bloomEnabled ? curBloom : 0;
  bicycle.setLampFactor(curLampFactor);
  world.setLampFactor(curLampFactor);
}

function lerpPresets(dt) {
  const k = Math.min(1, dt * 2.8);
  const p = targetPreset;
  sky.uniforms.uZenith.value.lerp(tmpCol.setHex(p.skyZenith), k);
  sky.uniforms.uHorizon.value.lerp(tmpCol.setHex(p.skyHorizon), k);
  sky.uniforms.uNadir.value.lerp(tmpCol.setHex(p.skyNadir), k);
  sky.uniforms.uSunDir.value.lerp(p.sunDir, k).normalize();
  sky.uniforms.uSunColor.value.lerp(tmpCol.setHex(p.sunColor), k);
  sky.uniforms.uSunGlow.value = THREE.MathUtils.lerp(sky.uniforms.uSunGlow.value, p.sunGlow, k);
  sky.uniforms.uCloudTint.value.lerp(tmpCol.setHex(p.cloudTint), k);
  sky.uniforms.uCloudShadow.value.lerp(tmpCol.setHex(p.cloudShadow), k);
  sky.uniforms.uCloudDensity.value = THREE.MathUtils.lerp(sky.uniforms.uCloudDensity.value, p.cloudDensity, k);
  sky.uniforms.uStars.value = THREE.MathUtils.lerp(sky.uniforms.uStars.value, p.starVisibility, k);
  sky.uniforms.uMoon.value = THREE.MathUtils.lerp(sky.uniforms.uMoon.value, p.moonVisibility, k);

  ocean.uniforms.uShallowColor.value.lerp(tmpCol.setHex(p.waterShallow), k);
  ocean.uniforms.uDeepColor.value.lerp(tmpCol.setHex(p.waterDeep), k);
  ocean.uniforms.uFoamColor.value.lerp(tmpCol.setHex(p.waterFoam), k);
  ocean.uniforms.uSunDir.value.copy(sky.uniforms.uSunDir.value);
  ocean.uniforms.uSunColor.value.lerp(tmpCol.setHex(p.waterSpecColor), k);
  ocean.uniforms.uSkyHorizon.value.copy(sky.uniforms.uHorizon.value);
  ocean.uniforms.uSkyZenith.value.copy(sky.uniforms.uZenith.value);
  ocean.uniforms.uBiolum.value = THREE.MathUtils.lerp(ocean.uniforms.uBiolum.value, p.biolum, k);

  hemiLight.color.lerp(tmpCol.setHex(p.hemiSky), k);
  hemiLight.groundColor.lerp(tmpCol.setHex(p.hemiGround), k);
  hemiLight.intensity = THREE.MathUtils.lerp(hemiLight.intensity, p.hemiIntensity, k);
  sunLight.color.lerp(tmpCol.setHex(p.sunColor), k);
  sunLight.intensity = THREE.MathUtils.lerp(sunLight.intensity, p.sunIntensity, k);
  fog.color.lerp(tmpCol.setHex(p.fogColor), k);
  fog.density = THREE.MathUtils.lerp(fog.density, p.fogDensity, k);
  renderer.toneMappingExposure = THREE.MathUtils.lerp(renderer.toneMappingExposure, p.exposure, k);
  curBloom = THREE.MathUtils.lerp(curBloom, p.bloomStrength, k);
  curLampFactor = THREE.MathUtils.lerp(curLampFactor, p.lampFactor, k);
  bloomPass.strength = bloomEnabled ? curBloom : 0;
  bicycle.setLampFactor(curLampFactor);
  world.setLampFactor(curLampFactor);
}

// === Gameplay & Physics State ===
let trackU = 0.005; // Start right in front of the scenic Welcome Arch stretch!
let laneOffset = 0.0;
let laneVel = 0.0;
let speed = 6.5; // m/s
let speedMult = 1.0;
let autoCruise = true;
let jumpY = 0;
let jumpVel = 0;
let airborne = false;
let turboActive = false;
let noHands = false;
let gulpBoostTimer = 0;
let steerAngle = 0;
let camMode = 'orbit';
let bloomEnabled = true;
let fishCount = 0;
let combo = 0;
let comboTimer = 0;
let lastRampU = -1;

const keys = new Set();

function triggerJump(vel = 7.4) {
  if (!airborne) {
    jumpVel = vel;
    airborne = true;
    pelican.triggerBounce(2.6);
    audio.playJump();
    world.emitBurst(heroGroup.position, 0xfff5dc, 10, 2.8);
  }
}

function triggerBell() {
  bicycle.ringBell();
  world.scatterSeagulls();
  audio.playBell();
  ui.updateAudioIcon(audio.enabled);
  ui.showToast('🔔 叮铃铃！海鸥被你惊飞啦~');
}

function triggerGulp() {
  pelican.triggerGulp(1.1);
  gulpBoostTimer = 1.1;
  audio.playSquawk();
  ui.showToast('😮 啊呜！大喉囊已张开抄鱼！');
}

function exportScreenshot() {
  composer.render();
  const url = renderer.domElement.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  a.download = `pelican-bay-3d-${targetPreset.id}.png`;
  a.click();
  ui.showToast('📸 高清截图已保存！');
}

function exportGLB() {
  ui.showToast('📦 正在打包 3D 模型 (.glb)…');
  const exporter = new GLTFExporter();
  // Temporarily hide additive volumetric beam cone for clean GLB geometry
  const { beamCone } = bicycle.getSpeedMultiplierRefs();
  const prevVis = beamCone.visible;
  beamCone.visible = false;
  exporter.parse(
    heroGroup,
    (result) => {
      beamCone.visible = prevVis;
      const blob = new Blob([result], { type: 'model/gltf-binary' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'pelican-bicycle-3d.glb';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      ui.showToast('✅ 已导出 pelican-bicycle-3d.glb！');
    },
    (err) => {
      beamCone.visible = prevVis;
      console.error('GLB export error:', err);
      ui.showToast('导出失败，请查看控制台');
    },
    { binary: true }
  );
}

// === UI Wiring ===
const ui = setupUI({
  onPreset(id) {
    if (PRESETS[id]) {
      targetPreset = PRESETS[id];
      ui.showToast(`已切换氛围：${PRESETS[id].label}`);
    }
  },
  onCamera(mode) {
    camMode = mode;
    controls.enabled = mode === 'orbit';
    if (mode === 'orbit') {
      placeOrbitHeroAngle();
    }
    const labels = {
      orbit: '1 环绕视角',
      chase: '2 动态追尾',
      pov: '3 鹈鹕第一人称',
      closeup: '4 双骨 IK 机械特写',
      aerial: '5 港湾全景航拍'
    };
    ui.showToast(labels[mode] || mode);
  },
  onBell: triggerBell,
  onGulp: triggerGulp,
  onJump: () => triggerJump(7.4),
  onTurbo(on) {
    turboActive = on;
    ui.setTurboActive(on);
    if (on) audio.playFlap();
  },
  onToggleNoHands() {
    noHands = !noHands;
    if (noHands) ui.showToast('🙌 撒把啦！双翼展开兜风！');
    return noHands;
  },
  onToggleAudio() {
    const on = audio.toggle();
    ui.showToast(on ? '🔊 已开启海浪与轻快马林巴配乐' : '🔇 已静音');
    return on;
  },
  onScreenshot: exportScreenshot,
  onExportGLB: exportGLB,
  onHat(hat) {
    pelican.setHat(hat);
    ui.showToast('🎩 配饰已切换！');
  },
  onColor(hex) {
    bicycle.setFrameColor(hex);
    ui.showToast('🎨 单车漆色已焕新！');
  },
  onSpeedMult(v) {
    speedMult = v;
  },
  onBloom(on) {
    bloomEnabled = on;
    bloomPass.strength = on ? curBloom : 0;
  },
  onBgm(on) {
    audio.setBgm(on);
  },
  onResumeCruise() {
    autoCruise = true;
    laneVel = 0;
    ui.setModeTag('自动巡航 · 拖曳环顾');
    ui.showToast('🛣️ 已恢复自动巡航');
  }
});

// Keyboard Shortcuts
window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  const k = e.key.toLowerCase();
  keys.add(k);

  if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
    if (autoCruise) {
      autoCruise = false;
      ui.setModeTag('手动骑行 · WASD 操控');
    }
  }
  if (k === ' ') {
    e.preventDefault();
    triggerJump(7.6);
  } else if (k === 'shift') {
    turboActive = true;
    ui.setTurboActive(true);
  } else if (k === 'b') {
    triggerBell();
  } else if (k === 'g') {
    triggerGulp();
  } else if (k === 'e') {
    noHands = !noHands;
    ui.setNoHandsActive(noHands);
  } else if (k === 'h') {
    ui.toggleHud();
  } else if (k === 'm') {
    const on = audio.toggle();
    ui.updateAudioIcon(on);
  } else if (['1', '2', '3', '4', '5'].includes(k)) {
    const map = { '1': 'orbit', '2': 'chase', '3': 'pov', '4': 'closeup', '5': 'aerial' };
    camMode = map[k];
    controls.enabled = camMode === 'orbit';
    ui.setCamActive(camMode);
    if (camMode === 'orbit') placeOrbitHeroAngle();
  }
});

window.addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  keys.delete(k);
  if (k === 'shift') {
    turboActive = false;
    ui.setTurboActive(false);
  }
});

// Position hero & hero 3/4 orbit camera immediately
const heroBasis = new THREE.Matrix4();
const prevHeroPos = new THREE.Vector3();
const leftPedalWorld = new THREE.Vector3();
const rightPedalWorld = new THREE.Vector3();
const leftGripWorld = new THREE.Vector3();
const rightGripWorld = new THREE.Vector3();
const mouthWorld = new THREE.Vector3();

function updateHeroTransform(rollAngle) {
  const s = world.sampleTrack(trackU, laneOffset);
  heroGroup.position.copy(s.pos);
  heroGroup.position.y += jumpY;

  heroBasis.makeBasis(s.right.clone().negate(), s.up, s.tangent);
  // Wait! Check right-handed basis: +Z is tangent (forward), +Y is up, +X must be up × tangent = -right!
  const xAxis = new THREE.Vector3().crossVectors(s.up, s.tangent).normalize();
  heroBasis.makeBasis(xAxis, s.up, s.tangent);
  heroGroup.quaternion.setFromRotationMatrix(heroBasis);

  // Dynamic bank/roll into steering & curve
  heroGroup.rotateZ(rollAngle);
  if (airborne) {
    heroGroup.rotateX(THREE.MathUtils.clamp(-jumpVel * 0.032, -0.22, 0.24));
  }
  return s;
}

function placeOrbitHeroAngle() {
  const s = world.sampleTrack(trackU, laneOffset);
  const center = s.pos.clone().add(new THREE.Vector3(0, 0.92 + jumpY, 0));
  controls.target.copy(center);
  // Gorgeous 3/4 front-side hero shot looking slightly past the pelican toward lighthouse bay!
  const camOffset = s.tangent.clone().multiplyScalar(3.35)
    .addScaledVector(s.right, 3.2)
    .add(new THREE.Vector3(0, 1.45, 0));
  camera.position.copy(center).add(camOffset);
  controls.update();
}

updateHeroTransform(0);
prevHeroPos.copy(heroGroup.position);
placeOrbitHeroAngle();
applyPresetImmediate(PRESETS.sunny);

// Resize Handler
window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloomPass.setSize(w, h);
});

// === Main Animation Loop ===
const clock = new THREE.Clock();
let elapsed = 0;
let frameCount = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;
  frameCount++;

  // 1) Driving Physics (Auto-Cruise or Manual WASD)
  const wantTurbo = turboActive || keys.has('shift');
  if (autoCruise) {
    const targetSpd = (wantTurbo ? 12.2 : 6.4) * speedMult;
    speed = THREE.MathUtils.lerp(speed, targetSpd, dt * 3.0);
    // Gentle scenic lane weave
    const targetLane = Math.sin(elapsed * 0.35) * 0.9;
    laneVel = (targetLane - laneOffset) * 1.4;
    laneOffset += laneVel * dt;
  } else {
    const accel = (keys.has('w') || keys.has('arrowup')) ? 1 : 0;
    const brake = (keys.has('s') || keys.has('arrowdown')) ? 1 : 0;
    if (accel) speed += (wantTurbo ? 14 : 8.5) * dt;
    else if (brake) speed -= 11.5 * dt;
    else speed = THREE.MathUtils.lerp(speed, 1.2, dt * 0.85);
    const maxSpd = (wantTurbo ? 15.0 : 10.2) * speedMult;
    speed = THREE.MathUtils.clamp(speed, 0, maxSpd);

    const steerIn = (keys.has('a') || keys.has('arrowleft') ? -1 : 0) + (keys.has('d') || keys.has('arrowright') ? 1 : 0);
    laneVel = THREE.MathUtils.lerp(laneVel, steerIn * 3.8, dt * 8.0);
    laneOffset = THREE.MathUtils.clamp(laneOffset + laneVel * dt, -2.6, 2.6);
  }

  const distDelta = speed * dt;
  trackU = (trackU + distDelta / world.trackLength) % 1;

  // Check painted Jump Ramp launch!
  for (let i = 0; i < world.rampUs.length; i++) {
    const ru = world.rampUs[i];
    if (!airborne && Math.abs(trackU - ru) < 0.004 && Math.abs(laneOffset) < 1.25 && speed > 4.2 && lastRampU !== i) {
      lastRampU = i;
      triggerJump(8.8);
    } else if (Math.abs(trackU - ru) > 0.03 && lastRampU === i) {
      lastRampU = -1;
    }
  }

  // Gravity & Wing-Glide physics
  if (airborne || jumpY > 0) {
    const gliding = jumpVel < 0 && (keys.has(' ') || wantTurbo);
    jumpVel -= (gliding ? 7.8 : 18.5) * dt;
    jumpY += jumpVel * dt;
    if (jumpY <= 0) {
      jumpY = 0;
      jumpVel = 0;
      airborne = false;
      pelican.triggerBounce(-2.2);
    }
  }

  // Smooth steering & banking lean
  const targetSteer = THREE.MathUtils.clamp(-laneVel * 0.14, -0.36, 0.36);
  steerAngle = THREE.MathUtils.lerp(steerAngle, targetSteer, dt * 8.0);
  const bankRoll = THREE.MathUtils.clamp(-laneVel * 0.085, -0.24, 0.24);

  // Combo decay
  if (comboTimer > 0) {
    comboTimer -= dt;
    if (comboTimer <= 0) combo = 0;
  }
  if (gulpBoostTimer > 0) gulpBoostTimer -= dt;

  // 2) Update Hero Transform, Bicycle Mechanics & Pelican 2-Bone IK
  const trackSample = updateHeroTransform(bankRoll);
  bicycle.update(dt, distDelta, steerAngle, elapsed);
  heroGroup.updateMatrixWorld(true);

  bicycle.leftPedalAnchor.getWorldPosition(leftPedalWorld);
  bicycle.rightPedalAnchor.getWorldPosition(rightPedalWorld);
  bicycle.leftGripAnchor.getWorldPosition(leftGripWorld);
  bicycle.rightGripAnchor.getWorldPosition(rightGripWorld);

  pelican.update(dt, {
    time: elapsed,
    speed,
    crankAngle: bicycle.getCrankAngle(),
    steerAngle,
    airborne,
    turbo: wantTurbo,
    noHands,
    leftPedalWorld,
    rightPedalWorld,
    leftGripWorld,
    rightGripWorld
  });

  pelican.mouthAnchor.getWorldPosition(mouthWorld);

  // 3) Update Living World & Interactive Fish Mini-Game
  const heroCenter = heroGroup.position.clone().add(new THREE.Vector3(0, 1.0, 0));
  const scoopRadius = gulpBoostTimer > 0 ? 7.2 : 4.2;
  world.update(dt, elapsed, heroCenter, mouthWorld, scoopRadius, (isGolden, catchPos) => {
    const pts = isGolden ? 3 : 1;
    fishCount += pts;
    combo += 1;
    comboTimer = 4.2;
    bicycle.setFishCount(fishCount);
    pelican.triggerGulp(isGolden ? 1.45 : 1.0);
    world.emitBurst(catchPos, isGolden ? 0xffd24a : 0x7ef2ff, isGolden ? 20 : 12, 4.5);
    audio.playFishCatch(combo, isGolden);
    ui.showToast(isGolden ? `✨ 稀有金枪鱼！+${pts}（连击 ×${combo}）` : `🐟 啊呜抓到鲜鱼！（连击 ×${combo}）`, 1800);
  });

  // Turbo feather sparkles
  if (wantTurbo && frameCount % 4 === 0) {
    world.emitBurst(heroCenter.clone().addScaledVector(trackSample.tangent, -0.5), 0xffffff, 2, 2.2);
  }

  // 4) Move Sky Dome, Sun Shadow Frustum & Shaders
  sky.mesh.position.copy(heroGroup.position);
  sky.uniforms.uTime.value = elapsed;
  ocean.uniforms.uTime.value = elapsed;

  sunLight.target.position.copy(heroGroup.position);
  sunLight.position.copy(heroGroup.position).addScaledVector(sky.uniforms.uSunDir.value, 52);

  lerpPresets(dt);

  // 5) Camera Modes
  const heroDelta = heroGroup.position.clone().sub(prevHeroPos);
  if (camMode === 'orbit') {
    camera.position.add(heroDelta);
    controls.target.add(heroDelta);
    controls.update();
    camera.fov = THREE.MathUtils.lerp(camera.fov, 48 + (wantTurbo ? 6 : 0), dt * 4);
    camera.updateProjectionMatrix();
  } else if (camMode === 'chase') {
    const backPos = heroGroup.position.clone()
      .addScaledVector(trackSample.tangent, -5.2)
      .add(new THREE.Vector3(0, 2.35, 0))
      .addScaledVector(trackSample.right, Math.sin(elapsed * 0.4) * 0.45);
    camera.position.lerp(backPos, Math.min(1, dt * 6));
    camera.lookAt(heroCenter.clone().addScaledVector(trackSample.tangent, 4.5));
    camera.fov = THREE.MathUtils.lerp(camera.fov, 52 + (wantTurbo ? 11 : 0), dt * 4);
    camera.updateProjectionMatrix();
  } else if (camMode === 'pov') {
    const eyePos = mouthWorld.clone().add(new THREE.Vector3(0, 0.28, 0)).addScaledVector(trackSample.tangent, -0.22);
    camera.position.copy(eyePos);
    camera.lookAt(eyePos.clone().addScaledVector(trackSample.tangent, 12).add(new THREE.Vector3(0, -1.5, 0)));
    camera.fov = THREE.MathUtils.lerp(camera.fov, 64 + (wantTurbo ? 10 : 0), dt * 5);
    camera.updateProjectionMatrix();
  } else if (camMode === 'closeup') {
    const sidePos = heroGroup.position.clone()
      .addScaledVector(trackSample.right, -2.95)
      .addScaledVector(trackSample.tangent, 0.75)
      .add(new THREE.Vector3(0, 1.02, 0));
    camera.position.lerp(sidePos, Math.min(1, dt * 6));
    camera.lookAt(heroGroup.position.clone().add(new THREE.Vector3(0, 0.78, 0)));
    camera.fov = THREE.MathUtils.lerp(camera.fov, 46, dt * 4);
    camera.updateProjectionMatrix();
  } else if (camMode === 'aerial') {
    const ang = elapsed * 0.08;
    const targetPos = new THREE.Vector3(Math.cos(ang) * 98, 42, Math.sin(ang) * 98);
    camera.position.lerp(targetPos, Math.min(1, dt * 2.5));
    camera.lookAt(0, 4, 0);
    camera.fov = THREE.MathUtils.lerp(camera.fov, 50, dt * 3);
    camera.updateProjectionMatrix();
  }
  prevHeroPos.copy(heroGroup.position);

  // 6) Update Audio & HUD stats
  audio.update(dt, speed, airborne);
  if (frameCount % 6 === 0) {
    ui.updateStats(speed * 3.6, fishCount, combo);
  }

  composer.render();
}

// Expose handy inspection handle for testing
window.__pelicanApp = {
  setPreset(id) {
    if (PRESETS[id]) {
      applyPresetImmediate(PRESETS[id]);
      document.querySelectorAll('#preset-bar button').forEach((b) => b.classList.toggle('active', b.dataset.preset === id));
    }
  },
  setCamera(mode) {
    camMode = mode;
    controls.enabled = mode === 'orbit';
    ui.setCamActive(mode);
    if (mode === 'orbit') placeOrbitHeroAngle();
  },
  ringBell: triggerBell,
  gulp: triggerGulp,
  getState: () => ({ preset: targetPreset.id, camMode, fishCount, speed: +(speed * 3.6).toFixed(1), trackU: +trackU.toFixed(3) })
};

ui.hideLoader();
animate();
