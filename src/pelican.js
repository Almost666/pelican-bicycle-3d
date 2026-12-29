import * as THREE from 'three';

const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _vD = new THREE.Vector3();
const _qTmp = new THREE.Quaternion();
const _upY = new THREE.Vector3(0, 1, 0);

/**
 * Robust analytical 2-bone IK solver.
 * Returns { mid, end } in local space of caller, never producing NaN.
 */
function solveTwoBoneIK(origin, target, L1, L2, poleDir) {
  _vA.subVectors(target, origin);
  const rawDist = _vA.length();
  const minD = Math.max(0.05, Math.abs(L1 - L2) + 0.02);
  const maxD = L1 + L2 - 0.012;
  const d = THREE.MathUtils.clamp(rawDist, minD, maxD);

  if (rawDist < 1e-5) {
    _vA.set(0, -1, 0);
  } else {
    _vA.divideScalar(rawDist);
  }

  // Orthogonalized pole vector for bend plane
  const proj = poleDir.dot(_vA);
  _vB.copy(poleDir).addScaledVector(_vA, -proj);
  if (_vB.lengthSq() < 1e-5) {
    _vB.set(0, 0, 1);
  } else {
    _vB.normalize();
  }

  const cosA = THREE.MathUtils.clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));

  const mid = origin.clone()
    .addScaledVector(_vA, cosA * L1)
    .addScaledVector(_vB, sinA * L1);
  const end = origin.clone().addScaledVector(_vA, d);
  return { mid, end };
}

function orientLimb(mesh, pStart, pEnd) {
  _vC.subVectors(pEnd, pStart);
  const len = _vC.length();
  mesh.position.copy(pStart).addScaledVector(_vC, 0.5);
  if (len > 1e-4) {
    _vD.copy(_vC).divideScalar(len);
    _qTmp.setFromUnitVectors(_upY, _vD);
    mesh.quaternion.copy(_qTmp);
  }
}

export function createPelican() {
  const root = new THREE.Group();
  root.name = 'PelicanRider';

  // PBR Materials
  const mats = {
    feather: new THREE.MeshStandardMaterial({ color: 0xfbf8ef, roughness: 0.72, metalness: 0.02 }),
    cream: new THREE.MeshStandardMaterial({ color: 0xf0e4c8, roughness: 0.78, metalness: 0.02 }),
    slate: new THREE.MeshStandardMaterial({ color: 0x384654, roughness: 0.68, metalness: 0.05 }),
    bill: new THREE.MeshStandardMaterial({ color: 0xff9b54, roughness: 0.36, metalness: 0.04 }),
    billTip: new THREE.MeshStandardMaterial({ color: 0xd94832, roughness: 0.32, metalness: 0.06 }),
    pouch: new THREE.MeshPhysicalMaterial({
      color: 0xf5a93c,
      roughness: 0.42,
      metalness: 0.02,
      clearcoat: 0.25,
      emissive: 0x6b2f00,
      emissiveIntensity: 0.08
    }),
    foot: new THREE.MeshStandardMaterial({ color: 0xf07a2a, roughness: 0.48, metalness: 0.02 }),
    scarf: new THREE.MeshStandardMaterial({ color: 0xe6413c, roughness: 0.65, metalness: 0.04, side: THREE.DoubleSide }),
    brass: new THREE.MeshStandardMaterial({ color: 0xd9a742, metalness: 0.9, roughness: 0.2 }),
    lens: new THREE.MeshPhysicalMaterial({ color: 0x45c8e0, metalness: 0.3, roughness: 0.08, clearcoat: 1.0, transparent: true, opacity: 0.85 }),
    leather: new THREE.MeshStandardMaterial({ color: 0x5c3620, roughness: 0.7 }),
    eyeWhite: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.12 }),
    eyeIris: new THREE.MeshStandardMaterial({ color: 0xd6962a, roughness: 0.18 }),
    eyePupil: new THREE.MeshStandardMaterial({ color: 0x101318, roughness: 0.05 }),
    straw: new THREE.MeshStandardMaterial({ color: 0xe8c97a, roughness: 0.88 }),
    navy: new THREE.MeshStandardMaterial({ color: 0x1a3556, roughness: 0.62 }),
    sunglass: new THREE.MeshPhysicalMaterial({ color: 0x141820, metalness: 0.65, roughness: 0.08, clearcoat: 1.0 })
  };

  // === Pelvis / Plump Torso ===
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.87, -0.25);
  root.add(torsoGroup);

  const bodyPivot = new THREE.Group();
  bodyPivot.rotation.x = 0.26; // lean forward joyfully
  torsoGroup.add(bodyPivot);

  // Sculpted Lathe avian body
  const lathePts = [
    new THREE.Vector2(0.01, -0.14),
    new THREE.Vector2(0.11, -0.11),
    new THREE.Vector2(0.185, -0.02),
    new THREE.Vector2(0.205, 0.12),
    new THREE.Vector2(0.175, 0.26),
    new THREE.Vector2(0.115, 0.37),
    new THREE.Vector2(0.068, 0.43),
    new THREE.Vector2(0.01, 0.45)
  ];
  const torsoGeo = new THREE.LatheGeometry(lathePts, 24);
  torsoGeo.scale(1.0, 1.02, 1.18);
  const torsoMesh = new THREE.Mesh(torsoGeo, mats.feather);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  bodyPivot.add(torsoMesh);

  // Warm cream belly patch
  const bellyGeo = new THREE.SphereGeometry(0.165, 18, 14);
  bellyGeo.scale(0.88, 1.25, 0.66);
  const belly = new THREE.Mesh(bellyGeo, mats.cream);
  belly.position.set(0, 0.14, 0.13);
  bodyPivot.add(belly);

  // Layered tail feathers fan
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 0.02, -0.22);
  tailGroup.rotation.x = -0.58;
  for (let i = -3; i <= 3; i++) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.014, 0.21), Math.abs(i) >= 2 ? mats.slate : mats.feather);
    f.position.set(i * 0.026, -Math.abs(i) * 0.005, -0.08);
    f.rotation.y = i * 0.14;
    f.castShadow = true;
    tailGroup.add(f);
  }
  bodyPivot.add(tailGroup);

  // === S-Curved Neck ===
  const neckGroup = new THREE.Group();
  neckGroup.position.set(0, 0.38, 0.05);
  bodyPivot.add(neckGroup);

  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.02, -0.01),
    new THREE.Vector3(0, 0.08, -0.045),
    new THREE.Vector3(0, 0.18, -0.01),
    new THREE.Vector3(0, 0.26, 0.045)
  ]);
  const neckGeo = new THREE.TubeGeometry(neckCurve, 16, 0.072, 14, false);
  const neckMesh = new THREE.Mesh(neckGeo, mats.feather);
  neckMesh.castShadow = true;
  neckGroup.add(neckMesh);

  // === Fluttering Red Silk Scarf ===
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.024, 10, 22), mats.scarf);
  collar.position.set(0, 0.03, 0.0);
  collar.rotation.x = Math.PI / 2 - 0.18;
  collar.castShadow = true;
  neckGroup.add(collar);

  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), mats.scarf);
  knot.position.set(-0.04, 0.02, -0.085);
  neckGroup.add(knot);

  // Two 9-segment trailing ribbon strips animated with speed-reactive wave flutter
  const createScarfTail = (offsetX, length) => {
    const segs = 9;
    const width = 0.056;
    const geo = new THREE.PlaneGeometry(width, length, 2, segs);
    geo.translate(0, -length / 2, 0);
    const mesh = new THREE.Mesh(geo, mats.scarf);
    mesh.position.set(offsetX, 0.02, -0.088);
    mesh.rotation.x = Math.PI / 2; // trail backward along -Z
    mesh.castShadow = true;
    neckGroup.add(mesh);
    return { mesh, geo, orig: geo.attributes.position.array.slice(), length, segs };
  };
  const scarfTails = [createScarfTail(-0.025, 0.56), createScarfTail(-0.068, 0.44)];

  // === Expressive Head, Long Bill & Spring-Physics Throat Pouch ===
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.27, 0.045);
  neckGroup.add(headGroup);

  // Cranium
  const craniumGeo = new THREE.SphereGeometry(0.112, 22, 18);
  craniumGeo.scale(0.94, 0.96, 1.15);
  const cranium = new THREE.Mesh(craniumGeo, mats.feather);
  cranium.castShadow = true;
  headGroup.add(cranium);

  // Swept crest feathers on top/back of head
  for (let i = 0; i < 3; i++) {
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.11 - i * 0.018, 6), mats.feather);
    tuft.position.set((i - 1) * 0.018, 0.095 - i * 0.015, -0.085 - i * 0.018);
    tuft.rotation.x = -1.25 - i * 0.14;
    tuft.castShadow = true;
    headGroup.add(tuft);
  }

  // Eyes + blinking eyelids
  const pupils = [];
  const eyelids = [];
  [-1, 1].forEach((side) => {
    const eyePivot = new THREE.Group();
    eyePivot.position.set(side * 0.082, 0.024, 0.056);
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 10), mats.eyeWhite);
    eyePivot.add(sclera);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), mats.eyeIris);
    iris.position.set(side * 0.012, 0, 0.013);
    eyePivot.add(iris);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 8, 8), mats.eyePupil);
    pupil.position.set(side * 0.017, 0.001, 0.018);
    eyePivot.add(pupil);
    pupils.push(pupil);

    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), mats.feather);
    lid.rotation.x = -Math.PI * 0.52;
    eyePivot.add(lid);
    eyelids.push(lid);

    headGroup.add(eyePivot);
  });

  // Long Upper Bill with downward hooked tip (nail)
  const billLen = 0.44;
  const upperBill = new THREE.Group();
  upperBill.position.set(0, -0.002, 0.085);
  headGroup.add(upperBill);

  const upperGeo = new THREE.CylinderGeometry(0.016, 0.056, billLen, 14);
  upperGeo.rotateX(Math.PI / 2);
  upperGeo.scale(1.12, 0.46, 1.0);
  upperGeo.translate(0, 0.01, billLen * 0.5);
  const upperMesh = new THREE.Mesh(upperGeo, mats.bill);
  upperMesh.castShadow = true;
  upperBill.add(upperMesh);

  // Sculpted beak ridge
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.014, billLen * 0.88), mats.cream);
  ridge.position.set(0, 0.028, billLen * 0.46);
  upperBill.add(ridge);

  // Hooked red tip (nail)
  const hook = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.058, 10), mats.billTip);
  hook.rotation.x = Math.PI * 0.82;
  hook.position.set(0, -0.008, billLen + 0.008);
  hook.castShadow = true;
  upperBill.add(hook);

  // Articulated Lower Jaw & Expanding Golden Throat Pouch
  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, -0.022, 0.082);
  headGroup.add(jawPivot);

  const jawGeo = new THREE.CylinderGeometry(0.016, 0.052, billLen * 0.96, 12);
  jawGeo.rotateX(Math.PI / 2);
  jawGeo.scale(1.16, 0.30, 1.0);
  jawGeo.translate(0, 0, billLen * 0.48);
  const jawMesh = new THREE.Mesh(jawGeo, mats.bill);
  jawMesh.castShadow = true;
  jawPivot.add(jawMesh);

  // Iconic giant flexible throat pouch (spring-oscillator animated!)
  const pouchGeo = new THREE.SphereGeometry(0.11, 20, 16);
  pouchGeo.scale(0.66, 0.95, 1.92);
  const pouchMesh = new THREE.Mesh(pouchGeo, mats.pouch);
  pouchMesh.position.set(0, -0.075, billLen * 0.42);
  pouchMesh.castShadow = true;
  jawPivot.add(pouchMesh);

  // Mouth anchor used for flying caught fish straight into pelican's open beak!
  const mouthAnchor = new THREE.Object3D();
  mouthAnchor.position.set(0, -0.015, billLen * 0.65);
  jawPivot.add(mouthAnchor);

  // === 4 Swappable Hats / Eyewear Accessories ===
  const hats = {};

  // 1) Brass Aviator Goggles (default)
  const goggles = new THREE.Group();
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.108, 0.013, 8, 24), mats.leather);
  strap.rotation.x = Math.PI / 2;
  strap.scale.set(0.98, 1.15, 1);
  strap.position.set(0, 0.036, -0.002);
  goggles.add(strap);
  [-0.044, 0.044].forEach((ox) => {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.008, 10, 20), mats.brass);
    rim.position.set(ox, 0.048, 0.098);
    rim.rotation.y = ox > 0 ? 0.25 : -0.25;
    goggles.add(rim);
    const gl = new THREE.Mesh(new THREE.CircleGeometry(0.03, 18), mats.lens);
    gl.position.set(ox * 1.01, 0.048, 0.102);
    gl.rotation.y = ox > 0 ? 0.25 : -0.25;
    goggles.add(gl);
  });
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.012, 0.01), mats.brass);
  bridge.position.set(0, 0.052, 0.106);
  goggles.add(bridge);
  headGroup.add(goggles);
  hats.goggles = goggles;

  // 2) Coastal Straw Sunhat
  const straw = new THREE.Group();
  straw.position.set(0, 0.09, -0.015);
  straw.rotation.x = -0.14;
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.22, 0.016, 26), mats.straw);
  brim.castShadow = true;
  straw.add(brim);
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.108, 0.088, 20), mats.straw);
  crown.position.y = 0.046;
  crown.castShadow = true;
  straw.add(crown);
  const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.107, 0.11, 0.022, 20), mats.navy);
  ribbon.position.y = 0.022;
  straw.add(ribbon);
  straw.visible = false;
  headGroup.add(straw);
  hats.straw = straw;

  // 3) Harbor Captain Cap
  const captain = new THREE.Group();
  captain.position.set(0, 0.09, -0.01);
  captain.rotation.x = -0.12;
  const capBand = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.098, 0.042, 20), mats.navy);
  captain.add(capBand);
  const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.122, 0.096, 0.048, 20), mats.feather);
  capTop.position.y = 0.042;
  capTop.castShadow = true;
  captain.add(capTop);
  const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.095, 0.012, 16, 1, false, -Math.PI / 2, Math.PI), mats.sunglass);
  visor.position.set(0, -0.015, 0.068);
  visor.rotation.x = 0.22;
  captain.add(visor);
  const badge = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), mats.brass);
  badge.scale.set(1, 1.2, 0.4);
  badge.position.set(0, 0.036, 0.108);
  captain.add(badge);
  captain.visible = false;
  headGroup.add(captain);
  hats.captain = captain;

  // 4) Retro Sunglasses
  const sunglasses = new THREE.Group();
  sunglasses.position.set(0, 0.028, 0.088);
  [-0.048, 0.048].forEach((ox) => {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.042, 0.012), mats.sunglass);
    l.position.set(ox, 0, 0.016);
    l.rotation.y = ox > 0 ? 0.34 : -0.34;
    sunglasses.add(l);
  });
  const sgBridge = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.01, 0.01), mats.sunglass);
  sgBridge.position.set(0, 0.008, 0.025);
  sunglasses.add(sgBridge);
  sunglasses.visible = false;
  headGroup.add(sunglasses);
  hats.sunglasses = sunglasses;

  // === 2-Bone Analytical IK Legs ===
  const L1_LEG = 0.36;
  const L2_LEG = 0.36;
  const hipL = new THREE.Vector3(0.115, 0.80, -0.20);
  const hipR = new THREE.Vector3(-0.115, 0.80, -0.20);

  const buildLegRig = () => {
    const thighGeo = new THREE.CylinderGeometry(0.048, 0.072, L1_LEG, 12);
    const thigh = new THREE.Mesh(thighGeo, mats.feather);
    thigh.castShadow = true;
    root.add(thigh);

    const kneeJoint = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), mats.foot);
    root.add(kneeJoint);

    const shinGeo = new THREE.CylinderGeometry(0.022, 0.028, L2_LEG, 10);
    const shin = new THREE.Mesh(shinGeo, mats.foot);
    shin.castShadow = true;
    root.add(shin);

    // Flat 3-toed webbed pelican foot resting flush on pedal top
    const foot = new THREE.Group();
    const web = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.074, 0.018, 3), mats.foot);
    web.scale.set(1.05, 1.0, 1.48);
    web.position.set(0, 0.008, 0.035);
    web.rotation.y = Math.PI;
    web.castShadow = true;
    foot.add(web);
    [-0.042, 0, 0.042].forEach((ox) => {
      const toe = new THREE.Mesh(new THREE.CapsuleGeometry(0.013, 0.088, 6, 8), mats.foot);
      toe.rotation.x = Math.PI / 2;
      toe.rotation.z = ox * 3.8;
      toe.position.set(ox, 0.009, 0.044);
      foot.add(toe);
    });
    const ankle = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), mats.foot);
    ankle.position.set(0, 0.014, 0);
    foot.add(ankle);
    root.add(foot);
    return { thigh, kneeJoint, shin, foot };
  };
  const legL = buildLegRig();
  const legR = buildLegRig();

  // === Dual-Mode Articulated Wings (Ride IK + Flap/Glide/No-Hands) ===
  const L1_WING = 0.28;
  const L2_WING = 0.26;
  const shoulderL = new THREE.Vector3(0.165, 1.18, -0.055);
  const shoulderR = new THREE.Vector3(-0.165, 1.18, -0.055);

  const buildWingRig = (sideSign) => {
    const upperGeo = new THREE.SphereGeometry(0.072, 12, 10);
    upperGeo.scale(0.62, L1_WING / 0.144, 0.92);
    const upper = new THREE.Mesh(upperGeo, mats.feather);
    upper.castShadow = true;
    root.add(upper);

    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), mats.feather);
    root.add(elbow);

    const foreGroup = new THREE.Group();
    const foreGeo = new THREE.SphereGeometry(0.056, 12, 10);
    foreGeo.scale(0.42, L2_WING / 0.112, 0.96);
    const foreMesh = new THREE.Mesh(foreGeo, mats.feather);
    foreMesh.castShadow = true;
    foreGroup.add(foreMesh);

    // Sculpted layered flight feathers tucked cleanly along the outer wing trailing edge
    for (let i = 0; i < 5; i++) {
      const len = 0.13 + i * 0.014;
      const fGeo = new THREE.SphereGeometry(0.024, 8, 6);
      fGeo.scale(0.32, len / 0.048, 0.72);
      const f = new THREE.Mesh(fGeo, i >= 2 ? mats.slate : mats.feather);
      f.position.set(sideSign * 0.018, -0.02 + i * 0.018, -0.024 - i * 0.004);
      f.rotation.x = 0.22;
      f.castShadow = true;
      foreGroup.add(f);
    }
    root.add(foreGroup);
    return { upper, elbow, foreGroup };
  };
  const wingL = buildWingRig(1);
  const wingR = buildWingRig(-1);

  // Secondary Physics State
  let pouchPos = 0;
  let pouchVel = 0;
  let jawTarget = 0;
  let jawCur = 0;
  let gulpTimer = 0;
  let blinkTimer = 2.6;
  let flapBlend = 0;

  const targetL = new THREE.Vector3();
  const targetR = new THREE.Vector3();
  const gripTargetL = new THREE.Vector3();
  const gripTargetR = new THREE.Vector3();
  const flapTargetL = new THREE.Vector3();
  const flapTargetR = new THREE.Vector3();
  const poleL = new THREE.Vector3(0.06, 0.06, 1.0);
  const poleR = new THREE.Vector3(-0.06, 0.06, 1.0);
  const wingPoleL = new THREE.Vector3(0.95, 0.18, -0.45);
  const wingPoleR = new THREE.Vector3(-0.95, 0.18, -0.45);

  return {
    root,
    mouthAnchor,
    setHat(type) {
      Object.entries(hats).forEach(([k, g]) => {
        g.visible = k === type;
      });
    },
    triggerGulp(strength = 1.0) {
      gulpTimer = 0.65;
      pouchVel += 2.8 * strength;
      jawTarget = 0.56;
    },
    triggerBounce(vel = 1.6) {
      pouchVel += vel;
    },
    update(dt, {
      time,
      speed,
      crankAngle,
      steerAngle,
      airborne,
      turbo,
      noHands,
      leftPedalWorld,
      rightPedalWorld,
      leftGripWorld,
      rightGripWorld
    }) {
      // Convert world anchors into pelican local space
      root.updateMatrixWorld(true);
      const invMat = _qTmp; // just use root.worldToLocal
      targetL.copy(leftPedalWorld);
      root.worldToLocal(targetL);
      targetR.copy(rightPedalWorld);
      root.worldToLocal(targetR);

      gripTargetL.copy(leftGripWorld);
      root.worldToLocal(gripTargetL);
      gripTargetR.copy(rightGripWorld);
      root.worldToLocal(gripTargetR);

      // Subtle cadence torso & head bob
      const bob = Math.sin(crankAngle * 2) * 0.016;
      const sway = Math.sin(crankAngle) * 0.032;
      torsoGroup.position.y = 0.87 + bob;
      bodyPivot.rotation.z = sway - steerAngle * 0.18;
      tailGroup.rotation.z = Math.sin(time * 7) * 0.08;

      // Neck & head expressive turn tracking
      neckGroup.rotation.x = Math.sin(crankAngle * 2 - 0.5) * 0.04 + (turbo ? 0.16 : 0);
      neckGroup.rotation.y = steerAngle * 0.5;
      headGroup.rotation.y = steerAngle * 0.65 + Math.sin(time * 1.4) * 0.08;
      headGroup.rotation.z = -steerAngle * 0.25;

      // Pupil micro-darting
      pupils.forEach((p, idx) => {
        const s = idx === 0 ? -1 : 1;
        p.position.x = s * 0.017 + steerAngle * 0.004;
      });

      // Blinking eyelids
      blinkTimer -= dt;
      let lidScale = 0;
      if (blinkTimer < 0.12 && blinkTimer > 0) {
        lidScale = Math.sin((blinkTimer / 0.12) * Math.PI);
      } else if (blinkTimer <= 0) {
        blinkTimer = 2.4 + Math.random() * 2.8;
      }
      eyelids.forEach((lid) => {
        lid.rotation.x = -Math.PI * 0.52 + lidScale * 1.15;
      });

      // Gulp & spring-damper throat pouch oscillator!
      if (gulpTimer > 0) {
        gulpTimer = Math.max(0, gulpTimer - dt);
        jawTarget = gulpTimer > 0.25 ? 0.55 : 0.08;
      } else {
        jawTarget = turbo ? 0.16 : 0.02 + Math.max(0, Math.sin(crankAngle * 2)) * 0.025;
      }
      jawCur = THREE.MathUtils.lerp(jawCur, jawTarget, Math.min(1, dt * 11));
      jawPivot.rotation.x = jawCur;

      const pouchDrive = Math.sin(crankAngle * 2) * 0.12 + (airborne ? -0.18 : 0);
      const springK = 140;
      const damping = 8.5;
      const acc = (pouchDrive - pouchPos) * springK - pouchVel * damping;
      pouchVel += acc * dt;
      pouchPos += pouchVel * dt;
      const swell = THREE.MathUtils.clamp(1.0 + pouchPos * 0.45 + (gulpTimer > 0 ? 0.42 : 0), 0.78, 1.85);
      pouchMesh.scale.set(0.66 * (0.9 + swell * 0.18), 0.95 * swell, 1.92);
      pouchMesh.position.y = -0.075 - (swell - 1.0) * 0.048;

      // Fluttering red silk scarf ribbon physics
      const windFactor = THREE.MathUtils.clamp(speed / 9.0, 0.25, 1.9);
      scarfTails.forEach((st, ti) => {
        const arr = st.geo.attributes.position.array;
        const orig = st.orig;
        for (let i = 0; i < arr.length; i += 3) {
          const yOrig = orig[i + 1]; // 0..-length
          const t = Math.abs(yOrig) / st.length;
          const wave = Math.sin(time * (10 + windFactor * 7) - t * 6.5 + ti * 1.4) * (0.045 * t * windFactor);
          const lift = Math.sin(time * 5 + ti) * 0.02 * t - 0.04 * t * (1 - Math.min(windFactor, 1));
          arr[i] = orig[i] + wave;
          arr[i + 1] = yOrig;
          arr[i + 2] = orig[i + 2] + lift - t * t * 0.03;
        }
        st.geo.attributes.position.needsUpdate = true;
        st.geo.computeVertexNormals();
      });

      // Solve 2-Bone IK Legs to pedals
      const ikL = solveTwoBoneIK(hipL, targetL, L1_LEG, L2_LEG, poleL);
      orientLimb(legL.thigh, hipL, ikL.mid);
      legL.kneeJoint.position.copy(ikL.mid);
      orientLimb(legL.shin, ikL.mid, ikL.end);
      legL.foot.position.copy(ikL.end);
      legL.foot.rotation.x = Math.sin(crankAngle) * 0.16;

      const ikR = solveTwoBoneIK(hipR, targetR, L1_LEG, L2_LEG, poleR);
      orientLimb(legR.thigh, hipR, ikR.mid);
      legR.kneeJoint.position.copy(ikR.mid);
      orientLimb(legR.shin, ikR.mid, ikR.end);
      legR.foot.position.copy(ikR.end);
      legR.foot.rotation.x = -Math.sin(crankAngle) * 0.16;

      // Dual-mode wings: handlebar IK vs soaring flap/glide/no-hands!
      const wantFlap = airborne || turbo || noHands;
      flapBlend = THREE.MathUtils.lerp(flapBlend, wantFlap ? 1.0 : 0.0, Math.min(1, dt * 7.5));

      const flapRate = turbo ? 16 : (airborne ? 7.5 : 4.2);
      const flapAmp = turbo ? 0.34 : (airborne ? 0.22 : 0.18);
      const flapY = Math.sin(time * flapRate) * flapAmp + (noHands ? 0.18 : 0.06);

      flapTargetL.set(0.62, 1.24 + flapY, -0.06);
      flapTargetR.set(-0.62, 1.24 + flapY, -0.06);

      const finalWingL = gripTargetL.lerp(flapTargetL, flapBlend);
      const finalWingR = gripTargetR.lerp(flapTargetR, flapBlend);

      const wIkL = solveTwoBoneIK(shoulderL, finalWingL, L1_WING, L2_WING, wingPoleL);
      orientLimb(wingL.upper, shoulderL, wIkL.mid);
      wingL.elbow.position.copy(wIkL.mid);
      orientLimb(wingL.foreGroup, wIkL.mid, wIkL.end);

      const wIkR = solveTwoBoneIK(shoulderR, finalWingR, L1_WING, L2_WING, wingPoleR);
      orientLimb(wingR.upper, shoulderR, wIkR.mid);
      wingR.elbow.position.copy(wIkR.mid);
      orientLimb(wingR.foreGroup, wIkR.mid, wIkR.end);
    }
  };
}
