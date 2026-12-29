import * as THREE from 'three';

export function createCoastalWorld({ crestTexture, posterTexture }) {
  const root = new THREE.Group();
  root.name = 'PelicanBayWorld';

  // === Closed Scenic Coastal Boardwalk Loop (~64m radius, gentle arch bridge up to +2.4m) ===
  const loopPts = [];
  const N_PTS = 32;
  for (let i = 0; i < N_PTS; i++) {
    const a = (i / N_PTS) * Math.PI * 2;
    const rad = 64 + Math.sin(a * 2) * 3.5 + Math.cos(a * 3) * 2.2;
    const x = Math.cos(a) * rad;
    const z = Math.sin(a) * rad;
    // Gentle scenic arch bridge around a ≈ π * 0.55..0.95
    const bridge = Math.max(0, Math.sin(a - Math.PI * 0.45));
    const y = Math.pow(bridge, 2.2) * 2.4;
    loopPts.push(new THREE.Vector3(x, y, z));
  }
  const trackCurve = new THREE.CatmullRomCurve3(loopPts, true, 'centripetal');
  const trackLength = trackCurve.getLength();

  const _p = new THREE.Vector3();
  const _t = new THREE.Vector3();
  const _r = new THREE.Vector3();
  const _up = new THREE.Vector3(0, 1, 0);

  function sampleTrack(u, laneOffset = 0) {
    const uu = ((u % 1) + 1) % 1;
    trackCurve.getPointAt(uu, _p);
    trackCurve.getTangentAt(uu, _t).normalize();
    _r.crossVectors(_t, _up).normalize(); // right of travel in Y-up RH
    const pos = _p.clone().addScaledVector(_r, laneOffset);
    const slope = Math.asin(THREE.MathUtils.clamp(_t.y, -0.5, 0.5));
    const upVec = new THREE.Vector3().crossVectors(_r, _t).normalize();
    return { pos, tangent: _t.clone(), right: _r.clone(), up: upVec, slope };
  }

  // === Wooden Boardwalk Planks (InstancedMesh) ===
  const BOARD_WIDTH = 7.4;
  const NUM_PLANKS = 540;
  const plankGeo = new THREE.BoxGeometry(BOARD_WIDTH, 0.14, 0.72);
  const plankMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86, metalness: 0.02 });
  const planks = new THREE.InstancedMesh(plankGeo, plankMat, NUM_PLANKS);
  planks.receiveShadow = true;
  planks.castShadow = false;

  const dummy = new THREE.Object3D();
  const woodPalette = [0xc29263, 0xb88555, 0xa87749, 0xcca074, 0x9e6f46];
  const colorTmp = new THREE.Color();

  // Smooth fading volumetric light beam helper (tip vUv.y = 1 -> bright, far end vUv.y = 0 -> invisible)
  const makeSoftBeamMat = (colorHex, opacity) =>
    new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(colorHex) },
        uOpacity: { value: opacity }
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
          float fade = pow(clamp(vUv.y, 0.0, 1.0), 2.4);
          gl_FragColor = vec4(uColor, fade * uOpacity);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });

  for (let i = 0; i < NUM_PLANKS; i++) {
    const s = sampleTrack(i / NUM_PLANKS, 0);
    dummy.position.copy(s.pos).add(new THREE.Vector3(0, -0.07, 0));
    const left = new THREE.Vector3().crossVectors(s.up, s.tangent).normalize();
    const mat4 = new THREE.Matrix4().makeBasis(left, s.up, s.tangent);
    dummy.quaternion.setFromRotationMatrix(mat4);
    dummy.scale.set(1, 1, 0.98);
    dummy.updateMatrix();
    planks.setMatrixAt(i, dummy.matrix);
    colorTmp.setHex(woodPalette[(i * 7 + (i % 3)) % woodPalette.length]);
    colorTmp.offsetHSL(0, 0, (Math.sin(i * 13.7) * 0.035));
    planks.setColorAt(i, colorTmp);
  }
  planks.instanceMatrix.needsUpdate = true;
  planks.instanceColor.needsUpdate = true;
  root.add(planks);

  // Edge Curbs & Pier Pilings descending into ocean
  const NUM_POSTS = 72;
  const pilingGeo = new THREE.CylinderGeometry(0.24, 0.28, 7.6, 8);
  const pilingMat = new THREE.MeshStandardMaterial({ color: 0x62442c, roughness: 0.94 });
  const pilings = new THREE.InstancedMesh(pilingGeo, pilingMat, NUM_POSTS * 2);
  pilings.castShadow = true;

  const railPostGeo = new THREE.CylinderGeometry(0.085, 0.095, 1.12, 8);
  const railPostMat = new THREE.MeshStandardMaterial({ color: 0x8b623d, roughness: 0.85 });
  const railPosts = new THREE.InstancedMesh(railPostGeo, railPostMat, NUM_POSTS * 2);
  railPosts.castShadow = true;

  const ropePtsIn = [];
  const ropePtsOut = [];
  let pIdx = 0;
  for (let i = 0; i < NUM_POSTS; i++) {
    const u = i / NUM_POSTS;
    const s = sampleTrack(u, 0);
    [-1, 1].forEach((side) => {
      const edge = s.pos.clone().addScaledVector(s.right, side * (BOARD_WIDTH * 0.5 - 0.16));
      // Piling beneath deck
      dummy.position.set(edge.x, edge.y - 3.9, edge.z);
      dummy.quaternion.identity();
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      pilings.setMatrixAt(pIdx, dummy.matrix);

      // Railing post above deck
      dummy.position.set(edge.x, edge.y + 0.52, edge.z);
      dummy.updateMatrix();
      railPosts.setMatrixAt(pIdx, dummy.matrix);
      pIdx++;

      if (side === -1) ropePtsIn.push(new THREE.Vector3(edge.x, edge.y + 0.92, edge.z));
      else ropePtsOut.push(new THREE.Vector3(edge.x, edge.y + 0.92, edge.z));
    });
  }
  pilings.instanceMatrix.needsUpdate = true;
  railPosts.instanceMatrix.needsUpdate = true;
  root.add(pilings, railPosts);

  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xdcc69c, roughness: 0.95 });
  const ropeIn = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ropePtsIn, true), 220, 0.042, 6, true), ropeMat);
  const ropeOut = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ropePtsOut, true), 220, 0.042, 6, true), ropeMat);
  root.add(ropeIn, ropeOut);

  // Smooth continuous edge curb rails along both sides of the boardwalk
  const curbPtsIn = [];
  const curbPtsOut = [];
  for (let i = 0; i < 120; i++) {
    const s = sampleTrack(i / 120, 0);
    const eIn = s.pos.clone().addScaledVector(s.right, -(BOARD_WIDTH * 0.5 - 0.16));
    const eOut = s.pos.clone().addScaledVector(s.right, (BOARD_WIDTH * 0.5 - 0.16));
    curbPtsIn.push(new THREE.Vector3(eIn.x, eIn.y + 0.04, eIn.z));
    curbPtsOut.push(new THREE.Vector3(eOut.x, eOut.y + 0.04, eOut.z));
  }
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xe6dcc8, roughness: 0.78 });
  const curbIn = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curbPtsIn, true), 260, 0.12, 6, true), curbMat);
  const curbOut = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curbPtsOut, true), 260, 0.12, 6, true), curbMat);
  curbIn.scale.set(1, 1, 1);
  curbOut.scale.set(1, 1, 1);
  curbIn.receiveShadow = true;
  curbOut.receiveShadow = true;
  root.add(curbIn, curbOut);

  // === Warm Lamp Posts & Catenary Fairy String Lights ===
  const NUM_LAMPS = 24;
  const lampPoleMat = new THREE.MeshStandardMaterial({ color: 0x2c3c48, roughness: 0.55, metalness: 0.65 });
  const lampBulbMat = new THREE.MeshStandardMaterial({ color: 0xfff0c8, emissive: 0xffc66e, emissiveIntensity: 0.25, roughness: 0.15 });
  const fairyBulbMat = new THREE.MeshStandardMaterial({ color: 0xfff6dc, emissive: 0xffd27a, emissiveIntensity: 0.2, roughness: 0.1 });
  const lampPositions = [];
  const fairyBulbList = [];

  for (let i = 0; i < NUM_LAMPS; i++) {
    const u = i / NUM_LAMPS;
    const s = sampleTrack(u, 0);
    const side = i % 2 === 0 ? 1 : -1;
    const base = s.pos.clone().addScaledVector(s.right, side * (BOARD_WIDTH * 0.5 - 0.18));
    lampPositions.push({ base, s, side });

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.11, 4.4, 8), lampPoleMat);
    pole.position.set(base.x, base.y + 2.2, base.z);
    pole.castShadow = true;
    root.add(pole);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.07, 0.07), lampPoleMat);
    arm.position.set(base.x, base.y + 4.35, base.z);
    arm.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), s.right.clone().multiplyScalar(-side));
    arm.position.addScaledVector(s.right, -side * 0.42);
    root.add(arm);

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), lampBulbMat);
    bulb.position.copy(base).add(new THREE.Vector3(0, 4.18, 0)).addScaledVector(s.right, -side * 0.78);
    root.add(bulb);

    // Every 4th lamp casts a subtle real warm pointLight for night/sunset magic
    if (i % 4 === 0) {
      const pl = new THREE.PointLight(0xffcb7a, 0.0, 20, 1.8);
      pl.position.copy(bulb.position);
      root.add(pl);
      fairyBulbList.push(pl);
    }
  }

  // Overhead fairy string lights connecting pairs across the boardwalk
  const fairyDummyPts = [];
  for (let i = 0; i < NUM_LAMPS; i++) {
    const a = lampPositions[i];
    const b = lampPositions[(i + 1) % NUM_LAMPS];
    const pA = a.base.clone().add(new THREE.Vector3(0, 4.15, 0));
    const pB = b.base.clone().add(new THREE.Vector3(0, 4.15, 0));
    const mid = pA.clone().lerp(pB, 0.5);
    mid.y -= 0.75;
    const cat = new THREE.QuadraticBezierCurve3(pA, mid, pB);
    const wire = new THREE.Mesh(new THREE.TubeGeometry(cat, 10, 0.018, 4, false), lampPoleMat);
    root.add(wire);
    for (let j = 1; j <= 5; j++) {
      fairyDummyPts.push(cat.getPoint(j / 6));
    }
  }
  const fairyGeo = new THREE.SphereGeometry(0.085, 8, 6);
  const fairyMesh = new THREE.InstancedMesh(fairyGeo, fairyBulbMat, fairyDummyPts.length);
  fairyDummyPts.forEach((pt, idx) => {
    dummy.position.copy(pt);
    dummy.scale.set(1, 1, 1);
    dummy.quaternion.identity();
    dummy.updateMatrix();
    fairyMesh.setMatrixAt(idx, dummy.matrix);
  });
  fairyMesh.instanceMatrix.needsUpdate = true;
  root.add(fairyMesh);

  // === Grand Coastal Welcome Arch at u = 0.03 ===
  {
    const s = sampleTrack(0.03, 0);
    const archGroup = new THREE.Group();
    archGroup.position.copy(s.pos);
    const left = new THREE.Vector3().crossVectors(s.up, s.tangent).normalize();
    const mat4 = new THREE.Matrix4().makeBasis(left, s.up, s.tangent);
    archGroup.quaternion.setFromRotationMatrix(mat4);

    const timberMat = new THREE.MeshStandardMaterial({ color: 0x7e4e2d, roughness: 0.85 });
    const whiteTrim = new THREE.MeshStandardMaterial({ color: 0xf7f1e3, roughness: 0.6 });
    [-3.7, 3.7].forEach((ox) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, 6.2, 10), timberMat);
      col.position.set(ox, 3.1, 0);
      col.castShadow = true;
      archGroup.add(col);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.3, 0.75), whiteTrim);
      cap.position.set(ox, 6.1, 0);
      archGroup.add(cap);
    });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.55, 0.45), timberMat);
    beam.position.set(0, 6.3, 0);
    beam.castShadow = true;
    archGroup.add(beam);

    // Crest medallion sign suspended in center
    const signFrame = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.16, 28), whiteTrim);
    signFrame.rotation.x = Math.PI / 2;
    signFrame.position.set(0, 6.45, 0);
    archGroup.add(signFrame);
    const signMat = new THREE.MeshStandardMaterial({ map: crestTexture || null, roughness: 0.42 });
    [1, -1].forEach((side) => {
      const face = new THREE.Mesh(new THREE.CircleGeometry(1.06, 28), signMat);
      face.position.set(0, 6.45, side * 0.088);
      if (side < 0) face.rotation.y = Math.PI;
      archGroup.add(face);
    });

    // Colorful pennant flags draped across the arch
    const flagColors = [0xff6b57, 0x2ec4b6, 0xf4b942, 0xfff5e0];
    for (let i = -5; i <= 5; i++) {
      const fl = new THREE.Mesh(
        new THREE.ConeGeometry(0.22, 0.48, 3),
        new THREE.MeshStandardMaterial({ color: flagColors[(i + 6) % flagColors.length], roughness: 0.6 })
      );
      fl.rotation.x = Math.PI;
      fl.position.set(i * 0.58, 5.75 - Math.cos(i * 0.25) * 0.16, 0);
      archGroup.add(fl);
    }
    root.add(archGroup);
  }

  // === 4 Illuminated Seaside Wooden Billboards displaying boardwalk-poster.jpg ===
  const billboardUs = [0.22, 0.48, 0.72, 0.90];
  billboardUs.forEach((u, idx) => {
    const s = sampleTrack(u, idx % 2 === 0 ? 5.6 : -5.6);
    const bg = new THREE.Group();
    bg.position.copy(s.pos);
    bg.lookAt(s.pos.clone().sub(s.right.clone().multiplyScalar(idx % 2 === 0 ? 1 : -1)));
    const postMat = new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.88 });
    [-1.1, 1.1].forEach((ox) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 5.8, 8), postMat);
      p.position.set(ox, 1.4, 0);
      bg.add(p);
    });
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.4, 0.18), new THREE.MeshStandardMaterial({ color: 0xf4ebd6, roughness: 0.55 }));
    frame.position.set(0, 2.7, 0);
    frame.castShadow = true;
    bg.add(frame);
    const art = new THREE.Mesh(
      new THREE.PlaneGeometry(2.35, 3.12),
      new THREE.MeshStandardMaterial({ map: idx % 2 === 0 ? (posterTexture || crestTexture) : (crestTexture || posterTexture), roughness: 0.45 })
    );
    art.position.set(0, 2.7, 0.1);
    bg.add(art);
    const artBack = art.clone();
    artBack.rotation.y = Math.PI;
    artBack.position.z = -0.1;
    bg.add(artBack);
    root.add(bg);
  });

  // === 4 Painted Wooden Jump Ramps on the Boardwalk ===
  const rampUs = [0.16, 0.40, 0.64, 0.85];
  const rampMat = new THREE.MeshStandardMaterial({ color: 0xf4b942, roughness: 0.58 });
  const rampSideMat = new THREE.MeshStandardMaterial({ color: 0xff6b57, roughness: 0.55 });
  rampUs.forEach((u) => {
    const s = sampleTrack(u, 0);
    const rg = new THREE.Group();
    rg.position.copy(s.pos);
    const left = new THREE.Vector3().crossVectors(s.up, s.tangent).normalize();
    const mat4 = new THREE.Matrix4().makeBasis(left, s.up, s.tangent);
    rg.quaternion.setFromRotationMatrix(mat4);

    // Wedge shape along +Z
    const shape = new THREE.Shape();
    shape.moveTo(-2.4, 0);
    shape.lineTo(2.4, 0);
    shape.lineTo(2.4, 0.85);
    shape.closePath();
    const wGeo = new THREE.ExtrudeGeometry(shape, { depth: 2.3, bevelEnabled: false });
    wGeo.rotateY(-Math.PI / 2);
    wGeo.translate(1.15, 0.0, 0);
    const wedge = new THREE.Mesh(wGeo, [rampMat, rampSideMat]);
    wedge.castShadow = true;
    wedge.receiveShadow = true;
    rg.add(wedge);

    // Painted directional chevron stripe
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.03, 1.8), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }));
    stripe.position.set(0, 0.38, 0.25);
    stripe.rotation.x = -0.176;
    rg.add(stripe);

    root.add(rg);
  });

  // === Central Rocky Lighthouse Island ===
  const islandGroup = new THREE.Group();
  root.add(islandGroup);

  const sandMat = new THREE.MeshStandardMaterial({ color: 0xf0d5a4, roughness: 0.94 });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x7b8288, roughness: 0.92 });
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x4ca662, roughness: 0.86 });

  const beach = new THREE.Mesh(new THREE.CylinderGeometry(18.5, 25.5, 5.2, 28), sandMat);
  beach.position.y = -1.9;
  beach.receiveShadow = true;
  islandGroup.add(beach);

  const cliff = new THREE.Mesh(new THREE.CylinderGeometry(10.5, 16.5, 7.2, 16), rockMat);
  cliff.position.y = 3.2;
  cliff.castShadow = true;
  cliff.receiveShadow = true;
  islandGroup.add(cliff);

  const lawn = new THREE.Mesh(new THREE.CylinderGeometry(10.2, 10.8, 1.2, 20), grassMat);
  lawn.position.y = 6.9;
  lawn.receiveShadow = true;
  islandGroup.add(lawn);

  // Decorative coastal boulders around shoreline
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.2;
    const rr = 19 + Math.sin(i * 3.1) * 3;
    const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4 + (i % 3) * 0.7, 0), rockMat);
    boulder.position.set(Math.cos(a) * rr, -2.0 + (i % 2) * 0.6, Math.sin(a) * rr);
    boulder.rotation.set(i, i * 0.6, 0);
    boulder.castShadow = true;
    islandGroup.add(boulder);
  }

  // Red & White Striped Coastal Lighthouse
  const lh = new THREE.Group();
  lh.position.y = 7.4;
  const whitePaint = new THREE.MeshStandardMaterial({ color: 0xf7f4eb, roughness: 0.55 });
  const redPaint = new THREE.MeshStandardMaterial({ color: 0xe0483e, roughness: 0.52 });
  const stripes = 6;
  const segH = 3.4;
  for (let i = 0; i < stripes; i++) {
    const rBot = 3.2 - i * 0.24;
    const rTop = 3.2 - (i + 1) * 0.24;
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, segH, 20), i % 2 === 0 ? whitePaint : redPaint);
    seg.position.y = i * segH + segH * 0.5;
    seg.castShadow = true;
    seg.receiveShadow = true;
    lh.add(seg);
  }
  const gallery = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.2, 0.7, 20), lampPoleMat);
  gallery.position.y = stripes * segH + 0.35;
  lh.add(gallery);
  const glassRoom = new THREE.Mesh(
    new THREE.CylinderGeometry(1.6, 1.6, 2.6, 18),
    new THREE.MeshStandardMaterial({ color: 0xfff8d8, emissive: 0xffdf7a, emissiveIntensity: 1.5, roughness: 0.1 })
  );
  glassRoom.position.y = stripes * segH + 1.9;
  lh.add(glassRoom);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.05, 2.4, 18), redPaint);
  roof.position.y = stripes * segH + 4.3;
  lh.add(roof);

  // Continuously rotating lighthouse soft-fading volumetric beacon cone!
  const beaconPivot = new THREE.Group();
  beaconPivot.position.y = stripes * segH + 2.0;
  const beaconMat = makeSoftBeamMat(0xfff2b8, 0.24);
  [1, -1].forEach((dir) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(8.5, 62, 24, 1, true), beaconMat);
    cone.rotation.z = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    cone.position.x = dir * 31;
    beaconPivot.add(cone);
  });
  lh.add(beaconPivot);
  islandGroup.add(lh);

  // Swaying Palm Trees on the island
  const palmTrees = [];
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8b623c, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3ea652, roughness: 0.72, side: THREE.DoubleSide });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.35;
    const rr = i % 2 === 0 ? 7.6 : 13.8;
    const baseY = i % 2 === 0 ? 7.3 : 1.0;
    const pg = new THREE.Group();
    pg.position.set(Math.cos(a) * rr, baseY, Math.sin(a) * rr);
    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(Math.cos(a) * 0.9, 3.2, Math.sin(a) * 0.9),
      new THREE.Vector3(Math.cos(a) * 1.8, 6.2, Math.sin(a) * 1.8)
    ]);
    const trunk = new THREE.Mesh(new THREE.TubeGeometry(trunkCurve, 10, 0.28, 7, false), trunkMat);
    trunk.castShadow = true;
    pg.add(trunk);
    const crown = new THREE.Group();
    crown.position.set(Math.cos(a) * 1.8, 6.2, Math.sin(a) * 1.8);
    for (let j = 0; j < 7; j++) {
      const la = (j / 7) * Math.PI * 2;
      const frond = new THREE.Mesh(new THREE.ConeGeometry(0.75, 4.4, 4), leafMat);
      frond.scale.set(1.0, 1.0, 0.16);
      frond.position.set(Math.cos(la) * 1.8, -0.25, Math.sin(la) * 1.8);
      frond.rotation.z = -Math.cos(la) * 1.2;
      frond.rotation.x = Math.sin(la) * 1.2;
      frond.castShadow = true;
      crown.add(frond);
    }
    pg.add(crown);
    pg.userData = { crown, phase: i * 1.1 };
    islandGroup.add(pg);
    palmTrees.push(pg);
  }

  // === 6 Bobbing Wooden Sailboats in the Harbor ===
  const sailboats = [];
  const sailColors = [0xfff8ea, 0xff6b57, 0x2ec4b6, 0xf4b942, 0xfff8ea, 0x70c4ff];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.5;
    const rr = i % 2 === 0 ? 40 : 88;
    const sb = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.1, 6.4), new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0xf7f2e6 : 0x2a4d69, roughness: 0.55 }));
    hull.position.y = 0.2;
    hull.castShadow = true;
    sb.add(hull);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 8.2, 8), trunkMat);
    mast.position.set(0, 4.4, 0.2);
    sb.add(mast);
    const sailShape = new THREE.Shape();
    sailShape.moveTo(0, 0);
    sailShape.lineTo(0, 6.8);
    sailShape.quadraticCurveTo(2.6, 3.0, 3.4, 0);
    sailShape.closePath();
    const sail = new THREE.Mesh(
      new THREE.ShapeGeometry(sailShape),
      new THREE.MeshStandardMaterial({ color: sailColors[i], roughness: 0.72, side: THREE.DoubleSide })
    );
    sail.rotation.y = Math.PI / 2;
    sail.position.set(0.06, 1.4, 0.2);
    sail.castShadow = true;
    sb.add(sail);
    sb.position.set(Math.cos(a) * rr, -2.55, Math.sin(a) * rr);
    sb.rotation.y = a + Math.PI * 0.4;
    sb.userData = { baseY: -2.55, phase: i * 1.4, baseRot: sb.rotation.y };
    root.add(sb);
    sailboats.push(sb);
  }

  // Harbor buoys
  const buoys = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.12;
    const rr = 51;
    const buoy = new THREE.Group();
    const bBase = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 1.4, 12), i % 2 === 0 ? redPaint : whitePaint);
    buoy.add(bBase);
    const bLight = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), lampBulbMat);
    bLight.position.y = 0.95;
    buoy.add(bLight);
    buoy.position.set(Math.cos(a) * rr, -2.4, Math.sin(a) * rr);
    buoy.userData = { phase: i * 0.9 };
    root.add(buoy);
    buoys.push(buoy);
  }

  // === Colorful Outer Coastal Cottages Peninsula ===
  const cottageGroup = new THREE.Group();
  const peninsula = new THREE.Mesh(new THREE.CylinderGeometry(28, 36, 6.2, 22), sandMat);
  peninsula.position.set(-108, -1.6, -54);
  peninsula.receiveShadow = true;
  cottageGroup.add(peninsula);
  const houseCols = [0xff8c78, 0x7bd3c8, 0xf6d57a, 0xfff5e4, 0x8bb8e8];
  for (let i = 0; i < 5; i++) {
    const hg = new THREE.Group();
    hg.position.set(-122 + i * 7.8, 1.5, -58 + Math.sin(i * 1.4) * 9);
    const walls = new THREE.Mesh(new THREE.BoxGeometry(5.6, 4.4, 5.2), new THREE.MeshStandardMaterial({ color: houseCols[i], roughness: 0.78 }));
    walls.position.y = 2.2;
    walls.castShadow = true;
    hg.add(walls);
    const roofH = new THREE.Mesh(new THREE.ConeGeometry(4.4, 2.8, 4), redPaint);
    roofH.position.y = 5.6;
    roofH.rotation.y = Math.PI / 4;
    hg.add(roofH);
    cottageGroup.add(hg);
  }
  root.add(cottageGroup);

  // === 14 Animated Overhead Seagulls (scatter upward when bell rings!) ===
  const seagulls = [];
  const gullWhite = new THREE.MeshStandardMaterial({ color: 0xfefcf6, roughness: 0.65 });
  const gullTip = new THREE.MeshStandardMaterial({ color: 0x3b4856, roughness: 0.65 });
  for (let i = 0; i < 14; i++) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), gullWhite);
    body.scale.set(0.7, 0.6, 2.1);
    g.add(body);
    const makeGullWing = (s) => {
      const wg = new THREE.Group();
      const inner = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.05, 0.24), gullWhite);
      inner.position.x = s * 0.32;
      wg.add(inner);
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.04, 0.16), gullTip);
      tip.position.x = s * 0.82;
      wg.add(tip);
      return wg;
    };
    const wL = makeGullWing(1);
    const wR = makeGullWing(-1);
    g.add(wL, wR);
    g.userData = {
      angle: (i / 14) * Math.PI * 2,
      radius: 18 + (i % 5) * 14,
      baseY: 14 + (i % 4) * 4.5,
      speed: 0.16 + (i % 3) * 0.05,
      flapPhase: i * 0.9,
      scatter: 0,
      wL, wR
    };
    root.add(g);
    seagulls.push(g);
  }

  // === Interactive Leaping Fish Mini-Game (14 active fish along the boardwalk!) ===
  const fishList = [];
  const fishGroup = new THREE.Group();
  root.add(fishGroup);

  const silverMat = new THREE.MeshStandardMaterial({
    color: 0xd0e8f8,
    metalness: 0.82,
    roughness: 0.16,
    emissive: 0x164a6c,
    emissiveIntensity: 0.32
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffd046,
    metalness: 0.86,
    roughness: 0.14,
    emissive: 0xb06e00,
    emissiveIntensity: 0.65
  });
  const ringMatBase = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, side: THREE.DoubleSide });

  function spawnFish(obj, uVal) {
    const isGolden = Math.random() < 0.22;
    obj.isGolden = isGolden;
    obj.u = uVal;
    obj.lane = (Math.random() - 0.5) * 4.4;
    obj.phase = Math.random() * Math.PI * 2;
    obj.state = 'active'; // active | flying | respawn
    obj.flyT = 0;
    obj.respawnT = 0;
    obj.bodyMesh.material = isGolden ? goldMat : silverMat;
    obj.tailMesh.material = isGolden ? goldMat : silverMat;
    obj.mesh.scale.setScalar(isGolden ? 1.45 : 1.15);
    obj.mesh.visible = true;
    obj.ring.visible = true;
  }

  for (let i = 0; i < 14; i++) {
    const fg = new THREE.Group();
    const bodyMesh = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8), silverMat);
    bodyMesh.scale.set(0.55, 0.82, 1.9);
    fg.add(bodyMesh);
    const tailMesh = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.28, 4), silverMat);
    tailMesh.rotation.x = Math.PI / 2;
    tailMesh.scale.set(0.35, 1.0, 1.0);
    tailMesh.position.z = -0.36;
    fg.add(tailMesh);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.55, 20), ringMatBase.clone());
    ring.rotation.x = -Math.PI / 2;
    fishGroup.add(fg, ring);

    const fObj = { mesh: fg, bodyMesh, tailMesh, ring, startPos: new THREE.Vector3(), targetPos: new THREE.Vector3() };
    spawnFish(fObj, (i + 0.5) / 14);
    fishList.push(fObj);
  }

  // Soft radial glow sprite texture (no more square Points!)
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = 64;
  glowCanvas.height = 64;
  const gctx = glowCanvas.getContext('2d');
  const grad = gctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.28, 'rgba(255,255,255,0.85)');
  grad.addColorStop(0.65, 'rgba(255,255,255,0.22)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, 64, 64);
  const glowTex = new THREE.CanvasTexture(glowCanvas);

  // === Dynamic Particle Bursts (Water Sparkles / Feathers / Fireflies) ===
  const MAX_SPARKS = 80;
  const sparkPositions = new Float32Array(MAX_SPARKS * 3);
  const sparkColors = new Float32Array(MAX_SPARKS * 3);
  const sparkVels = Array.from({ length: MAX_SPARKS }, () => new THREE.Vector3());
  const sparkLife = new Float32Array(MAX_SPARKS);
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
  sparkGeo.setAttribute('color', new THREE.BufferAttribute(sparkColors, 3));
  const sparkMat = new THREE.PointsMaterial({
    size: 0.45,
    map: glowTex,
    alphaTest: 0.02,
    vertexColors: true,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const sparks = new THREE.Points(sparkGeo, sparkMat);
  sparks.frustumCulled = false;
  root.add(sparks);
  let sparkCursor = 0;

  function emitBurst(pos, hexColor, count = 14, speed = 4.2) {
    const col = new THREE.Color(hexColor);
    for (let i = 0; i < count; i++) {
      const idx = sparkCursor % MAX_SPARKS;
      sparkCursor++;
      sparkPositions[idx * 3] = pos.x;
      sparkPositions[idx * 3 + 1] = pos.y;
      sparkPositions[idx * 3 + 2] = pos.z;
      sparkColors[idx * 3] = col.r;
      sparkColors[idx * 3 + 1] = col.g;
      sparkColors[idx * 3 + 2] = col.b;
      sparkVels[idx].set(
        (Math.random() - 0.5) * speed * 1.4,
        1.8 + Math.random() * speed,
        (Math.random() - 0.5) * speed * 1.4
      );
      sparkLife[idx] = 0.65 + Math.random() * 0.45;
    }
  }

  // Ambient Fireflies / Bioluminescent Motes (glow in night/sunset!)
  const MOTE_COUNT = 160;
  const motePos = new Float32Array(MOTE_COUNT * 3);
  for (let i = 0; i < MOTE_COUNT; i++) {
    const s = sampleTrack(Math.random(), (Math.random() - 0.5) * 14);
    motePos[i * 3] = s.pos.x;
    motePos[i * 3 + 1] = s.pos.y + 0.8 + Math.random() * 5.2;
    motePos[i * 3 + 2] = s.pos.z;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    color: 0x6ffbff,
    size: 0.42,
    map: glowTex,
    alphaTest: 0.02,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  root.add(motes);

  return {
    root,
    trackLength,
    rampUs,
    sampleTrack,
    setLampFactor(f) {
      lampBulbMat.emissiveIntensity = 0.15 + f * 3.0;
      fairyBulbMat.emissiveIntensity = 0.15 + f * 2.6;
      fairyBulbList.forEach((pl) => {
        pl.intensity = f * 12.0;
      });
      beaconMat.uniforms.uOpacity.value = 0.08 + f * 0.26;
      moteMat.opacity = f * 0.72;
    },
    scatterSeagulls() {
      seagulls.forEach((g) => {
        g.userData.scatter = 1.0;
      });
    },
    emitBurst,
    update(dt, time, heroPos, mouthPos, gulpRange, onCatchFish) {
      // Rotate lighthouse beacon
      beaconPivot.rotation.y = time * 0.52;

      // Sway palm crowns
      palmTrees.forEach((pg) => {
        pg.userData.crown.rotation.z = Math.sin(time * 1.1 + pg.userData.phase) * 0.06;
        pg.userData.crown.rotation.x = Math.cos(time * 0.9 + pg.userData.phase) * 0.05;
      });

      // Bob sailboats & buoys
      sailboats.forEach((sb) => {
        sb.position.y = sb.userData.baseY + Math.sin(time * 1.3 + sb.userData.phase) * 0.28;
        sb.rotation.z = Math.sin(time * 1.1 + sb.userData.phase) * 0.06;
        sb.rotation.x = Math.cos(time * 0.9 + sb.userData.phase) * 0.03;
      });
      buoys.forEach((b) => {
        b.position.y = -2.4 + Math.sin(time * 1.8 + b.userData.phase) * 0.22;
        b.rotation.z = Math.sin(time * 1.5 + b.userData.phase) * 0.14;
      });

      // Seagulls circling + bell scatter excitement
      seagulls.forEach((g) => {
        const d = g.userData;
        if (d.scatter > 0) d.scatter = Math.max(0, d.scatter - dt * 0.45);
        d.angle += dt * d.speed * (1 + d.scatter * 2.2);
        const y = d.baseY + Math.sin(time * 1.2 + d.flapPhase) * 1.1 + d.scatter * 10.5;
        const rr = d.radius + d.scatter * 8;
        const nx = Math.cos(d.angle) * rr;
        const nz = Math.sin(d.angle) * rr;
        g.position.set(nx, y, nz);
        g.rotation.y = -d.angle;
        const flap = Math.sin(time * (6.5 + d.scatter * 11) + d.flapPhase) * 0.55;
        d.wL.rotation.z = flap;
        d.wR.rotation.z = -flap;
      });

      // Update floating fish mini-game
      fishList.forEach((f) => {
        if (f.state === 'active') {
          const s = sampleTrack(f.u, f.lane);
          const hop = Math.abs(Math.sin(time * 2.3 + f.phase));
          const y = s.pos.y + 0.55 + hop * 1.65;
          f.mesh.position.set(s.pos.x, y, s.pos.z);
          f.mesh.rotation.set(Math.cos(time * 2.3 + f.phase) * 0.55, Math.atan2(s.tangent.x, s.tangent.z) + Math.sin(time * 4 + f.phase) * 0.2, 0);
          f.ring.position.set(s.pos.x, s.pos.y + 0.08, s.pos.z);
          const rs = 0.65 + (1 - hop) * 0.9;
          f.ring.scale.setScalar(rs);
          f.ring.material.opacity = (1 - hop) * 0.52;

          // Check catch proximity to pelican hero
          if (f.mesh.position.distanceTo(heroPos) < gulpRange) {
            f.state = 'flying';
            f.flyT = 0;
            f.startPos.copy(f.mesh.position);
            f.ring.visible = false;
            emitBurst(f.mesh.position, f.isGolden ? 0xffd24a : 0x8ef3ff, 12, 3.8);
          }
        } else if (f.state === 'flying') {
          f.flyT += dt * 3.1;
          const t = Math.min(1, f.flyT);
          f.mesh.position.lerpVectors(f.startPos, mouthPos, t);
          f.mesh.position.y += Math.sin(t * Math.PI) * 1.1;
          f.mesh.rotation.x += dt * 14;
          f.mesh.scale.setScalar((f.isGolden ? 1.45 : 1.15) * (1 - t * 0.55));
          if (t >= 1) {
            f.state = 'respawn';
            f.respawnT = 4.2 + Math.random() * 2.0;
            f.mesh.visible = false;
            if (onCatchFish) onCatchFish(f.isGolden, mouthPos);
          }
        } else {
          f.respawnT -= dt;
          if (f.respawnT <= 0) {
            spawnFish(f, (f.u + 0.35 + Math.random() * 0.3) % 1);
          }
        }
      });

      // Update sparkle particle bursts
      for (let i = 0; i < MAX_SPARKS; i++) {
        if (sparkLife[i] > 0) {
          sparkLife[i] -= dt;
          sparkVels[i].y -= 7.8 * dt;
          sparkPositions[i * 3] += sparkVels[i].x * dt;
          sparkPositions[i * 3 + 1] += sparkVels[i].y * dt;
          sparkPositions[i * 3 + 2] += sparkVels[i].z * dt;
          if (sparkLife[i] <= 0) {
            sparkPositions[i * 3 + 1] = -999;
          }
        }
      }
      sparkGeo.attributes.position.needsUpdate = true;
      sparkGeo.attributes.color.needsUpdate = true;

      // Gentle firefly drift
      motes.position.y = Math.sin(time * 0.9) * 0.35;
    }
  };
}
