import * as THREE from 'three';

export const PRESETS = {
  sunny: {
    id: 'sunny',
    label: '晴日蔚蓝',
    skyZenith: 0x1c75c8,
    skyHorizon: 0xaee3f7,
    skyNadir: 0x0b4c7a,
    sunDir: new THREE.Vector3(0.55, 0.56, 0.62).normalize(),
    sunColor: 0xfff5dc,
    sunIntensity: 3.1,
    sunGlow: 1.0,
    cloudTint: 0xffffff,
    cloudShadow: 0xb6d6ec,
    cloudDensity: 0.48,
    starVisibility: 0.0,
    moonVisibility: 0.0,
    waterShallow: 0x1fd1c9,
    waterDeep: 0x094e87,
    waterFoam: 0xf4fcff,
    waterSpecColor: 0xfff8e2,
    biolum: 0.0,
    hemiSky: 0x9fdcff,
    hemiGround: 0xd9c29c,
    hemiIntensity: 1.05,
    fogColor: 0xa7ddf2,
    fogDensity: 0.0022,
    bloomStrength: 0.22,
    lampFactor: 0.0,
    exposure: 1.04
  },
  sunset: {
    id: 'sunset',
    label: '黄金落日',
    skyZenith: 0x2d3268,
    skyHorizon: 0xff8c5a,
    skyNadir: 0x382038,
    sunDir: new THREE.Vector3(-0.78, 0.14, 0.60).normalize(),
    sunColor: 0xffb36b,
    sunIntensity: 2.9,
    sunGlow: 1.55,
    cloudTint: 0xffd19e,
    cloudShadow: 0x8d4c68,
    cloudDensity: 0.56,
    starVisibility: 0.18,
    moonVisibility: 0.0,
    waterShallow: 0x2d7f8f,
    waterDeep: 0x1a264f,
    waterFoam: 0xffdfbe,
    waterSpecColor: 0xffb866,
    biolum: 0.08,
    hemiSky: 0xffa67a,
    hemiGround: 0x452d40,
    hemiIntensity: 0.85,
    fogColor: 0xe68468,
    fogDensity: 0.0027,
    bloomStrength: 0.36,
    lampFactor: 0.78,
    exposure: 1.02
  },
  night: {
    id: 'night',
    label: '荧光星夜',
    skyZenith: 0x050918,
    skyHorizon: 0x102849,
    skyNadir: 0x02060f,
    sunDir: new THREE.Vector3(0.45, 0.42, -0.78).normalize(),
    sunColor: 0x99c8ff,
    sunIntensity: 1.1,
    sunGlow: 0.4,
    cloudTint: 0x234168,
    cloudShadow: 0x0b172a,
    cloudDensity: 0.32,
    starVisibility: 1.0,
    moonVisibility: 1.0,
    waterShallow: 0x0a3d52,
    waterDeep: 0x041226,
    waterFoam: 0x3ef3ff,
    waterSpecColor: 0x8bd8ff,
    biolum: 1.0,
    hemiSky: 0x1a385c,
    hemiGround: 0x050e1a,
    hemiIntensity: 0.42,
    fogColor: 0x081629,
    fogDensity: 0.0031,
    bloomStrength: 0.44,
    lampFactor: 1.0,
    exposure: 0.96
  },
  dawn: {
    id: 'dawn',
    label: '朝霞微光',
    skyZenith: 0x42669f,
    skyHorizon: 0xffc8c0,
    skyNadir: 0x314569,
    sunDir: new THREE.Vector3(0.82, 0.19, -0.54).normalize(),
    sunColor: 0xffd7ba,
    sunIntensity: 2.35,
    sunGlow: 1.2,
    cloudTint: 0xffe9df,
    cloudShadow: 0x9d86ad,
    cloudDensity: 0.50,
    starVisibility: 0.12,
    moonVisibility: 0.3,
    waterShallow: 0x4cc3c9,
    waterDeep: 0x244f7e,
    waterFoam: 0xfff0ea,
    waterSpecColor: 0xffdfc4,
    biolum: 0.04,
    hemiSky: 0xffcbcf,
    hemiGround: 0x5c5b72,
    hemiIntensity: 0.95,
    fogColor: 0xdfb9c4,
    fogDensity: 0.0025,
    bloomStrength: 0.30,
    lampFactor: 0.45,
    exposure: 1.04
  }
};

export function createSkyDome() {
  const uniforms = {
    uTime: { value: 0 },
    uZenith: { value: new THREE.Color(PRESETS.sunny.skyZenith) },
    uHorizon: { value: new THREE.Color(PRESETS.sunny.skyHorizon) },
    uNadir: { value: new THREE.Color(PRESETS.sunny.skyNadir) },
    uSunDir: { value: PRESETS.sunny.sunDir.clone() },
    uSunColor: { value: new THREE.Color(PRESETS.sunny.sunColor) },
    uSunGlow: { value: PRESETS.sunny.sunGlow },
    uCloudTint: { value: new THREE.Color(PRESETS.sunny.cloudTint) },
    uCloudShadow: { value: new THREE.Color(PRESETS.sunny.cloudShadow) },
    uCloudDensity: { value: PRESETS.sunny.cloudDensity },
    uStars: { value: PRESETS.sunny.starVisibility },
    uMoon: { value: PRESETS.sunny.moonVisibility }
  };

  const vertexShader = /* glsl */ `
    varying vec3 vWorldDir;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldDir = normalize(position);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;

  const fragmentShader = /* glsl */ `
    uniform float uTime;
    uniform vec3 uZenith;
    uniform vec3 uHorizon;
    uniform vec3 uNadir;
    uniform vec3 uSunDir;
    uniform vec3 uSunColor;
    uniform float uSunGlow;
    uniform vec3 uCloudTint;
    uniform vec3 uCloudShadow;
    uniform float uCloudDensity;
    uniform float uStars;
    uniform float uMoon;
    varying vec3 vWorldDir;

    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
        u.y
      );
    }

    float fbm(vec2 p) {
      float v = 0.0;
      float a = 0.5;
      mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
      for (int i = 0; i < 5; i++) {
        v += a * noise(p);
        p = rot * p * 2.03 + vec2(1.7, 9.2);
        a *= 0.5;
      }
      return v;
    }

    void main() {
      vec3 dir = normalize(vWorldDir);
      float h = dir.y;

      // Sky gradient
      vec3 sky = h >= 0.0
        ? mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.58))
        : mix(uHorizon, uNadir, pow(clamp(-h, 0.0, 1.0), 0.45));

      // Horizon atmospheric glow band
      float band = exp(-abs(h) * 8.5);
      sky += uSunColor * band * 0.18 * uSunGlow;

      // Sun Mie glow + crisp disc
      float sunCos = max(dot(dir, normalize(uSunDir)), 0.0);
      float sunHalo = pow(sunCos, 10.0) * 0.42 * uSunGlow;
      float sunCorona = pow(sunCos, 96.0) * 0.85 * uSunGlow;
      float sunDisc = smoothstep(0.9983, 0.9994, sunCos);
      sky += uSunColor * (sunHalo + sunCorona);
      if (uMoon < 0.5) {
        sky = mix(sky, uSunColor * 2.0, sunDisc * (1.0 - uStars * 0.9));
      } else {
        // Moon disc with subtle craters
        float moonCos = max(dot(dir, normalize(uSunDir)), 0.0);
        float moonDisc = smoothstep(0.9978, 0.9986, moonCos);
        float crater = noise(dir.xy * 110.0 + dir.z * 60.0);
        vec3 moonCol = mix(vec3(0.75, 0.86, 1.0), vec3(1.15, 1.25, 1.38), crater);
        sky += vec3(0.35, 0.55, 0.85) * pow(moonCos, 18.0) * 0.45 * uMoon;
        sky = mix(sky, moonCol, moonDisc * uMoon);
      }

      // Twinkling stars in night/dusk
      if (uStars > 0.01 && h > 0.02) {
        vec2 starUv = dir.xz / (h + 0.18) * 140.0;
        vec2 cell = floor(starUv);
        vec2 f = fract(starUv) - 0.5;
        float rnd = hash(cell);
        if (rnd > 0.962) {
          float dist = length(f);
          float twinkle = 0.55 + 0.45 * sin(uTime * (2.0 + rnd * 4.0) + rnd * 80.0);
          float star = smoothstep(0.18, 0.0, dist) * twinkle * smoothstep(0.02, 0.25, h);
          vec3 sCol = mix(vec3(0.8, 0.9, 1.0), vec3(1.0, 0.92, 0.78), fract(rnd * 13.7));
          sky += sCol * star * uStars * 1.45;
        }
      }

      // Layered drifting FBM clouds
      if (h > 0.015) {
        vec2 cloudUv = dir.xz / (h + 0.22) * 1.45 + vec2(uTime * 0.018, uTime * 0.009);
        float n = fbm(cloudUv);
        float n2 = fbm(cloudUv * 2.1 - vec2(uTime * 0.011, -uTime * 0.006));
        float cloudShape = smoothstep(1.0 - uCloudDensity - 0.12, 1.0 - uCloudDensity + 0.28, n * 0.72 + n2 * 0.28);
        float fade = smoothstep(0.015, 0.22, h);
        float lit = clamp(0.45 + 0.65 * sunCos + 0.25 * (n - 0.4), 0.0, 1.0);
        vec3 cCol = mix(uCloudShadow, uCloudTint, lit);
        sky = mix(sky, cCol, cloudShape * fade * 0.82);
      }

      gl_FragColor = vec4(sky, 1.0);
    }
  `;

  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    side: THREE.BackSide,
    depthWrite: false
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(480, 48, 32), mat);
  mesh.renderOrder = -10;
  return { mesh, uniforms };
}

export function createOcean() {
  const uniforms = {
    uTime: { value: 0 },
    uShallowColor: { value: new THREE.Color(PRESETS.sunny.waterShallow) },
    uDeepColor: { value: new THREE.Color(PRESETS.sunny.waterDeep) },
    uFoamColor: { value: new THREE.Color(PRESETS.sunny.waterFoam) },
    uSunDir: { value: PRESETS.sunny.sunDir.clone() },
    uSunColor: { value: new THREE.Color(PRESETS.sunny.waterSpecColor) },
    uSkyHorizon: { value: new THREE.Color(PRESETS.sunny.skyHorizon) },
    uSkyZenith: { value: new THREE.Color(PRESETS.sunny.skyZenith) },
    uBiolum: { value: PRESETS.sunny.biolum }
  };

  const vertexShader = /* glsl */ `
    uniform float uTime;
    varying vec3 vWorldPos;
    varying vec3 vNormal;
    varying float vCrest;

    vec3 gerstner(vec2 p, vec2 dir, float steep, float wl, float t, inout vec3 tangent, inout vec3 binormal) {
      float k = 6.2831853 / wl;
      float c = sqrt(9.8 / k);
      vec2 d = normalize(dir);
      float f = k * (dot(d, p) - c * t);
      float a = steep / k;

      tangent += vec3(
        -d.x * d.x * (steep * sin(f)),
        d.x * (steep * cos(f)),
        -d.x * d.y * (steep * sin(f))
      );
      binormal += vec3(
        -d.x * d.y * (steep * sin(f)),
        d.y * (steep * cos(f)),
        -d.y * d.y * (steep * sin(f))
      );
      return vec3(d.x * a * cos(f), a * sin(f), d.y * a * cos(f));
    }

    void main() {
      vec4 baseWorld = modelMatrix * vec4(position, 1.0);
      vec2 xz = baseWorld.xz;

      // Attenuate wave height near far horizon for smooth edge
      float r = length(xz);
      float atten = 1.0 - smoothstep(180.0, 400.0, r);

      vec3 tangent = vec3(1.0, 0.0, 0.0);
      vec3 binormal = vec3(0.0, 0.0, 1.0);
      vec3 disp = vec3(0.0);

      disp += gerstner(xz, vec2(1.0, 0.35), 0.14 * atten, 24.0, uTime * 0.9, tangent, binormal);
      disp += gerstner(xz, vec2(-0.45, 0.9), 0.12 * atten, 15.0, uTime * 1.15, tangent, binormal);
      disp += gerstner(xz, vec2(0.75, -0.7), 0.09 * atten, 9.5, uTime * 1.35, tangent, binormal);
      disp += gerstner(xz, vec2(-0.85, -0.35), 0.07 * atten, 6.2, uTime * 1.6, tangent, binormal);

      vec3 finalPos = baseWorld.xyz + disp;
      vWorldPos = finalPos;
      vNormal = normalize(cross(binormal, tangent));
      vCrest = smoothstep(0.18, 0.72, disp.y);

      gl_Position = projectionMatrix * viewMatrix * vec4(finalPos, 1.0);
    }
  `;

  const fragmentShader = /* glsl */ `
    uniform float uTime;
    uniform vec3 uShallowColor;
    uniform vec3 uDeepColor;
    uniform vec3 uFoamColor;
    uniform vec3 uSunDir;
    uniform vec3 uSunColor;
    uniform vec3 uSkyHorizon;
    uniform vec3 uSkyZenith;
    uniform float uBiolum;

    varying vec3 vWorldPos;
    varying vec3 vNormal;
    varying float vCrest;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
        f.y
      );
    }

    void main() {
      vec2 xz = vWorldPos.xz;
      float r = length(xz);

      // Micro-ripple normal perturbation
      float n1 = noise(xz * 0.45 + vec2(uTime * 0.4, -uTime * 0.3));
      float n2 = noise(xz * 0.9 - vec2(uTime * 0.32, uTime * 0.48));
      vec3 N = normalize(vNormal + vec3((n1 - 0.5) * 0.14, 0.0, (n2 - 0.5) * 0.14));

      vec3 V = normalize(cameraPosition - vWorldPos);
      vec3 L = normalize(uSunDir);

      // Depth color gradient: turquoise lagoon around central island & boardwalk loop
      float lagoon = exp(-pow(max(r - 22.0, 0.0) / 56.0, 1.6));
      vec3 baseCol = mix(uDeepColor, uShallowColor, clamp(lagoon * 0.85 + vCrest * 0.25, 0.0, 1.0));

      // Fresnel reflection of sky
      float fresnel = pow(1.0 - max(dot(N, V), 0.0), 4.0);
      vec3 R = reflect(-V, N);
      vec3 skyRefl = mix(uSkyHorizon, uSkyZenith, clamp(R.y * 1.4, 0.0, 1.0));
      vec3 col = mix(baseCol, skyRefl, clamp(fresnel * 0.78 + 0.08, 0.0, 0.88));

      // Sun specular sparkle trail
      vec3 H = normalize(L + V);
      float specWide = pow(max(dot(N, H), 0.0), 64.0) * 0.35;
      float specSharp = pow(max(dot(N, H), 0.0), 360.0) * 2.1;
      col += uSunColor * (specWide + specSharp);

      // Animated shoreline foam ring around central lighthouse island (r ~ 24m)
      float islandRing = exp(-pow((r - 23.8) / 2.6, 2.0)) * (0.5 + 0.5 * sin(r * 2.8 - uTime * 2.4 + n1 * 3.0));
      float crestFoam = vCrest * smoothstep(0.45, 0.85, n1 * 0.6 + n2 * 0.4) * 0.72;
      float foam = clamp(islandRing * 0.95 + crestFoam, 0.0, 1.0);
      col = mix(col, uFoamColor, foam * 0.82);

      // Bioluminescent glowing cyan wave crests at night!
      if (uBiolum > 0.01) {
        float bioWave = smoothstep(0.32, 0.85, n1 * 0.5 + n2 * 0.5) * (vCrest * 0.9 + islandRing * 1.2);
        float bioPulse = 0.65 + 0.35 * sin(uTime * 2.2 + r * 0.25 + xz.x * 0.06);
        col += vec3(0.08, 0.95, 1.0) * bioWave * bioPulse * uBiolum * 1.35;
      }

      // Smooth horizon atmospheric blend
      float fogDist = length(cameraPosition.xz - xz);
      float fogFac = smoothstep(140.0, 420.0, fogDist);
      col = mix(col, uSkyHorizon, fogFac * 0.92);

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  const geo = new THREE.PlaneGeometry(920, 920, 180, 180);
  geo.rotateX(-Math.PI / 2);

  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = -2.85;
  mesh.receiveShadow = false;
  return { mesh, uniforms };
}
