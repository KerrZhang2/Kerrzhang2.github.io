// Ultra-Crisp 120Hz Three.js WebGL Engine for iPhone Pro (3x Retina)
// Seamless 13.6s Opening Choreography (strictly referencing Video 2 fluid tree build):
//   0.0s - 2.2s : Unified calligraphic "To кимчи" crystallizes in diamond stardust
//   2.0s - 4.2s : Silky camera glide as "To кимчи" flows into Video-2 S-curve silver wind ribbon
//   3.4s - 8.4s : C2-continuous 3D Bezier top-down sculpting (silver spruce boughs unfurling
//                 tier-by-tier, gold garlands weaving, sapphire bulbs, 64 ruby baubles & copper trunk)
//   8.0s - 10.6s: Wide orbital apex halo vortex contracting into dual-plane 5-pointed crystal star
//   10.2s - 13.6s: Emerald aurora borealis, arctic mountains, snow, greeting & 100+ Polaroids bloom

import * as THREE from './vendor/three.module.min.js';
import { ATLAS_GRID, buildPolaroidAtlases } from './imageProcessor.js';

export const INTRO_DURATION = 13.6;
const INTRO_WORD = 'To кимчи';

const PALETTES = {
  aurora: {
    foliageA: new THREE.Color('#eef5ff'),
    foliageB: new THREE.Color('#c5daf2'),
    foliageC: new THREE.Color('#8db2db'),
    garlandA: new THREE.Color('#f6d27a'),
    garlandB: new THREE.Color('#ffe8ab'),
    bulbA: new THREE.Color('#3ca8ff'),
    bulbB: new THREE.Color('#8ee6ff'),
    rubyA: new THREE.Color('#ff244e'),
    rubyB: new THREE.Color('#e0113a'),
    rubySpec: new THREE.Color('#ffb8c8'),
    trunkA: new THREE.Color('#cf7b46'),
    trunkB: new THREE.Color('#914d28'),
    star: new THREE.Color('#f7fbff'),
    auroraLow: new THREE.Color('#1ce8a8'),
    auroraMid: new THREE.Color('#1398b8'),
    auroraHigh: new THREE.Color('#2d377a'),
    bgTop: new THREE.Color('#020408'),
    bgBot: new THREE.Color('#050a12')
  },
  champagne: {
    foliageA: new THREE.Color('#fff3e0'),
    foliageB: new THREE.Color('#f3c978'),
    foliageC: new THREE.Color('#ec9ab6'),
    garlandA: new THREE.Color('#ffdc8a'),
    garlandB: new THREE.Color('#fff6dc'),
    bulbA: new THREE.Color('#ffd080'),
    bulbB: new THREE.Color('#fff4d4'),
    rubyA: new THREE.Color('#f082a4'),
    rubyB: new THREE.Color('#d45d84'),
    rubySpec: new THREE.Color('#ffe2ec'),
    trunkA: new THREE.Color('#b87444'),
    trunkB: new THREE.Color('#7d4926'),
    star: new THREE.Color('#fff1cc'),
    auroraLow: new THREE.Color('#c88b5a'),
    auroraMid: new THREE.Color('#874e6c'),
    auroraHigh: new THREE.Color('#2c244a'),
    bgTop: new THREE.Color('#05050a'),
    bgBot: new THREE.Color('#0d0910')
  },
  amber: {
    foliageA: new THREE.Color('#fff0d6'),
    foliageB: new THREE.Color('#f2ba63'),
    foliageC: new THREE.Color('#d9884c'),
    garlandA: new THREE.Color('#ffe094'),
    garlandB: new THREE.Color('#fff7e2'),
    bulbA: new THREE.Color('#ffb85c'),
    bulbB: new THREE.Color('#ffe6b0'),
    rubyA: new THREE.Color('#e64539'),
    rubyB: new THREE.Color('#b82820'),
    rubySpec: new THREE.Color('#ffc4b8'),
    trunkA: new THREE.Color('#a86234'),
    trunkB: new THREE.Color('#6e3d1e'),
    star: new THREE.Color('#ffe8b6'),
    auroraLow: new THREE.Color('#cf883c'),
    auroraMid: new THREE.Color('#804c2c'),
    auroraHigh: new THREE.Color('#261a18'),
    bgTop: new THREE.Color('#060404'),
    bgBot: new THREE.Color('#100a08')
  }
};

// Fullscreen Procedural Boreal Aurora + Layered Arctic Mountain Silhouettes
const AURORA_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.9999, 1.0);
  }
`;

const AURORA_FRAG = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uAurora;
  uniform float uMorph;
  uniform float uYaw;
  uniform vec3 uAuroraLow;
  uniform vec3 uAuroraMid;
  uniform vec3 uAuroraHigh;
  uniform vec3 uBgTop;
  uniform vec3 uBgBot;

  varying vec2 vUv;

  float hash11(float p) {
    p = fract(p * 0.1031);
    p *= p + 33.33;
    p *= p + p;
    return fract(p);
  }

  float noise1D(float x) {
    float i = floor(x);
    float f = fract(x);
    float u = f * f * (3.0 - 2.0 * f);
    return mix(hash11(i), hash11(i + 1.0), u);
  }

  float fbm1D(float x) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise1D(x);
      x *= 2.04;
      a *= 0.5;
    }
    return v;
  }

  vec3 computeAurora(vec2 uv, float t, float yawOffset) {
    float x = uv.x * 2.5 + yawOffset * 0.22;
    float y = uv.y;

    float arch = -0.055 * pow((uv.x - 0.5) * 2.0, 2.0);
    float wave1 = 0.54 + arch
      + 0.065 * sin(x * 2.1 + t * 0.22)
      + 0.042 * sin(x * 4.6 - t * 0.16)
      + 0.045 * (fbm1D(x * 2.8 + t * 0.08) - 0.5);

    float wave2 = 0.64 + arch * 0.8
      + 0.075 * sin(x * 1.5 - t * 0.18 + 1.9)
      + 0.038 * sin(x * 5.4 + t * 0.24)
      + 0.050 * (fbm1D(x * 3.5 - t * 0.06 + 7.3) - 0.5);

    float rays1 = 0.42 + 0.58 * fbm1D(x * 18.0 + sin(t * 0.14 + x * 2.0) * 1.4);
    float rays2 = 0.38 + 0.62 * fbm1D(x * 26.0 - t * 0.11 + 4.1);

    float d1 = y - wave1;
    float band1 = smoothstep(-0.08, 0.032, d1) * exp(-max(0.0, d1) * 3.4) * rays1;

    float d2 = y - wave2;
    float band2 = smoothstep(-0.09, 0.04, d2) * exp(-max(0.0, d2) * 2.9) * rays2 * 0.85;

    float verticalGrad1 = clamp(d1 * 2.4, 0.0, 1.0);
    float verticalGrad2 = clamp(d2 * 2.2, 0.0, 1.0);

    vec3 col1 = mix(uAuroraLow, uAuroraMid, smoothstep(0.0, 0.48, verticalGrad1));
    col1 = mix(col1, uAuroraHigh, smoothstep(0.45, 1.0, verticalGrad1));

    vec3 col2 = mix(uAuroraMid, uAuroraLow, 0.42);
    col2 = mix(col2, uAuroraHigh, smoothstep(0.32, 0.95, verticalGrad2));

    float framing = 0.78 + 0.22 * abs(uv.x - 0.5) * 2.0;
    return (col1 * band1 * 0.68 + col2 * band2 * 0.52) * framing;
  }

  void main() {
    vec2 uv = vUv;
    float auroraStrength = uAurora * (1.0 - uMorph * 0.68);

    vec3 col = mix(uBgBot, uBgTop, smoothstep(0.0, 0.85, uv.y));
    col += computeAurora(uv, uTime, uYaw) * auroraStrength;

    float mVis = auroraStrength;
    float mx = uv.x * 3.2 + uYaw * 0.12;
    float farRidge = 0.305
      + 0.056 * fbm1D(mx * 1.35 + 2.1)
      + 0.024 * abs(sin(mx * 2.2 + 0.6));
    float nearRidge = 0.255
      + 0.046 * fbm1D(mx * 2.05 + 9.4)
      + 0.016 * sin(mx * 3.5 - 1.1);

    float farMask = smoothstep(farRidge + 0.004, farRidge - 0.004, uv.y);
    float farRim = exp(-abs(uv.y - farRidge) * 140.0) * 0.11 * mVis;
    vec3 farMountainCol = mix(uBgBot, uAuroraMid * 0.14, 0.38);
    col = mix(col, farMountainCol, farMask * mVis * 0.88);
    col += uAuroraLow * farRim;

    float nearMask = smoothstep(nearRidge + 0.003, nearRidge - 0.003, uv.y);
    vec3 nearMountainCol = uBgTop * 0.95 + uAuroraMid * (0.022 * smoothstep(0.10, 0.26, uv.y));
    col = mix(col, nearMountainCol, nearMask * mVis * 0.96);

    float floorDist = length(vec2((uv.x - 0.5) * 1.75, (uv.y - 0.245) * 6.5));
    float floorPool = exp(-floorDist * floorDist * 4.0) * 0.11 * auroraStrength;
    col += mix(uAuroraLow, vec3(0.82, 0.92, 1.0), 0.55) * floorPool;

    gl_FragColor = vec4(col, 1.0);
  }
`;

// Unified 38K Razor-Sharp Particle Shader:
// 1. "To кимчи" -> 2. Silky S-Curve Wind Stream (Video 2 00:03-00:05)
// -> 3. C2-Continuous 3D Bezier Top-Down Tree Sculpting (Video 2 00:06-00:12)
// -> 4. Interactive Tree <-> Galaxy Morph (100% GPU, 120Hz zero-GC)
const PARTICLE_VERT = /* glsl */ `
  attribute vec3 aTreePos;
  attribute vec3 aGalaxyPos;
  attribute vec3 aWordPos;     // "To кимчи" coordinates (or halo start for kind=5)
  attribute vec3 aStreamOff;   // Local ribbon offset along Video-2 S-curve wind stream
  attribute float aWordOrder;  // 0..1 continuous CDF left-to-right across "To кимчи"
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aPhase;
  attribute float aSwirl;
  attribute float aBuildStart;
  attribute float aBuildDur;
  attribute float aKind;       // 0=foliage, 1=garland, 2=bulb, 3=ruby, 4=trunk, 5=halo, 6=star, 7=sky

  uniform float uTime;
  uniform float uIntroTime;
  uniform float uMorph;
  uniform float uPixelRatio;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vKind;

  float easeQuint(float x) {
    float c = clamp(x, 0.0, 1.0);
    return c * c * c * (c * (c * 6.0 - 15.0) + 10.0);
  }

  // Video 2 (00:03-00:06) silky flowing S-curve wind ribbon feeding progressively down the growing tree cone
  vec3 evalWindRibbon(float s, float ft, vec3 off, float phase, float timeSec) {
    float u = s * 1.15 + ft * 1.05;
    float coilAng = u * 4.6 - 0.95;

    float bodyTaper = pow(sin(clamp(s, 0.0, 1.0) * 3.14159265), 0.52);
    float thickness = 0.22 + 0.88 * bodyTaper;

    // Airy silk spiral radius — stays gracefully spread (never collapses into an overbright white clump!)
    float pinch = mix(1.0, 0.58, smoothstep(0.45, 1.0, ft));
    float rx = (1.92 + 0.28 * sin(u * 2.2)) * pinch;
    float rz = (1.68 + 0.24 * cos(u * 2.0)) * pinch;

    // Sweeps vertically along the entire tree column from apex (+4.2) down toward lower boughs (-2.6)
    float yClimb = mix(-2.65 + s * 6.45, -2.25 + s * 6.65, smoothstep(0.35, 1.0, ft));
    float swayX = sin(timeSec * 3.2 - s * 9.5 + phase * 1.6) * 0.16 * bodyTaper;
    float swayY = cos(timeSec * 2.8 - s * 8.2) * 0.13 * bodyTaper;

    vec3 spine = vec3(
      sin(coilAng) * rx + swayX,
      yClimb + swayY,
      cos(coilAng) * rz
    );

    float twist = s * 6.5 - timeSec * 1.8;
    float ct = cos(twist);
    float st = sin(twist);
    vec3 rotOff = vec3(
      off.x * ct - off.z * st,
      off.y,
      off.x * st + off.z * ct
    );

    return spine + rotOff * thickness * mix(1.0, 0.78, smoothstep(0.55, 1.0, ft));
  }

  // Quadratic 3D Bezier interpolation for buttery C2-continuous silk-ribbon trajectories
  vec3 bezier3(vec3 p0, vec3 p1, vec3 p2, float t) {
    float omt = 1.0 - t;
    return omt * omt * p0 + 2.0 * omt * t * p1 + t * t * p2;
  }

  void main() {
    float rawProg = clamp((uIntroTime - aBuildStart) / max(0.001, aBuildDur), 0.0, 1.0);
    float p = easeQuint(rawProg);

    vec3 builtPos = aTreePos;
    float introAlpha = 1.0;

    if (aKind < 0.5) {
      // =========================================================================
      // SEAMLESS 2-PHASE SILK FLOW ("To кимчи" -> Video 2 Wind Ribbon -> Spruce Tree):
      // 1. "To кимчи" crystallizes & shimmers (0.0-2.2s)
      // 2. Smooth left-to-right wind-ribbon lift-off converging toward apex (2.1-4.3s)
      // 3. Video-2 top-down helical 3D Bezier bough unfurling (3.3-8.2s)
      // =========================================================================
      float wordFadeIn = smoothstep(0.04, 0.85, uIntroTime - aWordOrder * 0.38);

      vec3 wordPos = aWordPos;
      wordPos.y += sin(uTime * 1.5 + aWordOrder * 7.2 + aPhase * 6.28) * 0.022;
      wordPos.z += cos(uTime * 1.2 + aWordOrder * 4.8) * 0.020;

      // Silky left-to-right lift from "To кимчи" into the rising silver wind ribbon
      float liftStart = 2.05 + aWordOrder * 0.65 + aPhase * 0.14;
      float toRibbon = easeQuint((uIntroTime - liftStart) / 1.35);

      float ribbonFlightT = clamp((uIntroTime - 2.15) / 3.35, 0.0, 1.0);
      vec3 ribbonPos = evalWindRibbon(aWordOrder, ribbonFlightT, aStreamOff, aPhase, uTime);

      // Smooth C2 arc lifting letters organically into the wind stream
      vec3 liftMid = mix(wordPos, ribbonPos, 0.5) + vec3(aSwirl * 0.55, 0.72, (aPhase - 0.4) * 1.25);
      vec3 preTreePos = bezier3(wordPos, liftMid, ribbonPos, toRibbon);

      // Video-2 Signature Fluid Tree Sculpting:
      // Each pine needle sweeps from the converging ribbon into a central luminous spire
      // slightly above its bough, then curls smoothly outward & downward into its evergreen frond!
      float hNorm = clamp((aTreePos.y + 3.15) / 7.75, 0.0, 1.0);
      float curlAng = aSwirl * 1.85 + (1.0 - hNorm) * 2.4;
      float cs = cos(curlAng);
      float sn = sin(curlAng);
      // Intermediate helical spire control point: tighter radius, lifted above final branch droop
      vec2 spunXZ = mat2(cs, -sn, sn, cs) * (aTreePos.xz * 0.42);
      vec3 treeCtrl = vec3(spunXZ.x, min(4.65, aTreePos.y + 1.15 + (1.0 - hNorm) * 0.45), spunXZ.y);

      builtPos = bezier3(preTreePos, treeCtrl, aTreePos, p);
      // Soft ethereal mist alpha while waiting in the wind stream; gleams full crispness as each bough crystallizes!
      float ribbonAlpha = mix(wordFadeIn, 0.44, toRibbon);
      introAlpha = mix(ribbonAlpha, 1.0, smoothstep(0.0, 0.55, p));
    } else if (aKind < 4.5) {
      // GOLD GARLANDS, SAPPHIRE BULBS, RUBY ORNAMENTS & COPPER TRUNK
      // Glide smoothly outward along matching helical Bezier curves right behind the silver boughs!
      float spiralAng = (1.0 - p) * aSwirl * 2.25;
      float cs = cos(spiralAng);
      float sn = sin(spiralAng);
      vec2 startXZ = mat2(cs, -sn, sn, cs) * (aTreePos.xz * (aKind > 3.5 ? 0.35 : 0.28));
      vec3 startPos = vec3(startXZ.x, aTreePos.y + (aKind > 3.5 ? -0.95 : 1.05), startXZ.y);
      vec3 midPos = vec3(
        (startPos.x + aTreePos.x) * 0.68,
        (startPos.y + aTreePos.y) * 0.5 + (aKind > 3.5 ? -0.15 : 0.35),
        (startPos.z + aTreePos.z) * 0.68
      );
      builtPos = bezier3(startPos, midPos, aTreePos, p);
      introAlpha = smoothstep(0.0, 0.32, rawProg);
    } else if (aKind < 5.5) {
      // VIDEO-2 WIDE ORBITAL APEX HALO VORTEX (00:11 - 00:12)
      float haloFadeIn = smoothstep(0.0, 0.16, rawProg);
      float spin = (1.0 - p) * 7.6 + uTime * 0.35;
      float cs = cos(spin);
      float sn = sin(spin);
      vec3 ringPos = mix(aWordPos, aTreePos, p);
      ringPos.xz = mat2(cs, -sn, sn, cs) * ringPos.xz;
      builtPos = ringPos;
      introAlpha = haloFadeIn * mix(0.94, 0.34, smoothstep(0.75, 1.0, rawProg));
    } else if (aKind < 6.5) {
      // CRISP 3D DUAL-PLANE 5-POINTED CRYSTAL TOPPER STAR
      float spin = (1.0 - p) * 4.0;
      float cs = cos(spin);
      float sn = sin(spin);
      vec3 starStart = aTreePos + vec3(0.0, 1.25 * (1.0 - p), 0.0);
      vec2 rel = starStart.xz * (1.0 + (1.0 - p) * 3.2);
      starStart.xz = mat2(cs, -sn, sn, cs) * rel;
      builtPos = starStart;
      introAlpha = smoothstep(0.0, 0.28, rawProg);
    } else {
      // DEEP PINPOINT NIGHT SKY STARS
      introAlpha = smoothstep(0.0, 1.4, uIntroTime + aPhase * 0.8);
    }

    // INTERACTIVE TREE <-> GALAXY MORPH
    float stagger = clamp((uMorph * 1.22) - (aPhase * 0.22), 0.0, 1.0);
    float m = stagger * stagger * (3.0 - 2.0 * stagger);

    vec3 pos = mix(builtPos, aGalaxyPos, m);
    if (m > 0.0005 && m < 0.9995) {
      float burst = sin(m * 3.14159265);
      float swirlAng = burst * aSwirl * 2.15;
      float cs = cos(swirlAng);
      float sn = sin(swirlAng);
      pos.xz = mat2(cs, -sn, sn, cs) * pos.xz;
      pos.y += burst * (aPhase - 0.5) * 1.45;
    }

    float twinkle = 0.62 + 0.38 * sin(uTime * (2.1 + aPhase * 3.6) + aPhase * 52.0);
    pos.y += sin(uTime * 1.15 + aPhase * 20.0) * (0.012 + 0.032 * m);

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;

    vColor = aColor;
    vKind = aKind;

    float baseAlpha = 0.92;
    if (aKind < 0.5) baseAlpha = 0.92;
    else if (aKind < 1.5) baseAlpha = 0.98;
    else if (aKind < 2.5) baseAlpha = 1.00;
    else if (aKind < 3.5) baseAlpha = 1.00;
    else if (aKind < 4.5) baseAlpha = 0.94;
    else if (aKind < 5.5) baseAlpha = 0.90;
    else if (aKind < 6.5) baseAlpha = 1.00;
    else baseAlpha = mix(0.68, 0.92, m);

    vAlpha = introAlpha * baseAlpha * (0.72 + 0.28 * twinkle);

    float dist = max(2.4, -mvPos.z);
    float sizeBoost = mix(1.0, 1.18, m);
    float pxSize = (aSize * sizeBoost * uPixelRatio * 34.0) / dist;
    float maxPx = (aKind > 1.5 && aKind < 3.5 || aKind > 5.5 && aKind < 6.5) ? (5.4 * uPixelRatio) : (2.9 * uPixelRatio);
    gl_PointSize = clamp(pxSize, 1.3 * max(1.0, uPixelRatio * 0.5), maxPx);
  }
`;

const PARTICLE_FRAG = /* glsl */ `
  precision highp float;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vKind;

  void main() {
    if (vAlpha < 0.01) discard;

    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;

    float disc = smoothstep(0.44, 0.08, d);
    float pinpoint = exp(-d * d * 68.0);
    float intensity = disc * 0.84 + pinpoint * 0.72;

    if ((vKind > 1.5 && vKind < 2.5) || (vKind > 5.5 && vKind < 6.5)) {
      float crossRay = exp(-abs(uv.x) * 28.0) * exp(-abs(uv.y) * 5.0)
                     + exp(-abs(uv.y) * 28.0) * exp(-abs(uv.x) * 5.0);
      intensity += crossRay * 0.58;
    }

    float whiteMix = (vKind > 2.5 && vKind < 3.5) ? 0.12 : 0.40;
    vec3 col = mix(vColor, vec3(1.0, 0.99, 0.97), pinpoint * whiteMix);

    gl_FragColor = vec4(col * intensity, clamp(intensity * vAlpha, 0.0, 1.0));
  }
`;

// Crisp Optical Core Glint for 5-Pointed Crystal Star
const STAR_GLINT_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const STAR_GLINT_FRAG = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform float uReveal;
  uniform float uMorph;
  uniform vec3 uColor;
  varying vec2 vUv;

  void main() {
    if (uReveal < 0.01) discard;
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r > 1.0) discard;

    float pulse = 0.90 + 0.10 * sin(uTime * 3.1);
    float hRay = exp(-abs(p.y) * 36.0) * exp(-abs(p.x) * 2.6);
    float vRay = exp(-abs(p.x) * 36.0) * exp(-abs(p.y) * 2.6);
    vec2 pd = vec2(p.x * 0.7071 - p.y * 0.7071, p.x * 0.7071 + p.y * 0.7071);
    float diag = (exp(-abs(pd.y) * 44.0) * exp(-abs(pd.x) * 4.8)
                + exp(-abs(pd.x) * 44.0) * exp(-abs(pd.y) * 4.8)) * 0.35;

    float core = exp(-r * r * 36.0) * 0.92 + exp(-r * r * 8.0) * 0.18;
    float alpha = (core + (hRay + vRay + diag) * 0.65) * pulse * uReveal;
    alpha *= smoothstep(1.0, 0.15, r);

    vec3 col = mix(uColor, vec3(1.0, 1.0, 1.0), clamp(core * 0.75, 0.0, 1.0));
    gl_FragColor = vec4(col * alpha, clamp(alpha, 0.0, 1.0));
  }
`;

// Instanced Polaroid Card shader
const POLAROID_VERT = /* glsl */ `
  attribute vec2 aUvOffset;
  varying vec2 vUv;
  varying float vDepth;

  void main() {
    float tileStep = 1.0 / ${ATLAS_GRID.toFixed(1)};
    vec2 localUv = vec2(uv.x, 1.0 - uv.y);
    vUv = vec2(
      aUvOffset.x + localUv.x * tileStep,
      1.0 - (aUvOffset.y + localUv.y * tileStep)
    );
    vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    vDepth = -mvPos.z;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const POLAROID_FRAG = /* glsl */ `
  precision highp float;
  uniform sampler2D uAtlas;
  uniform float uOpacity;
  varying vec2 vUv;
  varying float vDepth;

  void main() {
    if (uOpacity < 0.01) discard;
    vec4 tex = texture2D(uAtlas, vUv);
    if (tex.a < 0.08) discard;
    float depthFade = clamp(1.18 - (vDepth - 7.5) * 0.022, 0.56, 1.04);
    gl_FragColor = vec4(tex.rgb * depthFade, tex.a * uOpacity);
  }
`;

// Crisp Ambient Arctic Snowfall
const SNOW_VERT = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uOpacity;
  varying float vAlpha;

  void main() {
    vec3 p = position;
    float fall = mod(p.y - uTime * (0.24 + aPhase * 0.18) + 9.0, 18.0) - 9.0;
    p.y = fall;
    p.x += sin(uTime * 0.52 + aPhase * 12.0) * 0.32;
    p.z += cos(uTime * 0.45 + aPhase * 9.0) * 0.22;

    vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPos;
    float dist = max(2.5, -mvPos.z);
    gl_PointSize = clamp((aSize * uPixelRatio * 34.0) / dist, 1.1, 4.5 * uPixelRatio);
    vAlpha = uOpacity * (0.22 + 0.36 * (0.5 + 0.5 * sin(uTime * 1.4 + aPhase * 20.0)));
  }
`;

const SNOW_FRAG = /* glsl */ `
  precision highp float;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float a = smoothstep(0.46, 0.08, d) * vAlpha;
    gl_FragColor = vec4(0.92, 0.96, 1.0, a);
  }
`;

async function loadCalligraphyFonts() {
  if (typeof FontFace === 'undefined') return;
  const specs = [
    {
      url: new URL('../styles/fonts/marck-script-latin-400.woff2', import.meta.url).href,
      unicodeRange: 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-206F'
    },
    {
      url: new URL('../styles/fonts/marck-script-cyrillic-400.woff2', import.meta.url).href,
      unicodeRange: 'U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116'
    }
  ];
  await Promise.all(
    specs.map(async (s) => {
      try {
        const face = new FontFace(
          'Marck Script',
          `url("${s.url}") format("woff2")`,
          { weight: '400', style: 'normal', unicodeRange: s.unicodeRange }
        );
        const loaded = await face.load();
        document.fonts.add(loaded);
      } catch {
        // Ignore if a subset fails
      }
    })
  );
}

function sampleCalligraphyPoints(word, count) {
  const cw = 1560;
  const ch = 480;
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  ctx.clearRect(0, 0, cw, ch);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3.5;
  ctx.lineJoin = 'round';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '400 248px "Marck Script", "Snell Roundhand", "Didot", Georgia, serif';

  ctx.fillText(word, cw * 0.5, ch * 0.52);
  ctx.strokeText(word, cw * 0.5, ch * 0.52);

  const img = ctx.getImageData(0, 0, cw, ch).data;
  const edgePts = [];
  const fillPts = [];
  let minX = cw;
  let maxX = 0;
  let minY = ch;
  let maxY = 0;

  const step = 2;
  for (let y = step; y < ch - step; y += step) {
    for (let x = step; x < cw - step; x += step) {
      const a = img[(y * cw + x) * 4 + 3];
      if (a > 64) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;

        const aL = img[(y * cw + (x - step)) * 4 + 3];
        const aR = img[(y * cw + (x + step)) * 4 + 3];
        const aU = img[((y - step) * cw + x) * 4 + 3];
        const aD = img[((y + step) * cw + x) * 4 + 3];
        if (aL < 64 || aR < 64 || aU < 64 || aD < 64) edgePts.push(x, y);
        else fillPts.push(x, y);
      }
    }
  }

  const outPos = new Float32Array(count * 3);
  const outOrder = new Float32Array(count);

  const spanX = Math.max(1, maxX - minX);
  const midX = (minX + maxX) * 0.5;
  const midY = (minY + maxY) * 0.5;

  const targetWidth = 5.25;
  const scale = targetWidth / spanX;
  const centerY = 0.08;

  const edgeNum = edgePts.length / 2;
  const fillNum = fillPts.length / 2;

  // O(N) CDF x-histogram ensures strictly monotone left-to-right sweep with ZERO gap over the space character
  const colCounts = new Uint32Array(cw);
  for (let i = 0; i < count; i++) {
    let sx = midX;
    let sy = midY;
    if (edgeNum > 0 && (fillNum === 0 || Math.random() < 0.48)) {
      const pick = Math.floor(Math.random() * edgeNum) * 2;
      sx = edgePts[pick] + (Math.random() - 0.5) * 1.5;
      sy = edgePts[pick + 1] + (Math.random() - 0.5) * 1.5;
    } else if (fillNum > 0) {
      const pick = Math.floor(Math.random() * fillNum) * 2;
      sx = fillPts[pick] + (Math.random() - 0.5) * 2.0;
      sy = fillPts[pick + 1] + (Math.random() - 0.5) * 2.0;
    }

    outPos[i * 3] = (sx - midX) * scale;
    outPos[i * 3 + 1] = -(sy - midY) * scale + centerY;
    outPos[i * 3 + 2] = (Math.random() - 0.5) * 0.22;

    const bx = Math.max(0, Math.min(cw - 1, Math.round(sx)));
    outOrder[i] = bx;
    colCounts[bx]++;
  }

  const colPrefix = new Float32Array(cw);
  let acc = 0;
  for (let x = 0; x < cw; x++) {
    colPrefix[x] = acc;
    acc += colCounts[x];
  }
  const invTotal = 1 / Math.max(1, acc);
  for (let i = 0; i < count; i++) {
    const bx = outOrder[i] | 0;
    outOrder[i] = Math.min(1, (colPrefix[bx] + Math.random() * colCounts[bx]) * invTotal);
  }

  return { positions: outPos, orders: outOrder };
}

export class ChristmasTreeScene {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.onPhotoTap = callbacks.onPhotoTap || (() => {});
    this.onModeChange = callbacks.onModeChange || (() => {});
    this.onFirstInteract = callbacks.onFirstInteract || (() => {});
    this.onIntroProgress = callbacks.onIntroProgress || (() => {});
    this.onIntroComplete = callbacks.onIntroComplete || (() => {});

    this.paletteKey = 'aurora';
    this.autoRotate = true;
    this.showSnow = true;
    this.showMeteors = true;
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.introTime = this.reducedMotion ? INTRO_DURATION : 0;
    this.introDone = this.reducedMotion;
    this.polaroidReveal = this.reducedMotion ? 1 : 0;

    this.morph = 0;
    this.targetMorph = 0;
    this.isGalaxy = false;

    this.yaw = 0;
    this.targetYaw = 0;
    this.pitch = 0.03;
    this.targetPitch = 0.03;
    this.yawVel = 0;
    this.zoomDist = 17.8;
    this.targetZoomDist = 17.8;

    this.polaroidMeshes = [];
    this.polaroidTextures = [];
    this.cardItems = [];

    this.activePointers = new Map();
    this.isDragging = false;
    this.isPinching = false;
    this.pinchStartDist = 0;
    this.pinchStartMorph = 0;
    this.lastX = 0;
    this.lastY = 0;
    this.dragMoved = 0;
    this.pointerDownTime = 0;
    this.lastTapTime = 0;
    this.hasInteracted = false;
    this.gestureSteerUntil = 0;

    // Zero-GC scratch objects for locked 120Hz ProMotion
    this.tempObj = new THREE.Object3D();
    this.tempCamLocal = new THREE.Vector3();
    this.tempProj = new THREE.Vector3();
    this.lastFrameTime = performance.now();
    this.elapsed = 0;
    this.rafId = null;

    this.initRenderer();
    this.buildAuroraBackdrop();
    this.buildParticles();
    this.buildStarGlint();
    this.buildSnow();
    this.buildMeteors();
    this.bindEvents();
    this.resize();

    this.hydrateWordCalligraphy();

    if (this.reducedMotion) {
      this.onIntroProgress(INTRO_DURATION, INTRO_DURATION);
      this.onIntroComplete();
    }
    this.animate(performance.now());
  }

  async hydrateWordCalligraphy() {
    await loadCalligraphyFonts();
    if (!this.particleGeometry) return;

    const sampled = sampleCalligraphyPoints(INTRO_WORD, this.foliageCount);
    const wordAttr = this.particleGeometry.getAttribute('aWordPos');
    const orderAttr = this.particleGeometry.getAttribute('aWordOrder');
    const wordArr = wordAttr.array;
    const orderArr = orderAttr.array;

    for (let i = 0; i < this.foliageCount; i++) {
      wordArr[i * 3] = sampled.positions[i * 3];
      wordArr[i * 3 + 1] = sampled.positions[i * 3 + 1];
      wordArr[i * 3 + 2] = sampled.positions[i * 3 + 2];
      orderArr[i] = sampled.orders[i];
    }
    wordAttr.needsUpdate = true;
    orderAttr.needsUpdate = true;
  }

  initRenderer() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 3);
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
      stencil: false
    });
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setClearColor(PALETTES[this.paletteKey].bgTop, 1);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(45, 390 / 844, 0.1, 150);
    this.camera.position.set(0, 0.45, this.zoomDist);

    this.worldGroup = new THREE.Group();
    this.worldGroup.position.y = 0.12;
    this.scene.add(this.worldGroup);
  }

  buildAuroraBackdrop() {
    const p = PALETTES[this.paletteKey];
    const geo = new THREE.PlaneGeometry(2, 2);
    this.auroraMaterial = new THREE.ShaderMaterial({
      vertexShader: AURORA_VERT,
      fragmentShader: AURORA_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uAurora: { value: this.reducedMotion ? 1.0 : 0.0 },
        uMorph: { value: 0 },
        uYaw: { value: 0 },
        uAuroraLow: { value: p.auroraLow.clone() },
        uAuroraMid: { value: p.auroraMid.clone() },
        uAuroraHigh: { value: p.auroraHigh.clone() },
        uBgTop: { value: p.bgTop.clone() },
        uBgBot: { value: p.bgBot.clone() }
      },
      depthTest: false,
      depthWrite: false
    });
    this.auroraMesh = new THREE.Mesh(geo, this.auroraMaterial);
    this.auroraMesh.frustumCulled = false;
    this.auroraMesh.renderOrder = -10;
    this.scene.add(this.auroraMesh);
  }

  buildParticles() {
    const foliageCount = 23500;
    const garlandCount = 4300;
    const bulbCount = 1500;
    const rubyBaubles = 64;
    const ptsPerBauble = 34;
    const rubyCount = rubyBaubles * ptsPerBauble;
    const trunkCount = 1500;
    const haloCount = 2100;
    const starCount = 924;
    const skyCount = 1800;

    this.foliageCount = foliageCount;

    const total =
      foliageCount +
      garlandCount +
      bulbCount +
      rubyCount +
      trunkCount +
      haloCount +
      starCount +
      skyCount;

    const treePos = new Float32Array(total * 3);
    const galaxyPos = new Float32Array(total * 3);
    const wordPos = new Float32Array(total * 3);
    const streamOff = new Float32Array(total * 3);
    const wordOrder = new Float32Array(total);
    const colors = new Float32Array(total * 3);
    const sizes = new Float32Array(total);
    const phases = new Float32Array(total);
    const swirls = new Float32Array(total);
    const buildStart = new Float32Array(total);
    const buildDur = new Float32Array(total);
    const kinds = new Float32Array(total);

    this.particleCount = total;
    this.particleColorSeeds = new Float32Array(total);
    this.particleSubSeeds = new Float32Array(total);
    this.particleKinds = kinds;

    const initialWord = sampleCalligraphyPoints(INTRO_WORD, foliageCount);

    const treeHeight = 7.75;
    const baseY = -3.15;
    const baseRadius = 3.08;
    const apexY = baseY + treeHeight;

    // Video-2 tree formation flows right out of the "To кимчи" wind ribbon at t = 3.35s!
    const T_SHIFT = 1.45;

    const writeGalaxyPos = (idx, isCoreBias = false) => {
      const i3 = idx * 3;
      if (isCoreBias || Math.random() < 0.12) {
        const r = 0.25 + Math.pow(Math.random(), 1.45) * 3.6;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        galaxyPos[i3] = r * Math.sin(phi) * Math.cos(theta);
        galaxyPos[i3 + 1] = r * Math.cos(phi) * 0.58;
        galaxyPos[i3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      } else if (Math.random() < 0.74) {
        const arms = 4;
        const armIdx = idx % arms;
        const r = 1.8 + Math.pow(Math.random(), 0.72) * 14.5;
        const armAngle = (armIdx / arms) * Math.PI * 2;
        const spin = r * 0.42;
        const spread = (Math.random() - 0.5) * (0.52 + r * 0.16);
        const angle = armAngle + spin + spread;
        const thickness = (Math.random() - 0.5) * (1.25 + r * 0.20);

        const gx = Math.cos(angle) * r;
        const gy = thickness;
        const gz = Math.sin(angle) * r;
        const tiltX = 0.55;
        const tiltZ = -0.22;
        const y1 = gy * Math.cos(tiltX) - gz * Math.sin(tiltX);
        const z1 = gy * Math.sin(tiltX) + gz * Math.cos(tiltX);
        const x2 = gx * Math.cos(tiltZ) - y1 * Math.sin(tiltZ);
        const y2 = gx * Math.sin(tiltZ) + y1 * Math.cos(tiltZ);

        galaxyPos[i3] = x2;
        galaxyPos[i3 + 1] = y2;
        galaxyPos[i3 + 2] = z1;
      } else {
        const r = 5.2 + Math.random() * 17.0;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        galaxyPos[i3] = r * Math.sin(phi) * Math.cos(theta);
        galaxyPos[i3 + 1] = r * Math.cos(phi);
        galaxyPos[i3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      }
    };

    let idx = 0;

    // 1. SCULPTED FEATHERY SILVER SPRUCE BOUGHS (23,500 — form "To кимчи", Video-2 Wind Ribbon & Spruce Tree)
    const branchCount = 190;
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    const branchTips = [];

    for (let i = 0; i < foliageCount; i++, idx++) {
      const i3 = idx * 3;
      const h = 1.0 - Math.sqrt(Math.random());
      const bIndex = Math.min(branchCount - 1, Math.floor((1.0 - h) * branchCount));
      const bh = 1.0 - (bIndex / branchCount);

      const tierProfile = Math.pow(1.0 - bh, 0.88) * baseRadius * (1.0 + 0.12 * Math.sin(bh * 34.0));
      const bAngle = bIndex * goldenAngle + (bIndex % 7) * 0.08;
      const bRootY = baseY + bh * treeHeight;

      const u = Math.pow(Math.random(), 0.48);
      const r = Math.max(0.03, tierProfile * u);

      const droop = (0.46 * u * u - 0.14 * u * u * u) * (1.0 - bh * 0.62);
      const windSweep = u * 0.48 * (bIndex % 2 === 0 ? 1 : -1);
      const angle = bAngle + windSweep;

      const isSpine = Math.random() < 0.38;
      const frondSide = isSpine
        ? (Math.random() - 0.5) * 0.06
        : (Math.random() < 0.5 ? 1 : -1) * Math.pow(Math.random(), 0.72) * (0.28 * (1.0 - bh * 0.45)) * (0.35 + 0.65 * u);
      const frondVert = isSpine
        ? (Math.random() - 0.5) * 0.05
        : (Math.random() - 0.5) * (0.20 * (1.0 - bh * 0.42));

      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const px = cosA * r - sinA * frondSide;
      const pz = sinA * r + cosA * frondSide;
      const py = bRootY - droop + frondVert;

      treePos[i3] = px;
      treePos[i3 + 1] = py;
      treePos[i3 + 2] = pz;

      if (branchTips.length < 320 && u > 0.76 && u < 0.98 && bh > 0.06 && bh < 0.92 && Math.random() < 0.035) {
        branchTips.push({ x: px, y: py, z: pz, h: bh });
      }

      wordPos[i3] = initialWord.positions[i3];
      wordPos[i3 + 1] = initialWord.positions[i3 + 1];
      wordPos[i3 + 2] = initialWord.positions[i3 + 2];
      wordOrder[idx] = initialWord.orders[i];

      // Silky Video-2 wind stream cross-section (dense luminous core + wispy outer stardust)
      const crossAng = Math.random() * Math.PI * 2;
      const isWisp = Math.random() < 0.30;
      const crossR = isWisp
        ? (0.45 + Math.pow(Math.random(), 1.4) * 0.82)
        : (Math.pow(Math.random(), 1.35) * 0.50);
      streamOff[i3] = Math.cos(crossAng) * crossR;
      streamOff[i3 + 1] = (Math.random() - 0.5) * (isWisp ? 0.88 : 0.42);
      streamOff[i3 + 2] = Math.sin(crossAng) * crossR;

      writeGalaxyPos(idx, u < 0.22 && Math.random() < 0.5);

      this.particleColorSeeds[idx] = Math.random();
      this.particleSubSeeds[idx] = isSpine ? 0.9 : u;
      kinds[idx] = 0;
      phases[idx] = Math.random();
      swirls[idx] = (Math.random() < 0.5 ? 1 : -1) * (0.65 + Math.random() * 0.75);

      // Strict Video-2 progressive top-down bough unfurling (t = 3.15s apex -> 6.05s base, silky Bezier settle!)
      buildStart[idx] = T_SHIFT + 1.70 + (1.0 - bh) * 2.75 + u * 0.44 + Math.random() * 0.18;
      buildDur[idx] = 1.40 + Math.random() * 0.40;

      const isFrostGlint = (isSpine || u > 0.78) && Math.random() < 0.24;
      sizes[idx] = isFrostGlint ? (1.35 + Math.random() * 0.58) : (0.68 + Math.random() * 0.56);
    }

    // 2. WOVEN SCALLOPED GOLD GARLANDS (4,300)
    const garlandStrands = 4;
    for (let i = 0; i < garlandCount; i++, idx++) {
      const i3 = idx * 3;
      const strand = i % garlandStrands;
      const t = i / garlandCount;
      const h = 1.0 - t * 0.94;
      const turns = 5.2;
      const baseAngle = t * Math.PI * 2 * turns + (strand / garlandStrands) * Math.PI * 2;
      const maxR = Math.pow(1.0 - h, 0.88) * (baseRadius + 0.08);
      const sag = Math.abs(Math.sin(t * Math.PI * 16.0)) * 0.16 * (1.0 - h * 0.5);
      const r = maxR + (Math.random() - 0.5) * 0.075;

      treePos[i3] = Math.cos(baseAngle) * r;
      treePos[i3 + 1] = baseY + h * treeHeight - sag + (Math.random() - 0.5) * 0.06;
      treePos[i3 + 2] = Math.sin(baseAngle) * r;

      writeGalaxyPos(idx, Math.random() < 0.2);

      this.particleColorSeeds[idx] = Math.random();
      kinds[idx] = 1;
      phases[idx] = Math.random();
      swirls[idx] = 1.15 + Math.random() * 0.45;
      buildStart[idx] = T_SHIFT + 3.25 + t * 2.55 + Math.random() * 0.16;
      buildDur[idx] = 1.15 + Math.random() * 0.35;
      sizes[idx] = 0.72 + Math.random() * 0.65;
    }

    // 3. SAPPHIRE / ICE-BLUE MICRO FAIRY BULBS (1,500)
    for (let i = 0; i < bulbCount; i++, idx++) {
      const i3 = idx * 3;
      const h = 0.05 + Math.pow(Math.random(), 0.78) * 0.91;
      const maxR = Math.pow(1.0 - h, 0.88) * baseRadius;
      const r = maxR * (0.64 + 0.38 * Math.random());
      const angle = Math.random() * Math.PI * 2;

      treePos[i3] = Math.cos(angle) * r;
      treePos[i3 + 1] = baseY + h * treeHeight + (Math.random() - 0.5) * 0.14;
      treePos[i3 + 2] = Math.sin(angle) * r;

      writeGalaxyPos(idx, false);

      this.particleColorSeeds[idx] = Math.random();
      kinds[idx] = 2;
      phases[idx] = Math.random();
      swirls[idx] = -0.95 - Math.random() * 0.5;
      buildStart[idx] = T_SHIFT + 4.15 + (1.0 - h) * 2.15 + Math.random() * 0.22;
      buildDur[idx] = 0.92 + Math.random() * 0.28;
      sizes[idx] = 1.25 + Math.random() * 0.95;
    }

    // 4. CLUSTERED RUBY-CRIMSON GLASS ORNAMENTS (64 baubles)
    for (let b = 0; b < rubyBaubles; b++) {
      let cx, cy, cz, bh;
      if (b < branchTips.length) {
        const tip = branchTips[Math.floor((b / rubyBaubles) * branchTips.length)];
        cx = tip.x * 1.03;
        cy = tip.y - 0.08;
        cz = tip.z * 1.03;
        bh = tip.h;
      } else {
        bh = 0.08 + (b / rubyBaubles) * 0.82;
        const ang = b * goldenAngle * 1.7;
        const rad = Math.pow(1.0 - bh, 0.88) * baseRadius * 0.98;
        cx = Math.cos(ang) * rad;
        cy = baseY + bh * treeHeight;
        cz = Math.sin(ang) * rad;
      }

      const baubleR = 0.118 + (b % 4) * 0.016;
      const baubleStart = T_SHIFT + 4.65 + (1.0 - bh) * 2.05;

      for (let p = 0; p < ptsPerBauble; p++, idx++) {
        const i3 = idx * 3;
        const phi = Math.acos(1 - 2 * ((p + 0.5) / ptsPerBauble));
        const theta = p * goldenAngle;
        const ox = Math.sin(phi) * Math.cos(theta) * baubleR;
        const oy = Math.cos(phi) * baubleR;
        const oz = Math.sin(phi) * Math.sin(theta) * baubleR;

        treePos[i3] = cx + ox;
        treePos[i3 + 1] = cy + oy;
        treePos[i3 + 2] = cz + oz;

        writeGalaxyPos(idx, false);

        this.particleColorSeeds[idx] = (oy > baubleR * 0.52 && ox > 0) ? 0.95 : Math.random() * 0.78;
        kinds[idx] = 3;
        phases[idx] = (b * 0.13 + p * 0.02) % 1;
        swirls[idx] = 0.85;
        buildStart[idx] = baubleStart + Math.random() * 0.12;
        buildDur[idx] = 0.85;
        sizes[idx] = (oy > baubleR * 0.52 && ox > 0) ? 1.65 : (1.22 + Math.random() * 0.48);
      }
    }

    // 5. BURNISHED COPPER-BRONZE TRUNK (1,500)
    for (let i = 0; i < trunkCount; i++, idx++) {
      const i3 = idx * 3;
      const t = Math.random();
      const y = baseY - 0.72 + t * 1.15;
      const trunkR = (0.34 - t * 0.10) * (0.72 + 0.28 * Math.random());
      const ang = Math.random() * Math.PI * 2;

      treePos[i3] = Math.cos(ang) * trunkR;
      treePos[i3 + 1] = y;
      treePos[i3 + 2] = Math.sin(ang) * trunkR;

      writeGalaxyPos(idx, false);

      this.particleColorSeeds[idx] = Math.random();
      kinds[idx] = 4;
      phases[idx] = Math.random();
      swirls[idx] = -0.65;
      buildStart[idx] = T_SHIFT + 5.55 + t * 0.65 + Math.random() * 0.14;
      buildDur[idx] = 0.95;
      sizes[idx] = 0.65 + Math.random() * 0.48;
    }

    // 6. VIDEO-2 SWEEPING ORBITAL APEX HALO VORTEX (2,100)
    for (let i = 0; i < haloCount; i++, idx++) {
      const i3 = idx * 3;
      const frac = i / haloCount;
      const wideR = 1.65 + Math.pow(Math.random(), 0.7) * 4.4;
      const wideAng = frac * Math.PI * 2 * 6.0 + Math.random() * 0.5;
      const wideY = apexY + 0.18 + (Math.random() - 0.5) * 0.42;

      wordPos[i3] = Math.cos(wideAng) * wideR;
      wordPos[i3 + 1] = wideY;
      wordPos[i3 + 2] = Math.sin(wideAng) * wideR;

      if (i % 3 === 0) {
        const floorR = 1.45 + Math.random() * 2.45;
        const fAng = Math.random() * Math.PI * 2;
        treePos[i3] = Math.cos(fAng) * floorR;
        treePos[i3 + 1] = baseY - 0.72 + (Math.random() - 0.5) * 0.08;
        treePos[i3 + 2] = Math.sin(fAng) * floorR;
      } else {
        const finalR = 0.55 + Math.pow(Math.random(), 0.6) * 2.15;
        const fAng = Math.random() * Math.PI * 2;
        treePos[i3] = Math.cos(fAng) * finalR;
        treePos[i3 + 1] = apexY + 0.16 + (Math.random() - 0.5) * 0.18;
        treePos[i3 + 2] = Math.sin(fAng) * finalR;
      }

      writeGalaxyPos(idx, Math.random() < 0.35);

      this.particleColorSeeds[idx] = Math.random();
      kinds[idx] = 5;
      phases[idx] = Math.random();
      swirls[idx] = 1.35;
      buildStart[idx] = T_SHIFT + 6.50 + frac * 0.85;
      buildDur[idx] = 1.75;
      sizes[idx] = 0.52 + Math.random() * 0.58;
    }

    // 7. CRISP 3D DUAL-PLANE 5-POINTED CRYSTAL TOPPER STAR (924)
    const outerR = 0.52;
    const innerR = 0.21;
    const starCenterY = apexY + 0.28;
    const starVerts = [];
    for (let k = 0; k < 10; k++) {
      const a = Math.PI * 0.5 + (k * Math.PI) / 5;
      const rad = k % 2 === 0 ? outerR : innerR;
      starVerts.push({ x: Math.cos(a) * rad, y: Math.sin(a) * rad });
    }

    for (let i = 0; i < starCount; i++, idx++) {
      const i3 = idx * 3;
      const planeRot = (i % 2 === 0) ? 0 : Math.PI * 0.5;
      const cosR = Math.cos(planeRot);
      const sinR = Math.sin(planeRot);

      let lx = 0;
      let ly = 0;
      let lz = 0;

      if (i < starCount * 0.72) {
        const seg = Math.floor(i / 2) % 10;
        const v0 = starVerts[seg];
        const v1 = starVerts[(seg + 1) % 10];
        const t = Math.random();
        lx = v0.x + (v1.x - v0.x) * t + (Math.random() - 0.5) * 0.014;
        ly = v0.y + (v1.y - v0.y) * t + (Math.random() - 0.5) * 0.014;
        lz = (Math.random() - 0.5) * 0.025;
      } else {
        const seg = Math.floor(i / 2) % 10;
        const v = starVerts[seg];
        const t = Math.pow(Math.random(), 0.72);
        lx = v.x * t + (Math.random() - 0.5) * 0.015;
        ly = v.y * t + (Math.random() - 0.5) * 0.015;
        lz = (1.0 - t) * 0.12 * (i % 3 === 0 ? 1 : -1);
      }

      const sx = lx * cosR - lz * sinR;
      const sz = lx * sinR + lz * cosR;

      treePos[i3] = sx;
      treePos[i3 + 1] = starCenterY + ly;
      treePos[i3 + 2] = sz;

      writeGalaxyPos(idx, true);

      this.particleColorSeeds[idx] = Math.random();
      kinds[idx] = 6;
      phases[idx] = Math.random();
      swirls[idx] = 1.0;
      buildStart[idx] = T_SHIFT + 7.35 + Math.random() * 0.42;
      buildDur[idx] = 1.05;
      sizes[idx] = (i < starCount * 0.72) ? (1.12 + Math.random() * 0.48) : (0.82 + Math.random() * 0.35);
    }

    // 8. ULTRA-FINE PINPOINT NIGHT SKY STARS (1,800)
    for (let i = 0; i < skyCount; i++, idx++) {
      const i3 = idx * 3;
      const r = 9.5 + Math.random() * 24.0;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);

      treePos[i3] = r * Math.sin(phi) * Math.cos(theta);
      treePos[i3 + 1] = r * Math.cos(phi);
      treePos[i3 + 2] = r * Math.sin(phi) * Math.sin(theta) - 5.0;

      writeGalaxyPos(idx, false);
      wordPos[i3] = treePos[i3];
      wordPos[i3 + 1] = treePos[i3 + 1];
      wordPos[i3 + 2] = treePos[i3 + 2];

      this.particleColorSeeds[idx] = Math.random();
      kinds[idx] = 7;
      phases[idx] = Math.random();
      swirls[idx] = (Math.random() - 0.5) * 0.6;
      buildStart[idx] = 0.0;
      buildDur[idx] = 0.6;
      sizes[idx] = 0.45 + Math.random() * 0.72;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(treePos, 3));
    geometry.setAttribute('aTreePos', new THREE.BufferAttribute(treePos, 3));
    geometry.setAttribute('aGalaxyPos', new THREE.BufferAttribute(galaxyPos, 3));
    geometry.setAttribute('aWordPos', new THREE.BufferAttribute(wordPos, 3));
    geometry.setAttribute('aStreamOff', new THREE.BufferAttribute(streamOff, 3));
    geometry.setAttribute('aWordOrder', new THREE.BufferAttribute(wordOrder, 1));
    geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geometry.setAttribute('aSwirl', new THREE.BufferAttribute(swirls, 1));
    geometry.setAttribute('aBuildStart', new THREE.BufferAttribute(buildStart, 1));
    geometry.setAttribute('aBuildDur', new THREE.BufferAttribute(buildDur, 1));
    geometry.setAttribute('aKind', new THREE.BufferAttribute(kinds, 1));

    this.particleGeometry = geometry;
    this.applyPaletteColors(PALETTES[this.paletteKey]);

    this.particleMaterial = new THREE.ShaderMaterial({
      vertexShader: PARTICLE_VERT,
      fragmentShader: PARTICLE_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uIntroTime: { value: this.introTime },
        uMorph: { value: 0 },
        uPixelRatio: { value: this.dpr }
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    this.particlePoints = new THREE.Points(geometry, this.particleMaterial);
    this.particlePoints.frustumCulled = false;
    this.worldGroup.add(this.particlePoints);
  }

  applyPaletteColors(palette) {
    const colorAttr = this.particleGeometry.getAttribute('aColor');
    const arr = colorAttr.array;
    const temp = new THREE.Color();

    for (let i = 0; i < this.particleCount; i++) {
      const s = this.particleColorSeeds[i];
      const u = this.particleSubSeeds[i];
      const kind = this.particleKinds[i];

      if (kind === 0) {
        if (u > 0.72) {
          temp.copy(palette.foliageB).lerp(palette.foliageA, 0.55 + s * 0.45);
        } else if (s < 0.62) {
          temp.copy(palette.foliageC).lerp(palette.foliageB, s / 0.62);
        } else {
          temp.copy(palette.foliageB).lerp(palette.foliageA, (s - 0.62) / 0.38);
        }
      } else if (kind === 1) {
        temp.copy(palette.garlandA).lerp(palette.garlandB, s);
      } else if (kind === 2) {
        temp.copy(palette.bulbA).lerp(palette.bulbB, s);
      } else if (kind === 3) {
        if (s > 0.90) temp.copy(palette.rubySpec);
        else temp.copy(palette.rubyB).lerp(palette.rubyA, s / 0.90);
      } else if (kind === 4) {
        temp.copy(palette.trunkB).lerp(palette.trunkA, s);
      } else if (kind === 5) {
        temp.copy(palette.foliageB).lerp(palette.garlandB, s * 0.45);
      } else if (kind === 6) {
        temp.copy(palette.star).lerp(palette.garlandB, s * 0.25);
      } else {
        temp.copy(palette.foliageC).lerp(palette.foliageA, s);
      }

      arr[i * 3] = temp.r;
      arr[i * 3 + 1] = temp.g;
      arr[i * 3 + 2] = temp.b;
    }
    colorAttr.needsUpdate = true;
  }

  buildStarGlint() {
    const geo = new THREE.PlaneGeometry(1.55, 1.55);
    this.starGlintMaterial = new THREE.ShaderMaterial({
      vertexShader: STAR_GLINT_VERT,
      fragmentShader: STAR_GLINT_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uReveal: { value: this.reducedMotion ? 1.0 : 0.0 },
        uMorph: { value: 0 },
        uColor: { value: PALETTES[this.paletteKey].star.clone() }
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    this.starGlint = new THREE.Mesh(geo, this.starGlintMaterial);
    this.starGlint.position.set(0, 4.88, 0);
    this.worldGroup.add(this.starGlint);
  }

  buildSnow() {
    const count = 420;
    const pos = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 16;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 18;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 14;
      sizes[i] = 0.5 + Math.random() * 0.95;
      phases[i] = Math.random();
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    this.snowMaterial = new THREE.ShaderMaterial({
      vertexShader: SNOW_VERT,
      fragmentShader: SNOW_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: this.dpr },
        uOpacity: { value: this.reducedMotion ? 1.0 : 0.0 }
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    this.snowPoints = new THREE.Points(geo, this.snowMaterial);
    this.scene.add(this.snowPoints);
  }

  buildMeteors() {
    this.meteors = [];
    for (let i = 0; i < 3; i++) {
      const geo = new THREE.BufferGeometry();
      const positions = new Float32Array(6);
      const colors = new Float32Array([
        0.95, 0.99, 1.0,
        0.08, 0.24, 0.28
      ]);
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

      const mat = new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });

      const line = new THREE.Line(geo, mat);
      this.scene.add(line);

      this.meteors.push({
        line,
        active: false,
        cooldown: 2.0 + i * 3.4,
        life: 0,
        duration: 0.95,
        start: new THREE.Vector3(),
        dir: new THREE.Vector3(),
        speed: 14,
        tailLen: 2.4
      });
    }
  }

  updateMeteors(dt) {
    const skyReady = this.introTime > 10.6;
    for (let i = 0; i < this.meteors.length; i++) {
      const m = this.meteors[i];
      if (!this.showMeteors || this.reducedMotion || !skyReady) {
        m.line.visible = false;
        continue;
      }
      m.line.visible = true;

      if (!m.active) {
        m.cooldown -= dt;
        if (m.cooldown <= 0) {
          m.active = true;
          m.life = 0;
          m.duration = 0.8 + Math.random() * 0.5;
          const fromRight = Math.random() < 0.55;
          m.start.set(
            fromRight ? (3.5 + Math.random() * 5.0) : (-3.5 - Math.random() * 5.0),
            3.2 + Math.random() * 4.2,
            -6.0 - Math.random() * 4.0
          );
          m.dir.set(fromRight ? -1.0 : 1.0, -0.55 - Math.random() * 0.22, 0.1).normalize();
          m.speed = 12.0 + Math.random() * 4.5;
          m.tailLen = 1.8 + Math.random() * 1.2;
        }
        m.line.material.opacity = 0;
        continue;
      }

      m.life += dt;
      const t = m.life / m.duration;
      if (t >= 1) {
        m.active = false;
        m.cooldown = 3.2 + Math.random() * 4.8;
        m.line.material.opacity = 0;
        continue;
      }

      const travel = m.life * m.speed;
      const hx = m.start.x + m.dir.x * travel;
      const hy = m.start.y + m.dir.y * travel;
      const hz = m.start.z + m.dir.z * travel;

      const tailScale = Math.min(1, t * 4.0) * m.tailLen;
      const posAttr = m.line.geometry.getAttribute('position');
      posAttr.setXYZ(0, hx, hy, hz);
      posAttr.setXYZ(1, hx - m.dir.x * tailScale, hy - m.dir.y * tailScale, hz - m.dir.z * tailScale);
      posAttr.needsUpdate = true;

      m.line.material.opacity = Math.sin(t * Math.PI) * 0.78;
    }
  }

  replayIntro() {
    this.setMode(false);
    this.introTime = 0;
    this.introDone = false;
    this.polaroidReveal = 0;
    this.yaw = 0;
    this.targetYaw = 0;
    this.pitch = 0.03;
    this.targetPitch = 0.03;
    this.zoomDist = 17.8;
    this.targetZoomDist = 17.8;
    this.yawVel = 0;
    this.onIntroProgress(0, INTRO_DURATION);
  }

  skipIntro() {
    if (this.introDone) return;
    this.introTime = INTRO_DURATION;
    this.introDone = true;
    this.polaroidReveal = 1;
    this.targetZoomDist = this.isGalaxy ? 14.0 : 17.8;
    this.onIntroProgress(INTRO_DURATION, INTRO_DURATION);
    this.onIntroComplete();
  }

  async setPhotos(photos) {
    for (const mesh of this.polaroidMeshes) {
      this.worldGroup.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    for (const tex of this.polaroidTextures) {
      tex.dispose();
    }
    this.polaroidMeshes = [];
    this.polaroidTextures = [];
    this.cardItems = [];

    if (!photos.length) return;

    const atlases = await buildPolaroidAtlases(photos);
    const totalCards = atlases.reduce((acc, a) => acc + a.slots.length, 0);

    const treeScale = totalCards <= 24
      ? 0.56
      : totalCards <= 64
        ? 0.44
        : totalCards <= 140
          ? 0.35
          : 0.29;
    const galaxyScale = totalCards <= 24
      ? 1.02
      : totalCards <= 80
        ? 0.86
        : 0.74;

    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    const treeHeight = 6.95;
    const baseY = -2.80;
    const baseRadius = 3.04;
    const tileStep = 1 / ATLAS_GRID;

    atlases.forEach((atlas, meshIdx) => {
      const count = atlas.slots.length;
      if (!count) return;

      const texture = new THREE.CanvasTexture(atlas.canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
      texture.generateMipmaps = true;
      texture.needsUpdate = true;
      this.polaroidTextures.push(texture);

      const basePlane = new THREE.PlaneGeometry(1, 1);
      const uvOffsets = new Float32Array(count * 2);

      const mat = new THREE.ShaderMaterial({
        vertexShader: POLAROID_VERT,
        fragmentShader: POLAROID_FRAG,
        uniforms: {
          uAtlas: { value: texture },
          uOpacity: { value: this.polaroidReveal }
        },
        transparent: true,
        side: THREE.DoubleSide
      });

      const instanced = new THREE.InstancedMesh(basePlane, mat, count);
      instanced.frustumCulled = false;

      atlas.slots.forEach((slot, instanceIdx) => {
        uvOffsets[instanceIdx * 2] = slot.col * tileStep;
        uvOffsets[instanceIdx * 2 + 1] = slot.row * tileStep;

        const globalIdx = slot.photoIndex;
        const frac = (globalIdx + 0.5) / totalCards;

        const h = 1.0 - Math.sqrt(1.0 - frac * 0.90);
        const ty = baseY + h * treeHeight;
        const tr = Math.pow(1.0 - h, 0.88) * baseRadius + 0.22;
        const tAngle = globalIdx * goldenAngle;
        const treePos = new THREE.Vector3(
          Math.cos(tAngle) * tr,
          ty,
          Math.sin(tAngle) * tr
        );

        const shell = globalIdx % 3;
        const gRadius = 3.2 + shell * 2.15 + ((globalIdx * 0.6180339) % 1) * 1.65;
        const gTheta = globalIdx * goldenAngle * 1.35;
        const gPhi = Math.acos(1 - 2 * ((globalIdx + 0.5) / totalCards));
        const galaxyPos = new THREE.Vector3(
          Math.sin(gPhi) * Math.cos(gTheta) * gRadius,
          Math.cos(gPhi) * gRadius * 0.84,
          Math.sin(gPhi) * Math.sin(gTheta) * gRadius
        );

        this.cardItems.push({
          id: slot.id,
          photoIndex: globalIdx,
          meshIdx,
          instanceIdx,
          treePos,
          galaxyPos,
          worldPos: treePos.clone(),
          treeAngle: tAngle,
          seed: (globalIdx * 1.37) % (Math.PI * 2),
          treeScale,
          galaxyScale
        });
      });

      basePlane.setAttribute('aUvOffset', new THREE.InstancedBufferAttribute(uvOffsets, 2));
      this.worldGroup.add(instanced);
      this.polaroidMeshes.push(instanced);
    });

    this.updatePolaroids(this.elapsed);
  }

  updatePolaroids(time) {
    const meshCount = this.polaroidMeshes.length;
    if (!meshCount || !this.cardItems.length) return;

    const opacity = this.polaroidReveal * 0.98;
    for (let i = 0; i < meshCount; i++) {
      this.polaroidMeshes[i].material.uniforms.uOpacity.value = opacity;
      this.polaroidMeshes[i].visible = opacity > 0.01;
    }
    if (opacity <= 0.01) return;

    const m = this.morph;
    const smoothM = m * m * (3 - 2 * m);
    const burst = Math.sin(smoothM * Math.PI);
    const bloomEase = 0.45 + 0.55 * (1 - Math.pow(1 - this.polaroidReveal, 3));

    this.tempCamLocal.copy(this.camera.position);
    this.worldGroup.worldToLocal(this.tempCamLocal);
    const obj = this.tempObj;

    for (let i = 0; i < this.cardItems.length; i++) {
      const c = this.cardItems[i];
      const px = c.treePos.x + (c.galaxyPos.x - c.treePos.x) * smoothM;
      const py = c.treePos.y + (c.galaxyPos.y - c.treePos.y) * smoothM;
      const pz = c.treePos.z + (c.galaxyPos.z - c.treePos.z) * smoothM;

      const swirl = burst * 1.32;
      const cs = Math.cos(swirl);
      const sn = Math.sin(swirl);
      const sx = px * cs - pz * sn;
      const sz = px * sn + pz * cs;
      const floatY = Math.sin(time * 1.1 + c.seed) * (0.032 + 0.075 * smoothM);

      obj.position.set(sx, py + floatY, sz);
      c.worldPos.copy(obj.position);
      this.worldGroup.localToWorld(c.worldPos);

      if (smoothM < 0.35) {
        obj.rotation.set(
          -0.16 + Math.sin(time * 0.85 + c.seed) * 0.035,
          -c.treeAngle + Math.PI * 0.5,
          Math.sin(c.seed * 3.0) * 0.07
        );
      } else {
        obj.lookAt(this.tempCamLocal);
        obj.rotateZ(Math.sin(time * 0.65 + c.seed) * 0.08);
      }

      const scale = (c.treeScale + (c.galaxyScale - c.treeScale) * smoothM) * bloomEase;
      obj.scale.set(scale, scale, 1);
      obj.updateMatrix();
      this.polaroidMeshes[c.meshIdx].setMatrixAt(c.instanceIdx, obj.matrix);
    }

    for (let i = 0; i < meshCount; i++) {
      this.polaroidMeshes[i].instanceMatrix.needsUpdate = true;
    }
  }

  setMode(galaxy) {
    this.isGalaxy = Boolean(galaxy);
    this.targetMorph = this.isGalaxy ? 1 : 0;
    this.targetZoomDist = this.isGalaxy ? 14.0 : 17.8;
    this.onModeChange(this.isGalaxy);
  }

  toggleMode() {
    if (!this.introDone) this.skipIntro();
    this.setMode(!this.isGalaxy);
  }

  setPalette(key) {
    if (!PALETTES[key]) return;
    this.paletteKey = key;
    const p = PALETTES[key];
    this.renderer.setClearColor(p.bgTop, 1);
    this.applyPaletteColors(p);
    this.starGlintMaterial.uniforms.uColor.value.copy(p.star);
    this.auroraMaterial.uniforms.uAuroraLow.value.copy(p.auroraLow);
    this.auroraMaterial.uniforms.uAuroraMid.value.copy(p.auroraMid);
    this.auroraMaterial.uniforms.uAuroraHigh.value.copy(p.auroraHigh);
    this.auroraMaterial.uniforms.uBgTop.value.copy(p.bgTop);
    this.auroraMaterial.uniforms.uBgBot.value.copy(p.bgBot);
  }

  setAutoRotate(val) {
    this.autoRotate = Boolean(val);
  }

  setShowSnow(val) {
    this.showSnow = Boolean(val);
    this.snowPoints.visible = this.showSnow;
  }

  setShowMeteors(val) {
    this.showMeteors = Boolean(val);
  }

  // Real-time 120Hz hand-gesture camera steering (zero allocations, dt-smoothed in animate)
  applyGestureOrbit(dx, dy) {
    if (!this.introDone) this.skipIntro();
    this.markInteracted();
    this.targetYaw += dx * 4.4;
    this.targetPitch = THREE.MathUtils.clamp(this.targetPitch + dy * 2.4, -0.36, 0.54);
    this.yawVel = 0;
    this.gestureSteerUntil = performance.now() + 900;
  }

  // Finds the floating 3D Polaroid card closest to screen center for mid-air pinch selection
  getCenterMostPhotoIndex() {
    if (!this.cardItems.length) return 0;
    let bestIdx = 0;
    let bestScore = Infinity;

    for (let i = 0; i < this.cardItems.length; i++) {
      const c = this.cardItems[i];
      this.tempProj.copy(c.worldPos).project(this.camera);
      if (this.tempProj.z < -1 || this.tempProj.z > 1) continue;
      // Prefer cards right near screen center & closer to camera
      const screenDist = Math.hypot(this.tempProj.x, this.tempProj.y);
      const score = screenDist + (this.tempProj.z * 0.45);
      if (score < bestScore) {
        bestScore = score;
        bestIdx = c.photoIndex;
      }
    }
    return bestIdx;
  }

  pickPhotoAtClientPoint(clientX, clientY) {
    if (!this.cardItems.length || this.polaroidReveal < 0.4) return null;
    const rect = this.canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    let bestItem = null;
    let bestScore = Infinity;
    const hitRadiusPx = this.isGalaxy ? 46 : 36;

    for (let i = 0; i < this.cardItems.length; i++) {
      const c = this.cardItems[i];
      this.tempProj.copy(c.worldPos).project(this.camera);
      if (this.tempProj.z < -1 || this.tempProj.z > 1) continue;

      const sx = (this.tempProj.x * 0.5 + 0.5) * rect.width;
      const sy = (-this.tempProj.y * 0.5 + 0.5) * rect.height;
      const distPx = Math.hypot(sx - x, sy - y);

      if (distPx <= hitRadiusPx) {
        const score = distPx + this.tempProj.z * 28;
        if (score < bestScore) {
          bestScore = score;
          bestItem = c;
        }
      }
    }

    return bestItem;
  }

  markInteracted() {
    if (!this.hasInteracted) {
      this.hasInteracted = true;
      this.onFirstInteract();
    }
  }

  bindEvents() {
    const el = this.canvas;

    const getPinchDist = () => {
      const pts = Array.from(this.activePointers.values());
      if (pts.length < 2) return 0;
      return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    };

    el.addEventListener('pointerdown', (e) => {
      el.setPointerCapture(e.pointerId);
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this.activePointers.size === 1) {
        this.isDragging = true;
        this.isPinching = false;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
        this.dragMoved = 0;
        this.pointerDownTime = performance.now();
        this.yawVel = 0;
      } else if (this.activePointers.size === 2) {
        if (!this.introDone) this.skipIntro();
        this.isDragging = false;
        this.isPinching = true;
        this.pinchStartDist = getPinchDist();
        this.pinchStartMorph = this.morph;
        this.markInteracted();
      }
    });

    el.addEventListener('pointermove', (e) => {
      if (!this.activePointers.has(e.pointerId)) return;
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this.isPinching && this.activePointers.size >= 2) {
        const dist = getPinchDist();
        const delta = (dist - this.pinchStartDist) / 145;
        this.targetMorph = THREE.MathUtils.clamp(this.pinchStartMorph + delta, 0, 1);
        return;
      }

      if (this.isDragging && this.activePointers.size === 1) {
        const dx = e.clientX - this.lastX;
        const dy = e.clientY - this.lastY;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
        this.dragMoved += Math.hypot(dx, dy);

        this.targetYaw += dx * 0.0072;
        this.yawVel = dx * 0.28;
        this.targetPitch = THREE.MathUtils.clamp(this.targetPitch + dy * 0.0046, -0.36, 0.54);

        if (this.dragMoved > 10) {
          this.markInteracted();
        }
      }
    });

    const handlePointerEnd = (e) => {
      if (!this.activePointers.has(e.pointerId)) return;
      this.activePointers.delete(e.pointerId);

      if (this.isPinching) {
        if (this.activePointers.size < 2) {
          this.isPinching = false;
          this.setMode(this.targetMorph >= 0.45);
        }
        return;
      }

      if (this.isDragging && this.activePointers.size === 0) {
        this.isDragging = false;
        const elapsedMs = performance.now() - this.pointerDownTime;

        if (this.dragMoved < 12 && elapsedMs < 340) {
          this.markInteracted();
          const hit = this.pickPhotoAtClientPoint(e.clientX, e.clientY);
          if (hit) {
            this.onPhotoTap(hit.photoIndex, hit.id);
            return;
          }

          const now = performance.now();
          if (now - this.lastTapTime < 300) {
            this.toggleMode();
            this.lastTapTime = 0;
          } else {
            this.lastTapTime = now;
          }
        }
      }
    };

    el.addEventListener('pointerup', handlePointerEnd);
    el.addEventListener('pointercancel', handlePointerEnd);

    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (Math.abs(e.deltaY) > 18) {
        if (!this.introDone) this.skipIntro();
        this.setMode(e.deltaY > 0);
      }
    }, { passive: false });

    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    }, false);
    this.canvas.addEventListener('webglcontextrestored', () => {
      this.resize();
    }, false);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.canvas.parentElement || this.canvas);
  }

  resize() {
    const parent = this.canvas.parentElement;
    const width = Math.max(1, parent ? parent.clientWidth : window.innerWidth);
    const height = Math.max(1, parent ? parent.clientHeight : window.innerHeight);

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);

    this.dpr = Math.min(window.devicePixelRatio || 1, 3);
    this.renderer.setPixelRatio(this.dpr);
    this.particleMaterial.uniforms.uPixelRatio.value = this.dpr;
    this.snowMaterial.uniforms.uPixelRatio.value = this.dpr;
  }

  animate(nowMs) {
    this.rafId = requestAnimationFrame((t) => this.animate(t));

    const dt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastFrameTime) * 0.001));
    this.lastFrameTime = nowMs;

    if (!this.reducedMotion) {
      this.elapsed += dt;
    }

    if (!this.introDone) {
      this.introTime = Math.min(INTRO_DURATION, this.introTime + dt);
      this.onIntroProgress(this.introTime, INTRO_DURATION);
      if (this.introTime >= INTRO_DURATION) {
        this.introDone = true;
        this.onIntroComplete();
      }
    }

    const smoothstep = (e0, e1, x) => {
      const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
      return t * t * (3 - 2 * t);
    };

    // Strict Video-2 climax pacing: Star glint (9.2s) -> Aurora (10.2s) -> Snow (10.6s) -> Polaroids (11.7s)
    const auroraVal = smoothstep(10.1, 12.6, this.introTime);
    const starGlintVal = smoothstep(9.2, 10.5, this.introTime);
    const snowVal = smoothstep(10.5, 12.8, this.introTime);
    this.polaroidReveal = smoothstep(11.7, 13.6, this.introTime);

    // Silky single-sweep camera motion: gentle push-in as "To кимчи" lifts into the wind ribbon,
    // then effortless pull-back framing the entire top-down sculpted Christmas tree!
    let desiredZoom = this.targetZoomDist;
    let lookAtY = 0.15 * (1 - this.morph);
    if (!this.introDone) {
      const wordPush = smoothstep(1.8, 3.3, this.introTime) * (1.0 - smoothstep(3.5, 6.1, this.introTime));
      desiredZoom = 17.8 - wordPush * 4.8;
      const preTreeFocus = 1.0 - smoothstep(3.3, 6.2, this.introTime);
      lookAtY = 0.20 * preTreeFocus + 0.15 * (1.0 - preTreeFocus);
    }

    const morphLambda = this.isPinching ? 16.0 : 4.2;
    this.morph += (this.targetMorph - this.morph) * (1 - Math.exp(-morphLambda * dt));
    if (Math.abs(this.targetMorph - this.morph) < 0.0004) {
      this.morph = this.targetMorph;
    }

    if (!this.isDragging && !this.isPinching) {
      if (this.autoRotate && !this.reducedMotion && nowMs > this.gestureSteerUntil) {
        // Hold front-facing through "To кимчи", smoothly engage majestic 360° orbit as the tree unfurls!
        const orbitEngage = smoothstep(3.2, 6.0, this.introTime);
        const autoSpeed = (0.20 + (0.08 - 0.20) * this.morph) * orbitEngage;
        this.targetYaw += autoSpeed * dt;
      }
      this.targetYaw += this.yawVel * dt;
      this.yawVel *= Math.exp(-4.6 * dt);
    }

    const camEase = 1 - Math.exp(-7.6 * dt);
    const zoomEase = 1 - Math.exp(-5.4 * dt);
    this.yaw += (this.targetYaw - this.yaw) * camEase;
    this.pitch += (this.targetPitch - this.pitch) * camEase;
    this.zoomDist += (desiredZoom - this.zoomDist) * zoomEase;

    const camY = 0.32 + Math.sin(this.pitch) * this.zoomDist;
    const horiz = Math.cos(this.pitch) * this.zoomDist;
    this.camera.position.set(
      Math.sin(this.yaw) * horiz,
      camY,
      Math.cos(this.yaw) * horiz
    );
    this.camera.lookAt(0, lookAtY, 0);

    this.auroraMaterial.uniforms.uTime.value = this.elapsed;
    this.auroraMaterial.uniforms.uAurora.value = auroraVal;
    this.auroraMaterial.uniforms.uMorph.value = this.morph;
    this.auroraMaterial.uniforms.uYaw.value = this.yaw;

    this.particleMaterial.uniforms.uTime.value = this.elapsed;
    this.particleMaterial.uniforms.uIntroTime.value = this.introTime;
    this.particleMaterial.uniforms.uMorph.value = this.morph;

    this.starGlintMaterial.uniforms.uTime.value = this.elapsed;
    this.starGlintMaterial.uniforms.uReveal.value = starGlintVal;
    this.starGlintMaterial.uniforms.uMorph.value = this.morph;

    const smoothM = this.morph * this.morph * (3 - 2 * this.morph);
    this.starGlint.position.set(0, 4.88 * (1 - smoothM), 0);
    const glintScale = 1.0 + 1.15 * smoothM;
    this.starGlint.scale.set(glintScale, glintScale, 1);
    this.starGlint.lookAt(this.camera.position);

    this.snowMaterial.uniforms.uTime.value = this.elapsed;
    this.snowMaterial.uniforms.uOpacity.value = snowVal;

    this.updateMeteors(dt);
    this.updatePolaroids(this.elapsed);

    this.renderer.render(this.scene, this.camera);
  }
}
