import * as THREE from 'three';

function createWickerTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#b98249';
  ctx.fillRect(0, 0, 256, 256);

  const cellW = 32;
  const cellH = 16;
  for (let y = 0; y < 256; y += cellH) {
    const row = Math.floor(y / cellH);
    for (let x = 0; x < 256; x += cellW) {
      const col = Math.floor(x / cellW);
      const over = (row + col) % 2 === 0;
      const g = ctx.createLinearGradient(x, y, x, y + cellH);
      if (over) {
        g.addColorStop(0, '#dba66a');
        g.addColorStop(0.5, '#c28b50');
        g.addColorStop(1, '#8c5d2e');
      } else {
        g.addColorStop(0, '#9e6c3a');
        g.addColorStop(0.5, '#b68046');
        g.addColorStop(1, '#7a4f25');
      }
      ctx.fillStyle = g;
      ctx.fillRect(x + 1, y + 1, cellW - 2, cellH - 2);
      ctx.strokeStyle = 'rgba(70, 42, 18, 0.48)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(x + 1, y + 1, cellW - 2, cellH - 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.5, 1.4);
  return tex;
}

function createSurfboardTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f6eedb';
  ctx.fillRect(0, 0, 256, 512);
  ctx.fillStyle = '#2ec4b6';
  ctx.fillRect(88, 0, 80, 512);
  ctx.fillStyle = '#ff6b57';
  ctx.fillRect(114, 0, 28, 512);
  ctx.fillStyle = '#f4b942';
  ctx.fillRect(0, 120, 256, 26);
  ctx.fillRect(0, 360, 256, 20);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildTube(points, radius, mat, tubularSegs = 24, radialSegs = 12) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, tubularSegs, radius, radialSegs, false), mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function buildLineTube(p1, p2, radius, mat, radialSegs = 12) {
  return buildTube([p1, p2], radius, mat, 4, radialSegs);
}

function buildWheel(R, mats) {
  const wheel = new THREE.Group();

  // Tire (outer tread in YZ plane -> rotateY(Math.PI/2) because Torus sits in XY)
  const tire = new THREE.Mesh(new THREE.TorusGeometry(R - 0.032, 0.036, 16, 44), mats.tire);
  tire.rotation.y = Math.PI / 2;
  tire.castShadow = true;
  tire.receiveShadow = true;
  wheel.add(tire);

  // Whitewall stripes on both sides
  [-0.025, 0.025].forEach((ox) => {
    const wall = new THREE.Mesh(new THREE.TorusGeometry(R - 0.048, 0.013, 10, 40), mats.whitewall);
    wall.rotation.y = Math.PI / 2;
    wall.position.x = ox;
    wheel.add(wall);
  });

  // Chrome rim
  const rim = new THREE.Mesh(new THREE.TorusGeometry(R - 0.064, 0.016, 12, 40), mats.chrome);
  rim.rotation.y = Math.PI / 2;
  rim.castShadow = true;
  wheel.add(rim);

  // Hub
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.095, 16), mats.chrome);
  hub.rotation.z = Math.PI / 2;
  hub.castShadow = true;
  wheel.add(hub);

  // Flanges
  [-0.034, 0.034].forEach((ox) => {
    const fl = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.008, 16), mats.chrome);
    fl.rotation.z = Math.PI / 2;
    fl.position.x = ox;
    wheel.add(fl);
  });

  // 16 crossed metallic spokes
  const numSpokes = 16;
  const spokeLen = R - 0.066;
  const spokeGeo = new THREE.CylinderGeometry(0.0022, 0.0022, spokeLen, 6);
  for (let i = 0; i < numSpokes; i++) {
    const angle = (i / numSpokes) * Math.PI * 2;
    const side = i % 2 === 0 ? 1 : -1;
    const cross = i % 4 < 2 ? 0.14 : -0.14;
    const pHub = new THREE.Vector3(side * 0.032, Math.cos(angle) * 0.028, Math.sin(angle) * 0.028);
    const pRim = new THREE.Vector3(0, Math.cos(angle + cross) * (R - 0.066), Math.sin(angle + cross) * (R - 0.066));
    const mid = pHub.clone().add(pRim).multiplyScalar(0.5);
    const dir = pRim.clone().sub(pHub);
    const s = new THREE.Mesh(spokeGeo, mats.spoke);
    s.position.copy(mid);
    s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    wheel.add(s);
  }

  // Brass valve stem
  const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.034, 8), mats.brass);
  valve.position.set(0, -(R - 0.088), 0);
  wheel.add(valve);

  // Amber spoke reflector
  const refl = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.028, 0.056), mats.reflector);
  refl.position.set(0, R * 0.56, 0);
  wheel.add(refl);

  return wheel;
}

function buildFender(R, startAngle, arcAngle, mat) {
  // Arc in YZ plane centered at (0,0,0), angle measured from +Y toward +Z
  const pts = [];
  const segs = 22;
  const fr = R + 0.034;
  for (let i = 0; i <= segs; i++) {
    const a = startAngle + (i / segs) * arcAngle;
    pts.push(new THREE.Vector3(0, Math.cos(a) * fr, Math.sin(a) * fr));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const geo = new THREE.TubeGeometry(curve, segs, 0.032, 10, false);
  // Flatten laterally into classic curved fender shell
  geo.scale(1.38, 0.85, 0.85);
  // Re-center radially isn't needed if we scale Y/Z? Better build custom arc shell!
  const shapePts = [];
  const width = 0.048;
  const radSteps = 6;
  const verts = [];
  const norms = [];
  const uvs = [];
  const idx = [];
  for (let i = 0; i <= segs; i++) {
    const a = startAngle + (i / segs) * arcAngle;
    const ny = Math.cos(a);
    const nz = Math.sin(a);
    for (let j = 0; j <= radSteps; j++) {
      const v = j / radSteps;
      const lat = (v - 0.5) * 2; // -1..1
      const x = lat * width;
      const radialDrop = -lat * lat * 0.022;
      const rr = fr + radialDrop;
      verts.push(x, ny * rr, nz * rr);
      norms.push(lat * 0.4, ny, nz);
      uvs.push(i / segs, v);
    }
  }
  const stride = radSteps + 1;
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < radSteps; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const fenderGeo = new THREE.BufferGeometry();
  fenderGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  fenderGeo.setAttribute('normal', new THREE.Float32BufferAttribute(norms, 3));
  fenderGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  fenderGeo.setIndex(idx);
  fenderGeo.computeVertexNormals();
  const fenderMat = mat.clone();
  fenderMat.side = THREE.DoubleSide;
  const mesh = new THREE.Mesh(fenderGeo, fenderMat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function buildMiniFish(isGold = false) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: isGold ? 0xf6c445 : 0xcadce8,
    metalness: 0.72,
    roughness: 0.22,
    emissive: isGold ? 0x6b4200 : 0x0a1c28,
    emissiveIntensity: isGold ? 0.35 : 0.1
  });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), bodyMat);
  body.scale.set(0.55, 0.9, 2.2);
  g.add(body);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.055, 4), bodyMat);
  tail.rotation.x = Math.PI / 2;
  tail.position.z = -0.075;
  tail.scale.set(0.35, 1.0, 1.0);
  g.add(tail);
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.2 });
  [-0.015, 0.015].forEach((ox) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.005, 6, 6), eyeMat);
    eye.position.set(ox, 0.008, 0.044);
    g.add(eye);
  });
  return g;
}

export function createBicycle(crestTexture) {
  const root = new THREE.Group();
  root.name = 'VintageCruiserBicycle';

  const R = 0.36;
  const rearAxlePos = new THREE.Vector3(0, R, -0.56);
  const frontAxlePos = new THREE.Vector3(0, R, 0.58);
  const bbPos = new THREE.Vector3(0, 0.32, -0.08);
  const crankLen = 0.16;

  // PBR Materials (all cleanly exportable to GLB)
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: 0xff6b57,
    roughness: 0.24,
    metalness: 0.12,
    clearcoat: 0.85,
    clearcoatRoughness: 0.15
  });
  const fenderMats = [];

  const mats = {
    paint: paintMat,
    chrome: new THREE.MeshStandardMaterial({ color: 0xe6edf2, metalness: 0.92, roughness: 0.14 }),
    spoke: new THREE.MeshStandardMaterial({ color: 0xd0d8de, metalness: 0.88, roughness: 0.28 }),
    tire: new THREE.MeshStandardMaterial({ color: 0x20242a, roughness: 0.88, metalness: 0.05 }),
    whitewall: new THREE.MeshStandardMaterial({ color: 0xf4ecd8, roughness: 0.65, metalness: 0.02 }),
    leather: new THREE.MeshStandardMaterial({ color: 0x7c4324, roughness: 0.62, metalness: 0.06 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xd8a848, metalness: 0.88, roughness: 0.22 }),
    wood: new THREE.MeshStandardMaterial({ color: 0xb07842, roughness: 0.72, metalness: 0.02 }),
    darkMetal: new THREE.MeshStandardMaterial({ color: 0x353c45, metalness: 0.78, roughness: 0.36 }),
    reflector: new THREE.MeshStandardMaterial({ color: 0xff9d2e, emissive: 0xff6a00, emissiveIntensity: 0.3, roughness: 0.25 }),
    headlampGlass: new THREE.MeshStandardMaterial({ color: 0xfff8dc, emissive: 0xffe69c, emissiveIntensity: 0.1, roughness: 0.1, metalness: 0.1 }),
    tailLight: new THREE.MeshStandardMaterial({ color: 0xff3b30, emissive: 0xff2214, emissiveIntensity: 0.25, roughness: 0.2 }),
    wicker: new THREE.MeshStandardMaterial({ map: createWickerTexture(), roughness: 0.88, metalness: 0.02, side: THREE.DoubleSide }),
    surfboard: new THREE.MeshPhysicalMaterial({ map: createSurfboardTexture(), roughness: 0.22, clearcoat: 0.75 })
  };

  // === Rear Wheel ===
  const rearWheel = buildWheel(R, mats);
  rearWheel.position.copy(rearAxlePos);
  root.add(rearWheel);

  // Rear Fender
  const rearFender = buildFender(R, -1.65, 2.35, paintMat);
  rearFender.position.copy(rearAxlePos);
  fenderMats.push(rearFender.material);
  root.add(rearFender);

  // Rear Fender Stays
  [-0.045, 0.045].forEach((ox) => {
    root.add(buildLineTube([ox, R, -0.56], [ox, R + 0.04, -0.94], 0.004, mats.chrome, 6));
  });

  // === Cruiser Frame ===
  // Seat tube
  root.add(buildLineTube([0, 0.32, -0.08], [0, 0.74, -0.24], 0.021, paintMat));
  // Head tube
  root.add(buildLineTube([0, 0.65, 0.455], [0, 0.82, 0.405], 0.026, paintMat));
  // Double swan-neck top tubes
  root.add(buildTube([[0, 0.72, -0.23], [0, 0.69, 0.02], [0, 0.75, 0.24], [0, 0.79, 0.415]], 0.017, paintMat));
  root.add(buildTube([[0, 0.63, -0.195], [0, 0.56, 0.04], [0, 0.64, 0.26], [0, 0.70, 0.44]], 0.014, paintMat));
  // Curved down tube
  root.add(buildTube([[0, 0.32, -0.08], [0, 0.34, 0.14], [0, 0.49, 0.31], [0, 0.66, 0.452]], 0.021, paintMat));

  // Chainstays & seatstays (both sides)
  [-0.062, 0.062].forEach((ox) => {
    root.add(buildLineTube([ox * 0.45, 0.32, -0.08], [ox, R, -0.56], 0.013, paintMat));
    root.add(buildTube([[ox * 0.32, 0.69, -0.22], [ox * 0.85, 0.55, -0.38], [ox, R, -0.56]], 0.011, paintMat));
  });

  // Bottom bracket shell
  const bbShell = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.09, 16), paintMat);
  bbShell.rotation.z = Math.PI / 2;
  bbShell.position.copy(bbPos);
  bbShell.castShadow = true;
  root.add(bbShell);

  // Brass head badge on head tube
  const headBadge = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.008, 12), mats.brass);
  headBadge.position.set(0, 0.74, 0.452);
  headBadge.rotation.x = Math.PI / 2 - 0.31;
  root.add(headBadge);

  // === Seatpost & Spring Leather Saddle ===
  root.add(buildLineTube([0, 0.72, -0.232], [0, 0.82, -0.268], 0.014, mats.chrome));
  const saddleGroup = new THREE.Group();
  saddleGroup.position.set(0, 0.84, -0.26);
  const saddleGeo = new THREE.SphereGeometry(0.11, 18, 12);
  saddleGeo.scale(1.12, 0.28, 1.42);
  const saddle = new THREE.Mesh(saddleGeo, mats.leather);
  saddle.castShadow = true;
  saddleGroup.add(saddle);
  // Dual chrome rear springs
  [-0.055, 0.055].forEach((ox) => {
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.052, 10), mats.chrome);
    sp.position.set(ox, -0.028, -0.068);
    saddleGroup.add(sp);
  });
  root.add(saddleGroup);

  // === Rear Wooden Rack + Mini Surfboard + Tail Light ===
  const rack = new THREE.Group();
  rack.position.set(0, 0.765, -0.68);
  const rackDeck = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.018, 0.34), mats.wood);
  rackDeck.castShadow = true;
  rack.add(rackDeck);
  [-0.072, 0.072].forEach((ox) => {
    root.add(buildLineTube([ox, 0.765, -0.58], [ox, R + 0.03, -0.56], 0.007, mats.chrome));
    root.add(buildLineTube([ox, 0.765, -0.82], [ox, R + 0.03, -0.56], 0.007, mats.chrome));
  });
  // Mini striped surfboard strapped on rack
  const boardGeo = new THREE.BoxGeometry(0.17, 0.022, 0.56);
  const board = new THREE.Mesh(boardGeo, mats.surfboard);
  board.position.set(0, 0.032, -0.04);
  board.rotation.x = 0.06;
  board.castShadow = true;
  rack.add(board);
  const boardTip = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.022, 12), mats.surfboard);
  boardTip.scale.set(1, 1, 1.3);
  boardTip.position.set(0, 0.048, -0.31);
  boardTip.rotation.x = 0.06;
  rack.add(boardTip);
  // Leather straps
  [-0.14, 0.1].forEach((oz) => {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.036, 0.02), mats.leather);
    strap.position.set(0, 0.032, oz);
    rack.add(strap);
  });
  // Glowing red tail light
  const tailHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.03, 12), mats.chrome);
  tailHousing.rotation.x = Math.PI / 2;
  tailHousing.position.set(0, -0.015, -0.185);
  rack.add(tailHousing);
  const tailLens = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 10), mats.tailLight);
  tailLens.position.set(0, -0.015, -0.2);
  rack.add(tailLens);
  root.add(rack);

  // === Drivetrain: Crankset, Counter-Rotating Pedals, 36-Link Chain ===
  const crankGroup = new THREE.Group();
  crankGroup.position.copy(bbPos);
  root.add(crankGroup);

  // Front toothed chainring on right side (x = -0.055)
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.009, 8, 28), mats.chrome);
  ring.rotation.y = Math.PI / 2;
  ring.position.x = -0.055;
  crankGroup.add(ring);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.09, 0.012), mats.chrome);
    arm.position.set(-0.055, Math.cos(a) * 0.045, Math.sin(a) * 0.045);
    arm.rotation.x = a;
    crankGroup.add(arm);
  }

  // Left & Right Crank Arms
  const makeCrankSide = (sideSign, yDir) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.016, crankLen, 0.028), mats.chrome);
    arm.position.set(sideSign * 0.068, yDir * crankLen * 0.5, 0);
    arm.castShadow = true;
    crankGroup.add(arm);

    const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.09, 8), mats.darkMetal);
    spindle.rotation.z = Math.PI / 2;
    spindle.position.set(sideSign * 0.11, yDir * crankLen, 0);
    crankGroup.add(spindle);

    const pedalPivot = new THREE.Group();
    pedalPivot.position.set(sideSign * 0.135, yDir * crankLen, 0);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.024, 0.105), mats.tire);
    pad.castShadow = true;
    pedalPivot.add(pad);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.012, 0.012), mats.reflector);
    edge.position.z = 0.054;
    pedalPivot.add(edge);

    const anchor = new THREE.Object3D();
    anchor.position.set(0, 0.024, 0); // top flush surface of pedal
    pedalPivot.add(anchor);
    crankGroup.add(pedalPivot);
    return { pedalPivot, anchor };
  };

  const leftSide = makeCrankSide(1, 1);   // x = +0.135, starts UP
  const rightSide = makeCrankSide(-1, -1); // x = -0.135, starts DOWN

  // Rear sprocket
  const rearSprocket = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.012, 16), mats.darkMetal);
  rearSprocket.rotation.z = Math.PI / 2;
  rearSprocket.position.set(-0.055, R, -0.56);
  root.add(rearSprocket);

  // 36 animated steel chain links around stadium loop
  const chainLinks = [];
  const linkGeo = new THREE.BoxGeometry(0.01, 0.013, 0.028);
  const chainLoopPts = [];
  const rearP = new THREE.Vector2(-0.56, R);
  const frontP = new THREE.Vector2(-0.08, 0.32);
  const rRear = 0.046;
  const rFront = 0.094;
  // Build closed stadium curve samples in ZY plane
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const z = THREE.MathUtils.lerp(rearP.x, frontP.x, t);
    const y = THREE.MathUtils.lerp(rearP.y + rRear, frontP.y + rFront, t);
    chainLoopPts.push(new THREE.Vector3(-0.055, y, z));
  }
  for (let i = 1; i < 9; i++) {
    const a = Math.PI / 2 - (i / 9) * Math.PI;
    chainLoopPts.push(new THREE.Vector3(-0.055, frontP.y + Math.sin(a) * rFront, frontP.x + Math.cos(a) * rFront));
  }
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const z = THREE.MathUtils.lerp(frontP.x, rearP.x, t);
    const y = THREE.MathUtils.lerp(frontP.y - rFront, rearP.y - rRear, t);
    chainLoopPts.push(new THREE.Vector3(-0.055, y, z));
  }
  for (let i = 1; i < 9; i++) {
    const a = -Math.PI / 2 - (i / 9) * Math.PI;
    chainLoopPts.push(new THREE.Vector3(-0.055, rearP.y + Math.sin(a) * rRear, rearP.x + Math.cos(a) * rRear));
  }
  const chainCurve = new THREE.CatmullRomCurve3(chainLoopPts, true);
  const NUM_LINKS = 36;
  const chainGroup = new THREE.Group();
  for (let i = 0; i < NUM_LINKS; i++) {
    const m = new THREE.Mesh(linkGeo, i % 2 === 0 ? mats.darkMetal : mats.spoke);
    chainGroup.add(m);
    chainLinks.push(m);
  }
  root.add(chainGroup);

  // === Steerable Front Assembly ===
  const steeringTilt = new THREE.Group();
  steeringTilt.position.set(0, 0.81, 0.41);
  steeringTilt.rotation.x = -0.31;
  root.add(steeringTilt);

  const steeringGroup = new THREE.Group();
  steeringTilt.add(steeringGroup);

  // Fork crown & twin curved blades down to (0, -0.480, +0.025)
  const crown = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.026, 0.044), mats.chrome);
  crown.position.set(0, -0.14, 0.0);
  crown.castShadow = true;
  steeringGroup.add(crown);
  [-0.058, 0.058].forEach((ox) => {
    steeringGroup.add(buildTube(
      [[ox, -0.14, 0.0], [ox * 1.05, -0.32, 0.004], [ox, -0.480, 0.025]],
      0.013,
      paintMat
    ));
  });

  // Front Wheel Mount (un-tilts +0.31 so front wheel sits perfectly upright!)
  const frontWheelMount = new THREE.Group();
  frontWheelMount.position.set(0, -0.480, 0.025);
  frontWheelMount.rotation.x = 0.31;
  steeringGroup.add(frontWheelMount);

  const frontWheel = buildWheel(R, mats);
  frontWheelMount.add(frontWheel);

  // Front Fender
  const frontFender = buildFender(R, -1.05, 1.9, paintMat);
  fenderMats.push(frontFender.material);
  frontWheelMount.add(frontFender);

  // Chrome quill stem & swept-back cruiser handlebars
  steeringGroup.add(buildLineTube([0, 0.0, 0.0], [0, 0.145, 0.0], 0.015, mats.chrome));
  steeringGroup.add(buildLineTube([0, 0.14, 0.0], [0, 0.16, 0.048], 0.015, mats.chrome));

  const barPts = [
    [-0.31, 0.21, -0.17],
    [-0.27, 0.24, -0.05],
    [-0.14, 0.21, 0.055],
    [0.0, 0.16, 0.05],
    [0.14, 0.21, 0.055],
    [0.27, 0.24, -0.05],
    [0.31, 0.21, -0.17]
  ];
  steeringGroup.add(buildTube(barPts, 0.012, mats.chrome, 32, 10));

  // Leather Grips & Wing IK anchors
  const gripGeo = new THREE.CylinderGeometry(0.019, 0.019, 0.115, 12);
  const leftGrip = new THREE.Mesh(gripGeo, mats.leather);
  leftGrip.position.set(0.295, 0.222, -0.125);
  leftGrip.rotation.set(Math.PI / 2 - 0.22, 0.32, 0);
  steeringGroup.add(leftGrip);

  const rightGrip = new THREE.Mesh(gripGeo, mats.leather);
  rightGrip.position.set(-0.295, 0.222, -0.125);
  rightGrip.rotation.set(Math.PI / 2 - 0.22, -0.32, 0);
  steeringGroup.add(rightGrip);

  const leftGripAnchor = new THREE.Object3D();
  leftGripAnchor.position.set(0.295, 0.238, -0.125);
  steeringGroup.add(leftGripAnchor);
  const rightGripAnchor = new THREE.Object3D();
  rightGripAnchor.position.set(-0.295, 0.238, -0.125);
  steeringGroup.add(rightGripAnchor);

  // Brass Bell on right handlebar
  const bellGroup = new THREE.Group();
  bellGroup.position.set(-0.205, 0.245, -0.01);
  const bellDome = new THREE.Mesh(new THREE.SphereGeometry(0.028, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), mats.brass);
  bellDome.castShadow = true;
  bellGroup.add(bellDome);
  const bellBase = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.022, 0.012, 14), mats.darkMetal);
  bellBase.position.y = -0.004;
  bellGroup.add(bellBase);
  const bellLever = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.008, 0.036), mats.brass);
  bellLever.position.set(0.028, 0.006, 0);
  bellGroup.add(bellLever);
  steeringGroup.add(bellGroup);

  // Vintage Chrome Headlamp + Volumetric Light Cone + SpotLight
  const lampGroup = new THREE.Group();
  lampGroup.position.set(0, 0.0, 0.125);
  lampGroup.rotation.x = 0.31; // aim horizontally forward
  const lampBody = new THREE.Mesh(new THREE.SphereGeometry(0.056, 16, 12), mats.chrome);
  lampBody.scale.set(1, 1, 1.35);
  lampBody.castShadow = true;
  lampGroup.add(lampBody);
  const lampLens = new THREE.Mesh(new THREE.CircleGeometry(0.048, 16), mats.headlampGlass);
  lampLens.position.z = 0.072;
  lampGroup.add(lampLens);

  // Translucent soft-fading volumetric beam cone (points FORWARD along +Z ahead of the bike!)
  const beamGeo = new THREE.ConeGeometry(1.55, 8.6, 24, 1, true);
  beamGeo.translate(0, -4.3, 0);
  beamGeo.rotateX(-Math.PI / 2);
  const beamMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0xffeeb8) },
      uOpacity: { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float fade = pow(clamp(vUv.y, 0.0, 1.0), 2.3);
        gl_FragColor = vec4(uColor, fade * uOpacity);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
  const beamCone = new THREE.Mesh(beamGeo, beamMat);
  beamCone.position.z = 0.076;
  beamCone.name = 'HeadlampBeamCone';
  lampGroup.add(beamCone);

  const spotLight = new THREE.SpotLight(0xffe7ad, 0.0, 26, Math.PI / 5.2, 0.55, 1.2);
  spotLight.position.set(0, 0, 0.08);
  const spotTarget = new THREE.Object3D();
  spotTarget.position.set(0, -1.6, 10);
  lampGroup.add(spotTarget);
  spotLight.target = spotTarget;
  lampGroup.add(spotLight);
  steeringGroup.add(lampGroup);

  // Woven Wicker Front Basket with Emblem Plaque & Fish Slots
  const basketGroup = new THREE.Group();
  basketGroup.position.set(0, 0.08, 0.195);
  basketGroup.rotation.x = 0.31; // sit level with ground!

  const basketGeo = new THREE.CylinderGeometry(0.185, 0.135, 0.21, 12, 1, true);
  basketGeo.scale(1.18, 1.0, 0.85);
  const basketWalls = new THREE.Mesh(basketGeo, mats.wicker);
  basketWalls.castShadow = true;
  basketWalls.receiveShadow = true;
  basketGroup.add(basketWalls);

  const basketFloor = new THREE.Mesh(new THREE.CylinderGeometry(0.134, 0.134, 0.015, 12), mats.wood);
  basketFloor.scale.set(1.18, 1, 0.85);
  basketFloor.position.y = -0.098;
  basketGroup.add(basketFloor);

  const basketRim = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.016, 10, 24), mats.wood);
  basketRim.rotation.x = Math.PI / 2;
  basketRim.scale.set(1.18, 0.85, 1);
  basketRim.position.y = 0.105;
  basketGroup.add(basketRim);

  // Front wooden crest plaque displaying our generated pelican-crest.png!
  const plaqueFrame = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.086, 0.014, 24), mats.wood);
  plaqueFrame.rotation.x = Math.PI / 2;
  plaqueFrame.position.set(0, 0.01, 0.152);
  basketGroup.add(plaqueFrame);

  const plaqueMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: crestTexture || null,
    roughness: 0.45,
    metalness: 0.05
  });
  const plaqueFace = new THREE.Mesh(new THREE.CircleGeometry(0.078, 24), plaqueMat);
  plaqueFace.position.set(0, 0.01, 0.161);
  basketGroup.add(plaqueFace);

  // 12 hidden-until-caught 3D fish nestled inside the basket
  const basketFish = [];
  for (let i = 0; i < 12; i++) {
    const isGold = i % 4 === 3;
    const f = buildMiniFish(isGold);
    const angle = (i / 12) * Math.PI * 2 + 0.3;
    const rr = 0.04 + (i % 3) * 0.032;
    f.position.set(Math.cos(angle) * rr, 0.05 + (i % 3) * 0.025, Math.sin(angle) * rr * 0.72);
    f.rotation.set(0.65 + (i % 3) * 0.2, angle + Math.PI * 0.5, 0.25);
    f.visible = false;
    f.userData = { baseY: f.position.y, phase: i * 0.9, pop: 0 };
    basketGroup.add(f);
    basketFish.push(f);
  }
  steeringGroup.add(basketGroup);

  // State
  let crankAngle = 0;
  let wheelAngle = 0;
  let bellTimer = 0;
  let caughtCount = 0;

  // Initial chain layout
  const tmpPt = new THREE.Vector3();
  const tmpTan = new THREE.Vector3();
  const zAxis = new THREE.Vector3(0, 0, 1);

  function updateChain(phase) {
    for (let i = 0; i < NUM_LINKS; i++) {
      const u = ((i / NUM_LINKS) + phase) % 1;
      const uu = u < 0 ? u + 1 : u;
      chainCurve.getPointAt(uu, tmpPt);
      chainCurve.getTangentAt(uu, tmpTan);
      const link = chainLinks[i];
      link.position.copy(tmpPt);
      link.quaternion.setFromUnitVectors(zAxis, tmpTan);
    }
  }
  updateChain(0);

  return {
    root,
    leftPedalAnchor: leftSide.anchor,
    rightPedalAnchor: rightSide.anchor,
    leftGripAnchor,
    rightGripAnchor,
    basketMouthAnchor: basketGroup,
    setFrameColor(hex) {
      paintMat.color.set(hex);
      fenderMats.forEach((m) => m.color.set(hex));
    },
    setLampFactor(f) {
      mats.headlampGlass.emissiveIntensity = 0.08 + f * 2.4;
      mats.tailLight.emissiveIntensity = 0.35 + f * 1.9;
      beamMat.uniforms.uOpacity.value = f * 0.28;
      spotLight.intensity = f * 28.0;
    },
    ringBell() {
      bellTimer = 0.65;
    },
    setFishCount(n) {
      caughtCount = Math.min(n, basketFish.length);
      basketFish.forEach((f, idx) => {
        if (idx < caughtCount && !f.visible) {
          f.visible = true;
          f.userData.pop = 1.0;
        } else if (idx >= caughtCount) {
          f.visible = false;
        }
      });
    },
    update(dt, distanceDelta, steerAngle, time) {
      wheelAngle += distanceDelta / R;
      crankAngle += (distanceDelta / R) * 0.56;

      rearWheel.rotation.x = wheelAngle;
      frontWheel.rotation.x = wheelAngle;

      crankGroup.rotation.x = crankAngle;
      leftSide.pedalPivot.rotation.x = -crankAngle;
      rightSide.pedalPivot.rotation.x = -crankAngle;

      steeringGroup.rotation.y = steerAngle;
      updateChain(-crankAngle / (Math.PI * 2));

      // Brass bell ring jiggle + thumb lever snap
      if (bellTimer > 0) {
        bellTimer = Math.max(0, bellTimer - dt);
        bellGroup.rotation.z = Math.sin(bellTimer * 55) * 0.16 * (bellTimer / 0.65);
        bellLever.rotation.y = Math.sin(bellTimer * 28) * 0.6;
      } else {
        bellGroup.rotation.z = 0;
        bellLever.rotation.y = 0;
      }

      // Pop-bounce fish in front wicker basket
      basketFish.forEach((f) => {
        if (!f.visible) return;
        if (f.userData.pop > 0) {
          f.userData.pop = Math.max(0, f.userData.pop - dt * 2.8);
          const s = 1 + Math.sin(f.userData.pop * Math.PI) * 0.45;
          f.scale.setScalar(s);
          f.position.y = f.userData.baseY + Math.sin(f.userData.pop * Math.PI) * 0.08;
        } else {
          f.scale.setScalar(1);
          f.position.y = f.userData.baseY + Math.sin(time * 5 + f.userData.phase) * 0.004;
        }
      });
    },
    getCrankAngle() {
      return crankAngle;
    },
    getSpeedMultiplierRefs() {
      return { beamCone, spotLight };
    }
  };
}
